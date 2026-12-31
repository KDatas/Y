# sync_twitcasting_status.ps1
# default_data.json 内の全ツイキャスURLから「公開 / パスワード付(鍵) / 非公開」を自動判定して反映 (v242)
# - Windows PowerShell 5.1 / PowerShell 7+ 両対応（外部モジュール・API登録・ログイン不要）
# - 3.5MB超の default_data.json も他データを1バイトも変更せず archiveStatus のみを高速・無劣化で更新
# - 判定結果は data\_tc_status_cache.json に随時自動保存（途中終了しても次回続きから再開・直近60枠は毎回最新状態を再確認）

param(
  [switch]$ForceRecheckAll = $false,
  [int]$RecentRecheckCount = 60,
  [int]$Concurrency = 4,
  [int]$DelayMs = 85
)

$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
if (Test-Path (Join-Path $ScriptDir 'data\default_data.json')) {
  $RootDir = $ScriptDir
} elseif (Test-Path (Join-Path (Split-Path -Parent $ScriptDir) 'data\default_data.json')) {
  $RootDir = Split-Path -Parent $ScriptDir
} else {
  $RootDir = (Get-Location).Path
}

$JsonPath    = Join-Path $RootDir 'data\default_data.json'
$BackupPath  = Join-Path $RootDir 'data\default_data.tc_backup.json'
$CachePath   = Join-Path $RootDir 'data\_tc_status_cache.json'
$VersionPath = Join-Path $RootDir 'data\version.json'

if (-not (Test-Path $JsonPath)) {
  Write-Host "[ERROR] data\default_data.json が見つかりません: $JsonPath" -ForegroundColor Red
  exit 1
}

try { Add-Type -AssemblyName System.Net.Http -ErrorAction Stop } catch {}

$CSharpSource = @'
using System;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Net;
using System.Net.Http;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;

namespace YukimiTcSync
{
    public sealed class StreamSpanInfo
    {
        public int Index;
        public int ObjStart;
        public int ObjEnd;
        public int PropCount;
        public int ArcPropIdx = -1;
        public int ArcKeyStart = -1;
        public int ArcValStart = -1;
        public int ArcValEnd = -1;
        public List<int> PropKeyStarts = new List<int>();
        public List<int> PropValEnds = new List<int>();
        public string Uid = "";
        public string SortKey = "";
        public string DateStr = "";
        public string Title = "";
        public string Note = "";
        public string Url = "";
        public string CurrentArc = "";
        public string TcUser = "";
        public string MovieId = "";
    }

    public sealed class MovieWorkItem
    {
        public string TcUser;
        public string MovieId;
        public string Url;
    }

    public static class TcSyncEngine
    {
        private static readonly Regex ReTcMovieUrl = new Regex(
            @"twitcasting\.tv/([^/\s\?#]+)/movie/(\d+)",
            RegexOptions.IgnoreCase | RegexOptions.Compiled);

        private static readonly Regex ReStripHeadAndScripts = new Regex(
            @"(?is)<title\b[^>]*>.*?</title>|<meta\b[^>]*>|<script\b[^>]*>.*?</script>|<style\b[^>]*>.*?</style>",
            RegexOptions.Compiled);

        // 明示的な非公開・未公開・削除・限定公開メッセージ
        private static readonly Regex ReExplicitPrivateText = new Regex(
            @"\u9332\u753b(?:\u304c|\u306f)\u516c\u958b\u3055\u308c\u3066\u3044\u307e\u305b\u3093|(?:\u3053\u306e)?\u9332\u753b\u306f\u975e\u516c\u958b|\u3053\u306e\u30e9\u30a4\u30d6\u306f\u975e\u516c\u958b|\u9332\u753b\u306f\u524a\u9664\u3055\u308c\u307e\u3057\u305f|\u3053\u306e\u9332\u753b\u306f\u524a\u9664\u3055\u308c\u307e\u3057\u305f|\u8a72\u5f53\u3059\u308b\u30e9\u30a4\u30d6\u304c\u898b\u3064\u304b\u308a\u307e\u305b\u3093|\u30d7\u30e9\u30a4\u30d9\u30fc\u30c8\u914d\u4fe1|\u30b0\u30eb\u30fc\u30d7\u9650\u5b9a\u914d\u4fe1|\u30e1\u30f3\u30d0\u30fc\u30b7\u30c3\u30d7\u9650\u5b9a|Recording is not public|Recording is not published|This recording is private|recording has been deleted",
            RegexOptions.IgnoreCase | RegexOptions.Compiled);

        private static readonly Regex ReExplicitPrivateRaw = new Regex(
            @"data-status\s*=\s*[""'](?:unpublished|private|hidden)[""']|""is_unpublished""\s*:\s*true",
            RegexOptions.IgnoreCase | RegexOptions.Compiled);

