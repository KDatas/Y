#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
雪見サブ (@yukimi_sub) / モノパレ (UCqKNjHiBE4TBmZzn07XmzBQ) / モノパレサブ (@ものぱれのさぶ) の
全投稿動画・Shorts・配信アーカイブを一括取得し、data/default_data.json の youtubeVideos に同期するスクリプト。

・外部パッケージ不要（Python標準ライブラリのみで動作）
・APIキー不要：
  1) チャンネル公式システム再生リスト (UU=全投稿 / UUSH=Shorts / UULV=配信・1ページ100件)
  2) チャンネル各タブ (/videos, /shorts, /streams) の新旧レンダラー＆ViewModel対応・全ページ継続取得
     (commandExecutorCommand ネスト型 continuationToken 対応・Cookieセッション維持)
  3) InnerTube /youtubei/v1/player ＋ /watch HTML フォールバックによる高速・確実な日本時間(JST)取得
・既存の除外チェック (isExcluded)、メモ (note)、コラボ (collab)、手動追加した外部出演動画はすべて保持されます。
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

# Windows コンソールでの絵文字・特殊文字出力エラー防止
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
    ('shorts', 'Shorts'),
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

def find_video_id_in_Arbitrary_Command(sub) -> str:
    """ViewModel内の onTap / commandExecutorCommand 等から videoId を再帰探索"""
    if isinstance(sub, dict):
        for ep_key in ('reelWatchEndpoint', 'watchEndpoint'):
            ep = sub.get(ep_key)
            if isinstance(ep, dict):
                vid = str(ep.get('videoId') or '').strip()
                if VALID_VID_RE.match(vid):
                    return vid
        for v in sub.values():
            if isinstance(v, (dict, list)):
                hit = find_video_id_in_Arbitrary_Command(v)
                if hit:
                    return hit
    elif isinstance(sub, list):
        for it in sub:
            if isinstance(it, (dict, list)):
                hit = find_video_id_in_Arbitrary_Command(it)
                if hit:
                    return hit
    return ''

def collect_continuation_tokens_in_subtree(sub, out_tokens: list):
    """continuationItemRenderer / continuations 配下から新旧あらゆる形式の token を抽出"""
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
                    return 'Shorts'
    nav = vr.get('navigationEndpoint') or {}
    cmd_meta = (nav.get('commandMetadata') or {}).get('webCommandMetadata') or {}
    web_url = str(cmd_meta.get('url') or '').lower()
    if '/shorts/' in web_url:
        return 'Shorts'
    return fallback_kind

def upsert_discovered_video(out_videos: dict, vid: str, title: str, kind: str):
    if not VALID_VID_RE.match(vid):
        return
    if vid in out_videos:
        # Shorts / 配信 の具体的な種別を優先して上書き
        if kind in ('Shorts', '配信') and out_videos[vid].get('kind') == '動画':
            out_videos[vid]['kind'] = kind
        if title and not out_videos[vid].get('title'):
            out_videos[vid]['title'] = title
    else:
        out_videos[vid] = {
            'videoId': vid,
            'title': title,
            'kind': kind,
        }

