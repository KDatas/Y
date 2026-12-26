#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
ローカル JSON 保護マージ用ヘルパー（ネットワーク通信・YouTube接続は一切行いません）。
更新して公開.bat 内で extract_embedded_thumbs.py (--pull-downloads) の前後に実行し、
ブラウザ側から出力された Downloads/default_data*.json に最新の youtubeVideos が未反映だった場合でも、
data/default_data.json に取得済みの YouTubeチャンネル動画（440件以上）が上書き消去・減少するのを防ぎます。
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
    r'(?:youtube\.com/(?:watch\?(?:.*&)?v=|shorts/|embed/|live/)|youtu\.be/)([A-Za-z0-9_-]{11})',
    re.I,
)

def get_video_identity_key(rec: dict) -> str:
    if not isinstance(rec, dict):
        return ''
    m = YT_ID_RE.search(str(rec.get('url') or ''))
    if m:
        return f'yt:{m.group(1)}'
    uid = str(rec.get('_uid') or '').strip()
    if uid:
        return f'uid:{uid}'
    sk = str(rec.get('sortKey') or '').strip()
    title = str(rec.get('title') or '').strip()
    return f'st:{sk}__{title}' if (sk or title) else ''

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
        yt_list = data.get('youtubeVideos')
        if isinstance(yt_list, list) and len(yt_list) > 0:
            os.makedirs(os.path.dirname(os.path.abspath(backup_path)), exist_ok=True)
            with open(backup_path, 'w', encoding='utf-8') as bf:
                json.dump({'youtubeVideos': yt_list}, bf, ensure_ascii=False, separators=(',', ':'))
    except Exception:
        pass
    return 0

def do_restore(json_path: str, backup_path: str) -> int:
    if not os.path.isfile(backup_path):
        return 0
    try:
        with open(backup_path, 'r', encoding='utf-8-sig') as bf:
            bak_obj = json.load(bf)
        backup_yt = bak_obj.get('youtubeVideos') if isinstance(bak_obj, dict) else []
    except Exception:
        backup_yt = []
    finally:
        try:
            os.remove(backup_path)
        except Exception:
            pass

    if not isinstance(backup_yt, list) or not backup_yt or not os.path.isfile(json_path):
        return 0

    try:
        with open(json_path, 'r', encoding='utf-8-sig') as f:
            cur_data = json.load(f)
    except Exception:
        return 0

    if not isinstance(cur_data, dict):
        return 0

    cur_yt = cur_data.get('youtubeVideos')
    if not isinstance(cur_yt, list):
        cur_yt = []

    # Downloads 取り込みによって件数が大きく減っている（未再読込ブラウザからの出力等）場合のみ不足分を保護復元
    if not (len(cur_yt) == 0 or (len(backup_yt) - len(cur_yt) >= 5)):
        return 0

    existing_keys = set()
    for item in cur_yt:
        k = get_video_identity_key(item)
        if k:
            existing_keys.add(k)

    restored_cnt = 0
    for b_item in backup_yt:
        k = get_video_identity_key(b_item)
        if not k or k in existing_keys:
            continue
        cur_yt.append(b_item)
        existing_keys.add(k)
        restored_cnt += 1

    if restored_cnt > 0:
        cur_yt.sort(key=lambda x: str(x.get('sortKey') or '') if isinstance(x, dict) else '', reverse=True)
        cur_data['youtubeVideos'] = cur_yt
        if not isinstance(cur_data.get('loadedFlags'), dict):
            cur_data['loadedFlags'] = {}
        cur_data['loadedFlags']['youtube'] = True
        with open(json_path, 'w', encoding='utf-8') as f:
            json.dump(cur_data, f, ensure_ascii=False, separators=(',', ':'))
        print(f'[保護マージ] 既存の YouTubeチャンネル動画 {restored_cnt}件 を保持・復元しました（合計 {len(cur_yt)}件）')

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