        // パスワード（合い言葉）入力フォーム・保護フラグ
        private static readonly Regex RePasswordFormRaw = new Regex(
            @"<input\b[^>]*\bname\s*=\s*[""']password[""'][^>]*>|class\s*=\s*[""'][^""']*\b(?:tw-player-password|tw-secret-form|tw-password-form)\b|(?:data-is-protected|data-protected)\s*=\s*[""']true[""']|""(?:is_protected|has_password)""\s*:\s*true",
            RegexOptions.IgnoreCase | RegexOptions.Compiled);

        private static readonly Regex RePasswordPromptText = new Regex(
            @"\u3053\u306e(?:\u30e9\u30a4\u30d6|\u9332\u753b)(?:\u306f|\u3092\u8996\u8074\u3059\u308b\u306b\u306f|\u306e\u8996\u8074\u306b\u306f)(?:\u79d8\u5bc6\u306e)?\u5408\u3044?\u8a00\u8449|\u79d8\u5bc6\u306e\u5408\u3044?\u8a00\u8449|\u5408\u3044?\u8a00\u8449\u3092\u5165\u529b|\u30d1\u30b9\u30ef\u30fc\u30c9\u3092\u5165\u529b\u3057\u3066\u8996\u8074|Enter secret word",
            RegexOptions.IgnoreCase | RegexOptions.Compiled);

        // 公開録画として再生可能なプレイヤー埋め込みシグナル
        private static readonly Regex RePlayableArchiveRaw = new Regex(
            @"data-movie-playlist\s*=\s*[""'][^""']*(?:https?:|&quot;https?:|\.m3u8|streams)|(?:lasthls|dlhls)\.m3u8|""hlsUrl""\s*:\s*""https?:|<meta\b[^>]*\bname\s*=\s*[""']twitter:card[""'][^>]*\bcontent\s*=\s*[""']player[""']|<meta\b[^>]*\bcontent\s*=\s*[""']player[""'][^>]*\bname\s*=\s*[""']twitter:card[""']",
            RegexOptions.IgnoreCase | RegexOptions.Compiled);

        private static readonly Regex ReNoIndexMetaRaw = new Regex(
            @"<meta\b[^>]*\bname\s*=\s*[""']robots[""'][^>]*\bcontent\s*=\s*[""'][^""']*noindex",
            RegexOptions.IgnoreCase | RegexOptions.Compiled);

        private static readonly Regex ReEndedText = new Regex(
            @"\u3053\u306e\u30e9\u30a4\u30d6\u306f\u7d42\u4e86\u3057\u307e\u3057\u305f|\u30e9\u30a4\u30d6\u306f\u7d42\u4e86\u3057\u307e\u3057\u305f|\u9332\u753b\u306f\u3042\u308a\u307e\u305b\u3093|This live has ended|No recording",
            RegexOptions.IgnoreCase | RegexOptions.Compiled);

        private static readonly Regex ReTitleAutoPassHint = new Regex(
            @"\u5408\u8a00\u8449|\u5408\u3044\u8a00\u8449|\u30d1\u30b9\u30ef\u30fc\u30c9\u4ed8|\u30d1\u30b9\u4ed8",
            RegexOptions.Compiled);

        private static bool _useMissingPlayableAsPrivate = false;
        private static bool _useNoIndexAsPrivate = false;
        private static bool _useEndedWithoutPlayableAsPrivate = true;

        private static int SkipWs(string s, int i, int n)
        {
            while (i < n)
            {
                char c = s[i];
                if (c != ' ' && c != '\t' && c != '\r' && c != '\n') break;
                i++;
            }
            return i;
        }

        private static string ReadJsonString(string s, int i, int n, out int nextIdx)
        {
            if (i >= n || s[i] != '"')
                throw new FormatException("Expected '\"' at index " + i);
            i++;
            StringBuilder sb = new StringBuilder();
            while (i < n)
            {
                char c = s[i];
                if (c == '"')
                {
                    nextIdx = i + 1;
                    return sb.ToString();
                }
                if (c == '\\')
                {
                    i++;
                    if (i >= n) break;
                    char esc = s[i];
                    if (esc == '"' || esc == '\\' || esc == '/') sb.Append(esc);
                    else if (esc == 'b') sb.Append('\b');
                    else if (esc == 'f') sb.Append('\f');
                    else if (esc == 'n') sb.Append('\n');
                    else if (esc == 'r') sb.Append('\r');
                    else if (esc == 't') sb.Append('\t');
                    else if (esc == 'u' && i + 4 < n)
                    {
                        int code;
                        if (int.TryParse(s.Substring(i + 1, 4), System.Globalization.NumberStyles.HexNumber, null, out code))
                        {
                            sb.Append((char)code);
                            i += 4;
                        }
                    }
                    else sb.Append(esc);
                }
                else
                {
                    sb.Append(c);
                }
                i++;
            }
            throw new FormatException("Unterminated JSON string");
        }

