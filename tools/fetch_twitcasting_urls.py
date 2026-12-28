#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
ツイキャス配信アーカイブURL 一括取得＆自動紐づけスクリプト (v146・標準ライブラリのみ)。

v146 主な改善点:
  1) 取得対象を @yukimin_2525 のみに設定（サブアカウントの参照を廃止）
  2) 「非公開の録画も表示」フィルター判定を2ページ横断検証に刷新
     （1ページ目が上限20件で同数のためフィルターが棄却されていた不具合を修正）
  3) ページ送りの相対URL・?page=・番号順選択（最小次ページ選択）に加え、
     HTML内に次ページリンクが無い場合でも /show/{page}-{最古録画ID} カーソルURLを自動合成して全ページ巡回
  4) カード単位のHTML切り出し範囲を厳密化し、隣接カード間の日時・タイトル混入バグを解消
  5) 米国夏時間 (PDT +16h / PST +17h)・JST・UTC の自動判別、およびログイン限定環境用の
     ブラウザ自動収集JSON (twitcasting_movies.json) 自動取込に対応
"""

import argparse
import base64
import datetime
import difflib
import glob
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
DEFAULT_USERS = ['yukimin_2525']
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
    s = re.sub(r'\s*#\d{7,}\s*$', '', s)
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
    m2 = re.match(r'^(\d{1,2}):(\d{2})$', s.strip())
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
    iso_v = v.replace('Z', '+00:00')
    iso_v = re.sub(r'([+-]\d{2})(\d{2})$', r'\1:\2', iso_v)
    try:
        dt = datetime.datetime.fromisoformat(iso_v)
        if dt.tzinfo is not None:
            return dt.astimezone(JST)
    except Exception:
        pass
    return None

def us_pacific_naive_to_jst(naive_dt: datetime.datetime) -> datetime.datetime:
    """
    外部パッケージ (tzdata) 不要で America/Los_Angeles (PST UTC-8 / PDT UTC-7) の
    プレーン日時を日本時間 (JST UTC+9) へ変換する。
    米国夏時間: 3月第2日曜 02:00 〜 11月第1日曜 02:00
    """
    y = naive_dt.year
    # 3月1日の曜日 (Monday=0 .. Sunday=6)
    mar1_dow = datetime.date(y, 3, 1).weekday()
    first_sun_mar = 1 + ((6 - mar1_dow) % 7)
    second_sun_mar = first_sun_mar + 7
    dst_start = datetime.datetime(y, 3, second_sun_mar, 2, 0, 0)

    nov1_dow = datetime.date(y, 11, 1).weekday()
    first_sun_nov = 1 + ((6 - nov1_dow) % 7)
    dst_end = datetime.datetime(y, 11, first_sun_nov, 2, 0, 0)

    offset_hours = 16 if (dst_start <= naive_dt < dst_end) else 17
    return (naive_dt + datetime.timedelta(hours=offset_hours)).replace(tzinfo=JST)

def convert_naive_dt_by_mode(naive_dt: datetime.datetime, mode: str, has_time: bool) -> datetime.datetime:
    if not has_time:
        return naive_dt.replace(tzinfo=JST)
    if mode == 'US_PACIFIC':
        return us_pacific_naive_to_jst(naive_dt)
    if mode == 'UTC':
        return (naive_dt + datetime.timedelta(hours=9)).replace(tzinfo=JST)
    if mode == 'PLUS_17':
        return (naive_dt + datetime.timedelta(hours=17)).replace(tzinfo=JST)
    if mode == 'PLUS_16':
        return (naive_dt + datetime.timedelta(hours=16)).replace(tzinfo=JST)
    return naive_dt.replace(tzinfo=JST)

def build_http_opener(cookie_path: str = ''):
    cj = http.cookiejar.MozillaCookieJar()
    raw_cookie_header = ''
    if cookie_path and os.path.isfile(cookie_path):
        try:
            cj.load(cookie_path, ignore_discard=True, ignore_expires=True)
            print(f'  [Cookie] {cookie_path} を読み込みました')
        except Exception:
            try:
                txt = open(cookie_path, 'r', encoding='utf-8', errors='replace').read().strip()
                if '=' in txt and '\n' not in txt:
                    raw_cookie_header = txt
                    print(f'  [Cookie] ヘッダー形式の Cookie ファイルを読み込みました')
            except Exception:
                pass

    for name, val in [('lang', 'ja'), ('tc_lang', 'ja'), ('hl', 'ja')]:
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
    opener._raw_cookie_header = raw_cookie_header
    return opener

def fetch_html(opener, url: str, data: bytes = None, extra_headers: dict = None, retries: int = 3):
    headers = {
        'User-Agent': USER_AGENT,
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'ja,en-US;q=0.9,en;q=0.8',
        'Referer': 'https://twitcasting.tv/',
    }
    if getattr(opener, '_raw_cookie_header', ''):
        headers['Cookie'] = opener._raw_cookie_header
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
                time.sleep(1.6 * (attempt + 1))
                continue
            return '', url
        except Exception:
            if attempt + 1 < retries:
                time.sleep(1.0 * (attempt + 1))
                continue
            return '', url
    return '', url

def merge_movie_dict(existing: dict, incoming: dict) -> dict:
    if not existing:
        return dict(incoming)
    out = dict(existing)
    inc_t = incoming.get('title') or ''
    old_t = out.get('title') or ''
    if len(inc_t) > len(old_t):
        out['title'] = inc_t
    if incoming.get('exact_jst') and not out.get('exact_jst'):
        out['exact_jst'] = incoming['exact_jst']
    if incoming.get('raw_naive_dt') and (not out.get('raw_naive_dt') or (incoming.get('has_time') and not out.get('has_time'))):
        out['raw_naive_dt'] = incoming['raw_naive_dt']
    out['has_time'] = bool(out.get('exact_jst') or out.get('has_time') or incoming.get('has_time'))
    if out.get('duration_sec') is None and incoming.get('duration_sec') is not None:
        out['duration_sec'] = incoming['duration_sec']
    out['is_protected'] = bool(out.get('is_protected') or incoming.get('is_protected'))
    out['is_private'] = bool(out.get('is_private') or incoming.get('is_private'))
    return out

def parse_datetime_from_card_block(block_html: str, now_jst: datetime.datetime):
    """カードHTML断片から (exact_jst, raw_naive_dt, has_time) を抽出する。"""
    exact_jst = None
    for tm_m in re.finditer(r'\b(?:datetime|data-timestamp|data-time|data-started-at|data-created)=["\']([^"\']+)["\']', block_html, re.I):
        dt_cand = parse_iso_or_epoch_to_jst(tm_m.group(1))
        if dt_cand and 2018 <= dt_cand.year <= now_jst.year + 1:
            exact_jst = dt_cand
            break

    plain = clean_one_line(block_html)
    raw_naive_dt = None
    has_time = False

    dt_m = re.search(r'(20\d{2})[/-](\d{1,2})[/-](\d{1,2})\s+(\d{1,2}):(\d{2})(?::(\d{2}))?', plain)
    if not dt_m:
        dt_m = re.search(r'(20\d{2})年(\d{1,2})月(\d{1,2})日\s*(?:[（(][^）)]*[）)]\s*)?(\d{1,2}):(\d{2})(?::(\d{2}))?', plain)
    if dt_m:
        try:
            raw_naive_dt = datetime.datetime(
                int(dt_m.group(1)), int(dt_m.group(2)), int(dt_m.group(3)),
                int(dt_m.group(4)), int(dt_m.group(5)), int(dt_m.group(6) or 0)
            )
            has_time = True
        except ValueError:
            pass

    if not raw_naive_dt:
        # 年省略形式 (例: "12/25 21:01" / "12月25日 21:01")
        short_m = re.search(r'(?<![0-9/])(0?[1-9]|1[0-2])[/-](0?[1-9]|[12]\d|3[01])\s+(\d{1,2}):(\d{2})', plain)
        if not short_m:
            short_m = re.search(r'(0?[1-9]|1[0-2])月(0?[1-9]|[12]\d|3[01])日\s*(\d{1,2}):(\d{2})', plain)
        if short_m:
            mo, da, hh, mm = int(short_m.group(1)), int(short_m.group(2)), int(short_m.group(3)), int(short_m.group(4))
            yr = now_jst.year
            if mo > now_jst.month + 1:
                yr -= 1
            try:
                raw_naive_dt = datetime.datetime(yr, mo, da, hh, mm)
                has_time = True
            except ValueError:
                pass

    if not raw_naive_dt:
        d_only = re.search(r'(20\d{2})(?:[/-]|年)(\d{1,2})(?:[/-]|月)(\d{1,2})日?', plain)
        if d_only:
            try:
                raw_naive_dt = datetime.datetime(int(d_only.group(1)), int(d_only.group(2)), int(d_only.group(3)), 0, 0)
            except ValueError:
                pass

    if not exact_jst and not raw_naive_dt:
        # 相対時刻表記 ("5時間前", "2日前", "昨日 21:30" 等)
        yest_m = re.search(r'昨日\s*(\d{1,2}):(\d{2})', plain)
        if yest_m:
            yd = (now_jst - datetime.timedelta(days=1)).date()
            exact_jst = datetime.datetime(yd.year, yd.month, yd.day, int(yest_m.group(1)), int(yest_m.group(2)), tzinfo=JST)
            has_time = True
        else:
            hr_ago = re.search(r'(\d{1,2})\s*時間前', plain)
            min_ago = re.search(r'(\d{1,2})\s*分前', plain)
            day_ago = re.search(r'(\d{1,2})\s*日前', plain)
            if hr_ago:
                exact_jst = now_jst - datetime.timedelta(hours=int(hr_ago.group(1)))
                has_time = True
            elif min_ago:
                exact_jst = now_jst - datetime.timedelta(minutes=int(min_ago.group(1)))
                has_time = True
            elif day_ago:
                d_est = (now_jst - datetime.timedelta(days=int(day_ago.group(1)))).date()
                raw_naive_dt = datetime.datetime(d_est.year, d_est.month, d_est.day, 0, 0)

    return exact_jst, raw_naive_dt, bool(exact_jst or has_time)

def extract_movies_from_html(html_text: str, target_user: str, now_jst: datetime.datetime = None):
    """
    ツイキャスの /show 一覧HTML・トップページHTML・個別録画ページHTMLから録画メタデータを抽出する。
    隣接カードへの領域はみ出し（日時・タイトル混入）を防止するため、クラスタ境界で厳密に区切る。
    """
    results = {}
    if not html_text:
        return results
    if now_jst is None:
        now_jst = datetime.datetime.now(JST)

    u_esc = re.escape(target_user)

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
        rec = parse_single_movie_page_html(html_text, target_user, mid, now_jst=now_jst)
        if rec:
            results[mid] = rec

    link_re = re.compile(
        rf'<a\b[^>]*?\bhref=["\'](?:https?://twitcasting\.tv)?/{u_esc}/movie/(\d+)(?:\?[^"\']*)?["\'][^>]*>([\s\S]*?)</a>',
        re.I
    )
    matches = list(link_re.finditer(html_text))
    if not matches:
        return results

    # 近接する同一 movie_id アンカーのみを1つのカードクラスタに束ねる（ヘッダーリンクとカード本体の混同を防止）
    clusters = []  # [mid, start_pos, end_pos, [match, ...]]
    for m in matches:
        mid = m.group(1)
        if clusters and clusters[-1][0] == mid and (m.start() - clusters[-1][2]) <= 900:
            clusters[-1][2] = m.end()
            clusters[-1][3].append(m)
        else:
            clusters.append([mid, m.start(), m.end(), [m]])

    for idx, (mid, c_start, c_end, anchor_list) in enumerate(clusters):
        prev_end = clusters[idx - 1][2] if idx > 0 else max(0, c_start - 120)
        next_start = clusters[idx + 1][1] if idx + 1 < len(clusters) else min(len(html_text), c_end + 500)

        # 前のカードの末尾より前には絶対に遡らず、次のカードの開始位置より先にも進まない
        win_start = max(prev_end, c_start - 90)
        win_end = min(next_start, c_end + 460, c_start + 2400)
        anchor_html = html_text[c_start:c_end]
        block = html_text[win_start:win_end]

        # 1) タイトル抽出（アンカー内部 -> カードブロック内の title クラス要素の順）
        cand_titles = []
        for am in anchor_list:
            tag_open = am.group(0).split('>', 1)[0]
            t_attr = re.search(r'\btitle=["\']([^"\']+)["\']', tag_open, re.I)
            if t_attr:
                cand_titles.append(clean_one_line(t_attr.group(1)))
            for cls_m in re.finditer(r'class=["\'][^"\']*title[^"\']*["\'][^>]*>([\s\S]*?)</', am.group(2), re.I):
                t_txt = clean_one_line(cls_m.group(1))
                if t_txt:
                    cand_titles.append(t_txt)

        for cls_m in re.finditer(r'class=["\'][^"\']*title[^"\']*["\'][^>]*>([\s\S]*?)</', block, re.I):
            t_txt = clean_one_line(cls_m.group(1))
            if t_txt:
                cand_titles.append(t_txt)

        if not cand_titles:
            for am in anchor_list:
                inner_txt = clean_one_line(am.group(2))
                if inner_txt and not re.match(r'^(?:\d{1,2}:\d{2}(?::\d{2})?|再生|視聴|録画|ライブ|LIVE)$', inner_txt, re.I):
                    cand_titles.append(inner_txt)

        title = ''
        for ct in cand_titles:
            cleaned = re.sub(r'^(?:録画|LIVE|ライブ)\s*[:：]\s*', '', ct).strip()
            cleaned = re.sub(r'\s*#\d{7,}\s*$', '', cleaned).strip()
            if cleaned in ('ライブ', 'LIVE', '録画', '前の録画'):
                continue
            if len(cleaned) > len(title):
                title = cleaned

        # 2) 日時抽出（アンカー内部を優先し、無ければカード境界内ブロックから抽出）
        exact_jst, raw_naive_dt, has_time = parse_datetime_from_card_block(anchor_html, now_jst)
        if not exact_jst and not raw_naive_dt:
            exact_jst, raw_naive_dt, has_time = parse_datetime_from_card_block(block, now_jst)

        # 3) 再生時間抽出
        dur_sec = None
        for src_chunk in (anchor_html, block):
            dur_cls = re.search(r'class=["\'][^"\']*duration[^"\']*["\'][^>]*>([\s\S]*?)</', src_chunk, re.I)
            if dur_cls:
                dur_sec = parse_hms_to_seconds(clean_one_line(dur_cls.group(1)))
                if dur_sec is not None:
                    break
        if dur_sec is None:
            plain_block = clean_one_line(block)
            scrubbed = re.sub(r'(?:20\d{2}[/-])?\d{1,2}[/-]\d{1,2}\s+\d{1,2}:\d{2}(?::\d{2})?', ' ', plain_block)
            hms_m = re.search(r'(?:^|[\s(（\[])(\d{1,2}:\d{2}:\d{2})(?:$|[\s)）\]])', scrubbed)
            if hms_m:
                dur_sec = parse_hms_to_seconds(hms_m.group(1))
            else:
                ms_m = re.search(r'(?:^|[\s(（\[])(\d{1,2}:\d{2})(?:$|[\s)）\]])', scrubbed)
                if ms_m:
                    dur_sec = parse_hms_to_seconds(ms_m.group(1))

        is_protected = bool(re.search(r'合言葉|protected|key|lock|secret', block, re.I))
        is_private = bool(re.search(r'非公開|private|unrecorded', block, re.I))

        rec = {
            'movie_id': mid,
            'user': target_user,
            'url': f'https://twitcasting.tv/{target_user}/movie/{mid}',
            'title': title,
            'exact_jst': exact_jst,
            'raw_naive_dt': raw_naive_dt,
            'has_time': has_time,
            'duration_sec': dur_sec,
            'is_protected': is_protected,
            'is_private': is_private,
            '_is_card': bool(exact_jst or raw_naive_dt or dur_sec is not None),
        }
        results[mid] = merge_movie_dict(results.get(mid), rec)
        if rec['_is_card']:
            results[mid]['_is_card'] = True

    return results

def parse_single_movie_page_html(html_text: str, target_user: str, movie_id: str, now_jst: datetime.datetime = None):
    if not html_text:
        return None
    if now_jst is None:
        now_jst = datetime.datetime.now(JST)

    title = ''
    og_t = re.search(r'property=["\']og:title["\'][^>]*content=["\']([^"\']+)["\']', html_text, re.I) or \
           re.search(r'content=["\']([^"\']+)["\'][^>]*property=["\']og:title["\']', html_text, re.I)
    if og_t:
        title = clean_one_line(og_t.group(1))
    elif '<title' in html_text.lower():
        tm = re.search(r'<title[^>]*>([\s\S]*?)</title>', html_text, re.I)
        if tm:
            title = clean_one_line(tm.group(1))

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
    for tm_m in re.finditer(r'\b(?:datetime|data-timestamp|data-time|data-started-at|data-created)=["\']([^"\']+)["\']', html_text, re.I):
        dt_cand = parse_iso_or_epoch_to_jst(tm_m.group(1))
        if dt_cand and 2018 <= dt_cand.year <= now_jst.year + 1:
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
        '_is_card': True,
    }

def append_query_params(url: str, extra_qs: str) -> str:
    if not extra_qs:
        return url
    parsed = urllib.parse.urlsplit(url)
    cur_pairs = urllib.parse.parse_qsl(parsed.query, keep_blank_values=True)
    cur_keys = {k for k, _ in cur_pairs}
    for k, v in urllib.parse.parse_qsl(extra_qs, keep_blank_values=True):
        if k not in cur_keys:
            cur_pairs.append((k, v))
    new_query = urllib.parse.urlencode(cur_pairs)
    return urllib.parse.urlunsplit((parsed.scheme, parsed.netloc, parsed.path, new_query, ''))

def normalize_visit_key(url: str) -> str:
    p = urllib.parse.urlsplit(url)
    return f"{p.path.rstrip('/')}?{p.query}" if p.query else p.path.rstrip('/')

def extract_next_show_url(html_text: str, cur_url: str, user: str, cur_page_idx: int, active_qs: str, visited_keys: set):
    """
    現在ページのHTMLから次ページの完全URLを抽出する。
    相対パス ("1-844268306", "?page=2")、絶対パス ("/yukimin_2525/show/1-844268306")、
    SVGアイコンのみの「次へ」ボタン、番号付きページャ（最小の次ページ番号を選択）にすべて対応。
    """
    if not html_text:
        return None

    # 1) <link rel="next"> または <a rel="next" / class="*next*" / 次へ>
    for lm in re.finditer(r'<(?:a|link)\b([^>]+)>([\s\S]*?)(?:</a>)?', html_text, re.I):
        attrs = lm.group(1)
        if not re.search(r'\brel=["\']next["\']|\bclass=["\'][^"\']*next[^"\']*["\']|\baria-label=["\'][^"\']*(?:次|next)[^"\']*["\']', attrs, re.I):
            inner_txt = clean_one_line(lm.group(2))
            if not any(tok in inner_txt.lower() for tok in ('次へ', '次の', 'もっと見る', 'next', '›', '»')):
                continue
        hm = re.search(r'\bhref=["\']([^"\']+)["\']', attrs, re.I)
        if not hm:
            continue
        raw_href = html_mod.unescape(hm.group(1)).strip()
        if not raw_href or raw_href.startswith(('#', 'javascript:')):
            continue
        full_u = append_query_params(urllib.parse.urljoin(cur_url, raw_href), active_qs)
        if '/show' in full_u and normalize_visit_key(full_u) not in visited_keys:
            return full_u

    # 2) ページャ内の /show/{page}-{cursor_id} または相対 "{page}-{cursor_id}" から cur_page_idx より大きい最小の page を選択
    numbered_candidates = []
    for hm in re.finditer(r'\bhref=["\']([^"\']+)["\']', html_text, re.I):
        raw_href = html_mod.unescape(hm.group(1)).strip()
        if not raw_href or raw_href.startswith(('#', 'javascript:')):
            continue
        full_u = urllib.parse.urljoin(cur_url, raw_href)
        p_split = urllib.parse.urlsplit(full_u)
        m_cursor = re.search(r'/show/(\d+)-(\d+)$', p_split.path, re.I)
        if m_cursor:
            p_num = int(m_cursor.group(1))
            cand_u = append_query_params(full_u, active_qs)
            if p_num > cur_page_idx and normalize_visit_key(cand_u) not in visited_keys:
                numbered_candidates.append((p_num, cand_u))
            continue
        m_simple = re.search(r'/show/(\d+)$', p_split.path, re.I)
        if m_simple:
            p_num = int(m_simple.group(1))
            cand_u = append_query_params(full_u, active_qs)
            if p_num > cur_page_idx and normalize_visit_key(cand_u) not in visited_keys:
                numbered_candidates.append((p_num, cand_u))
            continue
        if p_split.path.rstrip('/').endswith('/show'):
            q_dict = dict(urllib.parse.parse_qsl(p_split.query))
            for pk in ('page', 'p'):
                if pk in q_dict and q_dict[pk].isdigit():
                    p_num = int(q_dict[pk])
                    # ?page=2 は1始まりの場合があるため cur_page_idx + 1 (Page 1 -> page=2) も許容
                    eff_idx = p_num - 1 if cur_page_idx == 0 and p_num == 2 else p_num
                    cand_u = append_query_params(full_u, active_qs)
                    if eff_idx > cur_page_idx and normalize_visit_key(cand_u) not in visited_keys:
                        numbered_candidates.append((eff_idx, cand_u))

    if numbered_candidates:
        numbered_candidates.sort(key=lambda x: x[0])
        return numbered_candidates[0][1]

    return None

def build_cursor_fallback_url(user: str, next_page_idx: int, page_movies: dict, active_qs: str):
    if not page_movies:
        return None
    card_ids = [int(mid) for mid, m in page_movies.items() if mid.isdigit() and m.get('_is_card')]
    if not card_ids:
        card_ids = [int(mid) for mid in page_movies.keys() if mid.isdigit()]
    if not card_ids:
        return None
    oldest_id = min(card_ids)
    base = f'https://twitcasting.tv/{user}/show/{next_page_idx}-{oldest_id}'
    return f'{base}?{active_qs}' if active_qs else base

def parse_filter_forms_from_show_html(base_html: str, base_url: str):
    """
    /show ページ内の <form> から「非公開の録画も表示」を有効化するリクエスト候補 (method, url, qs, post_bytes) を抽出する。
    """
    specs = []
    if not base_html:
        return specs

    for fm in re.finditer(r'<form\b([^>]*)>([\s\S]*?)</form>', base_html, re.I):
        f_attrs, f_body = fm.group(1), fm.group(2)
        plain_body = clean_one_line(f_body)
        if '非公開' not in plain_body and 'watchable' not in f_body.lower() and 'filter' not in f_body.lower():
            continue

        act_m = re.search(r'\baction=["\']([^"\']*)["\']', f_attrs, re.I)
        meth_m = re.search(r'\bmethod=["\']([^"\']*)["\']', f_attrs, re.I)
        action_url = urllib.parse.urljoin(base_url, html_mod.unescape(act_m.group(1))) if act_m and act_m.group(1) else base_url
        method = (meth_m.group(1).strip().upper() if meth_m else 'GET')

        field_map = {}
        # <select> 要素の初期選択値
        for sm in re.finditer(r'<select\b([^>]*)>([\s\S]*?)</select>', f_body, re.I):
            nm = re.search(r'\bname=["\']([^"\']+)["\']', sm.group(1), re.I)
            if not nm:
                continue
            opts = list(re.finditer(r'<option\b([^>]*)>', sm.group(2), re.I))
            chosen_val = ''
            for om in opts:
                vm = re.search(r'\bvalue=["\']([^"\']*)["\']', om.group(1), re.I)
                val = html_mod.unescape(vm.group(1)) if vm else ''
                if re.search(r'\bselected\b', om.group(1), re.I):
                    chosen_val = val
                    break
                if chosen_val == '' and om == opts[0]:
                    chosen_val = val
            field_map[nm.group(1)] = chosen_val

        # <input> 要素（非公開チェックボックスを ON にセットし、同名の hidden を上書き）
        for im in re.finditer(r'<input\b([^>]*)>', f_body, re.I):
            attrs = im.group(1)
            nm = re.search(r'\bname=["\']([^"\']+)["\']', attrs, re.I)
            if not nm:
                continue
            name_str = nm.group(1)
            tp_m = re.search(r'\btype=["\']([^"\']+)["\']', attrs, re.I)
            type_str = (tp_m.group(1).lower() if tp_m else 'text')
            if type_str in ('submit', 'button', 'reset', 'image'):
                continue
            has_val_attr = re.search(r'\bvalue=["\']([^"\']*)["\']', attrs, re.I)
            val_str = html_mod.unescape(has_val_attr.group(1)) if has_val_attr else ''

            if type_str == 'radio':
                if re.search(r'\bchecked\b', attrs, re.I):
                    field_map[name_str] = val_str
            elif type_str == 'checkbox':
                around = f_body[max(0, im.start() - 160):min(len(f_body), im.end() + 220)]
                is_private_toggle = bool(
                    '非公開' in clean_one_line(around) or
                    re.search(r'watchable|private|unlisted|unrecorded|all', name_str + ' ' + attrs, re.I)
                )
                if is_private_toggle:
                    field_map[name_str] = val_str if has_val_attr is not None else 'on'
                elif re.search(r'\bchecked\b', attrs, re.I):
                    field_map[name_str] = val_str if has_val_attr is not None else 'on'
            else:
                if name_str not in field_map:
                    field_map[name_str] = val_str

        if field_map:
            qs = urllib.parse.urlencode(list(field_map.items()))
            if method == 'POST':
                specs.append(('POST', action_url, qs, qs.encode('utf-8')))
            specs.append(('GET', action_url.split('?')[0], qs, None))

    # HTML内のリンクやスクリプト内に filter=... クエリがあれば候補に追加
    for qm in re.finditer(r'(?:filter=watchable[^\s"\'&<>]+|watchable=0|unlisted=1|show_private=1)', base_html, re.I):
        raw_q = html_mod.unescape(qm.group(0)).strip()
        if ':' in raw_q:
            k, v = raw_q.split('=', 1)
            raw_q = f'{k}={urllib.parse.quote(v)}'
        specs.append(('GET', base_url, raw_q, None))

    return specs

def evaluate_filter_candidate_two_pages(opener, user: str, p1_html: str, p1_url: str, qs: str, base_ids: set):
    """
    1ページ目だけでなく2ページ目（リンクまたは 1-{最古ID} カーソル）まで実際に取得し、
    2ページ合計のユニーク録画件数と新規ID数でフィルターの有効性を確実に判定する。
    """
    mvs1 = extract_movies_from_html(p1_html, user)
    if not mvs1:
        return 0, 0, p1_html, mvs1, {}

    visited = {normalize_visit_key(p1_url), f'/{user}/show', f'/{user}/show/0'}
    p2_url = extract_next_show_url(p1_html, p1_url, user, 0, qs, visited)
    if not p2_url:
        p2_url = build_cursor_fallback_url(user, 1, mvs1, qs)

    mvs2 = {}
    if p2_url and normalize_visit_key(p2_url) not in visited:
        time.sleep(0.2)
        p2_html, _ = fetch_html(opener, p2_url)
        raw_mvs2 = extract_movies_from_html(p2_html, user)
        # 2ページ目で本当に新しい（古いIDの）録画が取れたか確認
        for k, v in raw_mvs2.items():
            if k not in mvs1:
                mvs2[k] = v

    union_ids = set(mvs1.keys()) | set(mvs2.keys())
    new_vs_base = len(union_ids - base_ids)
    return len(union_ids), new_vs_base, p1_html, mvs1, mvs2

def discover_show_filter_query(opener, user: str, base_show_html: str, base_show_url: str):
    """
    1ページ目が上限20件（+ヘッダー1件=21件）で飽和していても誤判定しないよう、
    2ページ目までのユニーク取得数と非公開録画の新規出現数で最適なフィルタークエリを特定する。
    """
    base_movies = extract_movies_from_html(base_show_html, user)
    base_ids = set(base_movies.keys())

    base_2p_cnt, _, _, _, base_mvs2 = evaluate_filter_candidate_two_pages(
        opener, user, base_show_html, base_show_url, '', base_ids
    )

    best_qs = ''
    best_p1_html = base_show_html
    best_p1_url = base_show_url
    best_combined = dict(base_movies)
    for k, v in base_mvs2.items():
        best_combined[k] = merge_movie_dict(best_combined.get(k), v)
    best_score = (base_2p_cnt, 0, sum(int(k) for k in base_ids if k.isdigit()))

    specs = parse_filter_forms_from_show_html(base_show_html, base_show_url)
    for preset_qs in [
        'filter=watchable%3A0',
        'watchable=0',
        'unlisted=1',
        'private=1',
        'show_private=1',
        'filter=all',
        'all=1',
    ]:
        specs.append(('GET', base_show_url, preset_qs, None))

    seen_specs = set()
    for method, act_url, qs, post_bytes in specs:
        spec_key = f'{method}:{act_url}?{qs}'
        if not qs or spec_key in seen_specs:
            continue
        seen_specs.add(spec_key)

        req_url = act_url if method == 'POST' else f'{act_url}?{qs}'
        extra_hdr = {'Content-Type': 'application/x-www-form-urlencoded'} if method == 'POST' else None
        time.sleep(0.22)
        h1, final_u = fetch_html(opener, req_url, data=post_bytes, extra_headers=extra_hdr)
        if not h1:
            continue

        eff_qs = urllib.parse.urlsplit(final_u).query or ('' if method == 'POST' else qs)
        two_p_cnt, new_vs_base, _, mvs1, mvs2 = evaluate_filter_candidate_two_pages(
            opener, user, h1, final_u or req_url, eff_qs, base_ids
        )
        id_sum = sum(int(k) for k in mvs1.keys() if k.isdigit())
        cand_score = (two_p_cnt, new_vs_base, id_sum)

        if cand_score > best_score:
            best_score = cand_score
            best_qs = eff_qs
            best_p1_html = h1
            best_p1_url = final_u or req_url
            merged = dict(base_movies)
            for k, v in mvs1.items():
                merged[k] = merge_movie_dict(merged.get(k), v)
            for k, v in mvs2.items():
                merged[k] = merge_movie_dict(merged.get(k), v)
            best_combined = merged

            # 1ページ目+2ページ目で35件以上（次ページ以降も非公開録画を含めて展開成功）なら即確定
            if two_p_cnt >= 35 and new_vs_base >= 10:
                break

    return best_qs, best_p1_html, best_p1_url, best_combined, base_2p_cnt

def crawl_twitcasting_user(opener, user: str, known_urls: set, recent_only: bool = False, max_pages: int = 500):
    now_jst = datetime.datetime.now(JST)
    collected = {}
    print(f'\n[TwitCasting] @{user} のアーカイブ履歴を取得中...')

    # 1) ライブトップページ（前の録画カルーセル・最新録画ID）
    live_html, _ = fetch_html(opener, f'https://twitcasting.tv/{user}')
    top_movies = extract_movies_from_html(live_html, user, now_jst=now_jst)
    for k, v in top_movies.items():
        collected[k] = merge_movie_dict(collected.get(k), v)

    # 2) /show アーカイブ一覧 ＋「非公開の録画も表示」2ページ横断検出
    base_show_url = f'https://twitcasting.tv/{user}/show'
    show_html, final_show_url = fetch_html(opener, base_show_url)
    base_show_url = (final_show_url or base_show_url).split('?')[0].rstrip('/')

    active_qs, cur_html, cur_url, first_two_movies, base_2p_cnt = discover_show_filter_query(
        opener, user, show_html, base_show_url
    )
    for k, v in first_two_movies.items():
        collected[k] = merge_movie_dict(collected.get(k), v)

    first_p1_movies = extract_movies_from_html(cur_html, user, now_jst=now_jst)
    if active_qs:
        print(f'  [Filter] 非公開・合言葉録画を含む一覧フィルターを適用: ?{active_qs} (初期検出: {len(collected)}件)')
    else:
        print(f'  [Page 1] 検出録画数: {len(first_p1_movies)}件 (初期合算: {len(collected)}件)')

    visited_keys = {
        normalize_visit_key(base_show_url),
        normalize_visit_key(f'{base_show_url}/0'),
        normalize_visit_key(cur_url),
    }

    cur_page_idx = 0
    cur_page_movies = first_p1_movies
    prev_oldest_id = None
    consecutive_known_pages = 0

    for page_no in range(2, max_pages + 1):
        next_url = extract_next_show_url(cur_html, cur_url, user, cur_page_idx, active_qs, visited_keys)
        used_cursor_fallback = False

        if not next_url:
            # HTML内に静的ページャリンクが無い場合、/show/{page_idx}-{oldest_id} カーソルURLを自動合成
            cand_ids = [int(k) for k, m in cur_page_movies.items() if k.isdigit() and m.get('_is_card')]
            if not cand_ids:
                cand_ids = [int(k) for k in cur_page_movies.keys() if k.isdigit()]
            if not cand_ids:
                break
            oldest_id = min(cand_ids)
            if prev_oldest_id is not None and oldest_id >= prev_oldest_id:
                break
            prev_oldest_id = oldest_id
            next_url = build_cursor_fallback_url(user, cur_page_idx + 1, cur_page_movies, active_qs)
            used_cursor_fallback = True

        if not next_url or normalize_visit_key(next_url) in visited_keys:
            break

        visited_keys.add(normalize_visit_key(next_url))
        m_pidx = re.search(r'/show/(\d+)-(\d+)', urllib.parse.urlsplit(next_url).path)
        if m_pidx:
            cur_page_idx = int(m_pidx.group(1))
            prev_oldest_id = int(m_pidx.group(2))
        else:
            cur_page_idx += 1

        time.sleep(0.28)
        cur_html, fetched_u = fetch_html(opener, next_url)
        cur_url = fetched_u or next_url
        cur_page_movies = extract_movies_from_html(cur_html, user, now_jst=now_jst)
        if not cur_page_movies:
            break

        # ヘッダーの最新枠リンク1件しか返ってこない空ページ（「公開中のアーカイブはありません」）なら終了
        new_in_page = 0
        unlinked_in_page = 0
        for mid, mobj in cur_page_movies.items():
            is_brand_new = mid not in collected
            collected[mid] = merge_movie_dict(collected.get(mid), mobj)
            if is_brand_new:
                new_in_page += 1
            if collected[mid]['url'] not in known_urls:
                unlinked_in_page += 1

        if page_no <= 5 or page_no % 10 == 0:
            mode_note = ' [cursor]' if used_cursor_fallback else ''
            print(f'  [Page {page_no}]{mode_note} +{new_in_page}件 (累計 {len(collected)}件)')

        # 2ページ目が discover_show_filter_query で先読み済みだった場合のみ new_in_page==0 でも3ページ目へ継続
        if new_in_page == 0 and page_no > 2:
            break
        if new_in_page == 0 and page_no == 2 and len(cur_page_movies) <= 2:
            break

        if recent_only and page_no > 2:
            if unlinked_in_page == 0:
                consecutive_known_pages += 1
                if consecutive_known_pages >= 2:
                    print('  [Recent] 既存URL登録済みページに到達したため巡回を完了します')
                    break
            else:
                consecutive_known_pages = 0

    # トップページの「前の録画」等で時刻 (HH:MM) が未取得のアイテムを個別録画ページで補完（最大60件）
    missing_time = [
        m for m in collected.values()
        if not m.get('exact_jst') and (not m.get('raw_naive_dt') or not m.get('has_time'))
    ]
    if missing_time:
        for mobj in missing_time[:60]:
            time.sleep(0.22)
            mh, _ = fetch_html(opener, mobj['url'])
            parsed = parse_single_movie_page_html(mh, user, mobj['movie_id'], now_jst=now_jst)
            if parsed:
                merged = merge_movie_dict(mobj, parsed)
                mobj.update(merged)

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
                '_is_card': True,
            }
        if len(movies) < 50:
            break
        time.sleep(0.2)
    if collected:
        print(f'  [APIv2] @{user}: {len(collected)}件を取得しました')
    return collected

def parse_exported_json_movies(json_path: str, allowed_users: set):
    """ブラウザコンソール収集スクリプトが出力した twitcasting_movies.json を読み込む。"""
    out = {}
    try:
        raw = json.load(open(json_path, 'r', encoding='utf-8-sig'))
    except Exception:
        return out
    items = raw.get('movies') if isinstance(raw, dict) else (raw if isinstance(raw, list) else [])
    now_jst = datetime.datetime.now(JST)
    for it in items:
        if not isinstance(it, dict):
            continue
        url = str(it.get('url') or '').strip()
        m_u = re.search(r'twitcasting\.tv/([^/]+)/movie/(\d+)', url, re.I)
        if m_u:
            u_name, mid = m_u.group(1), m_u.group(2)
        else:
            u_name = str(it.get('user') or 'yukimin_2525').strip().lstrip('@')
            mid = str(it.get('movie_id') or it.get('id') or '').strip()
            url = f'https://twitcasting.tv/{u_name}/movie/{mid}' if mid else ''
        if not mid or (allowed_users and u_name.lower() not in allowed_users):
            continue

        exact_jst = parse_iso_or_epoch_to_jst(it.get('datetime') or it.get('timestamp') or it.get('created') or '')
        raw_naive_dt = None
        has_time = bool(exact_jst)
        date_text = str(it.get('dateText') or it.get('date') or '').strip()
        if not exact_jst and date_text:
            exact_jst, raw_naive_dt, has_time = parse_datetime_from_card_block(date_text, now_jst)

        dur_val = it.get('durationSec') if it.get('durationSec') is not None else it.get('duration')
        if isinstance(dur_val, (int, float)):
            dur_sec = int(dur_val)
        else:
            dur_sec = parse_hms_to_seconds(str(dur_val or ''))

        rec = {
            'movie_id': mid,
            'user': u_name,
            'url': f'https://twitcasting.tv/{u_name}/movie/{mid}',
            'title': clean_one_line(it.get('title') or ''),
            'exact_jst': exact_jst,
            'raw_naive_dt': raw_naive_dt,
            'has_time': has_time,
            'duration_sec': dur_sec,
            'is_protected': bool(it.get('isProtected')),
            'is_private': bool(it.get('isPrivate')),
            '_is_card': True,
        }
        key = f'{u_name}:{mid}'
        out[key] = merge_movie_dict(out.get(key), rec)
    return out

def load_local_saved_archives(root_dir: str, users: list):
    """
    プロジェクト直下・tools/・tools/twitcasting_html/・Downloads フォルダから
    twitcasting_movies*.json または保存済み HTML を自動検出して読み込む。
    """
    collected = {}
    allowed_low = {u.lower() for u in users}
    now_jst = datetime.datetime.now(JST)

    json_candidates = []
    for folder in [
        root_dir,
        os.path.join(root_dir, 'tools'),
        os.path.join(root_dir, 'tools', 'twitcasting_html'),
        os.path.join(os.path.expanduser('~'), 'Downloads'),
    ]:
        if os.path.isdir(folder):
            json_candidates.extend(sorted(glob.glob(os.path.join(folder, 'twitcasting_movies*.json'))))

    for jp in json_candidates:
        mvs = parse_exported_json_movies(jp, allowed_low)
        if mvs:
            print(f'  [LocalJSON] {jp} から {len(mvs)}件の録画データを読み込みました')
            for k, v in mvs.items():
                collected[k] = merge_movie_dict(collected.get(k), v)

    html_dir = os.path.join(root_dir, 'tools', 'twitcasting_html')
    if os.path.isdir(html_dir):
        html_cnt = 0
        for fn in sorted(os.listdir(html_dir)):
            fp = os.path.join(html_dir, fn)
            if not os.path.isfile(fp) or not fn.lower().endswith(('.html', '.htm', '.txt')):
                continue
            try:
                content = open(fp, 'r', encoding='utf-8', errors='replace').read()
            except Exception:
                continue
            for u in users:
                mvs = extract_movies_from_html(content, u, now_jst=now_jst)
                for mid, mobj in mvs.items():
                    key = f'{u}:{mid}'
                    collected[key] = merge_movie_dict(collected.get(key), mobj)
                    html_cnt += 1
        if html_cnt:
            print(f'  [LocalHTML] {html_dir} から録画情報を補完しました')

    return collected

def calibrate_naive_timezone_mode(movies: list, streams: list) -> str:
    """
    プレーンテキスト日時 (raw_naive_dt) のタイムゾーンが
    JST (+0h) / US_PACIFIC (夏+16h・冬+17h) / UTC (+9h) のどれかを自動判定する。
    """
    naive_movies = [m for m in movies if not m.get('exact_jst') and m.get('raw_naive_dt') and m.get('has_time')]
    if not naive_movies:
        return 'JST'

    streams_by_norm_title = {}
    for s in streams:
        nt = normalize_title_for_match(s.get('title') or '')
        sdt = parse_stream_jst_dt(s)
        if len(nt) >= 4 and sdt:
            streams_by_norm_title.setdefault(nt, []).append(sdt)

    modes = ['JST', 'US_PACIFIC', 'UTC', 'PLUS_17', 'PLUS_16']
    votes = {m: 0 for m in modes}

    for mv in naive_movies:
        nt = normalize_title_for_match(mv.get('title') or '')
        if nt not in streams_by_norm_title:
            continue
        raw_dt = mv['raw_naive_dt']
        for mode in modes:
            shifted = convert_naive_dt_by_mode(raw_dt, mode, True)
            for sdt in streams_by_norm_title[nt]:
                if abs((sdt - shifted).total_seconds()) / 60.0 <= 25:
                    votes[mode] += 1
                    break

    # US_PACIFIC と固定 +17/+16 が同票なら夏時間自動対応の US_PACIFIC を優先
    priority = {'JST': 3, 'US_PACIFIC': 2, 'UTC': 1, 'PLUS_17': 0, 'PLUS_16': 0}
    best_mode = max(modes, key=lambda m: (votes[m], priority[m]))
    if votes[best_mode] > 0 and best_mode != 'JST':
        label_map = {
            'US_PACIFIC': '米国太平洋時間 (PST/PDT 夏時間自動対応 -> JST)',
            'UTC': 'UTC (+9時間 -> JST)',
            'PLUS_17': '+17時間 -> JST',
            'PLUS_16': '+16時間 -> JST',
        }
        print(f'  [Timezone] 日時表記を {label_map.get(best_mode, best_mode)} として自動補正しました')
    return best_mode

def compute_title_similarity(norm_a: str, norm_b: str) -> float:
    if not norm_a or not norm_b:
        return 0.0
    if norm_a == norm_b:
        return 1.0
    shorter, longer = (norm_a, norm_b) if len(norm_a) <= len(norm_b) else (norm_b, norm_a)
    if len(shorter) >= 5 and longer.startswith(shorter):
        return 0.94
    if len(shorter) >= 7 and shorter in longer:
        return 0.88
    return difflib.SequenceMatcher(None, norm_a, norm_b).ratio()

def match_movies_to_streams(movies: list, streams: list, target_users: list, reverify_tc: bool = True, overwrite_all: bool = False):
    tz_mode = calibrate_naive_timezone_mode(movies, streams)
    target_user_low = {u.lower() for u in target_users}

    prepared_movies = []
    for mv in movies:
        dt_jst = mv.get('exact_jst')
        if not dt_jst and mv.get('raw_naive_dt'):
            dt_jst = convert_naive_dt_by_mode(mv['raw_naive_dt'], tz_mode, bool(mv.get('has_time')))
        if not dt_jst:
            continue
        prepared_movies.append({
            **mv,
            'dt_jst': dt_jst,
            'norm_title': normalize_title_for_match(mv.get('title') or ''),
        })

    movies_by_date = {}
    for idx, pm in enumerate(prepared_movies):
        d_key = pm['dt_jst'].date()
        movies_by_date.setdefault(d_key, []).append(idx)

    candidate_pairs = []

    for s_idx, s in enumerate(streams):
        if not isinstance(s, dict):
            continue
        existing_url = str(s.get('url') or '').strip()
        if existing_url and not overwrite_all:
            # YouTube / X / ニコ生 等のURL、または別ユーザーのツイキャスURL（コラボ相手の別枠等）は保護する
            if NON_TC_URL_RE.search(existing_url):
                continue
            m_tc = re.search(r'twitcasting\.tv/([^/]+)/movie/\d+', existing_url, re.I)
            if m_tc and m_tc.group(1).lower() not in target_user_low:
                continue
            if not reverify_tc:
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
                    time_score = 55.0 - (diff_min - 3) * 1.0
                elif diff_min <= 30:
                    time_score = 45.0 - (diff_min - 10) * 0.6
                elif diff_min <= 90:
                    time_score = 26.0 - (diff_min - 30) * 0.25
                else:
                    time_score = 8.0
            else:
                if pm['dt_jst'].date() != sdt.date():
                    continue
                time_score = 24.0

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
            if is_non_tc_tag and title_sim < 0.92:
                continue
            if is_betsu_waku and pm.get('user', '').lower() == 'yukimin_2525' and title_sim < 0.78 and time_score < 54.0:
                continue

            total_score = time_score + dur_score + title_score
            min_required = 55.0 if pm.get('has_time') else 48.0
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
    ap.add_argument('--users', default=','.join(DEFAULT_USERS), help='取得対象のツイキャスID（既定: yukimin_2525）')
    ap.add_argument('--recent', action='store_true', help='新着差分のみ高速取得（既存URL登録済みページで停止）')
    ap.add_argument('--overwrite-all', action='store_true', help='他媒体の手動URLも含めすべて再照合して上書きする')
    ap.add_argument('--max-pages', type=int, default=500, help='最大巡回ページ数（既定: 500 = 約10,000枠分）')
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

    before_url_cnt = sum(1 for s in streams if isinstance(s, dict) and str(s.get('url') or '').strip())
    known_urls = {str(s.get('url') or '').strip() for s in streams if isinstance(s, dict) and s.get('url')}
    print(f'[Info] 配信レコード総数: {len(streams)}件（開始前URL設定済: {before_url_cnt}件）')

    cookie_file = args.cookies or os.path.join(root_dir, 'tools', 'twitcasting_cookies.txt')
    opener = build_http_opener(cookie_file)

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
    all_movies_map = load_local_saved_archives(root_dir, users)

    for u in users:
        web_mvs = crawl_twitcasting_user(
            opener, u, known_urls, recent_only=args.recent, max_pages=max(1, args.max_pages)
        )
        for mid, mobj in web_mvs.items():
            key = f'{u}:{mid}'
            all_movies_map[key] = merge_movie_dict(all_movies_map.get(key), mobj)

        if auth_header:
            api_mvs = fetch_via_twitcasting_api_v2(u, auth_header)
            for mid, mobj in api_mvs.items():
                key = f'{u}:{mid}'
                all_movies_map[key] = merge_movie_dict(all_movies_map.get(key), mobj)

    all_movies = list(all_movies_map.values())
    if not all_movies:
        print('\n[WARN] ツイキャスからアーカイブ情報が取得できませんでした。')
        return 0

    matched = match_movies_to_streams(
        all_movies,
        streams,
        target_users=users,
        reverify_tc=(not args.recent),
        overwrite_all=args.overwrite_all,
    )

    newly_linked = 0
    updated_links = 0
    unchanged_links = 0
    for s_idx, mv, score in matched:
        prev_u = str(streams[s_idx].get('url') or '').strip()
        next_u = mv['url']
        if prev_u == next_u:
            unchanged_links += 1
            continue
        if prev_u:
            updated_links += 1
        else:
            newly_linked += 1
        if not args.dry_run:
            streams[s_idx]['url'] = next_u

    total_with_url = sum(1 for s in streams if isinstance(s, dict) and str(s.get('url') or '').strip())
    print('\n============================================================')
    print(f'  収集アーカイブ総数: {len(all_movies)}件')
    print(f'  照合完了: 新規URL紐づけ {newly_linked}件 ／ 補正更新 {updated_links}件 ／ 既存一致 {unchanged_links}件')
    print(f'  URL設定済みの配信枠: {total_with_url} / {len(streams)}件 (開始前: {before_url_cnt}件)')
    print('============================================================')

    if len(all_movies) < 60 and not args.recent:
        print('\n[補足] 未ログイン通信で取得できたアーカイブが少数（公開中・合言葉枠のみ）だった場合:')
        print('  ツイキャス側で非公開録画一覧の閲覧にブラウザログインが必要な場合は、')
        print('  1. ログイン済みのブラウザで https://twitcasting.tv/yukimin_2525/show を開く')
        print('  2. F12キー（開発者ツール → Console）に tools\\twitcasting_console_collector.js の中身を貼り付けて Enter')
        print('  3. 自動ダウンロードされた twitcasting_movies.json をそのままにして再度「ツイキャスURLを取得.bat」を実行')
        print('  （Downloads フォルダから自動検出して全過去枠を一括紐づけします）')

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