def collect_videos_and_continuations(node, out_videos: dict, out_tokens: list, default_kind: str):
    if isinstance(node, dict):
        # 1) 標準レンダラー (videoRenderer / gridVideoRenderer / playlistVideoRenderer / compactVideoRenderer)
        for vr_key in ('videoRenderer', 'gridVideoRenderer', 'playlistVideoRenderer', 'compactVideoRenderer'):
            vr = node.get(vr_key)
            if isinstance(vr, dict) and vr.get('videoId'):
                vid = str(vr['videoId']).strip()
                title = extract_text_from_runs(vr.get('title') or vr.get('headline'))
                v_kind = detect_overlay_kind(vr, default_kind)
                upsert_discovered_video(out_videos, vid, title, v_kind)

        # 2) 旧Shortsレンダラー (reelItemRenderer)
        rir = node.get('reelItemRenderer')
        if isinstance(rir, dict) and rir.get('videoId'):
            vid = str(rir['videoId']).strip()
            title = extract_text_from_runs(rir.get('headline'))
            upsert_discovered_video(out_videos, vid, title, 'Shorts')

        # 3) 現行Shorts ViewModel (shortsLockupViewModel: entityId / commandExecutorCommand 両対応)
        slm = node.get('shortsLockupViewModel')
        if isinstance(slm, dict):
            vid = find_video_id_in_Arbitrary_Command(slm.get('onTap')) or find_video_id_in_Arbitrary_Command(slm)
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
                upsert_discovered_video(out_videos, vid, title, 'Shorts')

        # 4) 新世代共通 ViewModel (lockupViewModel)
        lvm = node.get('lockupViewModel')
        if isinstance(lvm, dict):
            ctype = str(lvm.get('contentType') or '').upper()
            if ctype not in ('LOCKUP_CONTENT_TYPE_PLAYLIST', 'LOCKUP_CONTENT_TYPE_ALBUM', 'LOCKUP_CONTENT_TYPE_PODCAST'):
                cid_val = str(lvm.get('contentId') or '').strip()
                if not VALID_VID_RE.match(cid_val):
                    cid_val = find_video_id_in_Arbitrary_Command(lvm.get('rendererContext'))
                if VALID_VID_RE.match(cid_val):
                    meta_vm = (lvm.get('metadata') or {}).get('lockupMetadataViewModel') or {}
                    title = extract_text_from_runs(meta_vm.get('title'))
                    v_kind = 'Shorts' if 'SHORT' in ctype else default_kind
                    upsert_discovered_video(out_videos, cid_val, title, v_kind)

        # 5) ページネーション継続トークン (commandExecutorCommand ネスト構造を含む全形式に対応)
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
    """要求したタブ (/videos, /shorts, /streams) が実際に選択されている場合のみ content を返す（ホームタブへのリダイレクト誤取得を防止）"""
    browse_res = (
        initial_data.get('contents', {}).get('twoColumnBrowseResultsRenderer')
        or initial_data.get('contents', {}).get('singleColumnBrowseResultsRenderer')
        or {}
    )
    tabs = browse_res.get('tabs') or []
    slug_matchers = {
        'videos': (('/videos',), ('動画', 'videos')),
        'shorts': (('/shorts',), ('ショート', 'shorts')),
        'streams': (('/streams', '/live'), ('ライブ', 'live', '配信', 'streams')),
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
        # リダイレクトで「ホーム (/featured)」等が選択されていた場合はスキップ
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

def scrape_system_playlist(session: YouTubeWebSession, playlist_id: str, kind_label: str) -> dict:
    """UU... (全投稿) / UUSH... (Shorts) / UULV... (配信) 再生リストから100件単位で高速一括取得"""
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

    # HTMLで0件だった場合の InnerTube VL ブラウズ直接フォールバック
    if not pl_vids:
        try:
            resp_json = session.post_innertube('browse', {'browseId': f'VL{playlist_id}'}, referer=pl_url)
            collect_videos_and_continuations(resp_json, pl_vids, pending_tokens, kind_label)
        except Exception:
            pass

    if pending_tokens:
        paginate_continuations(session, pending_tokens, pl_vids, kind_label, referer_url=pl_url, max_pages=150)

    return pl_vids

def fetch_rss_timestamps(session: YouTubeWebSession, channel_id: str) -> dict:
    """公開RSSフィードから最新15件の正確な投稿日時＋タイトルを取得"""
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
                'is_short': '/shorts/' in href or bool(re.search(r'#shorts\b', title_txt, re.I)),
                'is_live': False,
                'owner_cid': channel_id,
            }
    except Exception:
        pass
    return rss_map