        private static int SkipJsonValue(string s, int i, int n)
        {
            i = SkipWs(s, i, n);
            if (i >= n) return i;
            char c = s[i];
            if (c == '"')
            {
                int nxt;
                ReadJsonString(s, i, n, out nxt);
                return nxt;
            }
            if (c == '{' || c == '[')
            {
                char openC = c;
                char closeC = (c == '{') ? '}' : ']';
                int depth = 1;
                i++;
                while (i < n && depth > 0)
                {
                    char ch = s[i];
                    if (ch == '"')
                    {
                        int nxt;
                        ReadJsonString(s, i, n, out nxt);
                        i = nxt;
                        continue;
                    }
                    if (ch == openC) depth++;
                    else if (ch == closeC) depth--;
                    i++;
                }
                return i;
            }
            while (i < n)
            {
                char ch = s[i];
                if (ch == ' ' || ch == '\t' || ch == '\r' || ch == '\n' || ch == ',' || ch == '}' || ch == ']')
                    break;
                i++;
            }
            return i;
        }

        public static List<StreamSpanInfo> ParseStreamsFromDefaultData(string rawJson)
        {
            int n = rawJson.Length;
            int i = SkipWs(rawJson, 0, n);
            if (i >= n || rawJson[i] != '{')
                throw new FormatException("default_data.json must start with '{'");
            i++;

            int streamsArrStart = -1;
            while (i < n)
            {
                i = SkipWs(rawJson, i, n);
                if (i >= n || rawJson[i] == '}') break;
                if (rawJson[i] == ',') { i++; continue; }
                int afterKey;
                string key = ReadJsonString(rawJson, i, n, out afterKey);
                i = SkipWs(rawJson, afterKey, n);
                if (i >= n || rawJson[i] != ':')
                    throw new FormatException("Expected ':' after key " + key);
                i = SkipWs(rawJson, i + 1, n);
                if (key == "streams" && i < n && rawJson[i] == '[')
                {
                    streamsArrStart = i;
                    break;
                }
                i = SkipJsonValue(rawJson, i, n);
            }

            if (streamsArrStart < 0)
                throw new FormatException("Top-level 'streams' array not found in default_data.json");

            List<StreamSpanInfo> list = new List<StreamSpanInfo>(4000);
            i = streamsArrStart + 1;
            int idxCounter = 0;

            while (i < n)
            {
                i = SkipWs(rawJson, i, n);
                if (i >= n || rawJson[i] == ']') break;
                if (rawJson[i] == ',') { i++; continue; }
                if (rawJson[i] != '{')
                    throw new FormatException("Expected '{' for stream object at " + i);

                StreamSpanInfo info = new StreamSpanInfo();
                info.Index = idxCounter++;
                info.ObjStart = i;
                i++;
                int propIdx = 0;

                while (i < n)
                {
                    i = SkipWs(rawJson, i, n);
                    if (i < n && rawJson[i] == '}')
                    {
                        info.ObjEnd = i + 1;
                        i = info.ObjEnd;
                        break;
                    }
                    if (rawJson[i] == ',') { i++; continue; }

                    int kStart = i;
                    int kEnd;
                    string pKey = ReadJsonString(rawJson, i, n, out kEnd);
                    i = SkipWs(rawJson, kEnd, n);
                    if (i >= n || rawJson[i] != ':')
                        throw new FormatException("Expected ':' in stream object at " + i);
                    int vStart = SkipWs(rawJson, i + 1, n);
                    int vEnd;
                    string strVal = null;
                    if (vStart < n && rawJson[vStart] == '"')
                    {
                        strVal = ReadJsonString(rawJson, vStart, n, out vEnd);
                    }
                    else
                    {
                        vEnd = SkipJsonValue(rawJson, vStart, n);
                    }

                    info.PropKeyStarts.Add(kStart);
                    info.PropValEnds.Add(vEnd);

                    if (pKey == "_uid" && strVal != null) info.Uid = strVal;
                    else if (pKey == "sortKey" && strVal != null) info.SortKey = strVal;
                    else if (pKey == "dateStr" && strVal != null) info.DateStr = strVal;
                    else if (pKey == "title" && strVal != null) info.Title = strVal;
                    else if (pKey == "note" && strVal != null) info.Note = strVal;
                    else if (pKey == "url" && strVal != null) info.Url = strVal.Trim();
                    else if (pKey == "archiveStatus")
                    {
                        info.ArcPropIdx = propIdx;
                        info.ArcKeyStart = kStart;
                        info.ArcValStart = vStart;
                        info.ArcValEnd = vEnd;
                        info.CurrentArc = strVal != null ? strVal.Trim() : "";
                    }

                    propIdx++;
                    i = vEnd;
                }
                info.PropCount = propIdx;

                if (!string.IsNullOrEmpty(info.Url))
                {
                    Match m = ReTcMovieUrl.Match(info.Url);
                    if (m.Success)
                    {
                        info.TcUser = m.Groups[1].Value.ToLowerInvariant();
                        info.MovieId = m.Groups[2].Value;
                    }
                }
                list.Add(info);
            }
            return list;
        }

