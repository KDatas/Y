#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
ツイキャス配信アーカイブURL 一括取得＆自動紐づけスクリプト（標準ライブラリのみ・APIキー不要）。

主な機能:
  1) 指定したツイキャスアカウント（既定: yukimin_2525, iekara_denaiyo）の録画履歴ページ
     (/show/ および「非公開の録画も表示」フィルター有効状態) を自動巡回し、録画ID・URL・開始日時・再生時間・タイトルを収集
  2) <time datetime="..."> / Unixタイムスタンプからの正確な日本時間 (JST) 変換に加え、
     プレーンテキスト日時しか無い場合でも既存配信データとの照合でタイムゾーン差（PST/PDT/UTC/JST）を自動補正
  3) data/default_data.json の streams と「開始日時 ＋ 配信時間 ＋ タイトル類似度」で1対1の高精度マッチングを行い、
     誤紐づけを防ぎながら各配信レコードに url ("https://twitcasting.tv/.../movie/...") を保存
  4) オプションで公式 TwitCasting API v2 トークン、Cookieファイル (tools/twitcasting_cookies.txt)、
     またはブラウザ保存HTMLフォルダ (tools/twitcasting_html/) からの補完読込にも対応
"""

import argparse
import base64
import datetime
import difflib
import html as html_mod
import http.cookiejar
import json
import os
import re
import ssl
import subprocess
import sys
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request

if hasattr(sys.stdout, 'reconfigure'):
    try:
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
        sys.stderr.reconfigure(encoding='utf-8', errors='replace')
    except Exception:
        pass

JST = datetime.timezone(datetime.timedelta(hours=9))
DEFAULT_USERS = ['yukimin_2525', 'iekara_denaiyo']
USER_AGENT = (
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) '
    'AppleWebKit/537.36 (KHTML, like Gecko) '
    'Chrome/131.0.0.0 Safari/537.36'
)

NON_TC_TAG_RE = re.compile(r'^(?:youtubelive|youtube\s*live|スペース|space|ニコ生)$/i')
NON_TC_URL_RE = re.compile(r'(?:youtube\.com|youtu\.be|nicovideo\.jp|x\.com|twitter\.com|bilibili\.com)', re.I)

def clean_one_line(s: str) -> str:
    s = html_mod.unescape(str(s or ''))
    s = re.sub(r'<[^>]+>', ' ', s)
    s = re.sub(r'[\r\n\t\u3000]+', ' ', s)
    s = re.sub(r'\s{2,}', ' ', s).strip()
    return s

def normalize_title_for_match(s: str) -> str:
    s = clean_one_line(s)
    s = re.sub(r'^(?:録画|LIVE|ライブ)\s*[:：]\s*', '', s, flags=re.I)
    s = re.sub(r'\s*-\s*20\d{2}年\d{1,2}月\d{1,2}日\s*-\s*ツイキャス.*$', '', s)
    s = unicodedata.normalize('NFKC', s).lower()
    s = re.sub(r'[\u30a1-\u30f6]', lambda m: chr(ord(m.group(0)) - 0x60), s)
    s = re.sub(r'[\s・･,，、.．~〜!！?？"\'”’`´\-ー_()/／\\【】\[\]「」『』<>＜＞…♡♥★☆♪♫]+', '', s)
    return s

def parse_hms_to_seconds(s: str):
    if not s:
        return None
    m = re.match(r'^(\d{1,3}):(\d{2}):(\d{2})$', s.strip())
    if m:
        return int(m.group(1)) * 3600 + int(m.group(2)) * 60 + int(m.group(3))
    m2 = re.match(r'^(\d{1,3}):(\d{2})$', s.strip())
    if m2:
        return int(m2.group(1)) * 60 + int(m2.group(2))
    return None

def parse_stream_jst_dt(stream_obj: dict):
    ds = str(stream_obj.get('dateStr') or '').strip()
    m = re.match(r'^(\d{4})[/-](\d{1,2})[/-](\d{1,2})(?:\s+(\d{1,2}):(\d{2}))?', ds)
    if m:
        y, mo, d = int(m.group(1)), int(m.group(2)), int(m.group(3))
        hh = int(m.group(4)) if m.group(4) is not None else int(stream_obj.get('hour') or 0)
        mm = int(m.group(5)) if m.group(5) is not None else 0
        try:
            return datetime.datetime(y, mo, d, min(23, max(0, hh)), min(59, max(0, mm)), tzinfo=JST)
        except ValueError:
            return None
    y = stream_obj.get('year')
    mo = stream_obj.get('month')
    d = stream_obj.get('day')
    if y and mo and d:
        hh = int(stream_obj.get('hour') or 0)
        try:
            return datetime.datetime(int(y), int(mo), int(d), min(23, max(0, hh)), 0, tzinfo=JST)
        except ValueError:
            return None
    return None

def parse_iso_or_epoch_to_jst(raw_val: str):
    v = str(raw_val or '').strip()
    if not v:
        return None
    if re.match(r'^\d{9,13}$', v):
        ts = int(v)
        if ts > 10_000_000_000:
            ts = ts // 1000
        try:
            return datetime.datetime.fromtimestamp(ts, tz=JST)
        except Exception:
            return None
    # ISO 8601 (e.g. 2026-11-11T14:54:00Z or 2026-11-11T23:54:00+09:00)
    iso_v = v.replace('Z', '+00:00')
    iso_v = re.sub(r'([+-]\d{2})(\d{2})$', r'\1:\2', iso_v)
    try:
        dt = datetime.datetime.fromisoformat(iso_v)
        if dt.tzinfo is not None:
            return dt.astimezone(JST)
    except Exception:
        pass
    return None

def build_http_opener(cookie_path: str = ''):
    cj = http.cookiejar.MozillaCookieJar()
    if cookie_path and os.path.isfile(cookie_path):
        try:
            cj.load(cookie_path, ignore_discard=True, ignore_expires=True)
            print(f'  [Cookie] Loaded cookies from {cookie_path}')
        except Exception:
            # プレーンな "k=v; k2=v2" テキストにも対応
            pass

    for name, val in [('lang', 'ja'), ('tc_lang', 'ja'), ('time_zone', 'Asia/Tokyo'), ('tz', 'Asia/Tokyo')]:
        ck = http.cookiejar.Cookie(
            version=0, name=name, value=val, port=None, port_specified=False,
            domain='.twitcasting.tv', domain_specified=True, domain_initial_dot=True,
            path='/', path_specified=True, secure=True, expires=None, discard=True,
            comment=None, comment_url=None, rest={}, rfc2109=False
        )
        cj.set_cookie(ck)

    ctx = ssl.create_default_context()
    opener = urllib.request.build_opener(
        urllib.request.HTTPSHandler(context=ctx),
        urllib.request.HTTPCookieProcessor(cj)
    )
    return opener

def fetch_html(opener, url: str, data: bytes = None, extra_headers: dict = None, retries: int = 3):
    headers = {
        'User-Agent': USER_AGENT,
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'ja,en-US;q=0.9,en;q=0.8',
        'Referer': 'https://twitcasting.tv/',
    }
    if extra_headers:
        headers.update(extra_headers)

    for attempt in range(retries):
        req = urllib.request.Request(url, data=data, headers=headers)
        try:
            with opener.open(req, timeout=20) as resp:
                raw = resp.read()
                charset = resp.headers.get_content_charset() or 'utf-8'
                return raw.decode(charset, errors='replace'), resp.geturl()
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return '', url
            if e.code in (429, 500, 502, 503, 504) and attempt + 1 < retries:
                time.sleep(1.8 * (attempt + 1))
                continue
            return '', url
        except Exception:
            if attempt + 1 < retries:
                time.sleep(1.2 * (attempt + 1))
                continue
            return '', url
    return '', url

def extract_movies_from_html(html_text: str, target_user: str):
    """
    ツイキャスの /show/ 一覧HTML・トップページHTML・個別録画ページHTMLから録画メタデータを抽出する。
    """
    results = {}
    if not html_text:
        return results

    u_esc = re.escape(target_user)
    link_re = re.compile(
        rf'<a\b[^>]*?\bhref=["\'](?:https?://twitcasting\.tv)?/{u_esc}/movie/(\d+)["\'][^>]*>([\s\S]*?)</a>',
        re.I
    )
    matches = list(link_re.finditer(html_text))

    # 単一録画ページ (/movie/ID) 自身の <meta property="og:url"> にも対応
    og_url_m = re.search(
        rf'property=["\']og:url["\'][^>]*content=["\']https?://twitcasting\.tv/{u_esc}/movie/(\d+)["\']',
        html_text, re.I
    ) or re.search(
        rf'content=["\']https?://twitcasting\.tv/{u_esc}/movie/(\d+)["\'][^>]*property=["\']og:url["\']',
        html_text, re.I
    )
    if og_url_m:
        mid = og_url_m.group(1)
        rec = parse_single_movie_page_html(html_text, target_user, mid)
        if rec:
            results[mid] = rec

    if not matches:
        return results

    # 同一 movie_id のアンカー群を束ね、カード単位のHTMLブロックを切り出して解析する
    first_pos_by_id = {}
    anchors_by_id = {}
    ordered_ids = []
    for m in matches:
        mid = m.group(1)
        if mid not in first_pos_by_id:
            first_pos_by_id[mid] = m.start()
            anchors_by_id[mid] = []
            ordered_ids.append(mid)
        anchors_by_id[mid].append(m)

    for idx, mid in enumerate(ordered_ids):
        start_pos = max(0, first_pos_by_id[mid] - 320)
        if idx + 1 < len(ordered_ids):
            next_id = ordered_ids[idx + 1]
            end_pos = min(len(html_text), first_pos_by_id[next_id] + 40)
        else:
            end_pos = min(len(html_text), anchors_by_id[mid][-1].end() + 900)
        block = html_text[start_pos:end_pos]

        # 1) タイトル抽出
        cand_titles = []
        for am in anchors_by_id[mid]:
            tag_open = am.group(0).split('>', 1)[0]
            t_attr = re.search(r'\btitle=["\']([^"\']+)["\']', tag_open, re.I)
            if t_attr:
                cand_titles.append(clean_one_line(t_attr.group(1)))
            inner_txt = clean_one_line(am.group(2))
            if inner_txt and not re.match(r'^(?:\d{1,2}:\d{2}(?::\d{2})?|再生|視聴|録画)$', inner_txt):
                cand_titles.append(inner_txt)

        for cls_m in re.finditer(r'class=["\'][^"\']*title[^"\']*["\'][^>]*>([\s\S]*?)</', block, re.I):
            t_txt = clean_one_line(cls_m.group(1))
            if t_txt:
                cand_titles.append(t_txt)

        title = ''
        for ct in cand_titles:
            cleaned = re.sub(r'^(?:録画|LIVE|ライブ)\s*[:：]\s*', '', ct).strip()
            cleaned = re.sub(r'\s*#\d{7,}\s*$', '', cleaned).strip()
            if len(cleaned) > len(title):
                title = cleaned

        # 2) 時刻抽出 (ISO datetime / Unix epoch 最優先 -> プレーンテキスト日時フォールバック)
        exact_jst = None
        for tm_m in re.finditer(r'(?:datetime|data-timestamp|data-time|data-started-at)=["\']([^"\']+)["\']', block, re.I):
            dt_cand = parse_iso_or_epoch_to_jst(tm_m.group(1))
            if dt_cand and dt_cand.year >= 2018:
                exact_jst = dt_cand
                break

        raw_naive_dt = None
        has_time_in_raw = False
        plain_block = clean_one_line(block)
        dt_m = re.search(r'(20\d{2})[/-](\d{1,2})[/-](\d{1,2})\s+(\d{1,2}):(\d{2})(?::(\d{2}))?', plain_block)
        if not dt_m:
            dt_m = re.search(r'(20\d{2})年(\d{1,2})月(\d{1,2})日\s*(\d{1,2}):(\d{2})(?::(\d{2}))?', plain_block)
        if dt_m:
            try:
                raw_naive_dt = datetime.datetime(
                    int(dt_m.group(1)), int(dt_m.group(2)), int(dt_m.group(3)),
                    int(dt_m.group(4)), int(dt_m.group(5)), int(dt_m.group(6) or 0)
                )
                has_time_in_raw = True
            except ValueError:
                pass
        else:
            d_only = re.search(r'(20\d{2})(?:[/-]|年)(\d{1,2})(?:[/-]|月)(\d{1,2})日?', plain_block)
            if d_only:
                try:
                    raw_naive_dt = datetime.datetime(
                        int(d_only.group(1)), int(d_only.group(2)), int(d_only.group(3)), 0, 0
                    )
                except ValueError:
                    pass

        # 3) 再生時間抽出 (日付文字列を除去してから HH:MM:SS / MM:SS を検出)
        dur_sec = None
        dur_cls = re.search(r'class=["\'][^"\']*duration[^"\']*["\'][^>]*>([\s\S]*?)</', block, re.I)
        if dur_cls:
            dur_sec = parse_hms_to_seconds(clean_one_line(dur_cls.group(1)))
        if dur_sec is None:
            scrubbed = re.sub(r'20\d{2}[/-]\d{1,2}[/-]\d{1,2}\s+\d{1,2}:\d{2}(?::\d{2})?', ' ', plain_block)
            hms_m = re.search(r'(?:^|[\s(（\[])(\d{1,2}:\d{2}:\d{2})(?:$|[\s)）\]])', scrubbed)
            if hms_m:
                dur_sec = parse_hms_to_seconds(hms_m.group(1))
            else:
                ms_m = re.search(r'[\s(（\[](\d{1,2}:\d{2})[\s)）\]]', scrubbed)
                if ms_m:
                    dur_sec = parse_hms_to_seconds(ms_m.group(1))

        is_protected = bool(re.search(r'合言葉|protected|key|lock|secret', block, re.I))
        is_private = bool(re.search(r'非公開|private', block, re.I))

        prev = results.get(mid, {})
        results[mid] = {
            'movie_id': mid,
            'user': target_user,
            'url': f'https://twitcasting.tv/{target_user}/movie/{mid}',
            'title': title or prev.get('title') or '',
            'exact_jst': exact_jst or prev.get('exact_jst'),
            'raw_naive_dt': raw_naive_dt or prev.get('raw_naive_dt'),
            'has_time': bool(exact_jst or has_time_in_raw or prev.get('has_time')),
            'duration_sec': dur_sec if dur_sec is not None else prev.get('duration_sec'),
            'is_protected': is_protected or prev.get('is_protected', False),
            'is_private': is_private or prev.get('is_private', False),
        }

    return results

def parse_single_movie_page_html(html_text: str, target_user: str, movie_id: str):
    if not html_text:
        return None
    title = ''
    og_t = re.search(r'property=["\']og:title["\'][^>]*content=["\']([^"\']+)["\']', html_text, re.I) or \
           re.search(r'content=["\']([^"\']+)["\'][^>]*property=["\']og:title["\']', html_text, re.I)
    if og_t:
        title = clean_one_line(og_t.group(1))
    elif '<title>' in html_text.lower():
        tm = re.search(r'<title[^>]*>([\s\S]*?)</title>', html_text, re.I)
        if tm:
            title = clean_one_line(tm.group(1))

    # 例: "録画: ツイキャスにありがとうと言って - 2026年11月11日 - ツイキャス"
    title_date = None
    td_m = re.search(r'-\s*(20\d{2})年(\d{1,2})月(\d{1,2})日\s*-\s*ツイキャス', title)
    if td_m:
        try:
            title_date = datetime.date(int(td_m.group(1)), int(td_m.group(2)), int(td_m.group(3)))
        except ValueError:
            pass
    title = re.sub(r'^(?:録画|LIVE|ライブ)\s*[:：]\s*', '', title)
    title = re.sub(r'\s*-\s*20\d{2}年\d{1,2}月\d{1,2}日\s*-\s*ツイキャス.*$', '', title).strip()

    exact_jst = None
    for tm_m in re.finditer(r'(?:datetime|data-timestamp|data-time|data-started-at)=["\']([^"\']+)["\']', html_text, re.I):
        dt_cand = parse_iso_or_epoch_to_jst(tm_m.group(1))
        if dt_cand and dt_cand.year >= 2018:
            exact_jst = dt_cand
            break

    plain = clean_one_line(html_text)
    raw_naive_dt = None
    has_time = False
    dt_m = re.search(r'(20\d{2})[/-](\d{1,2})[/-](\d{1,2})\s+(\d{1,2}):(\d{2})(?::(\d{2}))?', plain)
    if dt_m:
        try:
            raw_naive_dt = datetime.datetime(
                int(dt_m.group(1)), int(dt_m.group(2)), int(dt_m.group(3)),
                int(dt_m.group(4)), int(dt_m.group(5)), int(dt_m.group(6) or 0)
            )
            has_time = True
        except ValueError:
            pass
    elif title_date:
        raw_naive_dt = datetime.datetime(title_date.year, title_date.month, title_date.day, 0, 0)

    dur_sec = None
    dur_cls = re.search(r'class=["\'][^"\']*duration[^"\']*["\'][^>]*>([\s\S]*?)</', html_text, re.I)
    if dur_cls:
        dur_sec = parse_hms_to_seconds(clean_one_line(dur_cls.group(1)))
    if dur_sec is None:
        scrubbed = re.sub(r'20\d{2}[/-]\d{1,2}[/-]\d{1,2}\s+\d{1,2}:\d{2}(?::\d{2})?', ' ', plain)
        hms_m = re.search(r'(?:^|[\s(（])(\d{1,2}:\d{2}:\d{2})(?:$|[\s)）])', scrubbed)
        if hms_m:
            dur_sec = parse_hms_to_seconds(hms_m.group(1))

    return {
        'movie_id': movie_id,
        'user': target_user,
        'url': f'https://twitcasting.tv/{target_user}/movie/{movie_id}',
        'title': title,
        'exact_jst': exact_jst,
        'raw_naive_dt': raw_naive_dt,
        'has_time': bool(exact_jst or has_time),
        'duration_sec': dur_sec,
        'is_protected': bool(re.search(r'閲覧するには合言葉が必要|protected', html_text, re.I)),
        'is_private': bool(re.search(r'この録画は非公開', html_text, re.I)),
    }

def discover_show_filter_query(opener, user: str, base_show_html: str):
    """
    /show/ のHTML内のフィルターフォーム（「非公開の録画も表示」等）を解析し、
    非公開・合言葉録画を含む最も件数の多いクエリ文字列を自動検出する。
    """
    candidates = ['']

    # HTML内の <form> や <input> からクエリ候補を自動抽出
    for fm in re.finditer(r'<form\b([^>]*)>([\s\S]*?)</form>', base_show_html or '', re.I):
        f_body = fm.group(2)
        if '非公開' not in clean_one_line(f_body) and 'watchable' not in f_body.lower() and 'filter' not in f_body.lower():
            continue
        params = []
        for inp in re.finditer(r'<input\b([^>]*)>', f_body, re.I):
            attrs = inp.group(1)
            nm = re.search(r'\bname=["\']([^"\']+)["\']', attrs, re.I)
            vl = re.search(r'\bvalue=["\']([^"\']*)["\']', attrs, re.I)
            tp = re.search(r'\btype=["\']([^"\']+)["\']', attrs, re.I)
            if not nm:
                continue
            name_str = nm.group(1)
            val_str = vl.group(1) if vl else '1'
            type_str = (tp.group(1) if tp else 'text').lower()
            if type_str in ('submit', 'button', 'reset'):
                continue
            params.append((name_str, val_str))
        if params:
            qs = urllib.parse.urlencode(params)
            if qs and qs not in candidates:
                candidates.append(qs)

    for preset in [
        'watchable=0',
        'filter=watchable%3A0',
        'filter=all',
        'unlisted=1',
        'include_private=1',
    ]:
        if preset not in candidates:
            candidates.append(preset)

    best_qs = ''
    best_movies = extract_movies_from_html(base_show_html, user)
    best_html = base_show_html

    for qs in candidates:
        if not qs:
            continue
        test_url = f'https://twitcasting.tv/{user}/show/?{qs}'
        h, _ = fetch_html(opener, test_url)
        mvs = extract_movies_from_html(h, user)
        if len(mvs) > len(best_movies):
            best_movies = mvs
            best_qs = qs
            best_html = h
            if len(best_movies) >= 8:
                break
        time.sleep(0.25)

    return best_qs, best_html, best_movies

def extract_next_show_path(html_text: str, user: str, visited_paths: set):
    if not html_text:
        return None
    u_esc = re.escape(user)
    # 1) rel="next" または「次へ」アンカーを優先
    for am in re.finditer(
        rf'<a\b([^>]*?\bhref=["\'](?:https?://twitcasting\.tv)?(/{u_esc}/show/\d+-\d+)(?:\?[^"\']*)?["\'][^>]*)>([\s\S]*?)</a>',
        html_text, re.I
    ):
        attrs, path_only, inner = am.group(1), am.group(2), clean_one_line(am.group(3))
        if path_only in visited_paths:
            continue
        if 'rel="next"' in attrs.lower() or "rel='next'" in attrs.lower() or '次' in inner or 'next' in inner.lower() or '›' in inner or '>' in inner:
            return path_only

    # 2) ページ番号が最も大きい未訪問の /show/{page}-{id} を選択
    best_page_num = -1
    best_path = None
    for pm in re.finditer(rf'(/{u_esc}/show/(\d+)-\d+)', html_text, re.I):
        p_str = pm.group(1)
        p_num = int(pm.group(2))
        if p_str not in visited_paths and p_num > best_page_num:
            best_page_num = p_num
            best_path = p_str
    return best_path

def crawl_twitcasting_user(opener, user: str, known_urls: set, recent_only: bool = False, max_pages: int = 400):
    collected = {}
    print(f'\n[TwitCasting] @{user} のアーカイブ履歴を取得中...')

    # 1) ライブトップページ（前の録画カルーセル・最新録画ID）
    live_html, _ = fetch_html(opener, f'https://twitcasting.tv/{user}')
    top_movies = extract_movies_from_html(live_html, user)
    collected.update(top_movies)

    # 2) /show/ アーカイブ一覧 ＋「非公開の録画も表示」クエリ自動検出
    base_show_url = f'https://twitcasting.tv/{user}/show/'
    show_html, _ = fetch_html(opener, base_show_url)
    active_qs, first_html, first_movies = discover_show_filter_query(opener, user, show_html)
    collected.update(first_movies)

    if active_qs:
        print(f'  [Filter] 非公開・合言葉録画を含む一覧クエリを適用: ?{active_qs} (1ページ目: {len(first_movies)}件)')
    else:
        print(f'  [Page 1] 検出録画数: {len(first_movies)}件 (トップページ検出分と合算: {len(collected)}件)')

    visited_paths = {f'/{user}/show', f'/{user}/show/'}
    cur_html = first_html
    consecutive_known_pages = 0

    for page_no in range(2, max_pages + 1):
        next_path = extract_next_show_path(cur_html, user, visited_paths)
        if not next_path:
            break
        visited_paths.add(next_path)
        next_url = f'https://twitcasting.tv{next_path}' + (f'?{active_qs}' if active_qs else '')
        time.sleep(0.32)
        cur_html, _ = fetch_html(opener, next_url)
        page_movies = extract_movies_from_html(cur_html, user)
        if not page_movies:
            break

        new_in_page = 0
        unlinked_in_page = 0
        for mid, mobj in page_movies.items():
            if mid not in collected:
                new_in_page += 1
            collected[mid] = mobj
            if mobj['url'] not in known_urls:
                unlinked_in_page += 1

        if page_no % 10 == 0 or page_no <= 5:
            print(f'  [Page {page_no}] +{new_in_page}件 (累計 {len(collected)}件)')

        if new_in_page == 0:
            break
        if recent_only:
            if unlinked_in_page == 0:
                consecutive_known_pages += 1
                if consecutive_known_pages >= 2:
                    print('  [Recent] 既存URL登録済みページに到達したため巡回を完了します')
                    break
            else:
                consecutive_known_pages = 0

    # トップページの「前の録画」等で日時が未取得のアイテムがあれば個別ページで補完（最大40件まで）
    missing_dt = [m for m in collected.values() if not m.get('exact_jst') and not m.get('raw_naive_dt')]
    for idx, mobj in enumerate(missing_dt[:40]):
        time.sleep(0.25)
        mh, _ = fetch_html(opener, mobj['url'])
        parsed = parse_single_movie_page_html(mh, user, mobj['movie_id'])
        if parsed:
            if parsed.get('title') and not mobj.get('title'):
                mobj['title'] = parsed['title']
            if parsed.get('exact_jst'):
                mobj['exact_jst'] = parsed['exact_jst']
                mobj['has_time'] = True
            elif parsed.get('raw_naive_dt'):
                mobj['raw_naive_dt'] = parsed['raw_naive_dt']
                mobj['has_time'] = parsed.get('has_time', False)
            if parsed.get('duration_sec') is not None:
                mobj['duration_sec'] = parsed['duration_sec']

    print(f'  -> @{user} 合計 {len(collected)}件のアーカイブURLを収集しました')
    return collected

def fetch_via_twitcasting_api_v2(user: str, bearer_or_basic_header: str):
    """公式 TwitCasting API v2 の認証情報が指定されている場合の補完取得（直近最大1,000件）。"""
    collected = {}
    if not bearer_or_basic_header:
        return collected
    ctx = ssl.create_default_context()
    for offset in range(0, 1000, 50):
        api_url = f'https://apiv2.twitcasting.tv/users/{urllib.parse.quote(user)}/movies?offset={offset}&limit=50'
        req = urllib.request.Request(api_url, headers={
            'Accept': 'application/json',
            'X-Api-Version': '2.0',
            'Authorization': bearer_or_basic_header,
            'User-Agent': USER_AGENT,
        })
        try:
            with urllib.request.urlopen(req, timeout=20, context=ctx) as resp:
                payload = json.loads(resp.read().decode('utf-8', errors='replace'))
        except Exception as e:
            print(f'  [APIv2] スキップ ({e})')
            break
        movies = payload.get('movies') or []
        if not movies:
            break
        for mv in movies:
            mid = str(mv.get('id') or '').strip()
            if not mid:
                continue
            created = mv.get('created')
            dt_jst = datetime.datetime.fromtimestamp(int(created), tz=JST) if created else None
            link = str(mv.get('link') or f'https://twitcasting.tv/{user}/movie/{mid}').strip()
            link = re.sub(r'^http://', 'https://', link)
            collected[mid] = {
                'movie_id': mid,
                'user': user,
                'url': link,
                'title': clean_one_line(mv.get('title') or mv.get('subtitle') or ''),
                'exact_jst': dt_jst,
                'raw_naive_dt': None,
                'has_time': bool(dt_jst),
                'duration_sec': int(mv.get('duration')) if mv.get('duration') is not None else None,
                'is_protected': bool(mv.get('is_protected')),
                'is_private': not bool(mv.get('is_recorded', True)),
            }
        if len(movies) < 50:
            break
        time.sleep(0.2)
    if collected:
        print(f'  [APIv2] @{user}: {len(collected)}件を取得しました')
    return collected

def load_local_saved_html_dir(html_dir: str, users: list):
    """tools/twitcasting_html/ に保存されたHTMLやURLリストがあれば自動読込する。"""
    collected = {}
    if not html_dir or not os.path.isdir(html_dir):
        return collected
    files = sorted(os.listdir(html_dir))
    for fn in files:
        fp = os.path.join(html_dir, fn)
        if not os.path.isfile(fp) or not fn.lower().endswith(('.html', '.htm', '.txt')):
            continue
        try:
            content = open(fp, 'r', encoding='utf-8', errors='replace').read()
        except Exception:
            continue
        for u in users:
            mvs = extract_movies_from_html(content, u)
            for mid, mobj in mvs.items():
                collected[f'{u}:{mid}'] = mobj
    if collected:
        print(f'  [LocalHTML] {html_dir} から {len(collected)}件の録画情報を読み込みました')
    return collected

def calibrate_naive_timezone_offset_hours(movies: list, streams: list) -> int:
    """
    プレーンテキスト日時 (raw_naive_dt) が JST (+0h), UTC (+9h), PDT (+16h), PST (+17h) の
    どれで出力されているかを、タイトル完全一致ペアから自動判定する。
    """
    naive_movies = [m for m in movies if not m.get('exact_jst') and m.get('raw_naive_dt') and m.get('has_time')]
    if not naive_movies:
        return 0

    streams_by_norm_title = {}
    for s in streams:
        nt = normalize_title_for_match(s.get('title') or '')
        sdt = parse_stream_jst_dt(s)
        if len(nt) >= 5 and sdt:
            streams_by_norm_title.setdefault(nt, []).append((sdt, int(s.get('seconds') or 0)))

    candidate_offsets = [0, 9, 16, 17]
    votes = {off: 0 for off in candidate_offsets}

    for mv in naive_movies:
        nt = normalize_title_for_match(mv.get('title') or '')
        if nt not in streams_by_norm_title:
            continue
        raw_dt = mv['raw_naive_dt']
        for off in candidate_offsets:
            shifted = (raw_dt + datetime.timedelta(hours=off)).replace(tzinfo=JST)
            for sdt, ssec in streams_by_norm_title[nt]:
                diff_min = abs((sdt - shifted).total_seconds()) / 60.0
                if diff_min <= 20:
                    votes[off] += 1
                    break

    best_off = max(candidate_offsets, key=lambda o: (votes[o], 1 if o == 0 else 0))
    if votes[best_off] > 0 and best_off != 0:
        print(f'  [Timezone] プレーン日時表記のタイムゾーン差 +{best_off}時間 を自動検出し JST へ補正しました')
    return best_off

def compute_title_similarity(norm_a: str, norm_b: str) -> float:
    if not norm_a or not norm_b:
        return 0.0
    if norm_a == norm_b:
        return 1.0
    # ツイキャス一覧で長文タイトル末尾が省略（「...」）されているケースに対応
    shorter, longer = (norm_a, norm_b) if len(norm_a) <= len(norm_b) else (norm_b, norm_a)
    if len(shorter) >= 6 and longer.startswith(shorter):
        return 0.94
    if len(shorter) >= 8 and shorter in longer:
        return 0.88
    return difflib.SequenceMatcher(None, norm_a, norm_b).ratio()

def match_movies_to_streams(movies: list, streams: list, overwrite: bool = False, overwrite_all: bool = False):
    tz_offset_h = calibrate_naive_timezone_offset_hours(movies, streams)

    prepared_movies = []
    for mv in movies:
        dt_jst = mv.get('exact_jst')
        if not dt_jst and mv.get('raw_naive_dt'):
            off = tz_offset_h if mv.get('has_time') else 0
            dt_jst = (mv['raw_naive_dt'] + datetime.timedelta(hours=off)).replace(tzinfo=JST)
        if not dt_jst:
            continue
        prepared_movies.append({
            **mv,
            'dt_jst': dt_jst,
            'norm_title': normalize_title_for_match(mv.get('title') or ''),
        })

    # 日付バケット索引（前後1日分を高速参照）
    movies_by_date = {}
    for idx, pm in enumerate(prepared_movies):
        d_key = pm['dt_jst'].date()
        movies_by_date.setdefault(d_key, []).append(idx)

    candidate_pairs = []  # (score, stream_idx, movie_idx)

    for s_idx, s in enumerate(streams):
        if not isinstance(s, dict):
            continue
        existing_url = str(s.get('url') or '').strip()
        if existing_url:
            if not overwrite and not overwrite_all:
                continue
            if NON_TC_URL_RE.search(existing_url) and not overwrite_all:
                continue

        tags = [str(t) for t in (s.get('tags') or [])]
        is_non_tc_tag = any(NON_TC_TAG_RE.match(t.strip()) for t in tags)
        is_betsu_waku = '別枠' in tags

        sdt = parse_stream_jst_dt(s)
        if not sdt:
            continue
        s_sec = int(s.get('seconds') or round(float(s.get('hours') or 0) * 3600))
        s_norm_title = normalize_title_for_match(s.get('title') or '')

        near_movie_indices = []
        for day_delta in (-1, 0, 1):
            near_movie_indices.extend(movies_by_date.get(sdt.date() + datetime.timedelta(days=day_delta), []))
        if not near_movie_indices:
            continue

        for m_idx in near_movie_indices:
            pm = prepared_movies[m_idx]
            title_sim = compute_title_similarity(s_norm_title, pm['norm_title'])
            m_sec = pm.get('duration_sec')

            if pm.get('has_time'):
                diff_min = abs((sdt - pm['dt_jst']).total_seconds()) / 60.0
                if diff_min > 180:
                    continue
                if diff_min <= 3:
                    time_score = 62.0
                elif diff_min <= 10:
                    time_score = 54.0 - (diff_min - 3) * 1.0
                elif diff_min <= 30:
                    time_score = 45.0 - (diff_min - 10) * 0.6
                elif diff_min <= 90:
                    time_score = 26.0 - (diff_min - 30) * 0.25
                else:
                    time_score = 8.0
            else:
                # 時刻なし（日付のみ）の場合は同日一致＋高いタイトルまたは再生時間一致を必須とする
                if pm['dt_jst'].date() != sdt.date():
                    continue
                time_score = 22.0

            dur_score = 0.0
            if s_sec > 0 and m_sec is not None and m_sec > 0:
                dur_diff = abs(s_sec - m_sec)
                dur_ratio = dur_diff / max(s_sec, m_sec, 1)
                if dur_diff <= 90 or dur_ratio <= 0.03:
                    dur_score = 25.0
                elif dur_diff <= 300 or dur_ratio <= 0.08:
                    dur_score = 18.0
                elif dur_diff <= 900 or dur_ratio <= 0.18:
                    dur_score = 8.0
                elif dur_ratio >= 0.45 and not s.get('linkId'):
                    dur_score = -18.0

            title_score = title_sim * 35.0
            # YouTubeLive / スペース / 他人枠の誤紐づけ防止ガード
            if is_non_tc_tag and title_sim < 0.92:
                continue
            if is_betsu_waku and pm.get('user') == 'yukimin_2525' and title_sim < 0.78 and time_score < 54.0:
                continue

            total_score = time_score + dur_score + title_score
            # 最低信頼度しきい値（時刻がほぼ完全一致するか、同日＋タイトル/時間が十分一致する場合のみ採用）
            min_required = 56.0 if pm.get('has_time') else 50.0
            if total_score >= min_required:
                candidate_pairs.append((total_score, s_idx, m_idx))

    candidate_pairs.sort(key=lambda x: x[0], reverse=True)
    used_streams = set()
    used_movies = set()
    matched = []

    for score, s_idx, m_idx in candidate_pairs:
        if s_idx in used_streams or m_idx in used_movies:
            continue
        used_streams.add(s_idx)
        used_movies.add(m_idx)
        matched.append((s_idx, prepared_movies[m_idx], score))

    return matched

def main():
    ap = argparse.ArgumentParser(description='ツイキャス録画URLを一括取得し default_data.json の配信データへ自動紐づけします')
    ap.add_argument('--root', default=os.path.dirname(os.path.dirname(os.path.abspath(__file__))), help='プロジェクトルート')
    ap.add_argument('--users', default=','.join(DEFAULT_USERS), help='取得対象のツイキャスID（カンマ区切り）')
    ap.add_argument('--recent', action='store_true', help='新着差分のみ高速取得（既存URL登録済みページで停止）')
    ap.add_argument('--overwrite', action='store_true', help='既存のツイキャスURLも再照合して上書きする')
    ap.add_argument('--overwrite-all', action='store_true', help='YouTube等の手動URLも含めすべて再照合して上書きする')
    ap.add_argument('--max-pages', type=int, default=400, help='1アカウントあたりの最大巡回ページ数')
    ap.add_argument('--cookies', default='', help='Netscape形式 cookies.txt のパス（省略時は tools/twitcasting_cookies.txt を自動検出）')
    ap.add_argument('--dry-run', action='store_true', help='JSONを書き換えずに照合結果のみ確認する')
    args = ap.parse_args()

    root_dir = os.path.abspath(args.root)
    json_path = os.path.join(root_dir, 'data', 'default_data.json')
    if not os.path.isfile(json_path):
        print(f'[ERROR] {json_path} が見つかりません。')
        return 1

    with open(json_path, 'r', encoding='utf-8-sig') as f:
        data = json.load(f)

    streams = data.get('streams') or []
    if not streams:
        print('[WARN] default_data.json 内に streams データがありません。')
        return 0

    known_urls = {str(s.get('url') or '').strip() for s in streams if isinstance(s, dict) and s.get('url')}
    already_linked_cnt = len(known_urls)
    print(f'[Info] 配信レコード総数: {len(streams)}件（現在URL設定済: {sum(1 for s in streams if s.get("url"))}件）')

    cookie_file = args.cookies or os.path.join(root_dir, 'tools', 'twitcasting_cookies.txt')
    opener = build_http_opener(cookie_file)

    # APIv2 認証ヘッダ（環境変数に設定されている場合のみ併用）
    auth_header = ''
    env_token = os.environ.get('TWITCASTING_ACCESS_TOKEN', '').strip()
    env_cid = os.environ.get('TWITCASTING_CLIENT_ID', '').strip()
    env_sec = os.environ.get('TWITCASTING_CLIENT_SECRET', '').strip()
    if env_token:
        auth_header = f'Bearer {env_token}'
    elif env_cid and env_sec:
        b64 = base64.b64encode(f'{env_cid}:{env_sec}'.encode('utf-8')).decode('ascii')
        auth_header = f'Basic {b64}'

    users = [u.strip().lstrip('@') for u in args.users.split(',') if u.strip()]
    all_movies_map = {}

    # 1) tools/twitcasting_html/ にローカル保存HTMLがあれば読込
    local_html_dir = os.path.join(root_dir, 'tools', 'twitcasting_html')
    all_movies_map.update(load_local_saved_html_dir(local_html_dir, users))

    # 2) Web巡回 ＆ APIv2補完
    for u in users:
        web_mvs = crawl_twitcasting_user(
            opener, u, known_urls, recent_only=args.recent, max_pages=max(1, args.max_pages)
        )
        for mid, mobj in web_mvs.items():
            all_movies_map[f'{u}:{mid}'] = mobj

        if auth_header:
            api_mvs = fetch_via_twitcasting_api_v2(u, auth_header)
            for mid, mobj in api_mvs.items():
                key = f'{u}:{mid}'
                if key not in all_movies_map or not all_movies_map[key].get('exact_jst'):
                    all_movies_map[key] = mobj

    all_movies = list(all_movies_map.values())
    if not all_movies:
        print('\n[WARN] ツイキャスから公開・合言葉アーカイブが検出されませんでした。')
        print('  ※ログイン限定で非公開化されている録画を紐づけたい場合は、ブラウザでツイキャスの録画一覧を開いて')
        print('    「tools/twitcasting_html/」フォルダにHTML保存（Ctrl+S）してから再実行すると取り込めます。')
        return 0

    matched = match_movies_to_streams(
        all_movies, streams, overwrite=args.overwrite, overwrite_all=args.overwrite_all
    )

    newly_linked = 0
    updated_links = 0
    for s_idx, mv, score in matched:
        prev_u = str(streams[s_idx].get('url') or '').strip()
        next_u = mv['url']
        if prev_u == next_u:
            continue
        if prev_u:
            updated_links += 1
        else:
            newly_linked += 1
        if not args.dry_run:
            streams[s_idx]['url'] = next_u

    total_with_url = sum(1 for s in streams if isinstance(s, dict) and str(s.get('url') or '').strip())
    print('\n============================================================')
    print(f'  照合完了: 新規URL紐づけ {newly_linked}件 ／ 更新 {updated_links}件')
    print(f'  URL設定済みの配信枠: {total_with_url} / {len(streams)}件 (開始前: {already_linked_cnt}件)')
    print('============================================================')

    if matched:
        print('\n[紐づけサンプル（最新5件）]')
        preview = sorted(matched, key=lambda x: str(streams[x[0]].get('sortKey') or ''), reverse=True)[:5]
        for s_idx, mv, sc in preview:
            st = streams[s_idx]
            print(f"  - {st.get('dateStr', '')} | {st.get('title', '')[:32]} -> {mv['url']}")

    if args.dry_run or (newly_linked == 0 and updated_links == 0):
        return 0

    tmp_path = json_path + '.tmp'
    with open(tmp_path, 'w', encoding='utf-8', newline='\n') as wf:
        json.dump(data, wf, ensure_ascii=False, separators=(',', ':'))
    os.replace(tmp_path, json_path)
    print(f'\n[Saved] {json_path} を更新しました。')

    stamp_script = os.path.join(root_dir, 'tools', 'stamp_build_version.py')
    if os.path.isfile(stamp_script):
        try:
            subprocess.run([sys.executable, stamp_script, '--root', root_dir], check=False)
        except Exception:
            pass

    return 0

if __name__ == '__main__':
    raise SystemExit(main())
