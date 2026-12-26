#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
ローカル JSON 保護マージ用ヘルパー（ネットワーク通信・YouTube接続は一切行いません）。
更新して公開.bat 内で extract_embedded_thumbs.py (--pull-downloads) の前後に実行し、
1) data/default_data.json に取得済みの YouTubeチャンネル動画（440件以上）や再生リスト分類
2) bat実行で既に補完済みの動画投稿時刻（Full動画 / Short動画 / Youtube動画 の time・dateStr・sortKey）
が、未再読込ブラウザから出力された Downloads/default_data*.json で上書き消去されるのを防ぎます。
"""

import argparse
import json
import os
import re
import sys

if hasattr(sys.stdout, 'reconfigure'):
    try:
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    except Exception:
        pass

YT_ID_RE = re.compile(
    r'(?:youtube\.com/(?:watch\?(?:.*&)?v=|shorts/|embed/|live/|v/)|youtu\.be/)([A-Za-z0-9_-]{11})',
    re.I,
)
NICO_ID_RE = re.compile(
    r'(?:nico\.ms/|nicovideo\.jp/watch/)((?:sm|nm|so)?\d+)',
    re.I,
)

def extract_existing_time(v: dict) -> str:
    if not isinstance(v, dict):
        return ''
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

def get_video_identity_key(rec: dict) -> str:
    if not isinstance(rec, dict):
        return ''
    url = str(rec.get('url') or '').strip()
    ym = YT_ID_RE.search(url)
    if ym:
        return f'yt:{ym.group(1)}'
    nm = NICO_ID_RE.search(url)
    if nm:
        return f'nc:{nm.group(1).lower()}'
    uid = str(rec.get('_uid') or '').strip()
    if uid:
        return f'uid:{uid}'
    sk = str(rec.get('sortKey') or '').strip()[:8]
    title = str(rec.get('title') or '').strip()
    return f'st:{sk}__{title}' if (sk or title) else ''

def copy_preserved_time_fields(dst: dict, src: dict) -> bool:
    if extract_existing_time(dst):
        return False
    src_time = extract_existing_time(src)
    if not src_time:
        return False
    if src.get('year') and src.get('month') and src.get('day'):
        dst['year'] = src['year']
        dst['month'] = src['month']
        dst['day'] = src['day']
    if dst.get('year') and dst.get('month') and dst.get('day'):
        mm = f"{int(dst['month']):02d}"
        dd = f"{int(dst['day']):02d}"
        dst['time'] = src_time
        dst['dateStr'] = f"{dst['year']}/{mm}/{dd} {src_time}"
        dst['sortKey'] = f"{dst['year']}{mm}{dd}{src_time.replace(':', '')}"
        return True
    return False

def do_snapshot(json_path: str, backup_path: str) -> int:
    if os.path.isfile(backup_path):
        try:
            os.remove(backup_path)
        except Exception:
            pass
    if not os.path.isfile(json_path):
        return 0
    try:
        with open(json_path, 'r', encoding='utf-8-sig') as f:
            data = json.load(f)
        if not isinstance(data, dict):
            return 0
        payload = {
            'fullVideos': data.get('fullVideos') if isinstance(data.get('fullVideos'), list) else [],
            'shortVideos': data.get('shortVideos') if isinstance(data.get('shortVideos'), list) else [],
            'youtubeVideos': data.get('youtubeVideos') if isinstance(data.get('youtubeVideos'), list) else [],
        }
        if payload['fullVideos'] or payload['shortVideos'] or payload['youtubeVideos']:
            os.makedirs(os.path.dirname(os.path.abspath(backup_path)), exist_ok=True)
            with open(backup_path, 'w', encoding='utf-8') as bf:
                json.dump(payload, bf, ensure_ascii=False, separators=(',', ':'))
    except Exception:
        pass
    return 0

def repair_corrupted_single_titles(cur_data: dict) -> int:
    releases = cur_data.get('releases')
    if not isinstance(releases, list):
        return 0
    single_re = re.compile(r'^(single|シングル|digital|digital\s*single|配信|配信シングル)$', re.I)
    counts = {}
    for rel in releases:
        if not isinstance(rel, dict) or not single_re.match(str(rel.get('type') or '').strip()):
            continue
        trs = rel.get('tracks')
        if isinstance(trs, list) and len(trs) == 1:
            rt = str(rel.get('title') or '').strip()
            if rt:
                counts[rt] = counts.get(rt, 0) + 1

    repaired = 0
    for rel in releases:
        if not isinstance(rel, dict) or not single_re.match(str(rel.get('type') or '').strip()):
            continue
        trs = rel.get('tracks')
        if not isinstance(trs, list) or len(trs) != 1 or not isinstance(trs[0], dict):
            continue
        rt = str(rel.get('title') or '').strip()
        tt = str(trs[0].get('title') or '').strip()
        if not tt or rt == tt:
            continue
        if tt.lower() in rt.lower():
            continue
        if counts.get(rt, 0) >= 2:
            rel['title'] = tt
            repaired += 1
    return repaired

def do_restore(json_path: str, backup_path: str) -> int:
    if not os.path.isfile(backup_path):
        return 0
    try:
        with open(backup_path, 'r', encoding='utf-8-sig') as bf:
            bak_obj = json.load(bf)
    except Exception:
        bak_obj = {}
    finally:
        try:
            os.remove(backup_path)
        except Exception:
            pass

    if not isinstance(bak_obj, dict) or not os.path.isfile(json_path):
        return 0

    try:
        with open(json_path, 'r', encoding='utf-8-sig') as f:
            cur_data = json.load(f)
    except Exception:
        return 0

    if not isinstance(cur_data, dict):
        return 0

    time_restored_cnt = 0

    for sec_key in ('fullVideos', 'shortVideos'):
        bak_arr = bak_obj.get(sec_key)
        cur_arr = cur_data.get(sec_key)
        if not isinstance(bak_arr, list) or not isinstance(cur_arr, list):
            continue
        bak_by_key = {}
        for b_it in bak_arr:
            k = get_video_identity_key(b_it)
            if k and extract_existing_time(b_it):
                bak_by_key[k] = b_it
        for c_it in cur_arr:
            k = get_video_identity_key(c_it)
            if k and k in bak_by_key:
                if copy_preserved_time_fields(c_it, bak_by_key[k]):
                    time_restored_cnt += 1

    backup_yt = bak_obj.get('youtubeVideos')
    cur_yt = cur_data.get('youtubeVideos')
    if not isinstance(cur_yt, list):
        cur_yt = []

    restored_cnt = 0
    cat_synced_cnt = 0

    if isinstance(backup_yt, list) and backup_yt:
        existing_by_key = {}
        for item in cur_yt:
            k = get_video_identity_key(item)
            if k:
                existing_by_key[k] = item

        need_bulk_restore = len(cur_yt) == 0 or (len(backup_yt) - len(cur_yt) >= 5)

        for b_item in backup_yt:
            if not isinstance(b_item, dict):
                continue
            k = get_video_identity_key(b_item)
            if not k:
                continue
            cur_item = existing_by_key.get(k)
            if cur_item is None:
                if need_bulk_restore:
                    cur_yt.append(b_item)
                    existing_by_key[k] = b_item
                    restored_cnt += 1
            else:
                if copy_preserved_time_fields(cur_item, b_item):
                    time_restored_cnt += 1
                if not cur_item.get('manualCategory') and b_item.get('category') and not cur_item.get('category'):
                    cur_item['category'] = b_item['category']
                    cur_item['kind'] = b_item.get('kind') or cur_item.get('kind') or '動画'
                    if not cur_item.get('manualExclude') and b_item.get('category') in ('オリジナル', '歌ってみた', 'ライブ映像', '配信', '重複'):
                        cur_item['isExcluded'] = True
                    cat_synced_cnt += 1

        if restored_cnt > 0 or cat_synced_cnt > 0:
            cur_yt.sort(key=lambda x: str(x.get('sortKey') or '') if isinstance(x, dict) else '', reverse=True)
            cur_data['youtubeVideos'] = cur_yt
            if not isinstance(cur_data.get('loadedFlags'), dict):
                cur_data['loadedFlags'] = {}
            cur_data['loadedFlags']['youtube'] = True

    single_repaired_cnt = repair_corrupted_single_titles(cur_data)
    if restored_cnt > 0 or cat_synced_cnt > 0 or time_restored_cnt > 0 or single_repaired_cnt > 0:
        with open(json_path, 'w', encoding='utf-8') as f:
            json.dump(cur_data, f, ensure_ascii=False, separators=(',', ':'))
        if restored_cnt > 0:
            print(f'[保護マージ] 既存の YouTubeチャンネル動画 {restored_cnt}件 を保持・復元しました（合計 {len(cur_yt)}件）')
        if time_restored_cnt > 0:
            print(f'[保護マージ] 取得済みの動画投稿時刻 {time_restored_cnt}件 を引き継ぎました')

    return 0

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--mode', choices=('snapshot', 'restore'), required=True)
    ap.add_argument('--json', required=True)
    ap.add_argument('--backup', required=True)
    args = ap.parse_args()
    if args.mode == 'snapshot':
        return do_snapshot(args.json, args.backup)
    return do_restore(args.json, args.backup)

if __name__ == '__main__':
    raise SystemExit(main())
