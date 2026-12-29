#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Yukimi Report - X（旧Twitter）投稿のShort動画サムネイル＆投稿時刻 自動取得スクリプト (v170)

役割:
  data/default_data.json 内の shortVideos / fullVideos / youtubeVideos / records / notices（およびサムネ用に events / streams）のうち、
  URLが X（x.com / twitter.com の /status/<ID>）である項目を検索し、
    1) サムネイル画像が未設定（または欠損）なら高画質サムネイルを取得して images/thumbs/<年>/ へ保存
    2) 投稿時刻（HH:MM・日本時間 JST）が未設定なら API の投稿日時（＋X Snowflake ID フォールバック）から
       time / dateStr / sortKey を自動反映
  します。既にサムネイル画像が取得済みの項目でも、投稿時刻が未設定であれば画像再ダウンロードなしで投稿時刻のみ高速に反映します。

使い方:
  python tools/fetch_x_short_thumbs.py               # 未設定のサムネ＆投稿時刻を自動取得（通常実行）
  python tools/fetch_x_short_thumbs.py --force       # 設定済みのサムネ＆投稿時刻もすべて再取得して上書き
  python tools/fetch_x_short_thumbs.py --force-time  # サムネは維持したまま投稿時刻のみ全件再取得して上書き
  python tools/fetch_x_short_thumbs.py --sync-date   # 投稿日(JST)と登録日が異なる場合に日付(year/month/day)も投稿日に合わせる
  python tools/fetch_x_short_thumbs.py --dry-run     # 保存せず対象件数と取得結果のみ確認
