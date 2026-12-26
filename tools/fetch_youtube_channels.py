#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
雪見サブ (@yukimi_sub) / モノパレ (UCqKNjHiBE4TBmZzn07XmzBQ) / モノパレサブ (@ものぱれのさぶ) の
全投稿動画・Short・Teaser を一括取得し、data/default_data.json の youtubeVideos に同期するスクリプト。

・外部パッケージ不要（Python標準ライブラリのみで動作）
・APIキー不要：
  1) チャンネル公式システム再生リスト (UU=全投稿 / UUSH=Short / UULV=配信・1ページ100件)
  2) チャンネルの再生リスト一覧 (/playlists) ＆ ホームセクション (/featured) から
     「主要な分類」（実写動画・ライブ映像・Teaser・Short・配信・オリジナル・歌ってみた）を自動抽出
     ※アルバム単位・グッズ単位などの細かい再生リストはスキップ
  3) 「オリジナル」「歌ってみた」は別途「動画」タブで管理しているため自動的に除外フラグ(isExcluded=True)を設定
  4)Youtubeタブの表示区分は [ 動画 / Teaser / Short ] の3区分＋主要分類ラベルで保存
・既存の手動除外設定 (manualExclude)、手動分類 (manualCategory)、メモ、コラボ、外部出演登録はすべて保持されます。
"""

import argparse
import concurrent.futures
import datetime
import glob
import html as html_lib
import http.cookiejar
import json
import os
import random
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET

if hasattr(sys.stdout, 'reconfigure'):
    try:
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    except Exception:
        pass

JST = datetime.timezone(datetime.timedelta(hours=9))

PRESET_CHANNELS = [
    {
        'key': '雪見サブ',
        'base_url': 'https://www.youtube.com/@yukimi_sub',
        'channel_id': '',
        'handle': 'yukimi_sub',
    },
    {
        'key': 'モノパレ',
        'base_url': 'https://www.youtube.com/channel/UCqKNjHiBE4TBmZzn07XmzBQ',
        'channel_id': 'UCqKNjHiBE4TBmZzn07XmzBQ',
        'handle': '',
    },
    {
        'key': 'モノパレサブ',
        'base_url': 'https://www.youtube.com/@%E3%82%82%E3%81%AE%E3%81%B1%E3%82%8C%E3%81%AE%E3%81%95%E3%81%B6',
        'channel_id': '',
        'handle': 'ものぱれのさぶ',
    },
]

TAB_SPECS = [
    ('videos', '動画'),
    ('shorts', 'Short'),
    ('streams', '配信'),
]

USER_AGENT = (
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) '
    'AppleWebKit/537.36 (KHTML, like Gecko) '
    'Chrome/131.0.0.0 Safari/537.36'
)

DEFAULT_CLIENT_VERSION = '2.20260214.01.00'

YT_ID_RE = re.compile(
    r'(?:youtube\.com/(?:watch\?(?:.*&)?v=|shorts/|embed/|live/)|youtu\.be/)([A-Za-z0-9_-]{11})',
    re.I,
)
VALID_VID_RE = re.compile(r'^[A-Za-z0-9_-]{11}$')
VALID_PL_ID_RE = re.compile(r'^PL[A-Za-z0-9_-]{10,}$')

CHANNEL_ID_PATTERNS = [
    re.compile(r'"externalId"\s*:\s*"(UC[A-Za-z0-9_-]{22})"'),
    re.compile(r'channel_id=(UC[A-Za-z0-9_-]{22})'),
    re.compile(r'<meta\s+itemprop="identifier"\s+content="(UC[A-Za-z0-9_-]{22})"', re.I),
    re.compile(r'<link\s+rel="canonical"\s+href="https://www\.youtube\.com/channel/(UC[A-Za-z0-9_-]{22})"', re.I),
    re.compile(r'"browseId"\s*:\s*"(UC[A-Za-z0-9_-]{22})"'),
]

YT_ISO_PATTERNS = [
    re.compile(r'"startTimestamp"\s*:\s*"(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}[^"]+)"'),
    re.compile(r'"publishDate"\s*:\s*"(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}[^"]+)"'),
    re.compile(r'"uploadDate"\s*:\s*"(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}[^"]+)"'),
    re.compile(r'itemprop="(?:datePublished|uploadDate)"\s+content="(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}[^"]+)"', re.I),
]

YT_DATE_ONLY_PATTERNS = [
    re.compile(r'"publishDate"\s*:\s*"(\d{4}-\d{2}-\d{2})"'),
    re.compile(r'"uploadDate"\s*:\s*"(\d{4}-\d{2}-\d{2})"'),
    re.compile(r'itemprop="(?:datePublished|uploadDate)"\s+content="(\d{4}-\d{2}-\d{2})"', re.I),
]

# タイトルからの補助分類パターン（JS側 config.js と完全同一基準）
TEASER_TITLE_RE = re.compile(
    r'(?:\bteaser\b|ティザー|ティーザー|\bxfd\b|クロスフェード|cross\s*fade'
    r'|\btrailer\b|トレーラー|トレイラー|全曲試聴|試聴動画|視聴動画'
    r'|告知pv|告知映像|情報解禁|(?:tv|15秒|30秒|アルバム|シングル)cm|cm映像|spot映像)',
    re.I,
)
VARIETY_STRONG_RE = re.compile(
    r'(?:【[^】]*(?:実写|企画|ドッキリ|検証|罰ゲーム|密着|裏側|メイキング|オフショット|vlog|質問|雑談|料理|旅行|ゲーム)[^】]*】'
    r'|実写動画|実写企画|オフショット|メイキング|\bvlog\b|ルーティン|カバンの中身|抜き打ち|選手権|王決定戦'
    r'|目隠しして|歌ってみた結果|やってみた結果|踊ってみたら|歌ってみたら|大事故|質問コーナー|ドッキリ|罰ゲーム|耐久|縛り)',
    re.I,
)
NON_SONG_TOPIC_RE = re.compile(
    r'(?:重大発表|お知らせ|告知|発表|報告|謝罪|挨拶|自己紹介|質問|雑談|企画|実写|旅行|沖縄|北海道|温泉|料理'
    r'|食べてみた|作ってみた|やってみた|行ってみた|買ってみた|開封|紹介|ルーティン|密着|裏側|メイキング|オフショット'
    r'|ドッキリ|検証|選手権|決定戦|ゲーム|実況|切り抜き|まとめ|傑作選|名場面|総集編|毎日|ヘアセット|メイク'
    r'|歌枠|生放送|生配信|ラジオ|カラオケ|同時視聴|解説)',
    re.I,
)
LIVE_ACTION_TITLE_RE = re.compile(
    r'(?:【[^】]*実写[^】]*】|実写動画|実写企画|オフショット|メイキング|\bvlog\b)',
    re.I,
)
LIVE_MOVIE_TITLE_RE = re.compile(
    r'(?:【[^】]*(?:live|ライブ)\s*(?:映像|movie|video|ver\.?|version)?[^】]*】'
    r'|(?:live|ライブ)映像|\blive\s*(?:movie|video|ver\.?|version)\b'
    r'|[（(\[@＠]\s*(?:zepp|中野サンプラザ|豊洲pit|幕張|武道館|hall|ホール|tour|ワンマン|oneman|live\s*20\d{2})[^）)\]]*[）)\]]?)',
    re.I,
)
COVER_SONG_TITLE_RE = re.compile(
    r'(?:歌ってみた|歌わせていただき|歌わせて頂いた'
    r'|(?:\b|[【(\[／/\-－\s])cover(?:\s*ver\.?|\s*by)?(?:\b|[】)\]\s.・!！/／])'
    r'|covered\s+by|【\s*カバー\s*】|カバー曲|【\s*合唱\s*】'
    r'|『[^』]+』\s*踊ってみた|「[^」]+」\s*踊ってみた|踊ってみた\s*[／/])',
    re.I,
)
ORIG_MV_TITLE_RE = re.compile(
    r'(?:【\s*mv\s*】|\[mv\]|\(mv\)|\bmusic\s*video\b|\bofficial\s*mv\b|\bofficial\s*video\b'
    r'|【\s*オリジナル(?:曲|楽曲)?\s*】|\[オリジナル(?:曲|楽曲)?\]|\boriginal\s*song\b)',
    re.I,
)
SLASH_UTAITE_SONG_RE = re.compile(
    r'[／/]\s*(?:mono\s*palette\.?|モノパレ|ものぱれ|(?:雪見|あげいん|Rim|3部|３部)(?:\s*[×x✕&＆・,、]\s*(?:雪見|あげいん|Rim|3部|３部|[A-Za-z0-9\u3040-\u30ff\u4e00-\u9faf]+))*)\s*(?:[（(\[【][^）)\]】]*[）)\]】])?\s*$',
    re.I,
)
STREAM_TITLE_RE = re.compile(
    r'(?:生放送|生配信|配信アーカイブ|記念配信|突破配信|公式ラジオ|カウントダウン配信|歌枠|作業枠|雑談配信|同時視聴配信|【[^】]*(?:配信|生放送|ラジオ)[^】]*】)',
    re.I,
)

def make_uid(prefix='yt'):
    ts = int(time.time() * 1000)
    rnd = ''.join(random.choices('abcdefghijklmnopqrstuvwxyz0123456789', k=5))
    return f'{prefix}_{ts:x}_{rnd}'

def clean_title_str(raw: str) -> str:
    if not raw:
        return ''
    s = html_lib.unescape(str(raw))
    return re.sub(r'[\r\n]+', ' ', s).strip()

def extract_yt_id(url: str) -> str:
    m = YT_ID_RE.search(str(url or ''))
    return m.group(1) if m else ''

def classify_playlist_to_major(pl_title: str) -> str:
    """
    チャンネルの再生リスト名・ホームセクション名を「主要な分類」にマッピングする。
    アルバム単位・グッズ単位などの細かいリストは '' (対象外) を返す。
    """
    s = clean_title_str(pl_title)
    if not s:
        return ''
    if re.match(r'^(アップロード動画|人気の動画|最新の動画|uploads?|popular\s*videos?|再生リスト|playlists?|メンバー限定|members?\s*only|ショート|shorts?)$', s, re.I):
        if re.match(r'^(ショート|shorts?)$', s, re.I):
            return 'Short'
        return ''

    if re.search(r'teaser|ティザー|ティーザー|xfd|クロスフェード|cross\s*fade|trailer|トレーラー|トレイラー|試聴|視聴動画|告知|spot|cm\b|pv集', s, re.I):
        return 'Teaser'
    if re.search(r'shorts?|ショート', s, re.I):
        return 'Short'
    if re.search(r'実写|バラエティ|企画|オフショット|メイキング|making|vlog|日常|旅行|料理|ゲーム実況', s, re.I):
        return '実写動画'
    if re.search(r'歌ってみた|cover|カバー|合唱|歌コレ', s, re.I):
        return '歌ってみた'
    if re.search(r'live\s*(?:映像|movie|video|digest)|ライブ映像|ワンマン.*映像|ライブ動画', s, re.I):
        return 'ライブ映像'
    if re.search(r'オリジナル|original|music\s*video|\bmv\b|楽曲', s, re.I):
        return 'オリジナル'
    if re.search(r'生放送|生配信|配信アーカイブ|アーカイブ|ラジオ|radio|トーク', s, re.I):
        return '配信'
    return ''

def resolve_video_classification(
    title: str,
    url: str,
    raw_tab_kind: str,
    pl_cats: set,
    other_tab_cat: str = '',
):
    """
    再生リスト主要分類 ＋ タブ由来情報 ＋ タイトル規則から (kind, category, auto_exclude) を決定する。
    歌ってみた・オリジナルMV・ライブ映像・生配信・他タブ登録済み動画は auto_exclude=True とする。
    """
    u_low = str(url or '').lower()
    t = clean_title_str(title)
    cats = set(pl_cats or ())

    # 0. Full / Short / 配信 / イベント側に登録済みの同一動画は二重表示防止のため優先除外
    if other_tab_cat:
        dup_kind = 'Short' if ('/shorts/' in u_low or raw_tab_kind in ('Short', 'Shorts')) else '動画'
        return dup_kind, other_tab_cat, True

    # 1. Short
    if raw_tab_kind in ('Short', 'Shorts') or '/shorts/' in u_low or 'Short' in cats or re.search(r'#shorts?\b', t, re.I):
        return 'Short', 'Short', False

    # 2. Teaser
    if 'Teaser' in cats or TEASER_TITLE_RE.search(t):
        return 'Teaser', 'Teaser', False

    is_strong_variety = bool(VARIETY_STRONG_RE.search(t))

    # 3. 明らかなバラエティ・実写企画でない限り、MV・歌ってみた・ライブ映像・生配信を優先判定して自動除外
    if not is_strong_variety:
        if ORIG_MV_TITLE_RE.search(t):
            return '動画', 'オリジナル', True
        if COVER_SONG_TITLE_RE.search(t):
            return '動画', '歌ってみた', True
        if LIVE_MOVIE_TITLE_RE.search(t) or 'ライブ映像' in cats:
            return '動画', 'ライブ映像', True
        if STREAM_TITLE_RE.search(t) or '配信' in cats or raw_tab_kind == '配信':
            return '動画', '配信', True
        if '歌ってみた' in cats:
            return '動画', '歌ってみた', True
        if 'オリジナル' in cats:
            return '動画', 'オリジナル', True
        if not NON_SONG_TOPIC_RE.search(t) and SLASH_UTAITE_SONG_RE.search(t):
            return '動画', '歌ってみた', True

    # 4. 実写動画・通常企画動画
    if is_strong_variety or '実写動画' in cats or LIVE_ACTION_TITLE_RE.search(t):
        return '動画', '実写動画', False

    return '動画', '', False

def parse_iso_to_jst(iso_str: str):
    s = str(iso_str or '').strip()
    if not s:
        return None
    if re.match(r'^\d{4}-\d{2}-\d{2}$', s):
        y, mo, da = map(int, s.split('-'))
        return datetime.datetime(y, mo, da, 0, 0, tzinfo=JST), False
    if s.endswith('Z'):
        s = s[:-1] + '+00:00'
    try:
        dt = datetime.datetime.fromisoformat(s)
    except ValueError:
        m = re.match(r'^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})(?:\.\d+)?([+-]\d{2}:?\d{2})?$', s)
        if not m:
            return None
        base, tz = m.group(1), m.group(2) or '+00:00'
        if len(tz) == 5 and ':' not in tz:
            tz = tz[:3] + ':' + tz[3:]
        try:
            dt = datetime.datetime.fromisoformat(base + tz)
        except ValueError:
            return None
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=datetime.timezone.utc)
    return dt.astimezone(JST), True

def extract_balanced_json_object(text: str, marker: str):
    idx = text.find(marker)
    if idx < 0:
        return None
    brace_start = text.find('{', idx + len(marker))
    if brace_start < 0:
        return None
    depth = 0
    in_str = False
    esc = False
    for pos in range(brace_start, len(text)):
        ch = text[pos]
        if in_str:
            if esc:
                esc = False
            elif ch == '\\':
                esc = True
            elif ch == '"':
                in_str = False
            continue
        if ch == '"':
            in_str = True
        elif ch == '{':
            depth += 1
        elif ch == '}':
            depth -= 1
            if depth == 0:
                try:
                    return json.loads(text[brace_start:pos + 1])
                except Exception:
                    return None
    return None

class YouTubeWebSession:
    """Cookie維持＋InnerTube必須ヘッダー付きの軽量HTTPセッション"""

    def __init__(self):
        self.cj = http.cookiejar.CookieJar()
        self._seed_consent_cookies()
        self.opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(self.cj))
        self.innertube_key = ''
        self.client_version = DEFAULT_CLIENT_VERSION
        self.client_name_id = '1'
        self.visitor_data = ''
        self.innertube_ctx = self._build_fallback_context()

    def _seed_consent_cookies(self):
        for name, val in (
            ('CONSENT', 'YES+cb.20210328-17-p0.en+FX+999'),
            ('SOCS', 'CAESEwgDEgk0ODE3Nzk3MjQaAmVuIAEaBgiA_LyaBg'),
            ('PREF', 'hl=ja&gl=JP'),
        ):
            ck = http.cookiejar.Cookie(
                version=0, name=name, value=val, port=None, port_specified=False,
                domain='.youtube.com', domain_specified=True, domain_initial_dot=True,
                path='/', path_specified=True, secure=True, expires=None, discard=True,
                comment=None, comment_url=None, rest={}, rfc2109=False,
            )
            self.cj.set_cookie(ck)

    def _build_fallback_context(self) -> dict:
        client = {
            'hl': 'ja',
            'gl': 'JP',
            'clientName': 'WEB',
            'clientVersion': self.client_version or DEFAULT_CLIENT_VERSION,
        }
        if self.visitor_data:
            client['visitorData'] = self.visitor_data
        return {'client': client}

    def update_ytcfg_from_html(self, html_text: str):
        if not html_text:
            return
        km = re.search(r'"INNERTUBE_API_KEY"\s*:\s*"([^"]+)"', html_text)
        if km:
            self.innertube_key = km.group(1)

        cvm = (
            re.search(r'"INNERTUBE_CLIENT_VERSION"\s*:\s*"([^"]+)"', html_text)
            or re.search(r'"INNERTUBE_CONTEXT_CLIENT_VERSION"\s*:\s*"([^"]+)"', html_text)
        )
        if cvm:
            self.client_version = cvm.group(1)

        cnm = re.search(r'"INNERTUBE_CONTEXT_CLIENT_NAME"\s*:\s*(\d+)', html_text)
        if cnm:
            self.client_name_id = cnm.group(1)

        vdm = re.search(r'"VISITOR_DATA"\s*:\s*"([^"]+)"', html_text)
        if vdm:
            self.visitor_data = vdm.group(1)

        ctx = extract_balanced_json_object(html_text, '"INNERTUBE_CONTEXT":')
        if isinstance(ctx, dict) and isinstance(ctx.get('client'), dict):
            ctx['client']['hl'] = 'ja'
            ctx['client']['gl'] = 'JP'
            if self.visitor_data and not ctx['client'].get('visitorData'):
                ctx['client']['visitorData'] = self.visitor_data
            if ctx['client'].get('clientVersion'):
                self.client_version = str(ctx['client']['clientVersion'])
            self.innertube_ctx = ctx
        else:
            self.innertube_ctx = self._build_fallback_context()

    def get_text(self, url: str, timeout: float = 16.0, retries: int = 2) -> str:
        hdrs = {
            'User-Agent': USER_AGENT,
            'Accept-Language': 'ja-JP,ja;q=0.9,en-US;q=0.8,en;q=0.7',
        }
        last_err = None
        for attempt in range(retries + 1):
            try:
                req = urllib.request.Request(url, headers=hdrs)
                with self.opener.open(req, timeout=timeout) as resp:
                    return resp.read().decode('utf-8', errors='replace')
            except Exception as e:
                last_err = e
                if attempt < retries:
                    time.sleep(0.5 * (attempt + 1))
        raise last_err

    def post_innertube(self, endpoint: str, payload: dict, referer: str = 'https://www.youtube.com/', timeout: float = 16.0, retries: int = 3) -> dict:
        qs = 'prettyPrint=false'
        if self.innertube_key:
            qs = f'key={urllib.parse.quote(self.innertube_key)}&prettyPrint=false'
        url = f'https://www.youtube.com/youtubei/v1/{endpoint}?{qs}'

        full_payload = {
            'context': self.innertube_ctx or self._build_fallback_context(),
            **payload,
        }
        body = json.dumps(full_payload).encode('utf-8')
        hdrs = {
            'User-Agent': USER_AGENT,
            'Accept-Language': 'ja-JP,ja;q=0.9,en-US;q=0.8,en;q=0.7',
            'Content-Type': 'application/json',
            'Origin': 'https://www.youtube.com',
            'Referer': referer,
            'X-Youtube-Client-Name': str(self.client_name_id or '1'),
            'X-Youtube-Client-Version': str(self.client_version or DEFAULT_CLIENT_VERSION),
        }
        if self.visitor_data:
            hdrs['X-Goog-Visitor-Id'] = self.visitor_data

        last_err = None
        for attempt in range(retries + 1):
            try:
                req = urllib.request.Request(url, data=body, headers=hdrs, method='POST')
                with self.opener.open(req, timeout=timeout) as resp:
                    raw = resp.read().decode('utf-8', errors='replace')
                    return json.loads(raw)
            except Exception as e:
                last_err = e
                if attempt < retries:
                    time.sleep(0.6 * (attempt + 1))
        raise last_err

def extract_text_from_runs(obj) -> str:
    if isinstance(obj, str):
        return clean_title_str(obj)
    if not isinstance(obj, dict):
        return ''
    if isinstance(obj.get('simpleText'), str):
        return clean_title_str(obj['simpleText'])
    if isinstance(obj.get('content'), str):
        return clean_title_str(obj['content'])
    runs = obj.get('runs')
    if isinstance(runs, list):
        return clean_title_str(''.join(str(r.get('text') or '') for r in runs if isinstance(r, dict)))
    return ''

def find_video_id_in_arbitrary_command(sub) -> str:
    if isinstance(sub, dict):
        for ep_key in ('reelWatchEndpoint', 'watchEndpoint'):
            ep = sub.get(ep_key)
            if isinstance(ep, dict):
                vid = str(ep.get('videoId') or '').strip()
                if VALID_VID_RE.match(vid):
                    return vid
        for v in sub.values():
            if isinstance(v, (dict, list)):
                hit = find_video_id_in_arbitrary_command(v)
                if hit:
                    return hit
    elif isinstance(sub, list):
        for it in sub:
            if isinstance(it, (dict, list)):
                hit = find_video_id_in_arbitrary_command(it)
                if hit:
                    return hit
    return ''

def find_playlist_id_in_arbitrary_node(sub) -> str:
    if isinstance(sub, dict):
        for k in ('playlistId', 'contentId', 'browseId'):
            raw = str(sub.get(k) or '').strip()
            if raw.startswith('VL'):
                raw = raw[2:]
            if VALID_PL_ID_RE.match(raw):
                return raw
        for v in sub.values():
            if isinstance(v, (dict, list)):
                hit = find_playlist_id_in_arbitrary_node(v)
                if hit:
                    return hit
    elif isinstance(sub, list):
        for it in sub:
            if isinstance(it, (dict, list)):
                hit = find_playlist_id_in_arbitrary_node(it)
                if hit:
                    return hit
    return ''

def collect_continuation_tokens_in_subtree(sub, out_tokens: list):
    if isinstance(sub, dict):
        cc = sub.get('continuationCommand')
        if isinstance(cc, dict):
            tok = str(cc.get('token') or '').strip()
            if tok and tok not in out_tokens:
                out_tokens.append(tok)

        for legacy_key in ('nextContinuationData', 'reloadContinuationData'):
            nd = sub.get(legacy_key)
            if isinstance(nd, dict):
                tok = str(nd.get('continuation') or '').strip()
                if tok and tok not in out_tokens:
                    out_tokens.append(tok)

        for v in sub.values():
            if isinstance(v, (dict, list)):
                collect_continuation_tokens_in_subtree(v, out_tokens)
    elif isinstance(sub, list):
        for it in sub:
            if isinstance(it, (dict, list)):
                collect_continuation_tokens_in_subtree(it, out_tokens)

def detect_overlay_kind(vr: dict, fallback_kind: str) -> str:
    overlays = vr.get('thumbnailOverlays')
    if isinstance(overlays, list):
        for ov in overlays:
            if not isinstance(ov, dict):
                continue
            ts = ov.get('thumbnailOverlayTimeStatusRenderer')
            if isinstance(ts, dict):
                st = str(ts.get('style') or '').upper()
                if st == 'SHORTS':
                    return 'Short'
    nav = vr.get('navigationEndpoint') or {}
    cmd_meta = (nav.get('commandMetadata') or {}).get('webCommandMetadata') or {}
    web_url = str(cmd_meta.get('url') or '').lower()
    if '/shorts/' in web_url:
        return 'Short'
    return fallback_kind

def upsert_discovered_video(out_videos: dict, vid: str, title: str, kind: str):
    if not VALID_VID_RE.match(vid):
        return
    norm_k = 'Short' if kind in ('Short', 'Shorts') else kind
    if vid in out_videos:
        if norm_k in ('Short', '配信') and out_videos[vid].get('kind') == '動画':
            out_videos[vid]['kind'] = norm_k
        if title and not out_videos[vid].get('title'):
            out_videos[vid]['title'] = title
    else:
        out_videos[vid] = {
            'videoId': vid,
            'title': title,
            'kind': norm_k,
        }

def collect_videos_and_continuations(node, out_videos: dict, out_tokens: list, default_kind: str):
    if isinstance(node, dict):
        for vr_key in ('videoRenderer', 'gridVideoRenderer', 'playlistVideoRenderer', 'compactVideoRenderer'):
            vr = node.get(vr_key)
            if isinstance(vr, dict) and vr.get('videoId'):
                vid = str(vr['videoId']).strip()
                title = extract_text_from_runs(vr.get('title') or vr.get('headline'))
                v_kind = detect_overlay_kind(vr, default_kind)
                upsert_discovered_video(out_videos, vid, title, v_kind)

        rir = node.get('reelItemRenderer')
        if isinstance(rir, dict) and rir.get('videoId'):
            vid = str(rir['videoId']).strip()
            title = extract_text_from_runs(rir.get('headline'))
            upsert_discovered_video(out_videos, vid, title, 'Short')

        slm = node.get('shortsLockupViewModel')
        if isinstance(slm, dict):
            vid = find_video_id_in_arbitrary_command(slm.get('onTap')) or find_video_id_in_arbitrary_command(slm)
            if not vid:
                ent_id = str(slm.get('entityId') or '').strip()
                em = re.search(r'(?:shorts-[a-z-]+-)([A-Za-z0-9_-]{11})$', ent_id)
                if em:
                    vid = em.group(1)
            overlay = slm.get('overlayMetadata') or {}
            title = extract_text_from_runs(overlay.get('primaryText'))
            if not title and isinstance(slm.get('accessibilityText'), str):
                acc = clean_title_str(slm['accessibilityText'])
                title = re.sub(r'[,\s]+[\d.,万億]+\s*回視聴.*$', '', acc).strip()
            if vid:
                upsert_discovered_video(out_videos, vid, title, 'Short')

        lvm = node.get('lockupViewModel')
        if isinstance(lvm, dict):
            ctype = str(lvm.get('contentType') or '').upper()
            if ctype not in ('LOCKUP_CONTENT_TYPE_PLAYLIST', 'LOCKUP_CONTENT_TYPE_ALBUM', 'LOCKUP_CONTENT_TYPE_PODCAST'):
                cid_val = str(lvm.get('contentId') or '').strip()
                if not VALID_VID_RE.match(cid_val):
                    cid_val = find_video_id_in_arbitrary_command(lvm.get('rendererContext'))
                if VALID_VID_RE.match(cid_val):
                    meta_vm = (lvm.get('metadata') or {}).get('lockupMetadataViewModel') or {}
                    title = extract_text_from_runs(meta_vm.get('title'))
                    v_kind = 'Short' if 'SHORT' in ctype else default_kind
                    upsert_discovered_video(out_videos, cid_val, title, v_kind)

        cir = node.get('continuationItemRenderer')
        if isinstance(cir, dict):
            collect_continuation_tokens_in_subtree(cir, out_tokens)

        cont_list = node.get('continuations')
        if isinstance(cont_list, list):
            collect_continuation_tokens_in_subtree(cont_list, out_tokens)

        for k, val in node.items():
            if k in ('continuationItemRenderer', 'continuations'):
                continue
            if isinstance(val, (dict, list)):
                collect_videos_and_continuations(val, out_videos, out_tokens, default_kind)
    elif isinstance(node, list):
        for item in node:
            if isinstance(item, (dict, list)):
                collect_videos_and_continuations(item, out_videos, out_tokens, default_kind)

def collect_playlists_and_continuations(node, out_playlists: dict, out_tokens: list):
    """/playlists タブ内の新旧再生リストレンダラー (PL...) と継続トークンを再帰抽出"""
    if isinstance(node, dict):
        for pl_key in ('playlistRenderer', 'gridPlaylistRenderer', 'compactPlaylistRenderer'):
            pr = node.get(pl_key)
            if isinstance(pr, dict):
                pl_id = str(pr.get('playlistId') or '').strip()
                if pl_id.startswith('VL'):
                    pl_id = pl_id[2:]
                pl_title = extract_text_from_runs(pr.get('title'))
                if VALID_PL_ID_RE.match(pl_id) and pl_title:
                    out_playlists[pl_id] = pl_title

        lvm = node.get('lockupViewModel')
        if isinstance(lvm, dict):
            ctype = str(lvm.get('contentType') or '').upper()
            raw_cid = str(lvm.get('contentId') or '').strip()
            if raw_cid.startswith('VL'):
                raw_cid = raw_cid[2:]
            if ctype == 'LOCKUP_CONTENT_TYPE_PLAYLIST' or VALID_PL_ID_RE.match(raw_cid):
                pl_id = raw_cid if VALID_PL_ID_RE.match(raw_cid) else find_playlist_id_in_arbitrary_node(lvm)
                meta_vm = (lvm.get('metadata') or {}).get('lockupMetadataViewModel') or {}
                pl_title = extract_text_from_runs(meta_vm.get('title'))
                if VALID_PL_ID_RE.match(pl_id) and pl_title:
                    out_playlists[pl_id] = pl_title

        cir = node.get('continuationItemRenderer')
        if isinstance(cir, dict):
            collect_continuation_tokens_in_subtree(cir, out_tokens)

        cont_list = node.get('continuations')
        if isinstance(cont_list, list):
            collect_continuation_tokens_in_subtree(cont_list, out_tokens)

        for k, val in node.items():
            if k in ('continuationItemRenderer', 'continuations'):
                continue
            if isinstance(val, (dict, list)):
                collect_playlists_and_continuations(val, out_playlists, out_tokens)
    elif isinstance(node, list):
        for item in node:
            if isinstance(item, (dict, list)):
                collect_playlists_and_continuations(item, out_playlists, out_tokens)

def collect_home_shelves_categories(node, out_playlists: dict, video_cats_map: dict):
    """/featured (ホーム) タブ上のセクション棚 (実写動画 / オリジナル / 歌ってみた / Teaser 等) から再生リストIDと直下動画IDを抽出"""
    if isinstance(node, dict):
        for sh_key in ('shelfRenderer', 'richShelfRenderer'):
            sh = node.get(sh_key)
            if isinstance(sh, dict):
                sh_title = extract_text_from_runs(sh.get('title'))
                if not sh_title and isinstance(sh.get('headerRenderer'), dict):
                    sh_title = extract_text_from_runs(
                        (sh['headerRenderer'].get('shelfHeaderRenderer') or {}).get('title')
                    )
                major_cat = classify_playlist_to_major(sh_title)
                if major_cat:
                    # 棚ヘッダーに紐づく PL... 再生リストIDがあれば登録
                    pl_id = (
                        find_playlist_id_in_arbitrary_node(sh.get('endpoint'))
                        or find_playlist_id_in_arbitrary_node(sh.get('title'))
                        or find_playlist_id_in_arbitrary_node(sh.get('playAllButton'))
                    )
                    if VALID_PL_ID_RE.match(pl_id) and pl_id not in out_playlists:
                        out_playlists[pl_id] = sh_title
                    # 棚の中に直接並んでいるプレビュー動画も分類マップに記録
                    shelf_vids = {}
                    dummy_toks = []
                    collect_videos_and_continuations(sh.get('content') or sh.get('contents') or {}, shelf_vids, dummy_toks, '動画')
                    for vid in shelf_vids.keys():
                        video_cats_map.setdefault(vid, set()).add(major_cat)

        for val in node.values():
            if isinstance(val, (dict, list)):
                collect_home_shelves_categories(val, out_playlists, video_cats_map)
    elif isinstance(node, list):
        for item in node:
            if isinstance(item, (dict, list)):
                collect_home_shelves_categories(item, out_playlists, video_cats_map)

def extract_initial_data_from_html(html_text: str):
    return (
        extract_balanced_json_object(html_text, 'var ytInitialData =')
        or extract_balanced_json_object(html_text, 'window["ytInitialData"] =')
        or extract_balanced_json_object(html_text, 'ytInitialData =')
    )

def extract_channel_id_from_html(html_text: str) -> str:
    if not html_text:
        return ''
    for pat in CHANNEL_ID_PATTERNS:
        m = pat.search(html_text)
        if m:
            return m.group(1)
    return ''

def find_verified_selected_tab_node(initial_data: dict, expected_slug: str):
    browse_res = (
        initial_data.get('contents', {}).get('twoColumnBrowseResultsRenderer')
        or initial_data.get('contents', {}).get('singleColumnBrowseResultsRenderer')
        or {}
    )
    tabs = browse_res.get('tabs') or []
    slug_matchers = {
        'featured': (('/featured',), ('ホーム', 'home')),
        'videos': (('/videos',), ('動画', 'videos')),
        'shorts': (('/shorts',), ('ショート', 'shorts')),
        'streams': (('/streams', '/live'), ('ライブ', 'live', '配信', 'streams')),
        'playlists': (('/playlists', '/releases'), ('再生リスト', 'playlists')),
    }
    url_tokens, title_tokens = slug_matchers.get(expected_slug, ((f'/{expected_slug}',), (expected_slug,)))

    for t in tabs:
        if not isinstance(t, dict):
            continue
        tr = t.get('tabRenderer') or t.get('expandableTabRenderer')
        if not isinstance(tr, dict) or not tr.get('selected') or not tr.get('content'):
            continue
        web_url = str(
            ((tr.get('endpoint') or {}).get('commandMetadata') or {})
            .get('webCommandMetadata', {})
            .get('url') or ''
        ).lower()
        tab_title = str(tr.get('title') or '').strip().lower()
        if any(u in web_url for u in url_tokens) or tab_title in title_tokens:
            return tr['content']
        if expected_slug == 'featured' and not any(s in web_url for s in ('/videos', '/shorts', '/streams', '/playlists', '/community')):
            return tr['content']
        return None
    return None

def paginate_continuations(session: YouTubeWebSession, pending_tokens: list, out_vids: dict, kind_label: str, referer_url: str, max_pages: int = 150):
    seen_tokens = set()
    page_guard = 0
    while pending_tokens and page_guard < max_pages:
        tok = pending_tokens.pop(0)
        if not tok or tok in seen_tokens:
            continue
        seen_tokens.add(tok)
        page_guard += 1
        try:
            resp_json = session.post_innertube('browse', {'continuation': tok}, referer=referer_url)
            collect_videos_and_continuations(resp_json, out_vids, pending_tokens, kind_label)
        except Exception as e:
            print(f"    [WARN] ページ継続取得 ({kind_label} p.{page_guard + 1}) を中断: {e}")
            break

def scrape_playlist_videos(session: YouTubeWebSession, playlist_id: str, kind_label: str) -> dict:
    pl_vids = {}
    pending_tokens = []
    pl_url = f'https://www.youtube.com/playlist?list={urllib.parse.quote(playlist_id)}&hl=ja'

    try:
        html = session.get_text(pl_url, timeout=16.0)
        session.update_ytcfg_from_html(html)
        init_data = extract_initial_data_from_html(html)
        if isinstance(init_data, dict):
            collect_videos_and_continuations(init_data, pl_vids, pending_tokens, kind_label)
    except Exception:
        pass

    if not pl_vids:
        try:
            resp_json = session.post_innertube('browse', {'browseId': f'VL{playlist_id}'}, referer=pl_url)
            collect_videos_and_continuations(resp_json, pl_vids, pending_tokens, kind_label)
        except Exception:
            pass

    if pending_tokens:
        paginate_continuations(session, pending_tokens, pl_vids, kind_label, referer_url=pl_url, max_pages=150)

    return pl_vids

def scrape_channel_major_playlist_categories(session: YouTubeWebSession, canonical_base: str) -> dict:
    """
    チャンネルの /playlists と /featured を走査し、主要な分類に該当する再生リストのみ中身を取得して
    { videoId: set(['実写動画', ...]) } を返す（アルバム単位などの細かいリストはスキップ）。
    """
    discovered_pls = {}   # pl_id -> pl_title
    video_cats_map = {}   # videoId -> set of major categories

    # A) /playlists タブから公開再生リスト一覧を収集
    pl_tab_url = f'{canonical_base}/playlists?hl=ja'
    try:
        html = session.get_text(pl_tab_url, timeout=16.0)
        session.update_ytcfg_from_html(html)
        init_data = extract_initial_data_from_html(html)
        if isinstance(init_data, dict):
            tab_node = find_verified_selected_tab_node(init_data, 'playlists')
            if tab_node is not None:
                pending_tokens = []
                collect_playlists_and_continuations(tab_node, discovered_pls, pending_tokens)
                seen_toks = set()
                guard = 0
                while pending_tokens and guard < 15:
                    tok = pending_tokens.pop(0)
                    if not tok or tok in seen_toks:
                        continue
                    seen_toks.add(tok)
                    guard += 1
                    try:
                        resp = session.post_innertube('browse', {'continuation': tok}, referer=pl_tab_url)
                        collect_playlists_and_continuations(resp, discovered_pls, pending_tokens)
                    except Exception:
                        break
    except Exception:
        pass

    # B) /featured (ホーム画面) のセクション棚からも再生リスト＆直下動画を収集
    feat_url = f'{canonical_base}/featured?hl=ja'
    try:
        f_html = session.get_text(feat_url, timeout=16.0)
        session.update_ytcfg_from_html(f_html)
        f_init = extract_initial_data_from_html(f_html)
        if isinstance(f_init, dict):
            f_node = find_verified_selected_tab_node(f_init, 'featured') or f_init
            collect_home_shelves_categories(f_node, discovered_pls, video_cats_map)
    except Exception:
        pass

    # C) 主要な分類に該当する再生リストのみ中身を取得
    for pl_id, pl_title in discovered_pls.items():
        major_cat = classify_playlist_to_major(pl_title)
        if not major_cat:
            continue
        pl_items = scrape_playlist_videos(session, pl_id, '動画')
        if pl_items:
            print(f"  -> 主要再生リスト反映: 「{pl_title}」 => [{major_cat}] ({len(pl_items)}件)")
            for vid in pl_items.keys():
                video_cats_map.setdefault(vid, set()).add(major_cat)

    return video_cats_map

def fetch_rss_timestamps(session: YouTubeWebSession, channel_id: str) -> dict:
    if not channel_id:
        return {}
    rss_map = {}
    try:
        xml_text = session.get_text(
            f'https://www.youtube.com/feeds/videos.xml?channel_id={urllib.parse.quote(channel_id)}',
            timeout=10.0,
        )
        root = ET.fromstring(xml_text.encode('utf-8'))
        ns = {
            'atom': 'http://www.w3.org/2005/Atom',
            'yt': 'http://www.youtube.com/xml/schemas/2015',
        }
        for ent in root.findall('atom:entry', ns):
            vid_el = ent.find('yt:videoId', ns)
            pub_el = ent.find('atom:published', ns)
            title_el = ent.find('atom:title', ns)
            link_el = ent.find('atom:link', ns)
            vid = vid_el.text.strip() if (vid_el is not None and vid_el.text) else ''
            pub = pub_el.text.strip() if (pub_el is not None and pub_el.text) else ''
            parsed = parse_iso_to_jst(pub)
            if not vid or not parsed:
                continue
            dt_jst, has_time = parsed
            href = link_el.attrib.get('href', '') if link_el is not None else ''
            title_txt = clean_title_str(title_el.text if (title_el is not None and title_el.text) else '')
            rss_map[vid] = {
                'dt': dt_jst,
                'has_time': has_time,
                'title': title_txt,
                'is_short': '/shorts/' in href or bool(re.search(r'#shorts?\b', title_txt, re.I)),
                'is_live': False,
                'owner_cid': channel_id,
            }
    except Exception:
        pass
    return rss_map

def fetch_single_video_meta_fast(session: YouTubeWebSession, vid: str):
    """
    1) 軽量な InnerTube /youtubei/v1/player で高速にJST投稿日時・タイトル・チャンネルIDを取得
    2) プレミア公開動画 (数分のMV・実写・Teaser) を配信と誤判定しないよう動画長も確認
    """
    player_meta = None
    try:
        resp = session.post_innertube(
            'player',
            {'videoId': vid, 'racyCheckOk': True, 'contentCheckOk': True},
            referer=f'https://www.youtube.com/watch?v={vid}',
            timeout=14.0,
            retries=2,
        )
        vd = resp.get('videoDetails') or {}
        pmf = (resp.get('microformat') or {}).get('playerMicroformatRenderer') or {}
        live_det = pmf.get('liveBroadcastDetails') or {}

        owner_cid = str(vd.get('channelId') or pmf.get('externalChannelId') or '').strip()
        title = clean_title_str(vd.get('title') or extract_text_from_runs(pmf.get('title')))
        length_sec = int(vd.get('lengthSeconds') or 0)
        # プレミア公開された短い通常動画と区別し、15分以上または生配信コンテンツのみ is_live とする
        is_live = bool(vd.get('isLiveContent')) and (length_sec == 0 or length_sec >= 900)

        for cand_iso in (
            live_det.get('startTimestamp'),
            pmf.get('publishDate'),
            pmf.get('uploadDate'),
        ):
            parsed = parse_iso_to_jst(cand_iso)
            if parsed:
                player_meta = {
                    'dt': parsed[0],
                    'has_time': parsed[1],
                    'title': title,
                    'is_live': is_live,
                    'owner_cid': owner_cid,
                }
                if parsed[1]:
                    return vid, player_meta
                break
    except Exception:
        pass

    watch_url = f'https://www.youtube.com/watch?v={urllib.parse.quote(vid)}&hl=ja'
    try:
        html = session.get_text(watch_url, timeout=15.0, retries=2)
        title_m = re.search(r'<meta\s+name="title"\s+content="([^"]+)"', html, re.I)
        raw_title = clean_title_str(title_m.group(1)) if title_m else (player_meta['title'] if player_meta else '')
        len_m = re.search(r'"lengthSeconds"\s*:\s*"(\d+)"', html)
        len_sec = int(len_m.group(1)) if len_m else 0
        is_live = (bool(re.search(r'"isLiveContent"\s*:\s*true', html)) and (len_sec == 0 or len_sec >= 900)) or (player_meta['is_live'] if player_meta else False)
        cid_m = re.search(r'"channelId"\s*:\s*"(UC[A-Za-z0-9_-]{22})"', html)
        owner_cid = cid_m.group(1) if cid_m else (player_meta['owner_cid'] if player_meta else '')

        for pat in YT_ISO_PATTERNS:
            m = pat.search(html)
            if m:
                parsed = parse_iso_to_jst(m.group(1))
                if parsed:
                    return vid, {
                        'dt': parsed[0],
                        'has_time': parsed[1],
                        'title': raw_title,
                        'is_live': is_live,
                        'owner_cid': owner_cid,
                    }

        if player_meta:
            return vid, player_meta

        for pat in YT_DATE_ONLY_PATTERNS:
            m = pat.search(html)
            if m:
                parsed = parse_iso_to_jst(m.group(1))
                if parsed:
                    return vid, {
                        'dt': parsed[0],
                        'has_time': False,
                        'title': raw_title,
                        'is_live': is_live,
                        'owner_cid': owner_cid,
                    }
    except Exception:
        pass

    return vid, player_meta

def scrape_channel_all_sources(session: YouTubeWebSession, ch_spec: dict):
    discovered = {}  # videoId -> {videoId, title, kind}
    resolved_cid = ch_spec.get('channel_id') or ''

    if not resolved_cid:
        try:
            first_html = session.get_text(f"{ch_spec['base_url'].rstrip('/')}/videos?hl=ja", timeout=16.0)
            session.update_ytcfg_from_html(first_html)
            resolved_cid = extract_channel_id_from_html(first_html)
            init_data = extract_initial_data_from_html(first_html)
            if isinstance(init_data, dict):
                tab_node = find_verified_selected_tab_node(init_data, 'videos')
                if tab_node is not None:
                    pending_tokens = []
                    collect_videos_and_continuations(tab_node, discovered, pending_tokens, '動画')
                    if pending_tokens:
                        paginate_continuations(
                            session, pending_tokens, discovered, '動画',
                            referer_url=f"{ch_spec['base_url'].rstrip('/')}/videos?hl=ja",
                        )
        except Exception as e:
            print(f"  [WARN] {ch_spec['key']} 初期ページの取得エラー: {e}")

    if resolved_cid and resolved_cid.startswith('UC') and len(resolved_cid) == 24:
        suffix = resolved_cid[2:]
        for prefix, pl_kind in (('UUSH', 'Short'), ('UULV', '配信'), ('UU', '動画')):
            pl_items = scrape_playlist_videos(session, f'{prefix}{suffix}', pl_kind)
            for vid, info in pl_items.items():
                upsert_discovered_video(discovered, vid, info.get('title', ''), info.get('kind', pl_kind))

    canonical_base = (
        f'https://www.youtube.com/channel/{resolved_cid}'
        if (resolved_cid and resolved_cid.startswith('UC'))
        else ch_spec['base_url'].rstrip('/')
    )

    for tab_slug, kind_label in TAB_SPECS:
        tab_url = f'{canonical_base}/{tab_slug}?hl=ja'
        try:
            html = session.get_text(tab_url, timeout=16.0)
            session.update_ytcfg_from_html(html)
            if not resolved_cid:
                resolved_cid = extract_channel_id_from_html(html)
        except urllib.error.HTTPError as he:
            if he.code == 404:
                continue
            print(f"  [WARN] {ch_spec['key']} /{tab_slug} HTTP {he.code}")
            continue
        except Exception as e:
            print(f"  [WARN] {ch_spec['key']} /{tab_slug} の取得をスキップ: {e}")
            continue

        init_data = extract_initial_data_from_html(html)
        if not isinstance(init_data, dict):
            continue

        tab_node = find_verified_selected_tab_node(init_data, tab_slug)
        if tab_node is None:
            continue

        pending_tokens = []
        tab_vids = {}
        collect_videos_and_continuations(tab_node, tab_vids, pending_tokens, kind_label)

        if pending_tokens:
            paginate_continuations(session, pending_tokens, tab_vids, kind_label, referer_url=tab_url)

        for vid, info in tab_vids.items():
            upsert_discovered_video(discovered, vid, info.get('title', ''), info.get('kind', kind_label))

    rss_map = fetch_rss_timestamps(session, resolved_cid)
    for vid, rinfo in rss_map.items():
        r_kind = 'Short' if rinfo['is_short'] else '動画'
        upsert_discovered_video(discovered, vid, rinfo['title'], r_kind)

    # チャンネルの主要再生リスト＆ホームセクションから分類マップを取得
    pl_cats_map = scrape_channel_major_playlist_categories(session, canonical_base)

    return resolved_cid, discovered, rss_map, pl_cats_map

def save_json_compact(json_path: str, data: dict):
    data['youtubeVideos'].sort(key=lambda x: str(x.get('sortKey') or ''), reverse=True)
    if data['youtubeVideos']:
        data['loadedFlags']['youtube'] = True
    with open(json_path, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, separators=(',', ':'))

def pull_newer_downloads_preserving_youtube(json_path: str) -> bool:
    dl_dir = os.path.join(os.path.expanduser('~'), 'Downloads')
    if not os.path.isdir(dl_dir):
        return False
    cands = glob.glob(os.path.join(dl_dir, 'default_data*.json'))
    if not cands:
        return False
    latest_dl = max(cands, key=os.path.getmtime)
    dl_mtime = os.path.getmtime(latest_dl)
    target_mtime = os.path.getmtime(json_path) if os.path.isfile(json_path) else 0
    if dl_mtime <= target_mtime + 1.0:
        return False

    try:
        with open(latest_dl, 'r', encoding='utf-8-sig') as f:
            dl_data = json.load(f)
        if not isinstance(dl_data, dict) or 'streams' not in dl_data:
            return False
    except Exception:
        return False

    prev_yt = []
    if os.path.isfile(json_path):
        try:
            with open(json_path, 'r', encoding='utf-8-sig') as f:
                cur_obj = json.load(f)
            if isinstance(cur_obj, dict) and isinstance(cur_obj.get('youtubeVideos'), list):
                prev_yt = cur_obj['youtubeVideos']
        except Exception:
            prev_yt = []

    dl_yt = dl_data.get('youtubeVideos')
    if not isinstance(dl_yt, list):
        dl_yt = []

    if prev_yt and (len(dl_yt) == 0 or (len(prev_yt) - len(dl_yt) >= 5)):
        seen = set()
        for it in dl_yt:
            if not isinstance(it, dict):
                continue
            vid = extract_yt_id(it.get('url') or '')
            k = f'yt:{vid}' if vid else f"uid:{it.get('_uid') or ''}"
            seen.add(k)
        for pit in prev_yt:
            if not isinstance(pit, dict):
                continue
            vid = extract_yt_id(pit.get('url') or '')
            k = f'yt:{vid}' if vid else f"uid:{pit.get('_uid') or ''}"
            if k not in seen:
                dl_yt.append(pit)
                seen.add(k)
        dl_data['youtubeVideos'] = dl_yt

    save_json_compact(json_path, dl_data)
    print(f'[事前同期] Downloads の最新編集データを取り込みました: {os.path.basename(latest_dl)}')
    return True

def main():
    ap = argparse.ArgumentParser(description='3チャンネルのYouTube全動画＋主要再生リスト分類を data/default_data.json に同期します')
    ap.add_argument('--json', default=os.path.join('data', 'default_data.json'), help='対象JSONファイルパス')
    ap.add_argument('--workers', type=int, default=6, help='日時取得の並列数')
    args = ap.parse_args()

    print('========================================================')
    print('  YUKIMI REPORT : YouTube 3チャンネル全動画 一括取得')
    print('  対象: 雪見サブ / モノパレ / モノパレサブ')
    print('  区分: 動画(実写動画・ライブ映像・配信等) / Teaser / Short')
    print('  ※オリジナル・歌ってみたは自動的に非表示(除外)に設定します')
    print('========================================================\n')

    json_path = args.json
    if not os.path.isfile(json_path):
        print(f'[INFO] {json_path} が見つかりません。先に default_data.json を配置してください。')
        return 0

    pulled_dl = pull_newer_downloads_preserving_youtube(json_path)

    with open(json_path, 'r', encoding='utf-8-sig') as f:
        data = json.load(f)

    if not isinstance(data.get('youtubeVideos'), list):
        data['youtubeVideos'] = []
    if not isinstance(data.get('loadedFlags'), dict):
        data['loadedFlags'] = {}

    # 既存の「動画(Full/Short)」「配信」「イベント」に登録済みのYouTube動画IDマップ（Live action含むすべて二重表示防止）
    other_tab_yt_ids = {}
    for fv in (data.get('fullVideos') or []):
        if not isinstance(fv, dict):
            continue
        fv_type = str(fv.get('type') or '').strip().lower()
        f_vid = extract_yt_id(fv.get('url') or '')
        if f_vid:
            other_tab_yt_ids[f_vid] = 'オリジナル' if fv_type == 'original' else '歌ってみた'
    for sv in (data.get('shortVideos') or []):
        if isinstance(sv, dict):
            s_vid = extract_yt_id(sv.get('url') or '')
            if s_vid and s_vid not in other_tab_yt_ids:
                other_tab_yt_ids[s_vid] = '重複'
    for st in (data.get('streams') or []):
        if isinstance(st, dict):
            st_vid = extract_yt_id(st.get('url') or '')
            if st_vid:
                other_tab_yt_ids[st_vid] = '配信'
    for ev in (data.get('events') or []):
        if isinstance(ev, dict):
            ev_vid = extract_yt_id(ev.get('url') or '')
            if ev_vid and ev_vid not in other_tab_yt_ids:
                other_tab_yt_ids[ev_vid] = 'ライブ映像'

    existing_by_vid = {}
    for rec in data['youtubeVideos']:
        if not isinstance(rec, dict):
            continue
        if rec.get('title'):
            rec['title'] = clean_title_str(rec['title'])
        if rec.get('kind') == 'Shorts':
            rec['kind'] = 'Short'
        vid = extract_yt_id(rec.get('url') or '')
        if vid:
            existing_by_vid[vid] = rec

    session = YouTubeWebSession()
    total_added = 0
    total_updated = 0

    for ch in PRESET_CHANNELS:
        print(f"[{ch['key']}] 全動画・主要再生リストをスキャン中... ({ch['base_url']})")
        cid, discovered, rss_map, pl_cats_map = scrape_channel_all_sources(session, ch)
        print(f"  -> 検出動画総数: {len(discovered)}件")

        need_meta_fetch = []
        for vid in discovered.keys():
            if vid in rss_map:
                continue
            ex = existing_by_vid.get(vid)
            if ex and ex.get('year') and ex.get('time'):
                continue
            need_meta_fetch.append(vid)

        fetched_meta_map = {}
        if need_meta_fetch:
            total_need = len(need_meta_fetch)
            print(f"  -> 新規動画の投稿日時(JST)を取得中 ({total_need}件)...")
            done_cnt = 0
            with concurrent.futures.ThreadPoolExecutor(max_workers=max(1, args.workers)) as pool:
                future_to_vid = {
                    pool.submit(fetch_single_video_meta_fast, session, vid): vid
                    for vid in need_meta_fetch
                }
                for fut in concurrent.futures.as_completed(future_to_vid):
                    vid, meta = fut.result()
                    done_cnt += 1
                    if meta:
                        fetched_meta_map[vid] = meta
                    if done_cnt % 25 == 0 or done_cnt == total_need:
                        print(f"     ... 進捗: {done_cnt} / {total_need}件")

        ch_added = 0
        ch_updated = 0
        ch_skipped_no_meta = 0

        for vid, info in discovered.items():
            ex = existing_by_vid.get(vid)
            rmeta = rss_map.get(vid)
            wmeta = fetched_meta_map.get(vid)
            meta = rmeta or wmeta

            if cid and meta and meta.get('owner_cid') and meta['owner_cid'] != cid:
                continue

            raw_tab_kind = info.get('kind') or '動画'
            if wmeta and wmeta.get('is_live') and raw_tab_kind == '動画':
                raw_tab_kind = '配信'
            elif rmeta and rmeta.get('is_short'):
                raw_tab_kind = 'Short'

            raw_title = clean_title_str(info.get('title') or (meta.get('title') if meta else '') or (ex.get('title') if ex else ''))
            temp_url = f'https://www.youtube.com/shorts/{vid}' if raw_tab_kind in ('Short', 'Shorts') else f'https://www.youtube.com/watch?v={vid}'

            resolved_kind, resolved_cat, auto_excl = resolve_video_classification(
                title=raw_title,
                url=temp_url,
                raw_tab_kind=raw_tab_kind,
                pl_cats=pl_cats_map.get(vid, set()),
                other_tab_cat=other_tab_yt_ids.get(vid, ''),
            )
            final_url = f'https://www.youtube.com/shorts/{vid}' if resolved_kind == 'Short' else f'https://www.youtube.com/watch?v={vid}'

            if ex:
                changed = False
                if meta and (not ex.get('time') or not ex.get('year')):
                    dt = meta['dt']
                    ex['year'] = dt.year
                    ex['month'] = dt.month
                    ex['day'] = dt.day
                    mm = f'{dt.month:02d}'
                    dd = f'{dt.day:02d}'
                    if meta.get('has_time'):
                        t_str = f'{dt.hour:02d}:{dt.minute:02d}'
                        ex['time'] = t_str
                        ex['dateStr'] = f'{dt.year}/{mm}/{dd} {t_str}'
                        ex['sortKey'] = f'{dt.year}{mm}{dd}{dt.hour:02d}{dt.minute:02d}'
                    else:
                        ex['dateStr'] = f'{dt.year}/{mm}/{dd}'
                        ex['sortKey'] = f'{dt.year}{mm}{dd}'
                    changed = True

                if not ex.get('manualCategory'):
                    if ex.get('kind') != resolved_kind:
                        ex['kind'] = resolved_kind
                        ex['url'] = final_url
                        changed = True
                    prev_cat = ex.get('category') or ''
                    if prev_cat != resolved_cat:
                        if resolved_cat:
                            ex['category'] = resolved_cat
                        elif 'category' in ex:
                            del ex['category']
                        changed = True

                if not ex.get('manualExclude'):
                    if auto_excl and not ex.get('isExcluded'):
                        ex['isExcluded'] = True
                        changed = True
                    elif not auto_excl and ex.get('isExcluded') and (ex.get('category') in ('実写動画', 'Teaser', 'Short', 'ライブ映像', '配信')):
                        # 自動判定のみで誤除外されていた非楽曲動画を復帰
                        pass

                if raw_title and (not ex.get('title') or ex.get('title') == '(無題)'):
                    ex['title'] = raw_title
                    changed = True
                if cid and not ex.get('channelId'):
                    ex['channelId'] = cid
                    changed = True
                if changed:
                    ch_updated += 1
                    total_updated += 1
            else:
                if not meta:
                    ch_skipped_no_meta += 1
                    continue
                dt = meta['dt']
                mm = f'{dt.month:02d}'
                dd = f'{dt.day:02d}'
                t_str = f'{dt.hour:02d}:{dt.minute:02d}' if meta.get('has_time') else ''
                new_rec = {
                    '_uid': make_uid('yt'),
                    'year': dt.year,
                    'month': dt.month,
                    'day': dt.day,
                    **({'time': t_str} if t_str else {}),
                    'dateStr': f'{dt.year}/{mm}/{dd} {t_str}' if t_str else f'{dt.year}/{mm}/{dd}',
                    'sortKey': f'{dt.year}{mm}{dd}{t_str.replace(":", "")}' if t_str else f'{dt.year}{mm}{dd}',
                    'title': raw_title or '(無題)',
                    'channel': ch['key'],
                    **({'channelId': cid} if cid else {}),
                    'kind': resolved_kind,
                    **({'category': resolved_cat} if resolved_cat else {}),
                    'url': final_url,
                    'isExcluded': bool(auto_excl),
                }
                data['youtubeVideos'].append(new_rec)
                existing_by_vid[vid] = new_rec
                ch_added += 1
                total_added += 1

        if ch_skipped_no_meta > 0:
            print(f"  [WARN] 一時的な通信制限で日時未取得の動画: {ch_skipped_no_meta}件（再実行すると続きから取得されます）")
        if ch_added > 0 or ch_updated > 0:
            save_json_compact(json_path, data)
            print(f"  -> [{ch['key']}] 保存完了: 新規 +{ch_added}件 / 分類・情報更新 {ch_updated}件")

    # 手動登録された外部出演動画など（3チャンネル以外を含む全 youtubeVideos）で投稿時刻が未設定のものをURLから自動補完
    manual_missing = []
    for rec in data['youtubeVideos']:
        if not isinstance(rec, dict):
            continue
        if rec.get('time') and rec.get('year'):
            continue
        vid = extract_yt_id(rec.get('url') or '')
        if vid:
            manual_missing.append((vid, rec))

    if manual_missing:
        print(f"[手動登録・外部出演動画] 未設定の投稿日時をURLから取得中 ({len(manual_missing)}件)...")
        uniq_vids = list({vid for vid, _ in manual_missing})
        manual_meta = {}
        with concurrent.futures.ThreadPoolExecutor(max_workers=max(1, args.workers)) as pool:
            futs = {pool.submit(fetch_single_video_meta_fast, session, vid): vid for vid in uniq_vids}
            for fut in concurrent.futures.as_completed(futs):
                vid, meta = fut.result()
                if meta:
                    manual_meta[vid] = meta

        manual_updated = 0
        for vid, rec in manual_missing:
            meta = manual_meta.get(vid)
            if not meta:
                continue
            dt = meta['dt']
            rec['year'] = dt.year
            rec['month'] = dt.month
            rec['day'] = dt.day
            mm = f'{dt.month:02d}'
            dd = f'{dt.day:02d}'
            if meta.get('has_time'):
                t_str = f'{dt.hour:02d}:{dt.minute:02d}'
                rec['time'] = t_str
                rec['dateStr'] = f'{dt.year}/{mm}/{dd} {t_str}'
                rec['sortKey'] = f'{dt.year}{mm}{dd}{dt.hour:02d}{dt.minute:02d}'
            else:
                rec['dateStr'] = f'{dt.year}/{mm}/{dd}'
                rec['sortKey'] = f'{dt.year}{mm}{dd}'
            if (not rec.get('title') or rec.get('title') == '(無題)') and meta.get('title'):
                rec['title'] = clean_title_str(meta['title'])
            manual_updated += 1
            total_updated += 1
        if manual_updated > 0:
            print(f"  -> 手動登録動画の投稿日時を {manual_updated}件 補完しました")

    save_json_compact(json_path, data)

    shown_by_kind = {'動画': 0, 'Teaser': 0, 'Short': 0}
    hidden_songs = 0
    for rec in data['youtubeVideos']:
        if not isinstance(rec, dict):
            continue
        if rec.get('isExcluded'):
            if rec.get('category') in ('オリジナル', '歌ってみた', 'ライブ映像', '配信', '重複'):
                hidden_songs += 1
            continue
        k = rec.get('kind') or '動画'
        shown_by_kind[k] = shown_by_kind.get(k, 0) + 1

    print('\n--------------------------------------------------------')
    print(f'[完了] 新規追加: {total_added}件 / 分類・情報更新: {total_updated}件' + (' (Downloads編集分も統合済)' if pulled_dl else ''))
    print(f"  ・Youtubeタブ表示対象: 動画 {shown_by_kind.get('動画', 0)}件 / Teaser {shown_by_kind.get('Teaser', 0)}件 / Short {shown_by_kind.get('Short', 0)}件")
    print(f"  ・楽曲/ライブ/配信/重複(自動非表示): {hidden_songs}件")
    print(f'  => 全 {len(data["youtubeVideos"])}件 を {json_path} に保存しました。')
    print('--------------------------------------------------------')
    print('・画面への反映: ブラウザをリロード (F5 / Ctrl+Shift+R) または「データ管理 → 再読込」')
    print('・公開サイトへの反映: 続けて「更新して公開.bat」を実行してください。')
    return 0

if __name__ == '__main__':
    raise SystemExit(main())
