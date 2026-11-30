#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
NotionのHTMLエクスポート（サブページ＋画像込みのZIPまたは解凍フォルダ）から
各配信のサムネイル画像を抽出し、WebPへ軽量リサイズして
images/thumbs/{year}/ に配置＋ default_data.json へ自動紐づけするスクリプト。

【事前準備（推奨：画像軽量化のため）】
  pip install pillow beautifulsoup4

【使い方】
  python tools/build_stream_thumbs.py --export "Export-xxxx.zip" --json "data/default_data.json" --out "images/thumbs"

※ すでに紐づけ済み＆画像が存在する配信は自動でスキップするため、
   2回目以降は新しく追加された配信の差分だけを高速に処理できます。
"""

import argparse
import io
import json
import os
import re
import shutil
import tempfile
import urllib.parse
import zipfile
from collections import defaultdict

try:
    from bs4 import BeautifulSoup
except ImportError:
    BeautifulSoup = None

try:
    from PIL import Image
    HAS_PIL = True
except ImportError:
    HAS_PIL = False


IMAGE_EXTS = {'.jpg', '.jpeg', '.png', '.webp', '.gif', '.bmp', '.avif'}


def normalize_title(s: str) -> str:
    if not s:
        return ''
    s = s.lower()
    s = re.sub(r'[\s\u3000\r\n]+', '', s)
    s = re.sub(r'[!！?？「」『』【】()（）\[\]・.,、。~〜ー\-_…]+', '', s)
    return s


def parse_datetime_str(text: str):
    """'2026年11月30日 0:17' や '2026-11-30T00:17' から YYYYMMDDHHMM を返す"""
    if not text:
        return None
    s = str(text).strip()
    # ISO形式: 2026-11-30T00:17
    m = re.search(r'(\d{4})-(\d{1,2})-(\d{1,2})[T ](\d{1,2}):(\d{1,2})', s)
    if m:
        y, mo, d, h, mi = map(int, m.groups())
        return f'{y:04d}{mo:02d}{d:02d}{h:02d}{mi:02d}'
    # 日本語形式: 2026年11月30日 0:17
    m = re.search(r'(\d{4})\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日(?:\s*(\d{1,2})\s*[:：時]\s*(\d{1,2}))?', s)
    if m:
        y, mo, d = int(m.group(1)), int(m.group(2)), int(m.group(3))
        h = int(m.group(4)) if m.group(4) is not None else 0
        mi = int(m.group(5)) if m.group(5) is not None else 0
        return f'{y:04d}{mo:02d}{d:02d}{h:02d}{mi:02d}'
    # スラッシュ形式: 2026/11/30 0:17
    m = re.search(r'(\d{4})/(\d{1,2})/(\d{1,2})(?:\s+(\d{1,2}):(\d{1,2}))?', s)
    if m:
        y, mo, d = int(m.group(1)), int(m.group(2)), int(m.group(3))
        h = int(m.group(4)) if m.group(4) is not None else 0
        mi = int(m.group(5)) if m.group(5) is not None else 0
        return f'{y:04d}{mo:02d}{d:02d}{h:02d}{mi:02d}'
    return None


def extract_zip_recursive(zip_path: str, dest_dir: str):
    """NotionのエクスポートZIP（中にさらにZIPが入っている場合も含む）を再帰解凍"""
    with zipfile.ZipFile(zip_path, 'r') as zf:
        zf.extractall(dest_dir)
    for root, _, files in os.walk(dest_dir):
        for fn in files:
            if fn.lower().endswith('.zip'):
                inner_zip = os.path.join(root, fn)
                inner_dir = os.path.join(root, os.path.splitext(fn)[0])
                os.makedirs(inner_dir, exist_ok=True)
                try:
                    with zipfile.ZipFile(inner_zip, 'r') as izf:
                        izf.extractall(inner_dir)
                except Exception as e:
                    print(f'  [WARN] 内部ZIP解凍スキップ: {inner_zip} ({e})')


def is_local_image_src(src: str) -> bool:
    if not src:
        return False
    low = src.strip().lower()
    if low.startswith(('http://', 'https://', 'data:', '//')):
        return False
    clean = urllib.parse.unquote(src.split('?')[0].split('#')[0])
    ext = os.path.splitext(clean)[1].lower()
    return ext in IMAGE_EXTS


def resolve_local_image(html_path: str, src: str):
    clean = urllib.parse.unquote(src.split('?')[0].split('#')[0])
    cand = os.path.normpath(os.path.join(os.path.dirname(html_path), clean))
    if os.path.isfile(cand):
        return cand
    return None


def parse_notion_subpage(html_path: str):
    """サブページHTMLから (title, sort_key, image_abs_path) を抽出"""
    try:
        with open(html_path, 'r', encoding='utf-8', errors='ignore') as f:
            raw = f.read()
    except Exception:
        return None

    # データベース一覧ページ（table.collection-content を持つ）はスキップ
    if 'class="collection-content"' in raw:
        return None

    title = ''
    sort_key = None
    img_path = None

    if BeautifulSoup is not None:
        soup = BeautifulSoup(raw, 'html.parser')
        h1 = soup.find('h1', class_='page-title')
        if h1:
            title = h1.get_text(strip=True)
        elif soup.title:
            title = soup.title.get_text(strip=True)

        # 日時抽出（<time> タグ優先）
        for t in soup.find_all('time'):
            sk = parse_datetime_str(t.get('datetime') or t.get_text(strip=True))
            if sk:
                sort_key = sk
                break

        # 画像抽出：カバー画像 → 本文・プロパティ内のローカル画像（アイコン除外）
        cover = soup.find('img', class_='page-cover-image')
        if cover and is_local_image_src(cover.get('src', '')):
            img_path = resolve_local_image(html_path, cover.get('src'))

        if not img_path:
            for img in soup.find_all('img'):
                classes = img.get('class') or []
                if any(c in ('icon', 'notion-static-icon', 'user-icon') for c in classes):
                    continue
                src = img.get('src', '')
                if is_local_image_src(src):
                    resolved = resolve_local_image(html_path, src)
                    if resolved:
                        img_path = resolved
                        break
    else:
        # BeautifulSoup未インストール時の簡易フォールバック
        m_t = re.search(r'<h1[^>]*class="page-title"[^>]*>(.*?)</h1>', raw, re.S)
        if m_t:
            title = re.sub(r'<[^>]+>', '', m_t.group(1)).strip()
        m_dt = re.search(r'<time[^>]*datetime="([^"]+)"', raw) or re.search(r'<time[^>]*>(.*?)</time>', raw)
        if m_dt:
            sort_key = parse_datetime_str(m_dt.group(1))
        for m_img in re.finditer(r'<img[^>]+src="([^"]+)"', raw):
            src = m_img.group(1)
            if is_local_image_src(src):
                resolved = resolve_local_image(html_path, src)
                if resolved:
                    img_path = resolved
                    break

    if not img_path:
        return None
    return {'title': title, 'norm_title': normalize_title(title), 'sortKey': sort_key, 'img_path': img_path}


def save_resized_thumb(src_img_path: str, dest_base_path: str, max_width: int = 320, quality: int = 75) -> str:
    """画像をWebPにリサイズ保存（Pillow未導入時は元拡張子のままコピー）"""
    os.makedirs(os.path.dirname(dest_base_path), exist_ok=True)
    if HAS_PIL:
        dest_path = dest_base_path + '.webp'
        with Image.open(src_img_path) as im:
            im = im.convert('RGB')
            if im.width > max_width:
                new_h = max(1, int(im.height * (max_width / im.width)))
                im = im.resize((max_width, new_h), Image.Resampling.LANCZOS)
            im.save(dest_path, 'WEBP', quality=quality, method=6)
        return dest_path
    else:
        ext = os.path.splitext(src_img_path)[1].lower() or '.jpg'
        dest_path = dest_base_path + ext
        shutil.copy2(src_img_path, dest_path)
        return dest_path


def main():
    parser = argparse.ArgumentParser(description='Notionエクスポートから配信サムネを抽出し default_data.json に紐づけます')
    parser.add_argument('--export', required=True, help='NotionエクスポートのZIPファイル または 解凍済みフォルダ')
    parser.add_argument('--json', default='data/default_data.json', help='対象の default_data.json パス')
    parser.add_argument('--out', default='images/thumbs', help='サムネ画像の出力先フォルダ')
    parser.add_argument('--width', type=int, default=320, help='サムネ最大幅(px) デフォルト320')
    parser.add_argument('--quality', type=int, default=75, help='WebP品質(1-100) デフォルト75')
    parser.add_argument('--force', action='store_true', help='既存の紐づけ・画像も上書き再生成する')
    args = parser.parse_args()

    if not os.path.exists(args.json):
        print(f'[ERROR] JSONファイルが見つかりません: {args.json}')
        return

    with open(args.json, 'r', encoding='utf-8') as f:
        data = json.load(f)

    streams = data.get('streams', [])
    print(f'読み込み配信数: {len(streams)}件 (Pillow: {"ON" if HAS_PIL else "OFF - pip install pillow 推奨"})')

    temp_dir = None
    scan_root = args.export
    if os.path.isfile(args.export) and args.export.lower().endswith('.zip'):
        temp_dir = tempfile.mkdtemp(prefix='notion_export_')
        print(f'ZIP解凍中: {args.export} ...')
        extract_zip_recursive(args.export, temp_dir)
        scan_root = temp_dir

    try:
        pages = []
        for root, _, files in os.walk(scan_root):
            for fn in files:
                if fn.lower().endswith('.html'):
                    info = parse_notion_subpage(os.path.join(root, fn))
                    if info:
                        pages.append(info)
        print(f'サムネ付きサブページ検出数: {len(pages)}件')

        # 検索用インデックス構築
        by_dt = defaultdict(list)
        by_day = defaultdict(list)
        for p in pages:
            if p['sortKey']:
                by_dt[p['sortKey']].append(p)
                by_day[p['sortKey'][:8]].append(p)

        matched = 0
        skipped = 0
        unmatched = 0
        total_bytes = 0

        for s in streams:
            existing = s.get('thumb', '')
            if existing and not args.force:
                local_check = existing.lstrip('./')
                if os.path.isfile(local_check):
                    skipped += 1
                    total_bytes += os.path.getsize(local_check)
                    continue

            sk = str(s.get('sortKey', ''))
            s_norm = normalize_title(s.get('title', ''))
            hit = None

            # 1. 日時完全一致 + タイトル一致
            cands = by_dt.get(sk, [])
            if len(cands) == 1:
                hit = cands[0]
            elif len(cands) > 1:
                for c in cands:
                    if c['norm_title'] and c['norm_title'] == s_norm:
                        hit = c
                        break
                if not hit:
                    hit = cands[0]

            # 2. 日付一致 + タイトル一致（時刻ズレ対策）
            if not hit and len(sk) >= 8 and s_norm:
                for c in by_day.get(sk[:8], []):
                    if c['norm_title'] and (c['norm_title'] == s_norm or s_norm in c['norm_title'] or c['norm_title'] in s_norm):
                        hit = c
                        break

            if hit:
                year_str = str(s.get('year', 'unknown'))
                uid = s.get('_uid', 'id')
                safe_name = f'{sk}_{uid}'
                dest_base = os.path.join(args.out, year_str, safe_name)
                saved_path = save_resized_thumb(hit['img_path'], dest_base, max_width=args.width, quality=args.quality)
                rel_web = './' + os.path.relpath(saved_path, start='.').replace('\\', '/')
                s['thumb'] = rel_web
                matched += 1
                total_bytes += os.path.getsize(saved_path)
            else:
                unmatched += 1

        # バックアップ保存＆JSON上書き
        shutil.copy2(args.json, args.json + '.bak')
        with open(args.json, 'w', encoding='utf-8') as f:
            json.dump(data, f, ensure_ascii=False, indent=2)

        mb = total_bytes / (1024 * 1024)
        print('========================================')
        print(f'新規紐づけ: {matched}件')
        print(f'既存スキップ: {skipped}件')
        print(f'未マッチ: {unmatched}件')
        print(f'サムネ合計容量: {mb:.2f} MB')
        print(f'保存完了: {args.json} (バックアップ: {args.json}.bak)')
        print('========================================')
    finally:
        if temp_dir and os.path.exists(temp_dir):
            shutil.rmtree(temp_dir, ignore_errors=True)


if __name__ == '__main__':
    main()