"""

import argparse
import datetime
import email.utils
import glob
import gzip
import hashlib
import html as html_lib
import io
import json
import math
import os
import re
import shutil
import ssl
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request
import zlib
from pathlib import Path

try:
    from PIL import Image
    HAS_PILLOW = True
except ImportError:
    HAS_PILLOW = False

try:
    import certifi
    CERTIFI_CAFILE = certifi.where()
except ImportError:
    CERTIFI_CAFILE = None

JST = datetime.timezone(datetime.timedelta(hours=9))
TWITTER_SNOWFLAKE_EPOCH_MS = 1288834974657
MIN_SNOWFLAKE_ID = 29700859247640576  # 2010-11-04 以降の Snowflake ID 下限

X_STATUS_RE = re.compile(
    r'(?:https?://)?(?:www\.|mobile\.)?'
    r'(?:x\.com|twitter\.com|fxtwitter\.com|vxtwitter\.com|fixupx\.com|fixvx\.com)/'
    r'(?:(?P<user>[^/\s?#]+)/status|i/status|i/web/status)/(?P<id>\d+)',
    re.IGNORECASE,
)

PBS_MEDIA_URL_RE = re.compile(
    r'https?://pbs\.twimg\.com/'
    r'(?:ext_tw_video_thumb|amplify_video_thumb|tweet_video_thumb|media|card_img)/'
    r'[^"\'\s\\<>]+',
    re.IGNORECASE,
)

OG_IMAGE_META_PATTERNS = [
    re.compile(r'<meta[^>]+(?:property|name)=["\'](?:og:image|og:image:secure_url|twitter:image|twitter:image:src)["\'][^>]+content=["\']([^"\']+)["\']', re.I),
    re.compile(r'<meta[^>]+content=["\']([^"\']+)["\'][^>]+(?:property|name)=["\'](?:og:image|og:image:secure_url|twitter:image|twitter:image:src)["\']', re.I),
]

HHMM_RE = re.compile(r'(?:^|\s)([01]?\d|2[0-3]):([0-5]\d)(?:$|:\d{2})')

API_USER_AGENT = "Mozilla/5.0 (compatible; YukimiReportThumbFetcher/1.2; +https://github.com/dodyodyoshsh/FxEmbed)"
DISCORD_BOT_USER_AGENT = "Mozilla/5.0 (compatible; Discordbot/2.0; +https://discordapp.com)"
BROWSER_USER_AGENT = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
    "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
)

DIGITS_36 = "0123456789abcdefghijklmnopqrstuvwxyz"

def parse_x_post_url(raw_url: str):
    """XのURLから (screen_name, tweet_id) を抽出"""
    m = X_STATUS_RE.search(str(raw_url or "").strip())
    if not m:
        return "", ""
    user = (m.group("user") or "").strip()
    if user.lower() in ("", "i", "web", "intent", "share"):
        user = ""
    return user, m.group("id")

def decode_x_snowflake_to_jst(tweet_id: str):
    """
    X (Twitter) の 64bit Snowflake Post ID から正確な投稿日時 (JST, UTC+9) を算出。
    API側で削除済み・制限済みになっているポストでも投稿時刻を復元できる。
    """
    try:
        tid = int(str(tweet_id or "").strip())
    except ValueError:
        return None
    if tid < MIN_SNOWFLAKE_ID:
        return None
    ts_ms = (tid >> 22) + TWITTER_SNOWFLAKE_EPOCH_MS
    try:
        dt = datetime.datetime.fromtimestamp(ts_ms / 1000.0, tz=JST)
        if 2010 <= dt.year <= 2100:
            return dt
    except Exception:
        pass
    return None

def parse_any_tweet_timestamp_to_jst(val):
    """
    APIレスポンス内の日時値（Unix秒 / Unixミリ秒 / ISO-8601文字列 / Twitter RFC-2822文字列）を JST datetime に変換。
    """
    if val is None or val == "":
        return None

    if isinstance(val, (int, float)):
        num = float(val)
        if num > 1e12:
            num /= 1000.0
        if 1262304000 <= num <= 4102444800:  # 2010-01-01 .. 2100-01-01
            return datetime.datetime.fromtimestamp(num, tz=JST)
        return None

    s = str(val).strip()
    if not s:
        return None

    if re.fullmatch(r"\d{10,13}", s):
        num = float(s)
        if len(s) >= 13:
            num /= 1000.0
        if 1262304000 <= num <= 4102444800:
            return datetime.datetime.fromtimestamp(num, tz=JST)

    # ISO-8601 (e.g. "2023-05-01T11:34:30.000Z")
    try:
        iso_s = s[:-1] + "+00:00" if s.endswith(("Z", "z")) else s
        dt = datetime.datetime.fromisoformat(iso_s)
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=datetime.timezone.utc)
        return dt.astimezone(JST)
    except Exception:
        pass

    # Twitter RFC-2822 / ctime format (e.g. "Mon May 01 11:34:30 +0000 2023")
    try:
        dt = email.utils.parsedate_to_datetime(s)
        if dt is not None:
            if dt.tzinfo is None:
                dt = dt.replace(tzinfo=datetime.timezone.utc)
            return dt.astimezone(JST)
    except Exception:
        pass

    try:
        dt = datetime.datetime.strptime(s, "%a %b %d %H:%M:%S %z %Y")
        return dt.astimezone(JST)
    except Exception:
        pass

    return None

def extract_existing_hhmm(item: dict) -> str:
    """既に item に設定されている HH:MM 時刻を抽出（未設定なら空文字）"""
    if not isinstance(item, dict):
        return ""
    for raw in (item.get("time"), item.get("dateStr")):
        s = str(raw or "").strip()
        if not s:
            continue
        m = HHMM_RE.search(s)
        if m:
            return f"{int(m.group(1)):02d}:{int(m.group(2)):02d}"
    return ""

def apply_jst_time_to_item(item: dict, col_key: str, dt_jst: datetime.datetime, sync_date: bool = False) -> str:
    """
    取得した JST 投稿日時を item の time / dateStr / sortKey（および日付未設定時や --sync-date 時は year/month/day）へ反映し、
    反映した 'HH:MM' を返す。
    """
    hh_mm = dt_jst.strftime("%H:%M")

    cur_y = int(item.get("year") or 0) if str(item.get("year") or "").isdigit() else 0
    cur_m = int(item.get("month") or 0) if str(item.get("month") or "").isdigit() else 0
    cur_d = int(item.get("day") or 0) if str(item.get("day") or "").isdigit() else 0

    has_valid_cur_date = False
    if 2000 <= cur_y <= 2100 and 1 <= cur_m <= 12 and 1 <= cur_d <= 31:
        try:
            datetime.date(cur_y, cur_m, cur_d)
            has_valid_cur_date = True
        except ValueError:
            has_valid_cur_date = False

    if not has_valid_cur_date or sync_date:
        y, m, d = dt_jst.year, dt_jst.month, dt_jst.day
        item["year"] = y
        item["month"] = m
        item["day"] = d
    else:
        y, m, d = cur_y, cur_m, cur_d

    item["time"] = hh_mm
    item.pop("manualNoTime", None)
    if col_key in ("shortVideos", "fullVideos", "youtubeVideos", "records", "notices"):
        item["dateStr"] = f"{y:04d}/{m:02d}/{d:02d} {hh_mm}"
        item["sortKey"] = f"{y:04d}{m:02d}{d:02d}{hh_mm.replace(':', '')}"
    return hh_mm

def v8_double_to_base36(value: float) -> str:
    """
    Chromium / Node.js (V8 DoubleToRadixCString) の Number.prototype.toString(36) 完全互換実装。
    X公式の Embed Syndication API (cdn.syndication.twimg.com) の token 検証と1文字の誤差なく一致させる。
    """
    radix = 36
    integer = math.floor(value)
    fraction = value - integer
    delta = 0.5 * (math.nextafter(value, math.inf) - value)
    delta = max(math.nextafter(0.0, math.inf), delta)

    int_num = int(integer)
    if int_num == 0:
        int_chars = ["0"]
    else:
        int_chars = []
        n = int_num
        while n > 0:
            n, r = divmod(n, radix)
            int_chars.append(DIGITS_36[r])
        int_chars.reverse()

    frac_chars = []
    if fraction >= delta:
        while True:
            fraction *= radix
            delta *= radix
            digit = int(fraction)
            frac_chars.append(DIGITS_36[digit])
            fraction -= digit
            if fraction > 0.5 or (fraction == 0.5 and (digit & 1)):
                if fraction + delta > 1.0:
                    idx = len(frac_chars) - 1
                    carry = True
                    while idx >= 0 and carry:
                        v = DIGITS_36.index(frac_chars[idx]) + 1
                        if v < radix:
                            frac_chars[idx] = DIGITS_36[v]
                            carry = False
                        else:
                            frac_chars[idx] = "0"
                            idx -= 1
                    if not carry:
                        while frac_chars and frac_chars[-1] == "0":
                            frac_chars.pop()
                    else:
                        frac_chars.clear()
                        i_idx = len(int_chars) - 1
                        while i_idx >= 0 and carry:
                            v = DIGITS_36.index(int_chars[i_idx]) + 1
                            if v < radix:
                                int_chars[i_idx] = DIGITS_36[v]
                                carry = False
                            else:
                                int_chars[i_idx] = "0"
                                i_idx -= 1
                        if carry:
                            int_chars.insert(0, "1")
                    break
            if fraction < delta:
                break

    if frac_chars:
        return "".join(int_chars) + "." + "".join(frac_chars)
    return "".join(int_chars)

def compute_syndication_token(tweet_id: str) -> str:
    """JS: ((Number(id) / 1e15) * Math.PI).toString(36).replace(/(0+|\\.)/g, '')"""
    try:
        val = (float(tweet_id) / 1e15) * math.pi
    except ValueError:
        return "x"
    raw = v8_double_to_base36(val)
    return re.sub(r"(0+|\.)", "", raw) or "x"

def find_native_curl_bin() -> str:
    """Windows標準の C:\\Windows\\System32\\curl.exe（またはUNIX curl）を検出（PowerShellエイリアスを回避）"""
    if os.name == "nt":
        sys_root = os.environ.get("SystemRoot") or os.environ.get("WINDIR") or r"C:\Windows"
        cand = Path(sys_root) / "System32" / "curl.exe"
        if cand.is_file():
            return str(cand)
    found = shutil.which("curl.exe" if os.name == "nt" else "curl")
    return found or ""

CURL_BIN = find_native_curl_bin()

def find_ytdlp_command(project_root: Path):
    """環境内の yt-dlp 実行コマンドを幅広く探索"""
    which_bin = shutil.which("yt-dlp")
    if which_bin:
        return [which_bin]

    candidates = [
        project_root / "yt-dlp.exe",
        project_root / "tools" / "yt-dlp.exe",
        Path(sys.executable).resolve().parent / "Scripts" / "yt-dlp.exe",
        Path(sys.executable).resolve().parent / "yt-dlp.exe",
    ]
    local_app = os.environ.get("LOCALAPPDATA")
    if local_app:
        candidates.append(Path(local_app) / "Microsoft" / "WinGet" / "Links" / "yt-dlp.exe")
        for p in glob.glob(os.path.join(local_app, "Microsoft", "WinGet", "Packages", "*yt-dlp*", "yt-dlp.exe")):
            candidates.append(Path(p))

    for c in candidates:
        if c.is_file():
            return [str(c)]

    try:
        import yt_dlp  # noqa: F401
        return [sys.executable, "-m", "yt_dlp"]
    except ImportError:
        return []

def decode_http_body(raw_bytes: bytes, content_encoding: str = "") -> bytes:
    enc = (content_encoding or "").lower()
    if "gzip" in enc or raw_bytes[:2] == b"\x1f\x8b":
        try:
            return gzip.decompress(raw_bytes)
        except Exception:
            return raw_bytes
    if "deflate" in enc:
        try:
            return zlib.decompress(raw_bytes)
        except Exception:
            try:
                return zlib.decompress(raw_bytes, -zlib.MAX_WBITS)
            except Exception:
                return raw_bytes
    return raw_bytes

def http_fetch_via_curl(url: str, headers: dict, timeout: float = 14.0):
    """curl.exe で取得 -> (status_code, body_bytes, err_msg)"""
    if not CURL_BIN:
        return 0, b"", "no-curl"

    fd, tmp_path = tempfile.mkstemp(prefix="yk_xthumb_", suffix=".bin")
    os.close(fd)
    try:
        cmd = [
            CURL_BIN,
            "-sS",
            "-L",
            "--compressed",
            "--max-time", str(int(math.ceil(timeout))),
            "-o", tmp_path,
            "-w", "%{http_code}",
        ]
        for k, v in (headers or {}).items():
            cmd.extend(["-H", f"{k}: {v}"])
        cmd.append(url)

        proc = subprocess.run(
            cmd,
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            timeout=timeout + 5,
        )
        status_str = (proc.stdout or "").strip()
        status_code = int(status_str) if status_str.isdigit() else 0
        body = Path(tmp_path).read_bytes() if os.path.exists(tmp_path) else b""
        if proc.returncode != 0 and status_code == 0:
            err = (proc.stderr or "").strip().splitlines()
            return 0, b"", f"curl({proc.returncode}): {err[-1] if err else 'error'}"
        return status_code, body, ""
    except Exception as e:
        return 0, b"", f"curl-exc: {type(e).__name__}"
    finally:
        try:
            if os.path.exists(tmp_path):
                os.remove(tmp_path)
        except OSError:
            pass

def http_fetch_via_urllib(url: str, headers: dict, timeout: float = 14.0):
    """urllib.request で取得（SSL証明書エラー時は未検証コンテキストで自動再試行）"""
    req_headers = dict(headers or {})
    req_headers.setdefault("Accept-Encoding", "gzip, deflate")
    req = urllib.request.Request(url, headers=req_headers)

    contexts = []
    if CERTIFI_CAFILE:
        try:
            contexts.append(ssl.create_default_context(cafile=CERTIFI_CAFILE))
        except Exception:
            pass
    try:
        contexts.append(ssl.create_default_context())
    except Exception:
        pass
    contexts.append(ssl._create_unverified_context())

    last_err = ""
    for idx, ctx in enumerate(contexts):
        try:
            with urllib.request.urlopen(req, timeout=timeout, context=ctx) as resp:
                raw = resp.read()
                enc = resp.headers.get("Content-Encoding", "")
                return resp.getcode() or 200, decode_http_body(raw, enc), ""
        except urllib.error.HTTPError as he:
            try:
                err_body = decode_http_body(he.read() or b"", he.headers.get("Content-Encoding", ""))
            except Exception:
                err_body = b""
            return he.code, err_body, f"HTTP {he.code}"
        except urllib.error.URLError as ue:
            reason_str = str(getattr(ue, "reason", ue))
            last_err = f"URLError({reason_str[:60]})"
            if "SSL" in reason_str.upper() or "CERT" in reason_str.upper() or idx < len(contexts) - 1:
                continue
            break
        except ssl.SSLError as se:
            last_err = f"SSLError({str(se)[:60]})"
            continue
        except Exception as e:
            last_err = f"{type(e).__name__}"
            break
    return 0, b"", last_err or "urllib-failed"

def http_fetch_bytes(url: str, headers: dict = None, timeout: float = 14.0):
    """curl.exe を最優先し、失敗または403時に urllib でも試行して (status, bytes, diag) を返す"""
    hdrs = dict(headers or {})
    if CURL_BIN:
        st, body, err = http_fetch_via_curl(url, hdrs, timeout=timeout)
        if st == 200 and body:
            return st, body, ""
        if st == 404:
            return st, body, "HTTP 404"
        st2, body2, err2 = http_fetch_via_urllib(url, hdrs, timeout=timeout)
        if st2 == 200 and body2:
            return st2, body2, ""
        return (st or st2), (body or body2), (err or f"HTTP {st}" if st else err2)
    return http_fetch_via_urllib(url, hdrs, timeout=timeout)

def http_fetch_json(url: str, headers: dict = None, timeout: float = 14.0):
    st, body, err = http_fetch_bytes(url, headers=headers, timeout=timeout)
    if st != 200 or not body:
        return None, (err or f"HTTP {st}")
    text = body.decode("utf-8", errors="replace").strip()
    if not text:
        return None, "empty-body"
    try:
        return json.loads(text), ""
    except Exception:
        return None, "non-json"

def is_valid_tweet_media_image_url(raw_url: str) -> bool:
    """動画本体 (.mp4?tag=12) やプロフィールアイコン (profile_images) を除外し、有効なサムネイル画像URLのみ許可"""
    u = html_lib.unescape(str(raw_url or "").strip())
    if not u.startswith(("http://", "https://")):
        return False
    low = u.lower()
    parsed = urllib.parse.urlsplit(u)
    host = (parsed.netloc or "").lower()
    path = (parsed.path or "").lower()

    if "video.twimg.com" in host:
        return False
    if path.endswith((".mp4", ".m3u8", ".webm", ".mov", ".mp3", ".m4a")):
        return False

    banned_fragments = (
        "/profile_images/",
        "/profile_banners/",
        "/default_profile_images/",
        "/emoji/",
        "abs.twimg.com/",
        "ton.twimg.com/",
        "/favicon",
        "apple-touch-icon",
    )
    if any(b in low for b in banned_fragments):
        return False

    if "pbs.twimg.com/" in host:
        return True
    if "mosaic.fxtwitter.com/" in host or "mosaic.vxtwitter.com/" in host:
        return True
    if re.search(r"\.(?:jpe?g|png|webp)(?:$|[?:])", path + (f"?{parsed.query}" if parsed.query else ""), re.I):
        return True
    return False

def clean_media_url(raw_url: str) -> str:
    return html_lib.unescape(str(raw_url or "").strip()).replace("\\/", "/")

def scan_pbs_media_url_from_text(raw_text: str) -> str:
    for m in PBS_MEDIA_URL_RE.finditer(raw_text or ""):
        cand = clean_media_url(m.group(0))
        if is_valid_tweet_media_image_url(cand):
            return cand
    return ""

def resolve_via_syndication(tweet_id: str):
    """Stage 1: X公式 Embed Syndication API -> (thumb_url, dt_jst, err)"""
    token = compute_syndication_token(tweet_id)
    url = (
        "https://cdn.syndication.twimg.com/tweet-result"
        f"?id={tweet_id}&lang=ja&token={token}"
    )
    headers = {
        "User-Agent": BROWSER_USER_AGENT,
        "Accept": "application/json, text/plain, */*",
        "Origin": "https://platform.twitter.com",
        "Referer": "https://platform.twitter.com/",
    }
    data, err = http_fetch_json(url, headers=headers)
    if not isinstance(data, dict):
        return "", None, f"Syndication:{err or 'no-dict'}"

    tname = str(data.get("__typename") or "")
    if tname == "TweetTombstone" or not data:
        return "", None, f"Syndication:{tname or 'empty'}"

    dt_jst = parse_any_tweet_timestamp_to_jst(data.get("created_at"))

    for m in data.get("mediaDetails") or []:
        if isinstance(m, dict):
            u = clean_media_url(m.get("media_url_https") or m.get("media_url") or "")
            if is_valid_tweet_media_image_url(u):
                return u, dt_jst, ""

    video_obj = data.get("video")
    if isinstance(video_obj, dict):
        u = clean_media_url(video_obj.get("poster") or "")
        if is_valid_tweet_media_image_url(u):
            return u, dt_jst, ""

    for p in data.get("photos") or []:
        if isinstance(p, dict):
            u = clean_media_url(p.get("url") or "")
            if is_valid_tweet_media_image_url(u):
                return u, dt_jst, ""

    fallback_u = scan_pbs_media_url_from_text(json.dumps(data, ensure_ascii=False))
    if fallback_u:
        return fallback_u, dt_jst, ""

    return "", dt_jst, "Syndication:no-media"

def resolve_via_fxtwitter_api(screen_name: str, tweet_id: str):
    """Stage 2: FxTwitter JSON API -> (thumb_url, dt_jst, err)"""
    user_seg = screen_name or "i"
    url = f"https://api.fxtwitter.com/{user_seg}/status/{tweet_id}"
    headers = {
        "User-Agent": API_USER_AGENT,
        "Accept": "application/json",
    }
    data, err = http_fetch_json(url, headers=headers)
    if not isinstance(data, dict):
        return "", None, f"FxAPI:{err or 'no-dict'}"

    code = data.get("code")
    if code and int(code) != 200:
        return "", None, f"FxAPI:{code}"

    tweet = data.get("tweet") if isinstance(data.get("tweet"), dict) else {}
    dt_jst = (
        parse_any_tweet_timestamp_to_jst(tweet.get("created_timestamp"))
        or parse_any_tweet_timestamp_to_jst(tweet.get("created_at"))
    )
    media = tweet.get("media") if isinstance(tweet.get("media"), dict) else {}

    for v in media.get("videos") or []:
        if isinstance(v, dict):
            u = clean_media_url(v.get("thumbnail_url") or v.get("poster") or "")
            if is_valid_tweet_media_image_url(u):
                return u, dt_jst, ""

    for m in media.get("all") or []:
        if isinstance(m, dict):
            for key in ("thumbnail_url", "poster", "url"):
                u = clean_media_url(m.get(key) or "")
                if is_valid_tweet_media_image_url(u):
                    return u, dt_jst, ""

    for p in media.get("photos") or []:
        if isinstance(p, dict):
            u = clean_media_url(p.get("url") or "")
            if is_valid_tweet_media_image_url(u):
                return u, dt_jst, ""

    mosaic = media.get("mosaic")
    if isinstance(mosaic, dict):
        fmts = mosaic.get("formats") if isinstance(mosaic.get("formats"), dict) else {}
        u = clean_media_url(fmts.get("jpeg") or fmts.get("webp") or "")
        if is_valid_tweet_media_image_url(u):
            return u, dt_jst, ""

    fallback_u = scan_pbs_media_url_from_text(json.dumps(tweet, ensure_ascii=False))
    if fallback_u:
        return fallback_u, dt_jst, ""

    return "", dt_jst, "FxAPI:no-media"

def resolve_via_vxtwitter_api(screen_name: str, tweet_id: str):
    """Stage 3: VxTwitter JSON API -> (thumb_url, dt_jst, err)"""
    user_seg = screen_name or "Twitter"
    url = f"https://api.vxtwitter.com/{user_seg}/status/{tweet_id}"
    headers = {
        "User-Agent": API_USER_AGENT,
        "Accept": "application/json",
    }
    data, err = http_fetch_json(url, headers=headers)
    if not isinstance(data, dict):
        return "", None, f"VxAPI:{err or 'no-dict'}"

    dt_jst = (
        parse_any_tweet_timestamp_to_jst(data.get("date_epoch"))
        or parse_any_tweet_timestamp_to_jst(data.get("date"))
    )

    for m in data.get("media_extended") or []:
        if isinstance(m, dict):
            for key in ("thumbnail_url", "image", "url"):
                u = clean_media_url(m.get(key) or "")
                if is_valid_tweet_media_image_url(u):
                    return u, dt_jst, ""

    for raw_u in data.get("mediaURLs") or []:
        u = clean_media_url(raw_u)
        if is_valid_tweet_media_image_url(u):
            return u, dt_jst, ""

    fallback_u = scan_pbs_media_url_from_text(json.dumps(data, ensure_ascii=False))
    if fallback_u:
        return fallback_u, dt_jst, ""

    return "", dt_jst, "VxAPI:no-media"

def resolve_via_embed_opengraph(screen_name: str, tweet_id: str):
    """Stage 4: FixupX / FxTwitter / Fixvx の Discordbot 向け OpenGraph HTML メタタグ"""
    user_seg = screen_name or "i"
    embed_hosts = ("fxtwitter.com", "fixupx.com", "fixvx.com", "vxtwitter.com")
    headers = {
        "User-Agent": DISCORD_BOT_USER_AGENT,
        "Accept": "text/html,application/xhtml+xml,*/*;q=0.8",
    }
    last_reason = "OG:no-match"
    for host in embed_hosts:
        url = f"https://{host}/{user_seg}/status/{tweet_id}"
        st, body, err = http_fetch_bytes(url, headers=headers, timeout=12.0)
        if st != 200 or not body:
            last_reason = f"{host}:{err or f'HTTP {st}'}"
            continue
        html_text = body.decode("utf-8", errors="replace")

        pbs_u = scan_pbs_media_url_from_text(html_text)
        if pbs_u:
            return pbs_u, host

        for pat in OG_IMAGE_META_PATTERNS:
            for m in pat.finditer(html_text):
                cand = clean_media_url(m.group(1))
                if is_valid_tweet_media_image_url(cand):
                    return cand, host
        last_reason = f"{host}:no-og-media"
    return "", last_reason

def resolve_via_ytdlp(ytdlp_base_cmd: list, screen_name: str, tweet_id: str):
    """Stage 5: yt-dlp (syndication モード優先 -> 通常 GraphQL モード) -> (thumb_url, dt_jst, label_or_err)"""
    if not ytdlp_base_cmd:
        return "", None, "yt-dlp:not-installed"

    user_seg = screen_name or "i"
    target_url = f"https://x.com/{user_seg}/status/{tweet_id}"

    attempts = [
        ("yt-dlp(syndication)", ["--extractor-args", "twitter:api=syndication"]),
        ("yt-dlp(graphql)", []),
    ]
    last_err = "yt-dlp:failed"
    for label, extra_args in attempts:
        cmd = list(ytdlp_base_cmd) + [
            "--dump-single-json",
            "--no-warnings",
            "--no-playlist",
            "--no-check-certificates",
            *extra_args,
            target_url,
        ]
        try:
            proc = subprocess.run(
                cmd,
                capture_output=True,
                text=True,
                encoding="utf-8",
                errors="replace",
                timeout=25,
            )
            if proc.returncode == 0 and proc.stdout.strip():
                first_json_line = next((ln for ln in proc.stdout.splitlines() if ln.strip().startswith("{")), "")
                if first_json_line:
                    info = json.loads(first_json_line)
                    if isinstance(info, dict):
                        dt_jst = parse_any_tweet_timestamp_to_jst(info.get("timestamp"))
                        u = clean_media_url(info.get("thumbnail") or "")
                        if is_valid_tweet_media_image_url(u):
                            return u, dt_jst, label
                        for t in reversed(info.get("thumbnails") or []):
                            if isinstance(t, dict):
                                tu = clean_media_url(t.get("url") or "")
                                if is_valid_tweet_media_image_url(tu):
                                    return tu, dt_jst, label
                        if dt_jst is not None:
                            return "", dt_jst, label
            stderr_lines = [ln.strip() for ln in (proc.stderr or "").splitlines() if ln.strip()]
            if stderr_lines:
                last_err = f"{label}:{stderr_lines[-1][:70]}"
        except Exception as e:
            last_err = f"{label}:{type(e).__name__}"
    return "", None, last_err

def resolve_x_post_metadata(screen_name: str, tweet_id: str, ytdlp_cmd: list, need_thumb: bool = True, verbose: bool = False):
    """
    X ポストから (thumb_url, dt_jst, thumb_source, time_source, diag_list) を取得。
    - need_thumb=False（サムネ取得済みで投稿時刻のみ欲しい場合）は軽量API確認＋Snowflake IDで即座に解決する。
    """
    diags = []
    found_dt = None
    time_source = ""
    snowflake_dt = decode_x_snowflake_to_jst(tweet_id)

    # 1) X公式 Syndication API
    u, dt, err = resolve_via_syndication(tweet_id)
    if dt is not None:
        found_dt = dt
        time_source = "Syndication"
    if not need_thumb and found_dt is not None:
        return "", found_dt, "", time_source, diags
    if u:
        return u, (found_dt or snowflake_dt), "Syndication", (time_source or ("SnowflakeID" if snowflake_dt else "")), diags
    diags.append(err)

    # 2) FxTwitter API
    u, dt, err = resolve_via_fxtwitter_api(screen_name, tweet_id)
    if found_dt is None and dt is not None:
        found_dt = dt
        time_source = "FxTwitter"
    if not need_thumb:
        final_dt = found_dt or snowflake_dt
        final_tsrc = time_source or ("SnowflakeID" if snowflake_dt else "")
        return "", final_dt, "", final_tsrc, diags
    if u:
        return u, (found_dt or snowflake_dt), "FxTwitter", (time_source or ("SnowflakeID" if snowflake_dt else "")), diags
    diags.append(err)

    # 3) VxTwitter API
    u, dt, err = resolve_via_vxtwitter_api(screen_name, tweet_id)
    if found_dt is None and dt is not None:
        found_dt = dt
        time_source = "VxTwitter"
    if u:
        return u, (found_dt or snowflake_dt), "VxTwitter", (time_source or ("SnowflakeID" if snowflake_dt else "")), diags
    diags.append(err)

    # 4) OpenGraph HTML メタタグ
    u, via_or_err = resolve_via_embed_opengraph(screen_name, tweet_id)
    if u:
        return u, (found_dt or snowflake_dt), f"OpenGraph({via_or_err})", (time_source or ("SnowflakeID" if snowflake_dt else "")), diags
    diags.append(via_or_err)

    # 5) yt-dlp
    u, dt, via_or_err = resolve_via_ytdlp(ytdlp_cmd, screen_name, tweet_id)
    if found_dt is None and dt is not None:
        found_dt = dt
        time_source = via_or_err
    if u:
        return u, (found_dt or snowflake_dt), via_or_err, (time_source or ("SnowflakeID" if snowflake_dt else "")), diags
    diags.append(via_or_err)

    if verbose:
        print(f"    [診断] {' / '.join(d for d in diags if d)}")

    final_dt = found_dt or snowflake_dt
    final_tsrc = time_source or ("SnowflakeID" if snowflake_dt else "")
    return "", final_dt, "", final_tsrc, diags

def download_image_bytes(img_url: str, timeout: float = 16.0) -> bytes:
    """pbs.twimg.com 等から高画質サイズの画像バイナリを取得（先頭マジックバイトも検証）"""
    candidates = []
    if "pbs.twimg.com/" in img_url and "name=" not in img_url and not re.search(r":(?:large|orig|medium)$", img_url, re.I):
        sep = "&" if "?" in img_url else "?"
        candidates.append(f"{img_url}{sep}name=large")
    candidates.append(img_url)

    headers = {
        "User-Agent": BROWSER_USER_AGENT,
        "Accept": "image/webp,image/apng,image/jpeg,image/png,image/*,*/*;q=0.8",
        "Referer": "https://x.com/",
    }

    last_reason = "empty"
    for u in candidates:
        st, data, err = http_fetch_bytes(u, headers=headers, timeout=timeout)
        if st == 200 and data and len(data) > 256:
            is_jpeg = data[:3] == b"\xff\xd8\xff"
            is_png = data[:8] == b"\x89PNG\r\n\x1a\n"
            is_webp = data[:4] == b"RIFF" and data[8:12] == b"WEBP"
            is_gif = data[:6] in (b"GIF87a", b"GIF89a")
            if is_jpeg or is_png or is_webp or is_gif:
                return data
            last_reason = "non-image-payload"
        else:
            last_reason = err or f"HTTP {st}"
    raise RuntimeError(f"画像取得失敗 ({last_reason})")

def convert_or_prepare_image(raw_bytes: bytes):
    """Pillow があれば最大1280x1920・高画質WebPへ変換、なければ元の拡張子を維持して返す"""
    if HAS_PILLOW:
        with Image.open(io.BytesIO(raw_bytes)) as im:
            if im.mode not in ("RGB", "RGBA"):
                im = im.convert("RGBA" if "A" in im.getbands() else "RGB")
            max_w, max_h = 1280, 1920
            w, h = im.size
            if w > max_w:
                h = max(1, round(h * (max_w / w)))
                w = max_w
            if h > max_h:
                w = max(1, round(w * (max_h / h)))
                h = max_h
            if (w, h) != im.size:
                resample = getattr(getattr(Image, "Resampling", Image), "LANCZOS", Image.BICUBIC)
                im = im.resize((w, h), resample)
            out_buf = io.BytesIO()
            im.save(out_buf, format="WEBP", quality=90, method=6)
            return out_buf.getvalue(), "webp"

    if raw_bytes.startswith(b"\x89PNG\r\n\x1a\n"):
        return raw_bytes, "png"
    if raw_bytes[:4] == b"RIFF" and raw_bytes[8:12] == b"WEBP":
        return raw_bytes, "webp"
    return raw_bytes, "jpg"

def sanitize_token(val: str, fallback: str) -> str:
    s = re.sub(r"[^0-9A-Za-z_-]", "", str(val or ""))
    return s or fallback

def is_local_thumb_present(project_root: Path, thumb_val: str) -> bool:
    s = str(thumb_val or "").strip()
    if not s:
        return False
    if s.startswith("data:image/"):
        return True
    if s.startswith(("http://", "https://")):
        return True
    rel = s[2:] if s.startswith("./") else s.lstrip("/")
    return (project_root / rel).is_file()

def stamp_project_version(project_root: Path):
    """tools/stamp_build_version.py があれば呼び出し、なければ同等のバージョン刻印を実施"""
    sbv_path = project_root / "tools" / "stamp_build_version.py"
    if sbv_path.is_file():
        try:
            import importlib.util
            spec = importlib.util.spec_from_file_location("stamp_build_version", str(sbv_path))
            mod = importlib.util.module_from_spec(spec)
            spec.loader.exec_module(mod)
            if hasattr(mod, "stamp_project"):
                return mod.stamp_project(str(project_root))
        except Exception:
            pass

    jst = datetime.timezone(datetime.timedelta(hours=9))
    now_jst = datetime.datetime.now(jst)
    new_ver = now_jst.strftime("%Y%m%d%H%M%S")

    index_fp = project_root / "index.html"
    if index_fp.is_file():
        html = index_fp.read_text(encoding="utf-8")
        html = re.sub(r'(<meta\s+name="app-build-version"\s+content=")[^"]+("\s*/?>)', rf"\g<1>{new_ver}\2", html)
        html = re.sub(r"(window\.__APP_BUILD_VERSION__\s*=\s*')[^']+(';)", rf"\g<1>{new_ver}\2", html)
        html = re.sub(r'(\./(?:css|js)/[^"\'\s?]+\.(?:css|js)\?v=)[^"\'\s]+', rf"\g<1>{new_ver}", html)
        index_fp.write_text(html, encoding="utf-8", newline="\n")

    data_fp = project_root / "data" / "default_data.json"
    data_bytes = data_fp.read_bytes() if data_fp.is_file() else b""
    data_hash = hashlib.sha256(data_bytes).hexdigest()[:12]

    code_hasher = hashlib.sha256()
    for r, _, fs in os.walk(project_root):
        for fn in sorted(fs):
            if fn.endswith((".html", ".css", ".js")):
                fp = Path(r) / fn
                rel = fp.relative_to(project_root).as_posix()
                code_hasher.update(rel.encode("utf-8"))
                code_hasher.update(fp.read_bytes())
    code_hash = code_hasher.hexdigest()[:12]
    content_hash = hashlib.sha256(f"{data_hash}:{code_hash}".encode("utf-8")).hexdigest()[:12]

    ver_obj = {
        "version": new_ver,
        "dataHash": data_hash,
        "codeHash": code_hash,
        "contentHash": content_hash,
        "updatedAt": now_jst.isoformat(timespec="seconds"),
    }
    ver_fp = project_root / "data" / "version.json"
    ver_fp.parent.mkdir(parents=True, exist_ok=True)
    ver_fp.write_text(json.dumps(ver_obj, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    return ver_obj

def main() -> int:
    parser = argparse.ArgumentParser(description="X（旧Twitter）投稿のサムネイル画像と投稿時刻（JST）を自動取得・反映します。")
    parser.add_argument("--force", action="store_true", help="既に設定済みのサムネイル画像・投稿時刻もすべて再取得して上書きします")
    parser.add_argument("--force-time", action="store_true", help="サムネイル画像は維持したまま、投稿時刻のみ全件再取得して上書きします")
    parser.add_argument("--sync-date", action="store_true", help="Xの投稿日(JST)と登録日が異なる場合、year/month/day も投稿日に更新します")
    parser.add_argument("--dry-run", action="store_true", help="ファイルを書き込まず対象と取得結果のみ確認します")
    parser.add_argument("--shorts-only", action="store_true", help="shortVideos のみを対象にします")
    parser.add_argument("--verbose", action="store_true", help="各取得段階の詳細診断を表示します")
    args = parser.parse_args()

    project_root = Path(__file__).resolve().parent.parent
    data_path = project_root / "data" / "default_data.json"
    ytdlp_cmd = find_ytdlp_command(project_root)

    print("==================================================================")
    print("  Yukimi Report - X（旧Twitter）サムネイル＆投稿時刻 自動取得 v170")
    print("==================================================================")
    print(f"  通信エンジン : {'Windows標準 curl.exe + urllib' if CURL_BIN else 'Python urllib'}"
          f" / 画像変換: {'WebP (Pillow)' if HAS_PILLOW else '元形式 (.jpg/.png)'}"
          f" / yt-dlp: {'検出済' if ytdlp_cmd else '未検出(不要)'}")

    if not data_path.is_file():
        print(f"\n[エラー] データファイルが見つかりません: {data_path}")
        return 1

    try:
        data = json.loads(data_path.read_text(encoding="utf-8"))
    except Exception as e:
        print(f"\n[エラー] default_data.json の読み込みに失敗しました: {e}")
        return 1

    # (col_key, thumb_field, prefix, label_ja, supports_post_time)
    collections = [("shortVideos", "thumbUrl", "sv", "Short動画", True)]
    if not args.shorts_only:
        collections.extend([
            ("fullVideos", "thumbUrl", "fv", "Full動画", True),
            ("youtubeVideos", "thumbUrl", "yt", "Youtubeタブ動画", True),
            ("records", "thumb", "rec", "Record", True),
            ("notices", "thumb", "ntc", "メンテ・備考", True),
            ("events", "thumb", "ev", "イベント", False),
            ("streams", "thumb", "st", "配信", False),
        ])

    targets = []
    already_complete_cnt = 0

    for col_key, thumb_field, prefix, label_ja, supports_time in collections:
        arr = data.get(col_key)
        if not isinstance(arr, list):
            continue
        for idx, item in enumerate(arr):
            if not isinstance(item, dict):
                continue
            raw_url = str(item.get("url") or "").strip()
            screen_name, tweet_id = parse_x_post_url(raw_url)
            if not tweet_id:
                continue

            cur_thumb = str(item.get(thumb_field) or "").strip()
            has_thumb = is_local_thumb_present(project_root, cur_thumb)
            existing_hhmm = extract_existing_hhmm(item) if supports_time else "N/A"
            manual_no_time = bool(item.get("manualNoTime"))

            need_thumb = args.force or (not has_thumb)
            need_time = supports_time and (
                args.force or args.force_time or (not existing_hhmm and not manual_no_time)
            )

            if not need_thumb and not need_time:
                already_complete_cnt += 1
                continue

            targets.append((
                col_key, thumb_field, prefix, label_ja, idx, item,
                screen_name, tweet_id, need_thumb, need_time
            ))

    if not targets:
        print(f"\n[完了] 新規取得が必要なX投稿はありません（サムネ・投稿時刻とも設定済: {already_complete_cnt}件）。")
        if already_complete_cnt > 0:
            print("       ※再取得したい場合は --force または --force-time を付けて実行してください。")
        return 0

    need_thumb_total = sum(1 for t in targets if t[8])
    need_time_total = sum(1 for t in targets if t[9])
    print(f"\n対象件数: {len(targets)}件（画像未取得: {need_thumb_total}件 / 投稿時刻未設定: {need_time_total}件 / 完了スキップ: {already_complete_cnt}件）\n")

    saved_thumb_cnt = 0
    saved_time_cnt = 0
    failed_items = []

    for seq_no, (col_key, thumb_field, prefix, label_ja, idx, item, screen_name, tweet_id, need_thumb, need_time) in enumerate(targets, 1):
        title = str(item.get("title") or "(無題)").replace("\n", " ").strip()
        date_str = str(item.get("dateStr") or "").strip()
        disp_user = f"@{screen_name} / " if screen_name else ""
        mode_tag = "画像＋時刻" if (need_thumb and need_time) else ("画像のみ" if need_thumb else "投稿時刻のみ")
        print(f"[{seq_no}/{len(targets)}] ({label_ja} · {mode_tag}) {date_str} {title}")
        print(f"    X Post: {disp_user}ID={tweet_id}")

        remote_thumb_url, dt_jst, thumb_src, time_src, diags = resolve_x_post_metadata(
            screen_name, tweet_id, ytdlp_cmd, need_thumb=need_thumb, verbose=args.verbose
        )

        # 1) 投稿時刻の反映
        applied_hhmm = ""
        if need_time:
            if dt_jst is not None:
                if args.dry_run:
                    applied_hhmm = dt_jst.strftime("%H:%M")
                    saved_time_cnt += 1
                else:
                    applied_hhmm = apply_jst_time_to_item(item, col_key, dt_jst, sync_date=args.sync_date)
                    saved_time_cnt += 1
            else:
                print("    -> [警告] 投稿時刻を特定できませんでした")

        # 2) サムネイル画像の保存（必要な場合のみ）
        if need_thumb:
            if not remote_thumb_url:
                diag_summary = " / ".join(d for d in diags if d)
                time_note = f"（※投稿時刻 {applied_hhmm} は反映済）" if applied_hhmm else ""
                print(f"    -> [画像失敗] サムネイルURLを取得できませんでした ({diag_summary}) {time_note}")
                post_link = f"https://x.com/{screen_name or 'i'}/status/{tweet_id}"
                failed_items.append((date_str, title, post_link, diag_summary))
            elif args.dry_run:
                t_msg = f" / 投稿時刻: {applied_hhmm} ({time_src})" if applied_hhmm else ""
                print(f"    -> [確認OK / {thumb_src}] {remote_thumb_url}{t_msg}")
                saved_thumb_cnt += 1
            else:
                try:
                    raw_img = download_image_bytes(remote_thumb_url)
                    out_bytes, ext = convert_or_prepare_image(raw_img)

                    year_str = sanitize_token(item.get("year") or str(date_str)[:4], "unknown")
                    sk_raw = str(item.get("sortKey") or "").strip()[:8] or sanitize_token(date_str.split(" ")[0].replace("/", ""), "nodate")
                    sk_str = sanitize_token(sk_raw, "nodate")
                    uid_str = sanitize_token(item.get("_uid") or f"{prefix}_{tweet_id}", f"{prefix}_{idx}")

                    rel_dir = Path("images") / "thumbs" / year_str
                    abs_dir = project_root / rel_dir
                    abs_dir.mkdir(parents=True, exist_ok=True)

                    base_stem = f"{sk_str}_{uid_str}"
                    for old_ext in ("webp", "jpg", "jpeg", "png"):
                        old_fp = abs_dir / f"{base_stem}.{old_ext}"
                        if old_fp.is_file() and old_ext != ext:
                            try:
                                old_fp.unlink()
                            except OSError:
                                pass

                    out_rel = f"images/thumbs/{year_str}/{base_stem}.{ext}"
                    out_abs = project_root / out_rel
                    out_abs.write_bytes(out_bytes)

                    item[thumb_field] = f"./{out_rel}"
                    kb = max(1, round(len(out_bytes) / 1024))
                    t_msg = f" / 投稿時刻: {applied_hhmm} ({time_src})" if applied_hhmm else ""
                    print(f"    -> [保存完了 / {thumb_src}] ./{out_rel} ({kb} KB){t_msg}")
                    saved_thumb_cnt += 1
                except Exception as e:
                    t_msg = f"（※投稿時刻 {applied_hhmm} は反映済）" if applied_hhmm else ""
                    print(f"    -> [画像失敗] 画像ダウンロードエラー: {e} {t_msg}")
                    post_link = f"https://x.com/{screen_name or 'i'}/status/{tweet_id}"
                    failed_items.append((date_str, title, post_link, str(e)))
        else:
            if applied_hhmm:
                new_ds = item.get("dateStr") if not args.dry_run else f"{date_str.split(' ')[0]} {applied_hhmm}"
                print(f"    -> [時刻反映 / {time_src}] {new_ds} （サムネイル設定済のため画像スキップ）")

        if seq_no < len(targets):
            time.sleep(0.22)

    if not args.dry_run and (saved_thumb_cnt > 0 or saved_time_cnt > 0):
        tmp_json_path = data_path.with_suffix(".json.tmp")
        json_text = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
        tmp_json_path.write_text(json_text, encoding="utf-8")
        tmp_json_path.replace(data_path)

        ver_info = stamp_project_version(project_root)
        print("\n------------------------------------------------------------------")
        print(f"  更新保存完了: 画像 {saved_thumb_cnt}件 ／ 投稿時刻 {saved_time_cnt}件 を反映しました！")
        print(f"  Build Version: {ver_info.get('version')} (dataHash={ver_info.get('dataHash')})")
        print("  ※ 公開サイトへ反映する場合は「更新して公開.bat」を実行してください。")
        print("------------------------------------------------------------------")
    elif args.dry_run:
        print(f"\n[Dry Run完了] 画像取得可能: {saved_thumb_cnt}件 / 投稿時刻取得可能: {saved_time_cnt}件")
    else:
        print("\n[終了] 新しく更新された項目はありませんでした。")

    if failed_items:
        print(f"\n[画像未取得リスト ({len(failed_items)}件)] ※削除済み・非公開ポスト以外は編集画面で Ctrl+V 貼付も可能です:")
        for d_s, t_s, u_s, r_s in failed_items:
            print(f"  - {d_s} {t_s} ({u_s}) [{r_s}]")

    return 0

if __name__ == "__main__":
    sys.exit(main())
