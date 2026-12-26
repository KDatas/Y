#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
公開ビルドバージョン自動刻印スクリプト（ネットワーク通信なし・標準ライブラリのみ）。
更新して公開.bat 実行時に：
  1) data/default_data.json および index.html / css / js の内容ハッシュを計算
  2) 前回刻印時から変更がある場合（または data/version.json 未作成時）、
     日本時間のビルド番号 (YYYYMMDDHHMMSS) を発行し、
     ・index.html 内の全 CSS / JS の ?v=... パラメータとビルドメタ情報を一括更新
     ・data/version.json に最新バージョン番号とハッシュを保存
  ※変更が一切ない場合はファイルを書き換えないため、不要な空コミットは発生しません。
"""

import argparse
import datetime
import hashlib
import json
import os
import re
import sys

if hasattr(sys.stdout, 'reconfigure'):
    try:
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    except Exception:
        pass

JST = datetime.timezone(datetime.timedelta(hours=9))

ASSET_VER_RE = re.compile(r'(\./(?:css|js)/[^"\'\s?]+\.(?:css|js))(?:\?v=[^"\'\s]*)?')
META_VER_RE = re.compile(r'(<meta\s+name="app-build-version"\s+content=")([^"]*)("\s*/?>)')
JS_CONST_VER_RE = re.compile(r"(window\.__APP_BUILD_VERSION__\s*=\s*')([^']*)(')")

def normalize_html_for_hash(html_text: str) -> bytes:
    s = ASSET_VER_RE.sub(r'\1?v=__VER__', html_text)
    s = META_VER_RE.sub(r'\g<1>__VER__\3', s)
    s = JS_CONST_VER_RE.sub(r"\g<1>__VER__\3", s)
    return s.encode('utf-8')

def compute_project_hashes(root_dir: str):
    data_path = os.path.join(root_dir, 'data', 'default_data.json')
    data_hasher = hashlib.sha256()
    if os.path.isfile(data_path):
        with open(data_path, 'rb') as f:
            while True:
                chunk = f.read(65536)
                if not chunk:
                    break
                data_hasher.update(chunk)
    data_hash = data_hasher.hexdigest()[:12]

    code_hasher = hashlib.sha256()
    html_path = os.path.join(root_dir, 'index.html')
    if os.path.isfile(html_path):
        with open(html_path, 'r', encoding='utf-8-sig') as f:
            code_hasher.update(normalize_html_for_hash(f.read()))

    for sub in ('css', 'js'):
        sub_dir = os.path.join(root_dir, sub)
        if not os.path.isdir(sub_dir):
            continue
        rel_files = []
        for r, _, fs in os.walk(sub_dir):
            for fn in fs:
                if fn.endswith(('.css', '.js')):
                    full_p = os.path.join(r, fn)
                    rel_files.append((os.path.relpath(full_p, root_dir).replace('\\', '/'), full_p))
        for rel_p, full_p in sorted(rel_files):
            code_hasher.update(rel_p.encode('utf-8'))
            with open(full_p, 'rb') as f:
                code_hasher.update(f.read())

    code_hash = code_hasher.hexdigest()[:12]
    total_hash = hashlib.sha256(f'{data_hash}:{code_hash}'.encode('utf-8')).hexdigest()[:12]
    return data_hash, code_hash, total_hash

def is_html_already_stamped(html_text: str, ver: str) -> bool:
    if not ver:
        return False
    m_meta = META_VER_RE.search(html_text)
    if not m_meta or m_meta.group(2) != ver:
        return False
    m_js = JS_CONST_VER_RE.search(html_text)
    if not m_js or m_js.group(2) != ver:
        return False
    for m in re.finditer(r'\./(?:css|js)/[^"\'\s?]+\.(?:css|js)(?:\?v=([^"\'\s]*))?', html_text):
        if m.group(1) != ver:
            return False
    return True

def apply_version_to_html(html_text: str, ver: str) -> str:
    s = ASSET_VER_RE.sub(rf'\1?v={ver}', html_text)
    s = META_VER_RE.sub(rf'\g<1>{ver}\3', s)
    s = JS_CONST_VER_RE.sub(rf"\g<1>{ver}\3", s)
    return s

def stamp_project(root_dir: str, force: bool = False) -> int:
    html_path = os.path.join(root_dir, 'index.html')
    if not os.path.isfile(html_path):
        print(f'[WARN] index.html not found in {root_dir}')
        return 0

    ver_json_path = os.path.join(root_dir, 'data', 'version.json')
    data_hash, code_hash, content_hash = compute_project_hashes(root_dir)

    with open(html_path, 'r', encoding='utf-8-sig') as f:
        html_text = f.read()

    prev_ver = ''
    prev_content_hash = ''
    if os.path.isfile(ver_json_path):
        try:
            with open(ver_json_path, 'r', encoding='utf-8-sig') as vf:
                prev_obj = json.load(vf)
            if isinstance(prev_obj, dict):
                prev_ver = str(prev_obj.get('version') or '').strip()
                prev_content_hash = str(prev_obj.get('contentHash') or '').strip()
        except Exception:
            pass

    if (
        not force
        and prev_ver
        and prev_content_hash == content_hash
        and is_html_already_stamped(html_text, prev_ver)
    ):
        print(f'  [Version] Already up-to-date ({prev_ver})')
        return 0

    now_jst = datetime.datetime.now(JST)
    cand_ver = now_jst.strftime('%Y%m%d%H%M%S')
    if prev_ver.isdigit() and cand_ver.isdigit() and int(cand_ver) <= int(prev_ver):
        cand_ver = str(int(prev_ver) + 1)

    updated_html = apply_version_to_html(html_text, cand_ver)
    with open(html_path, 'w', encoding='utf-8', newline='\n') as f:
        f.write(updated_html)

    os.makedirs(os.path.dirname(ver_json_path), exist_ok=True)
    ver_payload = {
        'version': cand_ver,
        'dataHash': data_hash,
        'codeHash': code_hash,
        'contentHash': content_hash,
        'updatedAt': now_jst.isoformat(timespec='seconds'),
    }
    with open(ver_json_path, 'w', encoding='utf-8', newline='\n') as vf:
        json.dump(ver_payload, vf, ensure_ascii=False, separators=(',', ':'))

    print(f'  [Version] Stamped build version: {cand_ver} (dataHash={data_hash})')
    return 0

def main():
    ap = argparse.ArgumentParser(description='index.html と data/version.json に最新ビルドバージョンを刻印します')
    ap.add_argument('--root', default='.', help='プロジェクトルートフォルダ')
    ap.add_argument('--force', action='store_true', help='変更がなくても強制的に新しいバージョン番号を発行する')
    args = ap.parse_args()
    return stamp_project(os.path.abspath(args.root), force=args.force)

if __name__ == '__main__':
    raise SystemExit(main())
