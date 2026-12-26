#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
data/default_data.json 内の
  ・Full動画 (fullVideos)
  ・Short動画 (shortVideos)
  ・Youtube動画 (youtubeVideos — 手動登録した外部出演動画を含む全件)
の URL を参照し、YouTube（通常動画・Shorts・プレミア公開・配信）および ニコニコ動画 から
投稿日時（日本時間 YYYY/MM/DD HH:MM）を APIキー不要で自動取得して JSON に書き込むスクリプト。
"""

import argparse
import concurrent.futures
import datetime
import glob
import html as html_lib
import http.cookiejar
import json
import os
import re
import sys
import time
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET

if hasattr(sys.stdout, 'reconfigure'):
    try:
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    except Exception:
        pass

JST = datetime.timezone(datetime.timedelta(hours=9))

YT_ID_RE = re.compile(
    r'(?:youtube\.com/(?:watch\?(?:.*&)?v=|shorts/|embed/|live/|v/)|youtu\.be/)([A-Za-z0-9_-]{11})',
    re.I,
)
NICO_ID_RE = re.compile(
    r'(?:nico\.ms/|nicovideo\.jp/watch/)((?:sm|nm|so)?\d+)',
    re.I,
)

YT_ISO_PATTERNS = [
    re.compile(r'"startTimestamp"\s*:\s*"(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}[^"]+)"'),
    re.compile(r'"publishDate"\s*:\s*"(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}[^"]+)"'),
    re.compile(r'"uploadDate"\s*:\s*"(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}[^"]+)"'),
    re.compile(r'itemprop="(?:datePublished|uploadDate)"\s+content="(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}[^"]+)"', re.I),
]

USER_AGENT = (
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) '
    'AppleWebKit/537.36 (KHTML, like Gecko) '
    'Chrome/131.0.0.0 Safari/537.36'
)
DEFAULT_CLIENT_VERSION = '2.20260214.01.00'

def extract_existing_time(v: dict) -> str:
    t = str(v.get('time') or '').strip()
    m = re.match(r'^(\d{1,2}):(\d{2})', t)
    if m:
        return f'{int(m.group(1)):02d}:{int(m.group(2)):02d}'
    ds = str(v.get('dateStr') or '').strip()
    if ' ' in ds:
        part = ds.split()[1]
        m2 = re.match(r'^(\d{1,2}):(\d{2})', part)
        if m2:
            return f'{int(m2.group(1)):02d}:{int(m2.group(2)):02d}'
    sk = str(v.get('sortKey') or '').strip()
    if re.match(r'^\d{12}$', sk):
        return f'{sk[8:10]}:{sk[10:12]}'
    return ''

def parse_iso_to_jst(iso_str: str):
    s = str(iso_str or '').strip()
    if not s or not re.search(r'T\d{2}:\d{2}', s):
        return None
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
    return dt.astimezone(JST)

def build_yt_opener():
    cj = http.cookiejar.CookieJar()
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
        cj.set_cookie(ck)
    return urllib.request.build_opener(urllib.request.HTTPCookieProcessor(cj))

def fetch_niconico_jst(nico_id: str, timeout: float = 10.0):
    api_url = f'https://ext.nicovideo.jp/api/getthumbinfo/{urllib.parse.quote(nico_id)}'
    req = urllib.request.Request(api_url, headers={'User-Agent': USER_AGENT})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        xml_bytes = resp.read()
    root = ET.fromstring(xml_bytes)
    node = root.find('.//first_retrieve')
    if node is not None and node.text:
        return parse_iso_to_jst(node.text.strip())
    return None

def fetch_youtube_fast_jst(opener, yt_id: str, timeout: float = 14.0):
    # 1) 軽量な InnerTube /youtubei/v1/player API で高速取得
    player_url = 'https://www.youtube.com/youtubei/v1/player?prettyPrint=false'
    payload = {
        'context': {
            'client': {
                'hl': 'ja',
                'gl': 'JP',
                'clientName': 'WEB',
                'clientVersion': DEFAULT_CLIENT_VERSION,
            }
        },
        'videoId': yt_id,
        'racyCheckOk': True,
        'contentCheckOk': True,
    }
    hdrs = {
        'User-Agent': USER_AGENT,
        'Accept-Language': 'ja-JP,ja;q=0.9,en-US;q=0.8,en;q=0.7',
        'Content-Type': 'application/json',
        'Origin': 'https://www.youtube.com',
        'Referer': f'https://www.youtube.com/watch?v={yt_id}',
        'X-Youtube-Client-Name': '1',
        'X-Youtube-Client-Version': DEFAULT_CLIENT_VERSION,
    }
    try:
        req = urllib.request.Request(player_url, data=json.dumps(payload).encode('utf-8'), headers=hdrs, method='POST')
        with opener.open(req, timeout=timeout) as resp:
            p_data = json.loads(resp.read().decode('utf-8', errors='replace'))
        pmf = (p_data.get('microformat') or {}).get('playerMicroformatRenderer') or {}
        live_det = pmf.get('liveBroadcastDetails') or {}
        for cand in (live_det.get('startTimestamp'), pmf.get('publishDate'), pmf.get('uploadDate')):
            jst_dt = parse_iso_to_jst(cand)
            if jst_dt is not None:
                return jst_dt
    except Exception:
        pass

    # 2) フォールバック：/watch HTML から抽出
    watch_url = f'https://www.youtube.com/watch?v={urllib.parse.quote(yt_id)}&hl=ja'
    get_hdrs = {
        'User-Agent': USER_AGENT,
        'Accept-Language': 'ja-JP,ja;q=0.9,en-US;q=0.8,en;q=0.7',
    }
    for attempt in range(2):
        try:
            req = urllib.request.Request(watch_url, headers=get_hdrs)
            with opener.open(req, timeout=timeout) as resp:
                html_text = resp.read().decode('utf-8', errors='replace')
            for pat in YT_ISO_PATTERNS:
                m = pat.search(html_text)
                if m:
                    jst_dt = parse_iso_to_jst(m.group(1))
                    if jst_dt is not None:
                        return jst_dt
            break
        except Exception:
            if attempt == 0:
                time.sleep(0.5)
    return None

def fetch_youtube_api_batch(yt_ids, api_key: str, timeout: float = 12.0):
    result = {}
    for i in range(0, len(yt_ids), 50):
        chunk = yt_ids[i:i + 50]
        qs = urllib.parse.urlencode({
            'part': 'snippet,liveStreamingDetails',
            'id': ','.join(chunk),
            'key': api_key,
        })
        url = f'https://www.googleapis.com/youtube/v3/videos?{qs}'
        try:
            req = urllib.request.Request(url, headers={'User-Agent': USER_AGENT})
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                data = json.loads(resp.read().decode('utf-8', errors='replace'))
            for item in (data.get('items') or []):
                vid = item.get('id')
                live = item.get('liveStreamingDetails') or {}
                snip = item.get('snippet') or {}
                iso = live.get('actualStartTime') or live.get('scheduledStartTime') or snip.get('publishedAt') or ''
                jst_dt = parse_iso_to_jst(iso)
                if vid and jst_dt is not None:
                    result[vid] = jst_dt
        except Exception:
            pass
    return result

def pull_newer_downloads_preserving_youtube(json_path: str) -> bool:
    """ブラウザで JSON出力 した直後にバッチを実行した場合、最新の Downloads/default_data*.json を保護マージして取り込む"""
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
            m = YT_ID_RE.search(str(it.get('url') or ''))
            k = f'yt:{m.group(1)}' if m else f"uid:{it.get('_uid') or ''}"
            seen.add(k)
        for pit in prev_yt:
            if not isinstance(pit, dict):
                continue
            m = YT_ID_RE.search(str(pit.get('url') or ''))
            k = f'yt:{m.group(1)}' if m else f"uid:{pit.get('_uid') or ''}"
            if k not in seen:
                dl_yt.append(pit)
                seen.add(k)
        dl_data['youtubeVideos'] = dl_yt

    with open(json_path, 'w', encoding='utf-8') as f:
        json.dump(dl_data, f, ensure_ascii=False, separators=(',', ':'))
    print(f'[事前同期] Downloads の最新編集データを取り込みました: {os.path.basename(latest_dl)}')
    return True

def main():
    ap = argparse.ArgumentParser(description='Full / Short / Youtube 動画の投稿時刻(JST)をURLから自動取得します')
    ap.add_argument('--json', default=os.path.join('data', 'default_data.json'), help='対象JSONファイルパス')
    ap.add_argument('--api-key', default=os.environ.get('YOUTUBE_API_KEY', ''), help='YouTube Data API v3 キー（任意）')
    ap.add_argument('--overwrite', action='store_true', help='既に時刻が設定済みの動画も再取得する')
    ap.add_argument('--workers', type=int, default=8, help='並列取得数')
    args = ap.parse_args()

    print('========================================================')
    print('  YUKIMI REPORT : 動画投稿時刻の自動取得 (JST)')
    print('  対象: Full動画 / Short動画 / Youtube(手動登録・外部出演含む)')
    print('========================================================\n')

    json_path = args.json
    if not os.path.isfile(json_path):
        print(f'[ERROR] {json_path} が見つかりません。')
        return 1

    pull_newer_downloads_preserving_youtube(json_path)

    with open(json_path, 'r', encoding='utf-8-sig') as f:
        data = json.load(f)

    sections = [
        ('Full動画', data.get('fullVideos') or []),
        ('Short動画', data.get('shortVideos') or []),
        ('Youtube動画', data.get('youtubeVideos') or []),
    ]

    targets = []  # (sec_label, item, platform, id_str)
    for sec_label, arr in sections:
        if not isinstance(arr, list):
            continue
        for item in arr:
            if not isinstance(item, dict):
                continue
            if not args.overwrite and extract_existing_time(item):
                continue
            raw_url = str(item.get('url') or '').strip()
            if not raw_url:
                continue
            ym = YT_ID_RE.search(raw_url)
            if ym:
                targets.append((sec_label, item, 'youtube', ym.group(1)))
                continue
            nm = NICO_ID_RE.search(raw_url)
            if nm:
                targets.append((sec_label, item, 'niconico', nm.group(1).lower()))

    if not targets:
        print('[完了] URLがあり投稿時刻が未設定の動画はありませんでした（すべて設定済みです）。')
        return 0

    print(f'対象動画: {len(targets)}件 の投稿時刻をURLから取得しています...')
    opener = build_yt_opener()

    yt_ids_needed = sorted({vid for _, _, plat, vid in targets if plat == 'youtube'})
    nico_ids_needed = sorted({nid for _, _, plat, nid in targets if plat == 'niconico'})

    resolved_jst = {}  # (platform, id_str) -> datetime

    if args.api_key and yt_ids_needed:
        api_map = fetch_youtube_api_batch(yt_ids_needed, args.api_key)
        for vid, dt in api_map.items():
            resolved_jst[('youtube', vid)] = dt

    remaining_yt = [vid for vid in yt_ids_needed if ('youtube', vid) not in resolved_jst]
    if remaining_yt:
        with concurrent.futures.ThreadPoolExecutor(max_workers=max(1, args.workers)) as pool:
            futs = {pool.submit(fetch_youtube_fast_jst, opener, vid): vid for vid in remaining_yt}
            for fut in concurrent.futures.as_completed(futs):
                vid = futs[fut]
                try:
                    dt = fut.result()
                    if dt is not None:
                        resolved_jst[('youtube', vid)] = dt
                except Exception:
                    pass

    if nico_ids_needed:
        with concurrent.futures.ThreadPoolExecutor(max_workers=max(1, min(4, args.workers))) as pool:
            futs = {pool.submit(fetch_niconico_jst, nid): nid for nid in nico_ids_needed}
            for fut in concurrent.futures.as_completed(futs):
                nid = futs[fut]
                try:
                    dt = fut.result()
                    if dt is not None:
                        resolved_jst[('niconico', nid)] = dt
                except Exception:
                    pass

    updated_by_sec = {'Full動画': 0, 'Short動画': 0, 'Youtube動画': 0}
    total_updated = 0

    for sec_label, item, plat, id_str in targets:
        dt = resolved_jst.get((plat, id_str))
        if dt is None:
            continue
        # 既に日付が入っている場合は手動設定された日付を尊重するか、YouTube投稿日と同期
        if not item.get('year') or not item.get('month') or not item.get('day'):
            item['year'] = dt.year
            item['month'] = dt.month
            item['day'] = dt.day
        else:
            # UTC/JSTの日付ずれ補正も含めて正確なJST投稿日に更新
            item['year'] = dt.year
            item['month'] = dt.month
            item['day'] = dt.day
        mm = f"{int(item['month']):02d}"
        dd = f"{int(item['day']):02d}"
        t_str = f'{dt.hour:02d}:{dt.minute:02d}'
        item['time'] = t_str
        item['dateStr'] = f"{item['year']}/{mm}/{dd} {t_str}"
        item['sortKey'] = f"{item['year']}{mm}{dd}{dt.hour:02d}{dt.minute:02d}"
        updated_by_sec[sec_label] = updated_by_sec.get(sec_label, 0) + 1
        total_updated += 1
        title_disp = html_lib.unescape(str(item.get('title') or ''))[:38]
        print(f"  ✓ [{sec_label}] {item['dateStr']}  {title_disp}")

    if total_updated > 0:
        with open(json_path, 'w', encoding='utf-8') as f:
            json.dump(data, f, ensure_ascii=False, separators=(',', ':'))
        print('\n--------------------------------------------------------')
        print(f'[完了] 計 {total_updated}件 の投稿時刻を保存しました -> {json_path}')
        print(f"  (Full: {updated_by_sec['Full動画']}件 / Short: {updated_by_sec['Short動画']}件 / Youtube: {updated_by_sec['Youtube動画']}件)")
        print('--------------------------------------------------------')
        print('ブラウザを開いている場合は「データ管理 → 再読込」またはリロード (Ctrl+Shift+R) で反映されます。')
    else:
        print('\n[完了] 新たに時刻を取得できた動画はありませんでした。URLが公開中かご確認ください。')

    return 0

if __name__ == '__main__':
    raise SystemExit(main())
