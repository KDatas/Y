#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
ビルドバージョン＆データハッシュ自動刻印スクリプト (v148)
- 更新して公開.bat / ツイキャスURLを取得.bat 等から呼び出され、index.html と data/version.json を更新
- ブラウザからの旧データ上書き等で streams[].url が欠落した場合でも、
  tools/twitcasting_url_cache.json および git HEAD から配信アーカイブURLを自動保護・復元してから刻印
"""

import argparse
import datetime
import hashlib
import json
import os
import re
import subprocess
import sys
import unicodedata

if hasattr(sys.stdout, 'reconfigure'):
    try:
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
        sys.stderr.reconfigure(encoding='utf-8', errors='replace')
    except Exception:
        pass

JST = datetime.timezone(datetime.timedelta(hours=9))
ASSET_VER_RE = re.compile(r'(\./(?:css|js)/[^"\'\s?]+\.(?:css|js))(?:\?v=[^"\'\s]*)?')
META_VER_RE = re.compile(r'(<meta\s+name="app-build-version"\s+content=")([^"]*)("\s*/?>)')
JS_CONST_VER_RE = re.compile(r"(window\.__APP_BUILD_VERSION__\s*=\s*')([^']*)(')")

def _norm_stream_title(s: str) -> str:
    s = unicodedata.normalize('NFKC', str(s or '')).lower()
    return re.sub(r'[\s\u3000・･,，、.．~〜!！?？"\'”’\-ー_()/／\\【】\[\]「」『』…]+', '', s)

def _harvest_urls_from_streams(streams_list, by_uid: dict, by_sk_title: dict, by_sk: dict):
    if not isinstance(streams_list, list):
        return 0
    sk_counts = {}
    for st in streams_list:
        if isinstance(st, dict) and st.get('sortKey'):
            sk = str(st.get('sortKey'))
            sk_counts[sk] = sk_counts.get(sk, 0) + 1

    cnt = 0
    for st in streams_list:
        if not isinstance(st, dict):
            continue
        u = str(st.get('url') or '').strip()
        if not u:
            continue
        cnt += 1
        uid = str(st.get('_uid') or '').strip()
        sk = str(st.get('sortKey') or '').strip()
        nt = _norm_stream_title(st.get('title') or '')
        if uid:
            by_uid[uid] = u
        if sk and nt:
            by_sk_title[f'{sk}__{nt}'] = u
        if sk and sk_counts.get(sk) == 1:
            by_sk[sk] = u
    return cnt

def protect_and_sync_stream_urls(root_dir: str) -> None:
    data_path = os.path.join(root_dir, 'data', 'default_data.json')
    if not os.path.isfile(data_path):
        return

    try:
        with open(data_path, 'r', encoding='utf-8-sig') as f:
            cur_data = json.load(f)
    except Exception:
        return

    streams = cur_data.get('streams')
    if not isinstance(streams, list) or not streams:
        return

    cache_path = os.path.join(root_dir, 'tools', 'twitcasting_url_cache.json')
    by_uid, by_sk_title, by_sk = {}, {}, {}

    if os.path.isfile(cache_path):
        try:
            c_obj = json.load(open(cache_path, 'r', encoding='utf-8-sig'))
            if isinstance(c_obj, dict):
                by_uid.update(c_obj.get('byUid') or {})
                by_sk_title.update(c_obj.get('bySkTitle') or {})
                by_sk.update(c_obj.get('bySk') or {})
        except Exception:
            pass

    if os.path.isdir(os.path.join(root_dir, '.git')):
        try:
            proc = subprocess.run(
                ['git', 'show', 'HEAD:data/default_data.json'],
                cwd=root_dir,
                capture_output=True,
                timeout=10,
                check=False,
            )
            if proc.returncode == 0 and proc.stdout:
                head_data = json.loads(proc.stdout.decode('utf-8-sig', errors='replace'))
                _harvest_urls_from_streams(head_data.get('streams'), by_uid, by_sk_title, by_sk)
        except Exception:
            pass

    _harvest_urls_from_streams(streams, by_uid, by_sk_title, by_sk)

    sk_counts = {}
    for st in streams:
        if isinstance(st, dict) and st.get('sortKey'):
            sk = str(st.get('sortKey'))
            sk_counts[sk] = sk_counts.get(sk, 0) + 1

    restored = 0
    active_urls = 0
    for st in streams:
        if not isinstance(st, dict):
            continue
        cur_u = str(st.get('url') or '').strip()
        if cur_u:
            active_urls += 1
            continue
        uid = str(st.get('_uid') or '').strip()
        sk = str(st.get('sortKey') or '').strip()
        nt = _norm_stream_title(st.get('title') or '')
        hit_u = (
            (uid and by_uid.get(uid)) or
            (sk and nt and by_sk_title.get(f'{sk}__{nt}')) or
            (sk and sk_counts.get(sk) == 1 and by_sk.get(sk)) or
            ''
        )
        if hit_u:
            st['url'] = hit_u
            restored += 1
            active_urls += 1

    if restored > 0:
        tmp_data = data_path + '.tmp'
        with open(tmp_data, 'w', encoding='utf-8', newline='\n') as wf:
            json.dump(cur_data, wf, ensure_ascii=False, separators=(',', ':'))
        os.replace(tmp_data, data_path)
        print(f'  [StreamURL] Restored {restored} stream archive URLs into default_data.json')

    if active_urls > 0:
        os.makedirs(os.path.dirname(cache_path), exist_ok=True)
        try:
            cache_payload = {
                'updatedAt': datetime.datetime.now(JST).isoformat(timespec='seconds'),
                'count': active_urls,
                'byUid': by_uid,
                'bySkTitle': by_sk_title,
                'bySk': by_sk,
            }
            with open(cache_path, 'w', encoding='utf-8', newline='\n') as cf:
                json.dump(cache_payload, cf, ensure_ascii=False, separators=(',', ':'))
        except Exception:
            pass
        print(f'  [StreamURL] Active stream archive URLs: {active_urls} / {len(streams)}')

def stamp_project(root_dir: str = None) -> dict:
    if not root_dir:
        root_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    root_dir = os.path.abspath(root_dir)

    protect_and_sync_stream_urls(root_dir)

    index_path = os.path.join(root_dir, 'index.html')
    ver_json_path = os.path.join(root_dir, 'data', 'version.json')
    data_json_path = os.path.join(root_dir, 'data', 'default_data.json')

    prev_ver = ''
    if os.path.isfile(ver_json_path):
        try:
            prev_obj = json.load(open(ver_json_path, 'r', encoding='utf-8'))
            prev_ver = str(prev_obj.get('version') or '')
        except Exception:
            pass

    now_jst = datetime.datetime.now(JST)
    version_str = now_jst.strftime('%Y%m%d%H%M%S')
    if prev_ver.isdigit() and int(version_str) <= int(prev_ver):
        version_str = str(int(prev_ver) + 1)

    norm_html = ''
    if os.path.isfile(index_path):
        html_txt = open(index_path, 'r', encoding='utf-8').read()
        stamped_html = ASSET_VER_RE.sub(rf'\1?v={version_str}', html_txt)
        stamped_html = META_VER_RE.sub(rf'\g<1>{version_str}\3', stamped_html)
        stamped_html = JS_CONST_VER_RE.sub(rf"\g<1>{version_str}\3", stamped_html)
        if stamped_html != html_txt:
            with open(index_path, 'w', encoding='utf-8', newline='\n') as f:
                f.write(stamped_html)
        norm_html = ASSET_VER_RE.sub(r'\1?v=__VER__', stamped_html)
        norm_html = META_VER_RE.sub(r'\g<1>__VER__\3', norm_html)
        norm_html = JS_CONST_VER_RE.sub(r"\g<1>__VER__\3", norm_html)

    data_hasher = hashlib.sha256()
    if os.path.isfile(data_json_path):
        with open(data_json_path, 'rb') as df:
            while True:
                chunk = df.read(65536)
                if not chunk:
                    break
                data_hasher.update(chunk)
    data_hash = data_hasher.hexdigest()[:12]

    code_hasher = hashlib.sha256()
    if norm_html:
        code_hasher.update(norm_html.encode('utf-8'))
    for sub in ('css', 'js'):
        sub_dir = os.path.join(root_dir, sub)
        if not os.path.isdir(sub_dir):
            continue
        rel_files = []
        for r, _, fs in os.walk(sub_dir):
            for fn in fs:
                if fn.endswith(('.css', '.js')):
                    fp = os.path.join(r, fn)
                    rel_files.append((os.path.relpath(fp, root_dir).replace('\\', '/'), fp))
        for rp, fp in sorted(rel_files):
            code_hasher.update(rp.encode('utf-8'))
            with open(fp, 'rb') as cf:
                code_hasher.update(cf.read())
    code_hash = code_hasher.hexdigest()[:12]
    content_hash = hashlib.sha256(f'{data_hash}:{code_hash}'.encode('utf-8')).hexdigest()[:12]

    payload = {
        'version': version_str,
        'dataHash': data_hash,
        'codeHash': code_hash,
        'contentHash': content_hash,
        'updatedAt': now_jst.isoformat(timespec='seconds'),
    }
    os.makedirs(os.path.dirname(ver_json_path), exist_ok=True)
    with open(ver_json_path, 'w', encoding='utf-8', newline='\n') as vf:
        vf.write(json.dumps(payload, ensure_ascii=False, separators=(',', ':')) + '\n')

    print(f'  [Version] Stamped build version: {version_str} (dataHash={data_hash})')
    return payload

def main():
    ap = argparse.ArgumentParser(description='Stamp build version and protect stream archive URLs.')
    ap.add_argument('--root', default=os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    args, _ = ap.parse_known_args()
    stamp_project(args.root)
    return 0

if __name__ == '__main__':
    raise SystemExit(main())
