#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
data/default_data.json 内の Full動画 (fullVideos) および Short動画 (shortVideos) の URL を参照し、
YouTube（通常動画・Shorts・プレミア公開）および ニコニコ動画 から投稿時刻（日本時間 HH:MM）を
APIキー不要で自動取得して JSON に書き込むスクリプト。
"""

import argparse
import concurrent.futures
import datetime
import json
import os
import re
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET

JST = datetime.timezone(datetime.timedelta(hours=9))

YT_ID_RE = re.compile(
    r'(?:youtube\.com/(?:watch\?(?:.*&)?v=|shorts/|embed/|live/)|youtu\.be/)([A-Za-z0-9_-]{11})',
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
    'Chrome/128.0.0.0 Safari/537.36'
)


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
        # 秒未満や特殊オフセットのフォールバック
        m = re.match(r'^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})(?:\.\d+)?([+-]\d{2}:?\d{2})?$', s)
        if not m:
            return None
        base, tz = m.group(1), m.group(2) or '+00:00'
        if len(tz) == 5 and ':' not in tz:
            tz = tz[:3] + ':' + tz[3:]
        dt = datetime.datetime.fromisoformat(base + tz)
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=datetime.timezone.utc)
    return dt.astimezone(JST)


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


def fetch_youtube_html_jst(yt_id: str, timeout: float = 12.0):
    watch_url = f'https://www.youtube.com/watch?v={urllib.parse.quote(yt_id)}&hl=ja'
    headers = {
        'User-Agent': USER_AGENT,
        'Accept-Language': 'ja-JP,ja;q=0.9,en-US;q=0.8,en;q=0.7',
        'Cookie': 'CONSENT=YES+cb.20210328-17-p0.en+FX+999',
    }
    req = urllib.request.Request(watch_url, headers=headers)
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        html_text = resp.read().decode('utf-8', errors='replace')
    for pat in YT_ISO_PATTERNS:
        m = pat.search(html_text)
        if m:
            jst_dt = parse_iso_to_jst(m.group(1))
            if jst_dt is not None:
                return jst_dt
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
        req = urllib.request.Request(url, headers={'User-Agent': USER_AGENT})
        try:
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                payload = json.loads(resp.read().decode('utf-8', errors='replace'))
            for item in payload.get('items') or []:
                vid = item.get('id')
                live = item.get('liveStreamingDetails') or {}
                snip = item.get('snippet') or {}
                iso = live.get('actualStartTime') or live.get('scheduledStartTime') or snip.get('publishedAt') or ''
                jst_dt = parse_iso_to_jst(iso)
                if vid and jst_dt is not None:
                    result[vid] = jst_dt
        except Exception as e:
            print(f'  [WARN] YouTube API バッチ取得失敗: {e}')
    return result


def apply_jst_time_to_video(v: dict, jst_dt: datetime.datetime, sync_date: bool = False):
    if sync_date or not (v.get('year') and v.get('month') and v.get('day')):
        v['year'] = jst_dt.year
        v['month'] = jst_dt.month
        v['day'] = jst_dt.day
    y = int(v['year'])
    m = int(v['month'])
    d = int(v['day'])
    hhmm = jst_dt.strftime('%H:%M')
    v['time'] = hhmm
    v['dateStr'] = f'{y}/{m:02d}/{d:02d} {hhmm}'
    v['sortKey'] = f'{y}{m:02d}{d:02d}{hhmm.replace(":", "")}'


def main():
    parser = argparse.ArgumentParser(description='YouTube / ニコニコ動画のURLから投稿時刻(JST)を自動取得してJSONを更新します')
    parser.add_argument('--json', default='data/default_data.json', help='対象の default_data.json パス')
    parser.add_argument('--overwrite', action='store_true', help='既に時刻が入っている動画も再取得して上書きする')
    parser.add_argument('--sync-date', action='store_true', help='時刻だけでなく投稿日(年/月/日)もURL取得値で上書きする')
    parser.add_argument('--workers', type=int, default=5, help='並列取得スレッド数 (デフォルト: 5)')
    parser.add_argument('--api-key', default=os.environ.get('YOUTUBE_API_KEY', ''), help='YouTube Data API v3 キー（任意・未指定時はページから直接取得）')
    args = parser.parse_args()

    if not os.path.isfile(args.json):
        print(f'[ERROR] JSONファイルが見つかりません: {args.json}')
        raise SystemExit(1)

    with open(args.json, 'r', encoding='utf-8-sig') as f:
        data = json.load(f)

    targets = []  # (kind_label, video_dict, platform, video_id)
    for sec_key, label in (('fullVideos', 'Full'), ('shortVideos', 'Short')):
        for v in data.get(sec_key) or []:
            if not isinstance(v, dict):
                continue
            existing_t = extract_existing_time(v)
            if existing_t and not args.overwrite:
                # 既存時刻がある場合はフォーマットだけ正規化
                if v.get('time') != existing_t:
                    v['time'] = existing_t
                continue
            raw_url = str(v.get('url') or '').strip()
            if not raw_url:
                continue
            m_yt = YT_ID_RE.search(raw_url)
            if m_yt:
                targets.append((label, v, 'youtube', m_yt.group(1)))
                continue
            m_nc = NICO_ID_RE.search(raw_url)
            if m_nc:
                targets.append((label, v, 'niconico', m_nc.group(1).lower()))

    if not targets:
        print('[動画時刻] 新規に時刻取得が必要な YouTube / ニコニコ動画はありません（スキップ）')
        return

    print(f'[動画時刻] URLから投稿時刻を取得中... 対象: {len(targets)} 本')
    updated = 0
    failed = 0

    # YouTube Data API キーが指定されている場合は50件ずつ高速一括取得
    yt_api_results = {}
    if args.api_key:
        yt_ids = list({vid for _, _, plat, vid in targets if plat == 'youtube'})
        if yt_ids:
            yt_api_results = fetch_youtube_api_batch(yt_ids, args.api_key)

    def worker(entry):
        label, v, plat, vid = entry
        if plat == 'youtube' and vid in yt_api_results:
            return entry, yt_api_results[vid], None
        try:
            if plat == 'niconico':
                dt = fetch_niconico_jst(vid)
            else:
                dt = fetch_youtube_html_jst(vid)
            return entry, dt, None
        except Exception as err:
            return entry, None, err

    max_w = max(1, min(10, int(args.workers or 5)))
    with concurrent.futures.ThreadPoolExecutor(max_workers=max_w) as pool:
        for entry, jst_dt, err in pool.map(worker, targets):
            label, v, plat, vid = entry
            title_snip = str(v.get('title') or '(無題)')[:32]
            if jst_dt is not None:
                apply_jst_time_to_video(v, jst_dt, sync_date=args.sync_date)
                updated += 1
                print(f'  [OK] [{label}] {v["dateStr"]} <- {title_snip}')
            else:
                failed += 1
                reason = f' ({err})' if err else ''
                print(f'  [--] [{label}] 取得スキップ: {title_snip} [{plat}:{vid}]{reason}')

    if updated > 0:
        with open(args.json, 'w', encoding='utf-8') as f:
            json.dump(data, f, ensure_ascii=False, separators=(',', ':'))
        print(f'[動画時刻] 完了: {updated} 本の投稿時刻を {args.json} に保存しました（未取得: {failed} 本）')
    else:
        print(f'[動画時刻] 更新対象はありませんでした（未取得: {failed} 本）')


if __name__ == '__main__':
    main()
