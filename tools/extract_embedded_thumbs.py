#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
data/default_data.json 内に埋め込まれた base64 画像 (data:image/...) をすべて検出し、
images/thumbs/{year}/ へ個別画像ファイルとして書き出したうえで、
JSON 内の値を軽量な外部パス (./images/thumbs/...) へ自動置換するスクリプト。
"""

import argparse
import base64
import glob
import io
import json
import os
import re
import shutil

try:
    from PIL import Image
    HAS_PIL = True
except ImportError:
    HAS_PIL = False

DATA_URL_RE = re.compile(r'^data:image/([a-zA-Z0-9.+-]+)(?:;[^;,]+)*;base64,(.+)$', re.S | re.I)
EXT_MAP = {
    'webp': 'webp',
    'jpeg': 'jpg',
    'jpg': 'jpg',
    'png': 'png',
    'gif': 'gif',
    'avif': 'avif',
}


def sanitize_token(val, fallback):
    s = re.sub(r'[^0-9A-Za-z_-]+', '', str(val or ''))
    return s if s else fallback


def pull_newer_json_from_downloads(target_json_path: str) -> bool:
    """Downloads フォルダに target_json_path より新しい default_data*.json があれば取り込む"""
    home = os.path.expanduser('~')
    dl_dir = os.path.join(home, 'Downloads')
    if not os.path.isdir(dl_dir):
        return False

    cands = glob.glob(os.path.join(dl_dir, 'default_data*.json'))
    if not cands:
        return False

    latest_dl = max(cands, key=os.path.getmtime)
    dl_mtime = os.path.getmtime(latest_dl)
    target_mtime = os.path.getmtime(target_json_path) if os.path.isfile(target_json_path) else 0

    if dl_mtime <= target_mtime + 1.0:
        return False

    try:
        with open(latest_dl, 'r', encoding='utf-8-sig') as f:
            parsed = json.load(f)
        if not isinstance(parsed, dict) or 'streams' not in parsed:
            return False
    except Exception:
        return False

    os.makedirs(os.path.dirname(os.path.abspath(target_json_path)), exist_ok=True)
    shutil.copy2(latest_dl, target_json_path)
    print(f'[取り込み] Downloads の最新ファイルを取り込みました: {os.path.basename(latest_dl)}')
    return True


def save_image_bytes(raw_bytes: bytes, mime_sub: str, dest_base: str, max_width: int = 1280, quality: int = 92) -> str:
    os.makedirs(os.path.dirname(dest_base), exist_ok=True)
    ext = EXT_MAP.get(mime_sub.lower(), 'webp')

    if HAS_PIL:
        dest_path = f'{dest_base}.webp'
        try:
            with Image.open(io.BytesIO(raw_bytes)) as im:
                # 既にWebPかつ上限幅以下なら再圧縮せず無劣化でそのまま書き出す
                if ext == 'webp' and im.width <= max_width:
                    with open(dest_path, 'wb') as f:
                        f.write(raw_bytes)
                    return dest_path
                if im.mode not in ('RGB', 'RGBA'):
                    im = im.convert('RGB')
                if im.width > max_width:
                    new_h = max(1, int(im.height * (max_width / im.width)))
                    im = im.resize((max_width, new_h), Image.Resampling.LANCZOS)
                im.save(dest_path, 'WEBP', quality=quality, method=6)
            return dest_path
        except Exception:
            pass

    dest_path = f'{dest_base}.{ext}'
    with open(dest_path, 'wb') as f:
        f.write(raw_bytes)
    return dest_path


def extract_recursive(node, out_dir, max_width, quality, used_paths, stats, parent_obj=None, section_prefix='img', idx_hint=0):
    if isinstance(node, dict):
        for k, v in list(node.items()):
            if isinstance(v, str) and v.lstrip().startswith('data:image/'):
                m = DATA_URL_RE.match(v.strip())
                if not m:
                    continue
                mime_sub = m.group(1)
                b64_data = re.sub(r'\s+', '', m.group(2))
                try:
                    raw_bytes = base64.b64decode(b64_data)
                except Exception as e:
                    print(f'  [WARN] デコードスキップ ({section_prefix}[{idx_hint}].{k}): {e}')
                    continue

                year_str = sanitize_token(node.get('year'), 'unknown')
                sk = sanitize_token(node.get('sortKey'), 'nodate')
                uid = sanitize_token(node.get('_uid'), f'{section_prefix}_{idx_hint}')
                base_name = f'{sk}_{uid}'
                dest_base = os.path.join(out_dir, year_str, base_name)

                seq = 2
                while dest_base in used_paths:
                    dest_base = os.path.join(out_dir, year_str, f'{base_name}_{seq}')
                    seq += 1
                used_paths.add(dest_base)

                saved_path = save_image_bytes(raw_bytes, mime_sub, dest_base, max_width=max_width, quality=quality)
                rel_web = './' + os.path.relpath(saved_path, start='.').replace('\\', '/')
                node[k] = rel_web
                stats['count'] += 1
                stats['bytes'] += os.path.getsize(saved_path)
            elif isinstance(v, (dict, list)):
                sec = k[:2] if isinstance(k, str) and len(k) >= 2 else section_prefix
                extract_recursive(v, out_dir, max_width, quality, used_paths, stats, node, sec, idx_hint)
    elif isinstance(node, list):
        for i, item in enumerate(node):
            extract_recursive(item, out_dir, max_width, quality, used_paths, stats, parent_obj, section_prefix, i)


def diagnose_json_error(json_path: str, err: json.JSONDecodeError):
    print('========================================')
    print(f'[ERROR] JSON の書式が壊れているため読み込めませんでした: {json_path}')
    print(f'        詳細: {err}')
    try:
        with open(json_path, 'r', encoding='utf-8-sig', errors='replace') as f:
            lines = f.readlines()
        has_conflict = any(
            ln.startswith(('<<<<<<<', '=======', '>>>>>>>'))
            for ln in lines[:200]
        )
        if has_conflict:
            print('        原因: Git の競合マーカー (<<<<<<< / ======= / >>>>>>>) が混入しています！')
            print('        対処: PowerShell で "git checkout HEAD -- data/default_data.json" 等で復旧してください。')
        start = max(1, err.lineno - 3)
        end = min(len(lines), err.lineno + 3)
        print(f'--- {start}〜{end}行目の内容 ---')
        for ln_no in range(start, end + 1):
            mark = '>>' if ln_no == err.lineno else '  '
            snippet = lines[ln_no - 1].rstrip('\r\n')
            if len(snippet) > 120:
                snippet = snippet[:120] + ' ...'
            print(f'{mark} {ln_no:4d}: {snippet}')
    except Exception:
        pass
    print('========================================')


def main():
    parser = argparse.ArgumentParser(description='JSON内の埋め込み画像を外部ファイルへ分離してJSONを軽量化します')
    parser.add_argument('--json', default='data/default_data.json', help='対象の default_data.json パス')
    parser.add_argument('--out', default='images/thumbs', help='画像出力先フォルダ')
    parser.add_argument('--width', type=int, default=1280, help='Pillow利用時の最大幅(px) デフォルト1280')
    parser.add_argument('--quality', type=int, default=92, help='Pillow利用時のWebP品質(1-100) デフォルト92')
    parser.add_argument('--pull-downloads', action='store_true', help='Downloadsの新しいdefault_data*.jsonを自動取り込み')
    parser.add_argument('--no-bak', action='store_true', help='.bakバックアップを作成しない')
    args = parser.parse_args()

    if args.pull_downloads:
        pull_newer_json_from_downloads(args.json)

    if not os.path.isfile(args.json):
        print(f'[ERROR] JSONファイルが見つかりません: {args.json}')
        raise SystemExit(1)

    before_size = os.path.getsize(args.json)
    try:
        with open(args.json, 'r', encoding='utf-8-sig') as f:
            data = json.load(f)
    except json.JSONDecodeError as e:
        diagnose_json_error(args.json, e)
        raise SystemExit(1)

    used_rel_paths = set()
    stats = {'count': 0, 'bytes': 0}
    extract_recursive(data, args.out, args.width, args.quality, used_rel_paths, stats)

    if not args.no_bak and stats['count'] > 0:
        shutil.copy2(args.json, args.json + '.bak')

    with open(args.json, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, separators=(',', ':'))

    after_size = os.path.getsize(args.json)
    print('========================================')
    if stats['count'] > 0:
        print(f'分離した画像数 : {stats["count"]} 枚 ({stats["bytes"] / 1024:.1f} KB)')
    else:
        print('分離した画像数 : 0 枚（新規の埋め込み画像なし）')
    print(f'JSON容量の変化 : {before_size / 1024:.1f} KB -> {after_size / 1024:.1f} KB')
    print(f'保存完了       : {args.json}')
    print('========================================')


if __name__ == '__main__':
    main()
