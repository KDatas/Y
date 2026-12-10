#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
data/default_data.json 内に埋め込まれた base64 画像 (data:image/...) をすべて検出し、
images/thumbs/{year}/ へ個別画像ファイルとして書き出したうえで、
JSON 内の thumb を軽量な外部パス (./images/thumbs/...) へ自動置換するスクリプト。

【特徴】
  - Python 標準ライブラリのみで動作（追加パッケージ不要）
  - Pillow がインストールされている場合は幅320px・WebPへ最適化
  - --pull-downloads を付けると、Windows のダウンロードフォルダにある最新の
    default_data*.json が作業フォルダより新しい場合に自動取り込み

【使い方】
  python tools/extract_embedded_thumbs.py --json data/default_data.json --out images/thumbs --pull-downloads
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

DATA_URL_RE = re.compile(r'^data:image/([a-zA-Z0-9.+-]+);base64,(.+)$', re.S)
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

    # JSON として妥当か軽く検証
    try:
        with open(latest_dl, 'r', encoding='utf-8') as f:
            parsed = json.load(f)
        if not isinstance(parsed, dict) or 'streams' not in parsed:
            return False
    except Exception:
        return False

    os.makedirs(os.path.dirname(os.path.abspath(target_json_path)), exist_ok=True)
    shutil.copy2(latest_dl, target_json_path)
    print(f'[取り込み] Downloads の最新ファイルを取り込みました: {os.path.basename(latest_dl)}')
    return True


def save_image_bytes(raw_bytes: bytes, mime_sub: str, dest_base: str, max_width: int = 320, quality: int = 75) -> str:
    os.makedirs(os.path.dirname(dest_base), exist_ok=True)
    ext = EXT_MAP.get(mime_sub.lower(), 'webp')

    if HAS_PIL:
        dest_path = f'{dest_base}.webp'
        try:
            with Image.open(io.BytesIO(raw_bytes)) as im:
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


def main():
    parser = argparse.ArgumentParser(description='JSON内の埋め込み画像を外部ファイルへ分離してJSONを軽量化します')
    parser.add_argument('--json', default='data/default_data.json', help='対象の default_data.json パス')
    parser.add_argument('--out', default='images/thumbs', help='画像出力先フォルダ')
    parser.add_argument('--width', type=int, default=320, help='Pillow利用時の最大幅(px)')
    parser.add_argument('--quality', type=int, default=75, help='Pillow利用時のWebP品質(1-100)')
    parser.add_argument('--pull-downloads', action='store_true', help='Downloadsの新しいdefault_data*.jsonを自動取り込み')
    parser.add_argument('--no-bak', action='store_true', help='.bakバックアップを作成しない')
    args = parser.parse_args()

    if args.pull_downloads:
        pull_newer_json_from_downloads(args.json)

    if not os.path.isfile(args.json):
        print(f'[ERROR] JSONファイルが見つかりません: {args.json}')
        raise SystemExit(1)

    before_size = os.path.getsize(args.json)
    with open(args.json, 'r', encoding='utf-8') as f:
        data = json.load(f)

    extracted_count = 0
    extracted_bytes = 0
    used_rel_paths = set()

    for key, prefix in (('streams', 'st'), ('events', 'ev')):
        items = data.get(key)
        if not isinstance(items, list):
            continue
        for idx, item in enumerate(items):
            if not isinstance(item, dict):
                continue
            thumb = item.get('thumb', '')
            if not isinstance(thumb, str) or not thumb.startswith('data:image/'):
                continue
            m = DATA_URL_RE.match(thumb.strip())
            if not m:
                continue

            mime_sub = m.group(1)
            b64_data = m.group(2)
            try:
                raw_bytes = base64.b64decode(b64_data)
            except Exception as e:
                print(f'  [WARN] デコードスキップ ({key}[{idx}]): {e}')
                continue

            year_str = sanitize_token(item.get('year'), 'unknown')
            sk = sanitize_token(item.get('sortKey'), 'nodate')
            uid = sanitize_token(item.get('_uid'), f'{prefix}_{idx}')
            base_name = f'{sk}_{uid}'
            dest_base = os.path.join(args.out, year_str, base_name)

            # 同名衝突回避
            seq = 2
            while dest_base in used_rel_paths:
                dest_base = os.path.join(args.out, year_str, f'{base_name}_{seq}')
                seq += 1
            used_rel_paths.add(dest_base)

            saved_path = save_image_bytes(raw_bytes, mime_sub, dest_base, max_width=args.width, quality=args.quality)
            rel_web = './' + os.path.relpath(saved_path, start='.').replace('\\', '/')
            item['thumb'] = rel_web
            extracted_count += 1
            extracted_bytes += os.path.getsize(saved_path)

    if extracted_count > 0:
        if not args.no_bak:
            shutil.copy2(args.json, args.json + '.bak')
        with open(args.json, 'w', encoding='utf-8') as f:
            json.dump(data, f, ensure_ascii=False, indent=2)
        after_size = os.path.getsize(args.json)
        print('========================================')
        print(f'分離した画像数 : {extracted_count} 枚 ({extracted_bytes / 1024:.1f} KB)')
        print(f'JSON容量の変化 : {before_size / 1024:.1f} KB -> {after_size / 1024:.1f} KB')
        print(f'保存完了       : {args.json}')
        print('========================================')
    else:
        print(f'[OK] 埋め込み画像はありませんでした（{args.json}: {before_size / 1024:.1f} KB）')


if __name__ == '__main__':
    main()