def fetch_single_video_meta_fast(session: YouTubeWebSession, vid: str):
    """
    1) 軽量な InnerTube /youtubei/v1/player (約35KB) で高速にJST投稿日時・タイトル・チャンネルIDを取得
    2) 時刻が含まれない場合や制限動画のみ /watch HTML にフォールバック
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
        is_live = bool(vd.get('isLiveContent')) or bool(live_det.get('startTimestamp'))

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

    # フォールバック：/watch HTML から時刻付きISO文字列を探す
    watch_url = f'https://www.youtube.com/watch?v={urllib.parse.quote(vid)}&hl=ja'
    try:
        html = session.get_text(watch_url, timeout=15.0, retries=2)
        title_m = re.search(r'<meta\s+name="title"\s+content="([^"]+)"', html, re.I)
        raw_title = clean_title_str(title_m.group(1)) if title_m else (player_meta['title'] if player_meta else '')
        is_live = bool(re.search(r'"isLiveContent"\s*:\s*true', html)) or (player_meta['is_live'] if player_meta else False)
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

    # 1) まず1リクエストで channel_id (UC...) と ytcfg セッションを確立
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

    # 2) channel_id が判明したら公式システム再生リスト (UUSH=Shorts, UULV=配信, UU=全投稿) を100件単位で全ページ走査
    if resolved_cid and resolved_cid.startswith('UC') and len(resolved_cid) == 24:
        suffix = resolved_cid[2:]
        for prefix, pl_kind in (('UUSH', 'Shorts'), ('UULV', '配信'), ('UU', '動画')):
            pl_items = scrape_system_playlist(session, f'{prefix}{suffix}', pl_kind)
            for vid, info in pl_items.items():
                upsert_discovered_video(discovered, vid, info.get('title', ''), info.get('kind', pl_kind))

    # 3) チャンネル各タブ (/videos, /shorts, /streams) も走査して再生リスト非掲載の配信アーカイブ等も漏れなく補完
    #    channel_id 判明済みの場合は ASCII の /channel/UC... URL を使うことで日本語ハンドルのリダイレクト不具合を回避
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

    # 4) RSSフィード (最新15件の正確なJSTタイムスタンプ付き)
    rss_map = fetch_rss_timestamps(session, resolved_cid)
    for vid, rinfo in rss_map.items():
        r_kind = 'Shorts' if rinfo['is_short'] else '動画'
        upsert_discovered_video(discovered, vid, rinfo['title'], r_kind)

    return resolved_cid, discovered, rss_map

def save_json_compact(json_path: str, data: dict):
    data['youtubeVideos'].sort(key=lambda x: str(x.get('sortKey') or ''), reverse=True)
    if data['youtubeVideos']:
        data['loadedFlags']['youtube'] = True
    with open(json_path, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, separators=(',', ':'))

def pull_newer_downloads_preserving_youtube(json_path: str) -> bool:
    """Downloads に新しい default_data*.json があれば既存の youtubeVideos を保護マージした上で取り込む"""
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
    ap = argparse.ArgumentParser(description='3チャンネルのYouTube全動画を data/default_data.json に一括取得・同期します')
    ap.add_argument('--json', default=os.path.join('data', 'default_data.json'), help='対象JSONファイルパス')
    ap.add_argument('--workers', type=int, default=6, help='日時取得の並列数')
    args = ap.parse_args()

    print('========================================================')
    print('  YUKIMI REPORT : YouTube 3チャンネル全動画 一括取得')
    print('  対象: 雪見サブ / モノパレ / モノパレサブ')
    print('  ※このバッチは必要なときのみ手動実行する専用バッチです')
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

    existing_by_vid = {}
    for rec in data['youtubeVideos']:
        if not isinstance(rec, dict):
            continue
        if rec.get('title'):
            rec['title'] = clean_title_str(rec['title'])
        vid = extract_yt_id(rec.get('url') or '')
        if vid:
            existing_by_vid[vid] = rec

    session = YouTubeWebSession()
    total_added = 0
    total_updated = 0

    for ch in PRESET_CHANNELS:
        print(f"[{ch['key']}] 全動画スキャン中... ({ch['base_url']})")
        cid, discovered, rss_map = scrape_channel_all_sources(session, ch)

        cnt_video = sum(1 for v in discovered.values() if v.get('kind') == '動画')
        cnt_shorts = sum(1 for v in discovered.values() if v.get('kind') == 'Shorts')
        cnt_live = sum(1 for v in discovered.values() if v.get('kind') == '配信')
        print(f"  -> 検出動画数: {len(discovered)}件 (動画 {cnt_video} / Shorts {cnt_shorts} / 配信 {cnt_live})")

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
            print(f"  -> 投稿日時(JST)を取得中 ({total_need}件)...")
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

            kind = info.get('kind') or '動画'
            if wmeta and wmeta.get('is_live') and kind == '動画':
                kind = '配信'
            elif rmeta and rmeta.get('is_short') and kind == '動画':
                kind = 'Shorts'

            url = f'https://www.youtube.com/shorts/{vid}' if kind == 'Shorts' else f'https://www.youtube.com/watch?v={vid}'
            raw_title = clean_title_str(info.get('title') or (meta.get('title') if meta else ''))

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
                if kind in ('Shorts', '配信') and ex.get('kind') != kind:
                    ex['kind'] = kind
                    ex['url'] = url
                    changed = True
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
                    'kind': kind,
                    'url': url,
                    'isExcluded': False,
                }
                data['youtubeVideos'].append(new_rec)
                existing_by_vid[vid] = new_rec
                ch_added += 1
                total_added += 1

        if ch_skipped_no_meta > 0:
            print(f"  [WARN] 一時的な通信制限で日時未取得の動画: {ch_skipped_no_meta}件（再実行すると続きから取得されます）")
        if ch_added > 0 or ch_updated > 0:
            save_json_compact(json_path, data)
            print(f"  -> [{ch['key']}] 保存完了: 新規 +{ch_added}件 / 更新 {ch_updated}件")

    # 完了時はタイムスタンプ更新も含めて必ず保存し、チャンネル別の保存件数内訳を表示
    save_json_compact(json_path, data)

    by_ch = {'雪見サブ': 0, 'モノパレ': 0, 'モノパレサブ': 0, 'その他・出演': 0}
    for rec in data['youtubeVideos']:
        if not isinstance(rec, dict):
            continue
        c_name = str(rec.get('channel') or '')
        if c_name in ('雪見サブ', 'モノパレ', 'モノパレサブ'):
            by_ch[c_name] += 1
        else:
            by_ch['その他・出演'] += 1

    print('\n--------------------------------------------------------')
    print(f'[完了] 新規追加: {total_added}件 / 更新: {total_updated}件' + (' (Downloads編集分も統合済)' if pulled_dl else ''))
    print(f"  ・雪見サブ    : {by_ch['雪見サブ']}件")
    print(f"  ・モノパレ    : {by_ch['モノパレ']}件")
    print(f"  ・モノパレサブ: {by_ch['モノパレサブ']}件")
    if by_ch['その他・出演'] > 0:
        print(f"  ・その他・出演: {by_ch['その他・出演']}件")
    print(f'  => 合計 {len(data["youtubeVideos"])}件 を {json_path} に保存しました。')
    print('--------------------------------------------------------')
    print('・画面への反映: ブラウザをリロード (F5 / Ctrl+Shift+R) または「データ管理 → 再読込」')
    print('・公開サイトへの反映: 続けて「更新して公開.bat」を実行してください。')
    return 0

if __name__ == '__main__':
    raise SystemExit(main())