        public static Dictionary<string, string> LoadCache(string cachePath)
        {
            Dictionary<string, string> dict = new Dictionary<string, string>(StringComparer.Ordinal);
            if (!File.Exists(cachePath)) return dict;
            try
            {
                string s = File.ReadAllText(cachePath, Encoding.UTF8);
                int n = s.Length;
                int i = SkipWs(s, 0, n);
                if (i >= n || s[i] != '{') return dict;
                i++;
                while (i < n)
                {
                    i = SkipWs(s, i, n);
                    if (i >= n || s[i] == '}') break;
                    if (s[i] == ',') { i++; continue; }
                    if (s[i] != '"') break;
                    int afterK;
                    string k = ReadJsonString(s, i, n, out afterK);
                    i = SkipWs(s, afterK, n);
                    if (i >= n || s[i] != ':') break;
                    i = SkipWs(s, i + 1, n);
                    if (i < n && s[i] == '"')
                    {
                        int afterV;
                        string v = ReadJsonString(s, i, n, out afterV);
                        if (v == "public" || v == "password" || v == "private")
                            dict[k] = v;
                        i = afterV;
                    }
                    else
                    {
                        i = SkipJsonValue(s, i, n);
                    }
                }
            }
            catch { }
            return dict;
        }

        public static void SaveCache(string cachePath, IDictionary<string, string> dict)
        {
            List<string> keys = new List<string>(dict.Keys);
            keys.Sort(StringComparer.Ordinal);
            StringBuilder sb = new StringBuilder(keys.Count * 26 + 8);
            sb.Append('{');
            bool first = true;
            foreach (string k in keys)
            {
                string v = dict[k];
                if (v != "public" && v != "password" && v != "private") continue;
                if (!first) sb.Append(',');
                first = false;
                sb.Append('"').Append(k).Append("\":\"").Append(v).Append('"');
            }
            sb.Append('}');
            string tmpPath = cachePath + ".tmp";
            File.WriteAllText(tmpPath, sb.ToString(), new UTF8Encoding(false));
            if (File.Exists(cachePath)) File.Delete(cachePath);
            File.Move(tmpPath, cachePath);
        }

        private static HttpClient CreateHttpClient()
        {
            ServicePointManager.SecurityProtocol |= SecurityProtocolType.Tls12;
            if (ServicePointManager.DefaultConnectionLimit < 16)
                ServicePointManager.DefaultConnectionLimit = 16;

            HttpClientHandler handler = new HttpClientHandler();
            handler.AllowAutoRedirect = true;
            handler.AutomaticDecompression = DecompressionMethods.GZip | DecompressionMethods.Deflate;

            HttpClient client = new HttpClient(handler);
            client.Timeout = TimeSpan.FromSeconds(20);
            client.DefaultRequestHeaders.TryAddWithoutValidation(
                "User-Agent",
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36");
            client.DefaultRequestHeaders.TryAddWithoutValidation(
                "Accept",
                "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8");
            client.DefaultRequestHeaders.TryAddWithoutValidation(
                "Accept-Language",
                "ja,en-US;q=0.9,en;q=0.8");
            return client;
        }

        private static bool FetchSingleRaw(HttpClient client, string url, out int statusCode, out string finalUri, out string html)
        {
            statusCode = 0;
            finalUri = "";
            html = "";
            try
            {
                using (HttpResponseMessage resp = client.GetAsync(url).GetAwaiter().GetResult())
                {
                    statusCode = (int)resp.StatusCode;
                    if (resp.RequestMessage != null && resp.RequestMessage.RequestUri != null)
                        finalUri = resp.RequestMessage.RequestUri.ToString();
                    html = resp.Content.ReadAsStringAsync().GetAwaiter().GetResult();
                    return true;
                }
            }
            catch
            {
                return false;
            }
        }

        public static string ClassifyMovieHtml(int statusCode, string finalUri, string movieId, string rawHtml)
        {
            if (statusCode == 404 || statusCode == 410 || statusCode == 403)
                return "private";
            if (statusCode != 200 || string.IsNullOrWhiteSpace(rawHtml))
                return "";

            if (!string.IsNullOrEmpty(finalUri) && finalUri.IndexOf("/movie/" + movieId, StringComparison.OrdinalIgnoreCase) < 0)
                return "private";

            string cleanBody = ReStripHeadAndScripts.Replace(rawHtml, " ");

            // 1) 明示的な非公開・未公開・削除済みメッセージ
            if (ReExplicitPrivateText.IsMatch(cleanBody) || ReExplicitPrivateRaw.IsMatch(rawHtml))
                return "private";

            // 2) パスワード（合い言葉）入力フォーム・保護フラグ
            if (RePasswordFormRaw.IsMatch(rawHtml) || RePasswordPromptText.IsMatch(cleanBody))
                return "password";

            // 3) 公開再生プレイヤー埋め込み有無 ＆ 実ページ自動キャリブレーションに基づく判定
            bool hasPlayable = RePlayableArchiveRaw.IsMatch(rawHtml) ||
                rawHtml.IndexOf("/movie/" + movieId + "/hls", StringComparison.OrdinalIgnoreCase) >= 0;

            if (hasPlayable)
                return "public";

            if (_useMissingPlayableAsPrivate)
                return "private";

            if (_useNoIndexAsPrivate && ReNoIndexMetaRaw.IsMatch(rawHtml))
                return "private";

            if (_useEndedWithoutPlayableAsPrivate && ReEndedText.IsMatch(cleanBody))
                return "private";

            return "public";
        }

        public static string CalibrateWithKnownSamples()
        {
            _useMissingPlayableAsPrivate = false;
            _useNoIndexAsPrivate = false;
            _useEndedWithoutPlayableAsPrivate = true;

            using (HttpClient client = CreateHttpClient())
            {
                int cPub, cPass, cPriv;
                string uPub, uPass, uPriv;
                string hPub, hPass, hPriv;

                bool okPub = FetchSingleRaw(client, "https://twitcasting.tv/yukimin_2525/movie/844579194", out cPub, out uPub, out hPub);
                bool okPass = FetchSingleRaw(client, "https://twitcasting.tv/yukimin_2525/movie/844615750", out cPass, out uPass, out hPass);
                bool okPriv = FetchSingleRaw(client, "https://twitcasting.tv/yukimin_2525/movie/844692338", out cPriv, out uPriv, out hPriv);

                if (okPub && cPub == 200 && okPriv && cPriv == 200)
                {
                    bool pubPlayable = RePlayableArchiveRaw.IsMatch(hPub);
                    bool privPlayable = RePlayableArchiveRaw.IsMatch(hPriv);
                    bool pubNoIdx = ReNoIndexMetaRaw.IsMatch(hPub);
                    bool privNoIdx = ReNoIndexMetaRaw.IsMatch(hPriv);
                    string pubClean = ReStripHeadAndScripts.Replace(hPub, " ");
                    string privClean = ReStripHeadAndScripts.Replace(hPriv, " ");

                    if (ReEndedText.IsMatch(pubClean) && !pubPlayable)
                    {
                        _useEndedWithoutPlayableAsPrivate = false;
                    }
                    if (pubPlayable && !privPlayable)
                    {
                        _useMissingPlayableAsPrivate = true;
                    }
                    else if (privNoIdx && !pubNoIdx && !(okPass && ReNoIndexMetaRaw.IsMatch(hPass)))
                    {
                        _useNoIndexAsPrivate = true;
                    }
                }

                string rPub = okPub ? ClassifyMovieHtml(cPub, uPub, "844579194", hPub) : "network_err";
                string rPass = okPass ? ClassifyMovieHtml(cPass, uPass, "844615750", hPass) : "network_err";
                string rPriv = okPriv ? ClassifyMovieHtml(cPriv, uPriv, "844692338", hPriv) : "network_err";
                return string.Format("sample(844579194={0}, 844615750={1}, 844692338={2})", rPub, rPass, rPriv);
            }
        }

        public static int FetchBatchParallel(
            List<MovieWorkItem> items,
            Dictionary<string, string> existingCache,
            string cachePath,
            int concurrency,
            int delayMs)
        {
            if (items == null || items.Count == 0) return 0;

            ConcurrentDictionary<string, string> liveCache = new ConcurrentDictionary<string, string>(existingCache, StringComparer.Ordinal);
            ConcurrentQueue<MovieWorkItem> queue = new ConcurrentQueue<MovieWorkItem>(items);
            object saveLock = new object();

            int total = items.Count;
            int done = 0;
            int newlyResolved = 0;
            int cntPub = 0, cntPass = 0, cntPriv = 0, cntFail = 0;
            int workerCount = Math.Max(1, Math.Min(8, concurrency));
            Stopwatch sw = Stopwatch.StartNew();

            using (HttpClient client = CreateHttpClient())
            {
                Task[] workers = new Task[workerCount];
                for (int w = 0; w < workerCount; w++)
                {
                    int workerOffsetMs = w * 45;
                    workers[w] = Task.Run(() =>
                    {
                        if (workerOffsetMs > 0) Thread.Sleep(workerOffsetMs);
                        MovieWorkItem job;
                        while (queue.TryDequeue(out job))
                        {
                            string resolved = "";
                            for (int attempt = 1; attempt <= 3; attempt++)
                            {
                                int sc;
                                string finalU, html;
                                bool ok = FetchSingleRaw(client, job.Url, out sc, out finalU, out html);
                                if (ok && (sc == 429 || sc == 503 || sc == 502 || sc == 504))
                                {
                                    Thread.Sleep(2000 * attempt);
                                    continue;
                                }
                                if (!ok || sc == 0)
                                {
                                    if (attempt < 3) { Thread.Sleep(1500 * attempt); continue; }
                                    break;
                                }
                                resolved = ClassifyMovieHtml(sc, finalU, job.MovieId, html);
                                if (!string.IsNullOrEmpty(resolved)) break;
                                if (attempt < 3) Thread.Sleep(1200 * attempt);
                            }

                            if (!string.IsNullOrEmpty(resolved))
                            {
                                liveCache[job.MovieId] = resolved;
                                Interlocked.Increment(ref newlyResolved);
                                if (resolved == "public") Interlocked.Increment(ref cntPub);
                                else if (resolved == "password") Interlocked.Increment(ref cntPass);
                                else if (resolved == "private") Interlocked.Increment(ref cntPriv);
                            }
                            else
                            {
                                Interlocked.Increment(ref cntFail);
                            }

                            int curDone = Interlocked.Increment(ref done);
                            if (curDone % 25 == 0 || curDone == total)
                            {
                                double elapsedSec = Math.Max(0.1, sw.Elapsed.TotalSeconds);
                                double rate = curDone / elapsedSec;
                                int remainSec = rate > 0.1 ? (int)Math.Round((total - curDone) / rate) : 0;
                                lock (saveLock)
                                {
                                    Console.WriteLine(string.Format(
                                        "  [{0,4}/{1,4}] 公開:{2} | 鍵付:{3} | 非公開:{4}{5} (残り約 {6}秒)",
                                        curDone, total, cntPub, cntPass, cntPriv,
                                        cntFail > 0 ? " | 未取得:" + cntFail : "",
                                        remainSec));
                                    if (curDone % 50 == 0 || curDone == total)
                                    {
                                        try { SaveCache(cachePath, liveCache); } catch { }
                                    }
                                }
                            }

                            if (delayMs > 0) Thread.Sleep(delayMs);
                        }
                    });
                }
                Task.WaitAll(workers);
            }

            existingCache.Clear();
            foreach (KeyValuePair<string, string> kv in liveCache)
            {
                existingCache[kv.Key] = kv.Value;
            }
            SaveCache(cachePath, existingCache);
            return newlyResolved;
        }

        public static string ApplyPatchesLossless(
            string rawJson,
            List<StreamSpanInfo> streams,
            Dictionary<string, string> cache,
            out int totalPublic,
            out int totalPassword,
            out int totalPrivate,
            out int totalUnresolved,
            out int changedRecords)
        {
            totalPublic = 0;
            totalPassword = 0;
            totalPrivate = 0;
            totalUnresolved = 0;
            changedRecords = 0;

            StringBuilder sb = new StringBuilder(rawJson.Length + 65536);
            int cursor = 0;

            for (int i = 0; i < streams.Count; i++)
            {
                StreamSpanInfo st = streams[i];
                if (string.IsNullOrEmpty(st.MovieId))
                    continue;

                string vis;
                if (!cache.TryGetValue(st.MovieId, out vis) || string.IsNullOrEmpty(vis))
                {
                    totalUnresolved++;
                    continue;
                }

                if (vis == "password") totalPassword++;
                else if (vis == "private") totalPrivate++;
                else totalPublic++;

                bool hasAutoPassHint = ReTitleAutoPassHint.IsMatch((st.Title ?? "") + " " + (st.Note ?? ""));
                string desiredArc = "";
                if (vis == "password") desiredArc = "password";
                else if (vis == "private") desiredArc = "private";
                else if (hasAutoPassHint) desiredArc = "public";

                if (st.ArcPropIdx < 0)
                {
                    if (string.IsNullOrEmpty(desiredArc))
                        continue;

                    int insPos = st.ObjEnd - 1;
                    while (insPos > st.ObjStart + 1)
                    {
                        char prevC = rawJson[insPos - 1];
                        if (prevC != ' ' && prevC != '\t' && prevC != '\r' && prevC != '\n') break;
                        insPos--;
                    }
                    string comma = st.PropCount > 0 ? "," : "";
                    sb.Append(rawJson, cursor, insPos - cursor);
                    sb.Append(comma).Append("\"archiveStatus\":\"").Append(desiredArc).Append('"');
                    cursor = insPos;
                    changedRecords++;
                }
                else
                {
                    if (st.CurrentArc == desiredArc)
                        continue;

                    if (!string.IsNullOrEmpty(desiredArc))
                    {
                        sb.Append(rawJson, cursor, st.ArcValStart - cursor);
                        sb.Append('"').Append(desiredArc).Append('"');
                        cursor = st.ArcValEnd;
                        changedRecords++;
                    }
                    else
                    {
                        int remStart, remEnd;
                        if (st.ArcPropIdx > 0)
                        {
                            remStart = st.PropValEnds[st.ArcPropIdx - 1];
                            remEnd = st.ArcValEnd;
                        }
                        else if (st.PropCount > 1)
                        {
                            remStart = st.ArcKeyStart;
                            remEnd = st.PropKeyStarts[1];
                        }
                        else
                        {
                            remStart = st.ArcKeyStart;
                            remEnd = st.ArcValEnd;
                        }
                        sb.Append(rawJson, cursor, remStart - cursor);
                        cursor = remEnd;
                        changedRecords++;
                    }
                }
            }

            if (changedRecords == 0)
                return rawJson;

            sb.Append(rawJson, cursor, rawJson.Length - cursor);
            return sb.ToString();
        }

        public static string ComputeSha256Hex12(byte[] data)
        {
            using (SHA256 sha = SHA256.Create())
            {
                byte[] hash = sha.ComputeHash(data);
                StringBuilder sb = new StringBuilder(12);
                for (int i = 0; i < 6; i++)
                    sb.Append(hash[i].ToString("x2"));
                return sb.ToString();
            }
        }
    }
}
'@

if (-not ('YukimiTcSync.TcSyncEngine' -as [type])) {
  Add-Type -TypeDefinition $CSharpSource -ReferencedAssemblies @('System.Net.Http')
}

Write-Host "================================================================" -ForegroundColor Cyan
Write-Host "  ツイキャス公開・パスワード付(鍵)・非公開 自動振り分けツール" -ForegroundColor Cyan
Write-Host "================================================================" -ForegroundColor Cyan

Copy-Item -Path $JsonPath -Destination $BackupPath -Force
Write-Host "バックアップ作成済: data\default_data.tc_backup.json" -ForegroundColor DarkGray

$RawJson = [System.IO.File]::ReadAllText($JsonPath, [System.Text.Encoding]::UTF8)
$Streams = [YukimiTcSync.TcSyncEngine]::ParseStreamsFromDefaultData($RawJson)

$CacheDict = if ($ForceRecheckAll) {
  New-Object 'System.Collections.Generic.Dictionary[string,string]'
} else {
  [YukimiTcSync.TcSyncEngine]::LoadCache($CachePath)
}

# ツイキャスURL付き配信を抽出し、sortKey降順（新しい順）に整列して直近枠＋未キャッシュ枠を判定対象にする
$TcEntries = New-Object 'System.Collections.Generic.List[object]'
foreach ($st in $Streams) {
  if (-not [string]::IsNullOrEmpty($st.MovieId)) {
    $TcEntries.Add($st)
  }
}
$SortedTc = $TcEntries | Sort-Object -Property SortKey -Descending

$WorkList = New-Object 'System.Collections.Generic.List[YukimiTcSync.MovieWorkItem]'
$QueuedIds = New-Object 'System.Collections.Generic.HashSet[string]'
$idx = 0
foreach ($st in $SortedTc) {
  $idx++
  $isRecent = (-not $ForceRecheckAll) -and ($CacheDict.Count -gt 0) -and ($idx -le $RecentRecheckCount)
  $isMissing = -not $CacheDict.ContainsKey($st.MovieId)
  if (($isMissing -or $isRecent) -and (-not $QueuedIds.Contains($st.MovieId))) {
    [void]$QueuedIds.Add($st.MovieId)
    $wi = New-Object YukimiTcSync.MovieWorkItem
    $wi.TcUser  = $st.TcUser
    $wi.MovieId = $st.MovieId
    $wi.Url     = "https://twitcasting.tv/$($st.TcUser)/movie/$($st.MovieId)"
    $WorkList.Add($wi)
  }
}

Write-Host ("登録配信総数: {0} 件 / ツイキャスURL付: {1} 件 (既存キャッシュ: {2} 件)" -f $Streams.Count, $TcEntries.Count, $CacheDict.Count) -ForegroundColor Green
if ($CacheDict.Count -gt 0 -and -not $ForceRecheckAll) {
  Write-Host ("※未判定枠＋直近 {0} 枠の計 {1} 件をチェックします（全件再取得したい場合は data\_tc_status_cache.json を削除して実行）" -f $RecentRecheckCount, $WorkList.Count) -ForegroundColor DarkGray
} else {
  Write-Host ("今回チェック対象: {0} 件 (並列数 {1}・途中経過は50件ごとに自動保存されます)" -f $WorkList.Count, $Concurrency) -ForegroundColor DarkGray
}

if ($WorkList.Count -gt 0) {
  Write-Host "`n[1/2] 実ページで公開・鍵付・非公開のHTMLシグネチャを検証中..." -ForegroundColor Cyan
  $CalInfo = [YukimiTcSync.TcSyncEngine]::CalibrateWithKnownSamples()
  Write-Host ("  自動検証結果: {0}" -f $CalInfo) -ForegroundColor DarkGray

  Write-Host "`n[2/2] ツイキャス公開状態を取得中..." -ForegroundColor Cyan
  [void][YukimiTcSync.TcSyncEngine]::FetchBatchParallel($WorkList, $CacheDict, $CachePath, $Concurrency, $DelayMs)
}

$CntPub = 0
$CntPass = 0
$CntPriv = 0
$CntUnres = 0
$CntChanged = 0

$PatchedJson = [YukimiTcSync.TcSyncEngine]::ApplyPatchesLossless(
  $RawJson,
  $Streams,
  $CacheDict,
  [ref]$CntPub,
  [ref]$CntPass,
  [ref]$CntPriv,
  [ref]$CntUnres,
  [ref]$CntChanged
)

$Utf8NoBom = New-Object System.Text.UTF8Encoding($false)
$OutBytes = $Utf8NoBom.GetBytes($PatchedJson)
[System.IO.File]::WriteAllBytes($JsonPath, $OutBytes)

$NewDataHash = [YukimiTcSync.TcSyncEngine]::ComputeSha256Hex12($OutBytes)
if (Test-Path $VersionPath) {
  try {
    $VerRaw = [System.IO.File]::ReadAllText($VersionPath, [System.Text.Encoding]::UTF8)
    $CodeHashMatch = [regex]::Match($VerRaw, '"codeHash"\s*:\s*"([^"]+)"')
    $VerMatch      = [regex]::Match($VerRaw, '"version"\s*:\s*"([^"]+)"')
    if ($CodeHashMatch.Success -and $VerMatch.Success) {
      $CodeHash = $CodeHashMatch.Groups[1].Value
      $VerStr   = $VerMatch.Groups[1].Value
      $CombBytes = $Utf8NoBom.GetBytes("${NewDataHash}:${CodeHash}")
      $NewContentHash = [YukimiTcSync.TcSyncEngine]::ComputeSha256Hex12($CombBytes)
      $NowIso = (Get-Date).ToString('yyyy-MM-ddTHH:mm:ss+09:00')
      $NewVerJson = "{`"version`":`"$VerStr`",`"dataHash`":`"$NewDataHash`",`"codeHash`":`"$CodeHash`",`"contentHash`":`"$NewContentHash`",`"updatedAt`":`"$NowIso`"}"
      [System.IO.File]::WriteAllText($VersionPath, $NewVerJson, $Utf8NoBom)
    }
  } catch {}
}

Write-Host "`n================================================================" -ForegroundColor Green
Write-Host ("  完了！ data\default_data.json を更新しました（変更: {0} 件）" -f $CntChanged) -ForegroundColor Green
Write-Host ("  内訳 → 公開: {0} 件 ／ 🔒 パスワード付: {1} 件 ／ 非公開: {2} 件{3}" -f $CntPub, $CntPass, $CntPriv, ($(if ($CntUnres -gt 0) { " ／ 未取得: $CntUnres 件" } else { "" }))) -ForegroundColor Yellow
Write-Host "================================================================" -ForegroundColor Green
Write-Host "・レポート画面を開いてスーパーリロード（Ctrl + Shift + R）または「データ管理 → 再読込」を押すと反映されます。" -ForegroundColor Cyan
Write-Host "・公開サイトへ反映する際は、続けて「更新して公開.bat」を実行してください。" -ForegroundColor Cyan
