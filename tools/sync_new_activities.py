#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Yukimi Report 新着データ自動取得スクリプト (v149・標準ライブラリのみ・APIキー不要)

取得対象:
  1) YouTube メインチャンネル (既定: https://www.youtube.com/@yukimiOfficial)
     - /videos  -> Full動画 (fullVideos: 曲名整形・種別判定・概要欄クレジット&本家URL抽出・XFD/Live映像の自動除外)
     - /shorts  -> Short動画 (shortVideos: 曲名整形・既存Full曲との照合で Full関連 / Shortのみ 自動判定)
     - /streams -> YouTube Live 配信 (streams: YouTubeLive タグ付与・配信時間・開始日時・予約0秒枠の自動更新)
  2) ツイキャス (@yukimin_2525)
     - 新着アーカイブ巡回 -> 未登録の配信枠を streams に自動追加 ＋ 予約0秒枠の実時間・URL自動反映 ＋ 既存枠のURL補完
"""

import argparse
import datetime
import difflib
import html as html_mod
import json
import os
import random
import re
import ssl
import subprocess
import sys
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET

if hasattr(sys.stdout, 'reconfigure'):
    try:
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
        sys.stderr.reconfigure(encoding='utf-8', errors='replace')
    except Exception:
        pass

TOOLS_DIR = os.path.dirname(os.path.abspath(__file__))
if TOOLS_DIR not in sys.path:
    sys.path.insert(0, TOOLS_DIR)

import fetch_twitcasting_urls as tc_mod

JST = datetime.timezone(datetime.timedelta(hours=9))
DEFAULT_YOUTUBE_CHANNEL_URL = 'https://www.youtube.com/@yukimiOfficial'
DEFAULT_TWITCASTING_USER = 'yukimin_2525'

USER_AGENT = (
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) '
    'AppleWebKit/537.36 (KHTML, like Gecko) '
    'Chrome/131.0.0.0 Safari/537.36'
)

SELF_NAMES_RE = re.compile(r'^(?:雪見|yukimi|ゆきみ)(?:\s*[\(（][^）\)]*[\)）])?$', re.I)
YT_ID_RE = re.compile(
    r'(?:youtube\.com/(?:watch\?(?:.*&)?v=|shorts/|embed/|live/|v/)|youtu\.be/)([A-Za-z0-9_-]{11})',
    re.I
)
ORIG_MEDIA_URL_RE = re.compile(
    r'https?://(?:www\.)?(?:youtube\.com/watch\?[^\s"\'<>]+|youtu\.be/[A-Za-z0-9_-]{11}[^\s"\'<>]*|nicovideo\.jp/watch/(?:sm|nm|so)\d+[^\s"\'<>]*|nico\.ms/(?:sm|nm|so)\d+[^\s"\'<>]*)',
    re.I
)

def make_uid(prefix: str) -> str:
    ms_b36 = ''
    n = int(time.time() * 1000)
    chars = '0123456789abcdefghijklmnopqrstuvwxyz'
    while n > 0:
        n, rem = divmod(n, 36)
        ms_b36 = chars[rem] + ms_b36
    rand_part = ''.join(random.choice(chars) for _ in range(5))
    return f'{prefix}_{ms_b36}_{rand_part}'

def js_day_of_week(dt_obj: datetime.date) -> int:
    # Python weekday(): Mon=0..Sun=6 -> JS getDay(): Sun=0, Mon=1..Sat=6
    return (dt_obj.weekday() + 1) % 7

def clean_one_line(val: str) -> str:
    s = html_mod.unescape(str(val or ''))
    s = re.sub(r'[\r\n\t\u2028\u2029\u3000]+', ' ', s)
    s = re.sub(r'\s{2,}', ' ', s).strip()
    return s

def extract_youtube_id(url: str) -> str:
    m = YT_ID_RE.search(str(url or '').strip())
    return m.group(1) if m else ''

def normalize_song_cross_key(raw_title: str) -> str:
    orig = unicodedata.normalize('NFKC', str(raw_title or '')).strip()
    if not orig:
        return ''
    s = orig.lower()
    s = re.sub(
        r'[（(][^）)]*(?:cover|solo|collab|original|live|short|mv|ver\.?|version|arrange|inst|歌ってみた|カバー|オリジナル)[^）)]*[）)]',
        '', s, flags=re.I
    )
    s = re.sub(r'【[^】]*(?:歌ってみた|カバー|オリジナル|short|mv)[^】]*】', '', s, flags=re.I)
    s = re.sub(r'#\s*shorts?\b', '', s, flags=re.I)
    s = re.sub(r'\bshorts?\b', '', s, flags=re.I)
    s = re.sub(r'[\u30a1-\u30f6]', lambda m: chr(ord(m.group(0)) - 0x60), s)
    s = re.sub(r'[\s\u3000\r\n!！?？「」『』【】()（）\[\]・.,、。~〜ー\-_…\'"`/／♪♫♬♩☆★♡♥❤]+', '', s)
    return s or re.sub(r'[\s\u3000]+', '', orig.lower())

def normalize_person_lookup_key(name: str) -> str:
    s = unicodedata.normalize('NFKC', str(name or '')).lower()
    s = re.sub(r'[\u30a1-\u30f6]', lambda m: chr(ord(m.group(0)) - 0x60), s)
    s = re.sub(r'[\s\u3000・･.．\-_]+', '', s)
    return s

def build_canonical_name_registry(data: dict) -> dict:
    """既存データのクレジット・コラボ名から表記ゆれ防止用の正規名辞書を構築する。"""
    counts = {}

    def add_raw(raw_val: str, is_multi_slash: bool = False):
        if not raw_val:
            return
        sep_re = r'[,、/\n]+' if is_multi_slash else r'[,、\n]+'
        for part in re.split(sep_re, str(raw_val)):
            n = clean_one_line(part)
            if not n or n in ('-', '－') or SELF_NAMES_RE.match(n):
                continue
            counts[n] = counts.get(n, 0) + 1

    for fv in (data.get('fullVideos') or []):
        if not isinstance(fv, dict):
            continue
        for fld in ('composer', 'illustrator', 'movie', 'mix', 'vocal', 'collab'):
            add_raw(fv.get(fld) or '')
    for sv in (data.get('shortVideos') or []):
        if not isinstance(sv, dict):
            continue
        for fld in ('composer', 'collab', 'vocal'):
            add_raw(sv.get(fld) or '')
    for st in (data.get('streams') or []):
        if isinstance(st, dict):
            add_raw(st.get('collab') or '')
    for ev in (data.get('events') or []):
        if isinstance(ev, dict):
            add_raw(ev.get('collab') or '')
    for sl in (data.get('setlist') or []):
        if isinstance(sl, dict):
            add_raw(sl.get('collab') or '')

    registry = {}
    for name, cnt in sorted(counts.items(), key=lambda x: (-x[1], len(x[0]))):
        k = normalize_person_lookup_key(name)
        if k and k not in registry:
            registry[k] = name
    return registry

def strip_person_noise(raw: str, canonical_registry: dict = None) -> str:
    s = unicodedata.normalize('NFKC', str(raw or '')).strip()
    s = re.sub(r'[\(（\[【]\s*https?://[^\)）\]】]+[\)）\]】]', '', s)
    s = re.sub(r'https?://[^\s\)）\]】]+', '', s)
    s = re.sub(r'[\(（\[【]\s*[\)）\]】]', '', s)
    s = re.sub(r'[\(（\[【][^\)）\]】]*@[A-Za-z0-9_.\-]+[^\)）\]】]*[\)）\]】]', '', s)
    s = re.sub(r'(?<=[^\x00-\x7F])@[A-Za-z0-9_.\-]+(?:\s+[A-Za-z0-9_.\-]+)*$', '', s)
    s = re.sub(r'(?:\s+|/)+@[A-Za-z0-9_.\-]+.*$', '', s)
    s = re.sub(r'^@[A-Za-z0-9_.\-]+\s*', '', s)
    # 英語読み併記の除去: 雪見(yukimi), でんの子P(Den-no-koP) -> でんの子P
    m_rom = re.match(r'^(.+?)\s*[\(（]([A-Za-z0-9\s\-_\'.!]+)[\)）]$', s)
    if m_rom and any(ord(c) > 127 for c in m_rom.group(1)):
        s = m_rom.group(1).strip()
    s = re.sub(r'\s*(?:様|さん|氏|先生)\s*$', '', s)
    # カタカナ長音「ー」は削らない
    s = s.strip(' \t/／・:：-−‐―,、。!！?？')
    s = re.sub(r'\bM!\s+LK\b', 'M!LK', s, flags=re.I)
    if not s or s in ('-', '－'):
        return ''
    if canonical_registry:
        lk = normalize_person_lookup_key(s)
        if lk in canonical_registry:
            return canonical_registry[lk]
    return s

def ensure_yukimi_in_vocal(partners: list) -> str:
    res = ['雪見']
    for p in (partners or []):
        cp = clean_one_line(p)
        if cp and not SELF_NAMES_RE.match(cp) and cp not in res:
            res.append(cp)
    return ', '.join(res)

def parse_yukimi_youtube_title(raw_title: str, is_short: bool = False, canonical_registry: dict = None) -> dict:
    """
    @yukimiOfficial の動画タイトルからクリーンな曲名・原曲者ヒント・コラボ相手・種別・除外フラグを抽出する。
    """
    t = unicodedata.normalize('NFKC', clean_one_line(raw_title))
    t_no_hash = re.sub(r'(?:\s+#[^\s#]+)+\s*$', '', t).strip()
    t_no_hash = re.sub(r'\s*\[(?:ENG\s*SUB|JP/EN|字幕[^\]]*)\]\s*$', '', t_no_hash, flags=re.I).strip()

    is_teaser_or_non_song = bool(re.search(
        r'(?:\bteaser\b|ティザー|ティーザー|\bxfd\b|クロスフェード|cross\s*fade|\btrailer\b|トレーラー|全曲試聴|試聴動画|視聴動画|告知映像|告知pv|情報解禁|\blive\s*film\b|ライブ映像|live映像|\blive\s*movie\b|総集編|まとめ|重大発表|お知らせ)',
        t_no_hash, re.I
    ))
    is_live_action = bool(re.search(r'(?:【[^】]*実写[^】]*】|実写動画|実写mv)', t_no_hash, re.I))
    is_orig_mv = bool(
        re.search(r'(?:^【\s*mv\s*】|\[mv\]|【\s*オリジナル(?:曲|楽曲)?\s*】|\boriginal\s*song\b)', t_no_hash, re.I)
    ) and not re.search(r'(?:cover|歌ってみた)', t_no_hash, re.I)

    if is_teaser_or_non_song:
        clean_non_song = re.sub(r'\s+/\s*(?:雪見|yukimi)\s*$', '', t_no_hash, flags=re.I).strip()
        return {
            'title': clean_non_song or t_no_hash,
            'composer_hint': '',
            'collab_partners': [],
            'type': 'Live action' if is_live_action else 'Solo',
            'is_excluded': True,
        }

    song_title = t_no_hash
    composer_hint = ''
    collab_partners = []

    def collect_partners(p_str: str):
        parts = re.split(r'\s*(?:[×✕✖]|(?<=\s)[xX](?=\s)|[&＆,、/／]|\band\b|\bwith\b)\s*', p_str)
        for p in parts:
            cp = strip_person_noise(p, canonical_registry)
            if cp and not SELF_NAMES_RE.match(cp) and not re.match(
                r'^(?:cover|covered\s*by|歌ってみた|mv|original|ver\.?|shorts?)$', cp, re.I
            ):
                if cp not in collab_partners:
                    collab_partners.append(cp)

    m_cov_mid = re.match(r'^(.+?)\s*[\(（]\s*cover(?:ed)?\s*[\)）]\s*(.+)$', t_no_hash, re.I)
    if m_cov_mid:
        left_part = m_cov_mid.group(1).strip()
        right_part = m_cov_mid.group(2).strip()
        m_la = re.match(r'^(.+?)\s*(?:/\s*|\s+-\s+)\s*(.+)$', left_part)
        if m_la:
            song_title = m_la.group(1).strip()
            composer_hint = strip_person_noise(m_la.group(2), canonical_registry)
        else:
            song_title = left_part
        collect_partners(right_part)
    else:
        m_cov_by = re.match(r'^(.+?)\s*[/／]\s*cover(?:ed)?\s+by\s+(.+)$', t_no_hash, re.I)
        if m_cov_by:
            left_part = m_cov_by.group(1).strip()
            singers_part = m_cov_by.group(2).strip()
            collect_partners(singers_part)
            m_sc = re.match(r'^(.+?)\s+-\s*(.+)$', left_part)
            if m_sc:
                song_title = m_sc.group(1).strip()
                composer_hint = strip_person_noise(m_sc.group(2), canonical_registry)
            else:
                song_title = left_part
        else:
            t_work = re.sub(r'【\s*(?:歌ってみた|cover|カバー|mv|オリジナル(?:曲|楽曲)?)\s*】', '', t_no_hash, flags=re.I).strip()
            t_work = re.sub(r'\s*[\(（]\s*(?:cover|歌ってみた|mv)\s*[\)）]\s*$', '', t_work, flags=re.I).strip()
            m_sep = re.match(r'^(.+?)\s+(?:/|-\s*)\s*(.+)$', t_work)
            if m_sep:
                cand_song = m_sep.group(1).strip()
                cand_right = m_sep.group(2).strip()
                if re.search(r'(?:雪見|yukimi|ゆきみ|[×✕])', cand_right, re.I):
                    song_title = cand_song
                    collect_partners(cand_right)
                elif re.search(r'(?:雪見|yukimi|ゆきみ|[×✕])', cand_song, re.I):
                    song_title = cand_right
                    collect_partners(cand_song)
                else:
                    song_title = cand_song
                    composer_hint = strip_person_noise(cand_right, canonical_registry)
            else:
                song_title = t_work

    # 日本語曲名に直結した英語対訳括弧を除去（Arrange ver. / feat. 等は保持）
    m_en_sub = re.match(r'^(.*?[^\x00-\x7F])\s*\(([A-Za-z0-9\s\'"!?,.\-&]+)\)$', song_title)
    if m_en_sub:
        paren_txt = m_en_sub.group(2).strip()
        if not re.search(r'\b(?:ver\.?|version|arrange|acoustic|piano|inst|remix|feat\.?|ft\.?|short|live|mix|cover)\b', paren_txt, re.I):
            song_title = m_en_sub.group(1).strip()

    full_type = 'Live action' if is_live_action else ('Original' if is_orig_mv else ('Collab' if collab_partners else 'Solo'))
    return {
        'title': song_title.strip() or t_no_hash,
        'composer_hint': composer_hint,
        'collab_partners': collab_partners,
        'type': full_type,
        'is_excluded': False,
    }

def parse_credits_from_description(description: str, self_video_id: str = '', canonical_registry: dict = None) -> dict:
    """
    YouTube動画概要欄から Music / Illust / Movie / MIX / Vocal / 本家URL を抽出する。
    """
    credits = {
        'composer': '',
        'illustrator': '',
        'movie': '',
        'mix': '',
        'vocal_partners': [],
        'orig_url': '',
    }
    if not description:
        return credits

    lines = [unicodedata.normalize('NFKC', l).strip() for l in str(description).splitlines()]

    def clean_names_list(val_str: str, allow_slash_split: bool = False) -> list:
        sep = r'\s*(?:[,、&＆×✕]|(?:\s+/\s+))\s*' if allow_slash_split else r'\s*[,、&＆×✕]\s*'
        out = []
        for raw_p in re.split(sep, val_str):
            cp = strip_person_noise(raw_p, canonical_registry)
            if not cp or len(cp) > 42:
                continue
            if re.search(r'(?:チャンネル登録|高評価|再生リスト|サブスク|配信|チケット|グッズ|公式|twitter|instagram|tiktok)', cp, re.I):
                continue
            if cp not in out:
                out.append(cp)
        return out

    ROLE_PATTERNS = [
        ('orig', re.compile(r'^[❖◆◇■□●○▶▷▸▹・\-*＊✦✧]?\s*(?:本家(?:様)?|Original(?:\s+Song|\s+MV|\s+Video)?|原曲(?:様)?)\s*[:：\-/／]\s*(.*)$', re.I)),
        ('composer', re.compile(r'^[❖◆◇■□●○▶▷▸▹・\-*＊✦✧]?\s*(?:Music(?:\s*[&＆/／]\s*Lyrics|\s*[&＆/／]\s*Words|\s*[&＆/／]\s*Arrange)?|Lyrics?\s*[&＆/／]\s*Music|作詞\s*[・/／&＆]?\s*作曲(?:\s*[・/／&＆]?\s*編曲)?|作曲)\s*[:：\-]\s*(.+)$', re.I)),
        ('illustrator', re.compile(r'^[❖◆◇■□●○▶▷▸▹・\-*＊✦✧]?\s*(?:Illust(?:ration|rator)?|イラスト|絵|ジャケット(?:イラスト)?)\s*[:：\-]\s*(.+)$', re.I)),
        ('movie', re.compile(r'^[❖◆◇■□●○▶▷▸▹・\-*＊✦✧]?\s*(?:Movie|Video|映像|動画(?:編集)?|MV(?:\s*制作)?)\s*[:：\-]\s*(.+)$', re.I)),
        ('mix', re.compile(r'^[❖◆◇■□●○▶▷▸▹・\-*＊✦✧]?\s*(?:Mix(?:ing)?(?:\s*[&＆/／]\s*Mastering)?|MIX|ミックス|歌コレMIX)\s*[:：\-]\s*(.+)$', re.I)),
        ('vocal', re.compile(r'^[❖◆◇■□●○▶▷▸▹・\-*＊✦✧]?\s*(?:Vocal(?:s)?|歌|歌唱|Covered\s+by)\s*[:：\-]\s*(.+)$', re.I)),
    ]

    expect_orig_url_next = False
    for line in lines:
        if not line:
            expect_orig_url_next = False
            continue

        if expect_orig_url_next and not credits['orig_url']:
            um = ORIG_MEDIA_URL_RE.search(line)
            if um:
                cand_u = um.group(0).rstrip(').,、】]')
                if not self_video_id or self_video_id not in cand_u:
                    credits['orig_url'] = cand_u
            expect_orig_url_next = False

        if re.match(r'^[❖◆◇■□●○▶▷▸▹・\-*＊✦✧]?\s*(?:本家(?:様)?|Original|原曲(?:様)?)\s*$', line, re.I):
            expect_orig_url_next = True
            continue

        for role_key, pat in ROLE_PATTERNS:
            m = pat.match(line)
            if not m:
                continue
            rhs = m.group(1).strip()
            um = ORIG_MEDIA_URL_RE.search(rhs)
            if um and role_key in ('orig', 'composer') and not credits['orig_url']:
                cand_u = um.group(0).rstrip(').,、】]')
                if not self_video_id or self_video_id not in cand_u:
                    credits['orig_url'] = cand_u

            if role_key == 'orig':
                names = clean_names_list(rhs)
                if names and not credits['composer']:
                    credits['composer'] = ', '.join(names)
                if not um:
                    expect_orig_url_next = True
            elif role_key == 'vocal':
                for vp in clean_names_list(rhs, allow_slash_split=True):
                    if not SELF_NAMES_RE.match(vp) and vp not in credits['vocal_partners']:
                        credits['vocal_partners'].append(vp)
            else:
                if not credits[role_key]:
                    names = clean_names_list(rhs)
                    if names:
                        credits[role_key] = ', '.join(names)
            break

    if not credits['orig_url']:
        for idx, line in enumerate(lines):
            if re.search(r'本家|original|原曲', line, re.I):
                window = ' '.join(lines[idx:min(len(lines), idx + 3)])
                for um in ORIG_MEDIA_URL_RE.finditer(window):
                    cand_u = um.group(0).rstrip(').,、】]')
                    if not self_video_id or self_video_id not in cand_u:
                        credits['orig_url'] = cand_u
                        break
                if credits['orig_url']:
                    break

    return credits

def build_known_game_and_collab_sets(data: dict):
    """既存配信データから既知のゲーム名・企画シリーズ名・コラボ相手リストを抽出する。"""
    game_keywords = set()
    collab_names = []
    seen_col = set()

    for s in (data.get('streams') or []):
        if not isinstance(s, dict):
            continue
        tags = s.get('tags') or []
        if 'ゲーム' in tags:
            if s.get('series'):
                game_keywords.add(clean_one_line(s['series']).lower())
            for bm in re.finditer(r'【([^】]{2,28})】', str(s.get('title') or '')):
                kw = clean_one_line(bm.group(1)).lower()
                if kw and not re.search(r'^(?:ゲーム|コラボ|参加型|初見|カメラ|歌枠|雑談|告知)$', kw):
                    game_keywords.add(kw)
        for p in re.split(r'[,、\n]+', str(s.get('collab') or '')):
            cp = clean_one_line(p)
            if len(cp) >= 2 and not SELF_NAMES_RE.match(cp) and cp not in seen_col:
                seen_col.add(cp)
                collab_names.append(cp)

    for col_key in ('events', 'setlist', 'shortVideos'):
        for it in (data.get(col_key) or []):
            if not isinstance(it, dict):
                continue
            for p in re.split(r'[,、\n]+', str(it.get('collab') or '')):
                cp = clean_one_line(p)
                if len(cp) >= 2 and not SELF_NAMES_RE.match(cp) and cp not in seen_col:
                    seen_col.add(cp)
                    collab_names.append(cp)

    collab_names.sort(key=len, reverse=True)
    return game_keywords, collab_names

def infer_stream_tags_and_collab(title: str, is_youtube_live: bool, game_keywords: set, known_collabs: list):
    """配信タイトルから種別タグ配列とコラボ相手文字列を自動推定する。"""
    t = unicodedata.normalize('NFKC', clean_one_line(title))
    t_low = t.lower()
    tags = []

    def add_tag(tg: str):
        if tg not in tags:
            tags.append(tg)

    found_collabs = []
    has_collab_cue = bool(re.search(r'(?:コラボ|[×✕]|with\s+|w/)', t, re.I))
    if has_collab_cue:
        for cn in known_collabs:
            if cn.lower() in t_low and cn not in found_collabs:
                found_collabs.append(cn)

    if re.search(r'(?:歌枠|カラオケ|弾き語り|歌う枠|おうた)', t, re.I):
        add_tag('歌枠')

    is_game = bool(re.search(
        r'(?:初見プレイ|ゲーム配信|ホラゲ|マリカ|マリオ|スプラ|マイクラ|ポケモン|モンハン|あつ森|どうぶつの森|APEX|VALORANT|スト6|雀魂|麻雀|人狼|アモアス|Among\s*Us|視点】)',
        t, re.I
    ))
    if not is_game:
        for gk in game_keywords:
            if len(gk) >= 3 and gk in t_low:
                is_game = True
                break
    if is_game:
        add_tag('ゲーム')

    if re.search(r'(?:【カメラ|カメラ枠|カメラ配信|カメラ有|手元|実写)', t, re.I):
        add_tag('カメラ')
    if re.search(r'(?:飲酒|晩酌|お酒|乾杯|ほろ酔い)', t, re.I):
        add_tag('飲酒')
    if re.search(r'(?:凸待ち|逆凸)', t, re.I):
        add_tag('凸待ち')
    if re.search(r'(?:参加型)', t, re.I):
        add_tag('参加型企画')
    if re.search(r'(?:重大発表|告知|お知らせ)', t, re.I):
        add_tag('告知')
    if has_collab_cue or found_collabs:
        add_tag('コラボ')

    if '歌枠' not in tags and 'ゲーム' not in tags:
        is_project = bool(re.search(
            r'(?:企画|選手権|決定戦|ビンゴ|お悩み相談|同時視聴|レビュー|開封|爆買い|プレゼント|クリスマス|ハロウィン|バレンタイン|誕生日|カウントダウン|年越し|振り返り|テスト|クイズ|検証)',
            t, re.I
        )) or ('カメラ' in tags) or ('凸待ち' in tags) or ('参加型企画' in tags)
        if is_project:
            add_tag('企画')
        else:
            add_tag('雑談')

    if is_youtube_live:
        add_tag('YouTubeLive')

    if not tags:
        tags = ['雑談']

    return tags, ', '.join(found_collabs)

# -------------------------------------------------------------------------
# YouTube Web / RSS / Innertube Pure-Python Fetcher
# -------------------------------------------------------------------------
def build_youtube_opener():
    ctx = ssl.create_default_context()
    return urllib.request.build_opener(urllib.request.HTTPSHandler(context=ctx))

def fetch_youtube_text(opener, url: str, post_json: dict = None, retries: int = 3) -> str:
    headers = {
        'User-Agent': USER_AGENT,
        'Accept-Language': 'ja-JP,ja;q=0.9,en-US;q=0.5',
        'Cookie': 'CONSENT=YES+cb.20230531-04-p0.ja+FX+999; PREF=hl=ja&gl=JP&tz=Asia.Tokyo',
    }
    data_bytes = None
    if post_json is not None:
        headers['Content-Type'] = 'application/json'
        headers['Accept'] = 'application/json'
        headers['Origin'] = 'https://www.youtube.com'
        data_bytes = json.dumps(post_json).encode('utf-8')
    else:
        headers['Accept'] = 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'

    for attempt in range(retries):
        req = urllib.request.Request(url, data=data_bytes, headers=headers)
        try:
            with opener.open(req, timeout=22) as resp:
                raw = resp.read()
                charset = resp.headers.get_content_charset() or 'utf-8'
                return raw.decode(charset, errors='replace')
        except urllib.error.HTTPError as e:
            if e.code in (429, 500, 502, 503, 504) and attempt + 1 < retries:
                time.sleep(1.5 * (attempt + 1))
                continue
            return ''
        except Exception:
            if attempt + 1 < retries:
                time.sleep(1.0 * (attempt + 1))
                continue
            return ''
    return ''

def extract_assigned_json(html_text: str, var_names: tuple):
    """HTML内の `var ytInitialData = {...};` 等を JSONDecoder.raw_decode で正確に抽出する。"""
    if not html_text:
        return None
    decoder = json.JSONDecoder()
    for vn in var_names:
        for pat in (f'var {vn} = ', f'{vn} = ', f'window["{vn}"] = '):
            idx = html_text.find(pat)
            if idx == -1:
                continue
            brace_idx = html_text.find('{', idx + len(pat))
            if brace_idx == -1 or brace_idx - (idx + len(pat)) > 40:
                continue
            try:
                obj, _ = decoder.raw_decode(html_text, brace_idx)
                if isinstance(obj, dict):
                    return obj
            except Exception:
                continue
    return None

def iter_dict_nodes(node):
    """ネストされた dict / list を非再帰スタックで走査する。"""
    stack = [node]
    while stack:
        cur = stack.pop()
        if isinstance(cur, dict):
            yield cur
            for v in cur.values():
                if isinstance(v, (dict, list)):
                    stack.append(v)
        elif isinstance(cur, list):
            for item in reversed(cur):
                if isinstance(item, (dict, list)):
                    stack.append(item)

def extract_yt_text(obj) -> str:
    if not obj:
        return ''
    if isinstance(obj, str):
        return obj
    if isinstance(obj, dict):
        if 'simpleText' in obj:
            return str(obj['simpleText'])
        if 'content' in obj and isinstance(obj['content'], str):
            return obj['content']
        if 'runs' in obj and isinstance(obj['runs'], list):
            return ''.join(str(r.get('text') or '') for r in obj['runs'] if isinstance(r, dict))
    return ''

def collect_tab_items_and_continuations(yt_data: dict, tab_kind: str):
    """
    ytInitialData または browse レスポンスから動画ID一覧と continuation トークンを抽出する。
    tab_kind: 'videos' | 'shorts' | 'streams'
    """
    items = []
    seen_ids = set()
    continuations = []

    for d in iter_dict_nodes(yt_data):
        if 'continuationCommand' in d and isinstance(d['continuationCommand'], dict):
            tok = d['continuationCommand'].get('token')
            if tok and tok not in continuations:
                continuations.append(tok)

        if 'videoRenderer' in d and isinstance(d['videoRenderer'], dict):
            vr = d['videoRenderer']
            vid = str(vr.get('videoId') or '').strip()
            if not vid or len(vid) != 11 or vid in seen_ids:
                continue
            if vr.get('upcomingEventData'):
                continue
            badges_str = json.dumps(vr.get('badges') or [], ensure_ascii=False)
            overlays_str = json.dumps(vr.get('thumbnailOverlays') or [], ensure_ascii=False)
            if '"BADGE_STYLE_TYPE_LIVE_NOW"' in badges_str or '" style":"LIVE"' in overlays_str:
                continue
            len_txt = extract_yt_text(vr.get('lengthText'))
            if not len_txt and tab_kind == 'streams':
                continue
            seen_ids.add(vid)
            items.append({
                'video_id': vid,
                'title': clean_one_line(extract_yt_text(vr.get('title'))),
                'duration_sec': tc_mod.parse_hms_to_seconds(len_txt) if len_txt else None,
                'tab_kind': tab_kind,
            })

        elif tab_kind == 'shorts':
            if 'shortsLockupViewModel' in d and isinstance(d['shortsLockupViewModel'], dict):
                sl = d['shortsLockupViewModel']
                vid = ''
                m_ent = re.search(r'([A-Za-z0-9_-]{11})$', str(sl.get('entityId') or ''))
                if m_ent:
                    vid = m_ent.group(1)
                if not vid:
                    for sub in iter_dict_nodes(sl.get('onTap') or {}):
                        if 'reelWatchEndpoint' in sub and isinstance(sub['reelWatchEndpoint'], dict):
                            vid = str(sub['reelWatchEndpoint'].get('videoId') or '').strip()
                            if vid:
                                break
                if vid and len(vid) == 11 and vid not in seen_ids:
                    title = ''
                    overlay = sl.get('overlayMetadata') or {}
                    if isinstance(overlay, dict):
                        title = clean_one_line(extract_yt_text(overlay.get('primaryText')))
                    if not title:
                        acc = str(sl.get('accessibilityText') or '')
                        title = clean_one_line(re.sub(r',\s*\d[\d,.\s万億千百]*回視聴.*$', '', acc))
                    seen_ids.add(vid)
                    items.append({
                        'video_id': vid,
                        'title': title,
                        'duration_sec': None,
                        'tab_kind': 'shorts',
                    })

            elif 'reelItemRenderer' in d and isinstance(d['reelItemRenderer'], dict):
                rr = d['reelItemRenderer']
                vid = str(rr.get('videoId') or '').strip()
                if vid and len(vid) == 11 and vid not in seen_ids:
                    seen_ids.add(vid)
                    items.append({
                        'video_id': vid,
                        'title': clean_one_line(extract_yt_text(rr.get('headline'))),
                        'duration_sec': None,
                        'tab_kind': 'shorts',
                    })

    return items, continuations

def extract_innertube_api_key_and_version(html_text: str):
    key_m = re.search(r'"INNERTUBE_API_KEY"\s*:\s*"([^"]+)"', html_text or '')
    ver_m = re.search(r'"INNERTUBE_CLIENT_VERSION"\s*:\s*"([^"]+)"', html_text or '')
    return (
        key_m.group(1) if key_m else '',
        ver_m.group(1) if ver_m else '2.20260101.00.00'
    )

def fetch_youtube_rss_map(opener, channel_id: str) -> dict:
    """公式 Atom フィード (feeds/videos.xml) から最新15件の正確な投稿日時と概要欄を取得する。"""
    rss_map = {}
    if not channel_id:
        return rss_map
    xml_text = fetch_youtube_text(opener, f'https://www.youtube.com/feeds/videos.xml?channel_id={urllib.parse.quote(channel_id)}')
    if not xml_text:
        return rss_map
    try:
        root = ET.fromstring(xml_text)
    except Exception:
        return rss_map

    ns = {
        'atom': 'http://www.w3.org/2005/Atom',
        'yt': 'http://www.youtube.com/xml/schemas/2015',
        'media': 'http://search.yahoo.com/mrss/',
    }
    for entry in root.findall('atom:entry', ns):
        vid_el = entry.find('yt:videoId', ns)
        pub_el = entry.find('atom:published', ns)
        title_el = entry.find('atom:title', ns)
        desc_el = entry.find('media:group/media:description', ns)
        vid = (vid_el.text or '').strip() if vid_el is not None else ''
        if not vid:
            continue
        dt_jst = tc_mod.parse_iso_or_epoch_to_jst((pub_el.text or '').strip() if pub_el is not None else '')
        rss_map[vid] = {
            'video_id': vid,
            'title': clean_one_line(title_el.text if title_el is not None else ''),
            'dt_jst': dt_jst,
            'description': (desc_el.text or '') if desc_el is not None else '',
        }
    return rss_map

def fetch_youtube_watch_details(opener, video_id: str, rss_hint: dict = None) -> dict:
    """
    個別動画ページ (/watch?v=ID&hl=ja&gl=JP) から正確な公開時刻 (JST)・再生時間・概要欄全文・縦横判定を取得する。
    """
    watch_url = f'https://www.youtube.com/watch?v={urllib.parse.quote(video_id)}&hl=ja&gl=JP'
    html_text = fetch_youtube_text(opener, watch_url)
    player = extract_assigned_json(html_text, ('ytInitialPlayerResponse',)) or {}
    init_data = extract_assigned_json(html_text, ('ytInitialData',)) or {}

    vd = player.get('videoDetails') if isinstance(player.get('videoDetails'), dict) else {}
    mf = (player.get('microformat') or {}).get('playerMicroformatRenderer')
    if not isinstance(mf, dict):
        mf = {}
    live_det = mf.get('liveBroadcastDetails') if isinstance(mf.get('liveBroadcastDetails'), dict) else {}

    is_live_now = bool(vd.get('isLive') or vd.get('isUpcoming') or live_det.get('isLiveNow'))
    title = clean_one_line(vd.get('title') or extract_yt_text(mf.get('title')) or (rss_hint or {}).get('title') or '')
    desc = str(vd.get('shortDescription') or extract_yt_text(mf.get('description')) or (rss_hint or {}).get('description') or '')
    dur_sec = int(vd['lengthSeconds']) if str(vd.get('lengthSeconds') or '').isdigit() else int(mf['lengthSeconds']) if str(mf.get('lengthSeconds') or '').isdigit() else None

    is_vertical = False
    fmt_list = ((player.get('streamingData') or {}).get('formats') or []) + ((player.get('streamingData') or {}).get('adaptiveFormats') or [])
    for fmt in fmt_list:
        if isinstance(fmt, dict) and fmt.get('width') and fmt.get('height'):
            is_vertical = int(fmt['height']) > int(fmt['width'])
            break

    dt_jst = None
    has_exact_time = False

    if live_det.get('startTimestamp'):
        dt_jst = tc_mod.parse_iso_or_epoch_to_jst(live_det['startTimestamp'])
        if dt_jst:
            has_exact_time = True

    if not dt_jst and rss_hint and rss_hint.get('dt_jst'):
        dt_jst = rss_hint['dt_jst']
        has_exact_time = True

    if not dt_jst:
        for raw_iso in (mf.get('publishDate'), mf.get('uploadDate')):
            s_iso = str(raw_iso or '').strip()
            if 'T' in s_iso:
                dt_jst = tc_mod.parse_iso_or_epoch_to_jst(s_iso)
                if dt_jst:
                    has_exact_time = True
                    break

    if not dt_jst and html_text:
        for meta_m in re.finditer(r'itemprop=["\'](?:datePublished|uploadDate|startDate)["\'][^>]*content=["\']([^"\']+)["\']', html_text, re.I):
            val = meta_m.group(1).strip()
            if 'T' in val:
                dt_jst = tc_mod.parse_iso_or_epoch_to_jst(val)
                if dt_jst:
                    has_exact_time = True
                    break

    if not dt_jst:
        for d_node in iter_dict_nodes(init_data):
            if 'dateText' in d_node:
                d_txt = extract_yt_text(d_node.get('dateText'))
                dm = re.search(r'(20\d{2})[/年\-](\d{1,2})[/月\-](\d{1,2})', d_txt)
                if dm:
                    try:
                        dt_jst = datetime.datetime(int(dm.group(1)), int(dm.group(2)), int(dm.group(3)), 0, 0, tzinfo=JST)
                        break
                    except ValueError:
                        pass
        if not dt_jst:
            for raw_d in (mf.get('publishDate'), mf.get('uploadDate')):
                dm = re.match(r'^(20\d{2})-(\d{2})-(\d{2})', str(raw_d or '').strip())
                if dm:
                    try:
                        dt_jst = datetime.datetime(int(dm.group(1)), int(dm.group(2)), int(dm.group(3)), 0, 0, tzinfo=JST)
                        break
                    except ValueError:
                        pass

    return {
        'video_id': video_id,
        'title': title,
        'description': desc,
        'duration_sec': dur_sec,
        'dt_jst': dt_jst,
        'has_exact_time': has_exact_time,
        'is_live_now': is_live_now,
        'is_live_content': bool(vd.get('isLiveContent')),
        'is_vertical': is_vertical,
    }

def crawl_youtube_main_channel(opener, channel_url: str, known_yt_ids: set, max_pages_per_tab: int = 2):
    """
    @yukimiOfficial の /videos, /shorts, /streams 3タブ ＋ Atom RSS を巡回し、候補一覧を返す。
    """
    base_url = channel_url.rstrip('/')
    print(f'\n[YouTube] {base_url} の新着動画・Short・配信を確認中...')

    discovered = {}
    channel_id = ''

    for tab_kind in ('videos', 'shorts', 'streams'):
        tab_url = f'{base_url}/{tab_kind}?hl=ja&gl=JP'
        html_text = fetch_youtube_text(opener, tab_url)
        if not html_text:
            continue

        if not channel_id:
            cid_m = re.search(r'"externalId"\s*:\s*"(UC[A-Za-z0-9_-]{20,})"', html_text) or \
                    re.search(r'youtube\.com/channel/(UC[A-Za-z0-9_-]{20,})', html_text)
            if cid_m:
                channel_id = cid_m.group(1)

        yt_data = extract_assigned_json(html_text, ('ytInitialData',))
        if not yt_data:
            continue

        api_key, client_ver = extract_innertube_api_key_and_version(html_text)
        page_items, cont_tokens = collect_tab_items_and_continuations(yt_data, tab_kind)
        new_in_tab = 0
        for it in page_items:
            vid = it['video_id']
            discovered[vid] = it
            if vid not in known_yt_ids:
                new_in_tab += 1

        cur_tokens = cont_tokens
        page_no = 1
        while page_no < max_pages_per_tab and cur_tokens and api_key and (new_in_tab >= len(page_items) > 0):
            tok = cur_tokens[0]
            page_no += 1
            time.sleep(0.3)
            browse_url = f'https://www.youtube.com/youtubei/v1/browse?key={urllib.parse.quote(api_key)}'
            payload = {
                'context': {
                    'client': {
                        'clientName': 'WEB',
                        'clientVersion': client_ver,
                        'hl': 'ja',
                        'gl': 'JP',
                        'timeZone': 'Asia/Tokyo',
                    }
                },
                'continuation': tok,
            }
            resp_txt = fetch_youtube_text(opener, browse_url, post_json=payload)
            if not resp_txt:
                break
            try:
                b_data = json.loads(resp_txt)
            except Exception:
                break
            more_items, cur_tokens = collect_tab_items_and_continuations(b_data, tab_kind)
            if not more_items:
                break
            new_in_more = 0
            for it in more_items:
                vid = it['video_id']
                if vid not in discovered:
                    discovered[vid] = it
                if vid not in known_yt_ids:
                    new_in_more += 1
            if new_in_more == 0:
                break

        print(f'  [{tab_kind:7s}] 検出 {len(page_items)}件 (未登録候補 {sum(1 for x in discovered.values() if x["tab_kind"] == tab_kind and x["video_id"] not in known_yt_ids)}件)')

    rss_map = fetch_youtube_rss_map(opener, channel_id)
    for vid, r_item in rss_map.items():
        if vid not in discovered:
            discovered[vid] = {
                'video_id': vid,
                'title': r_item['title'],
                'duration_sec': None,
                'tab_kind': 'unknown',
            }

    return discovered, rss_map, channel_id

# -------------------------------------------------------------------------
# Main Sync Orchestration (YouTube + TwitCasting -> default_data.json)
# -------------------------------------------------------------------------
def compute_cutoffs(data: dict, since_str: str = '', all_history: bool = False):
    if all_history:
        ancient = datetime.datetime(2018, 1, 1, 0, 0, tzinfo=JST)
        return ancient, ancient.date(), ancient.date()

    if since_str:
        m = re.match(r'^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$', since_str.strip())
        if m:
            dt = datetime.datetime(int(m.group(1)), int(m.group(2)), int(m.group(3)), 0, 0, tzinfo=JST)
            return dt, dt.date(), dt.date()

    now_jst = datetime.datetime.now(JST)

    max_st_dt = datetime.datetime(2020, 1, 1, 0, 0, tzinfo=JST)
    for s in (data.get('streams') or []):
        if not isinstance(s, dict):
            continue
        sec = int(s.get('seconds') or round(float(s.get('hours') or 0) * 3600))
        has_url = bool(str(s.get('url') or '').strip())
        if sec <= 0 and not has_url:
            continue
        sdt = tc_mod.parse_stream_jst_dt(s)
        if sdt and sdt <= now_jst + datetime.timedelta(hours=2) and sdt > max_st_dt:
            max_st_dt = sdt
    stream_cutoff_dt = max_st_dt - datetime.timedelta(days=7)

    max_fv_date = datetime.date(2020, 1, 1)
    for v in (data.get('fullVideos') or []):
        if isinstance(v, dict) and v.get('year') and v.get('month') and v.get('day'):
            try:
                d = datetime.date(int(v['year']), int(v['month']), int(v['day']))
                if d <= (now_jst.date() + datetime.timedelta(days=1)) and d > max_fv_date:
                    max_fv_date = d
            except ValueError:
                pass
    full_cutoff_date = max_fv_date - datetime.timedelta(days=14)

    max_sv_date = datetime.date(2020, 1, 1)
    for v in (data.get('shortVideos') or []):
        if isinstance(v, dict) and v.get('year') and v.get('month') and v.get('day'):
            try:
                d = datetime.date(int(v['year']), int(v['month']), int(v['day']))
                if d <= (now_jst.date() + datetime.timedelta(days=1)) and d > max_sv_date:
                    max_sv_date = d
            except ValueError:
                pass
    short_cutoff_date = max_sv_date - datetime.timedelta(days=14)

    return stream_cutoff_dt, full_cutoff_date, short_cutoff_date

def try_fill_placeholder_or_detect_dup_stream(
    streams: list, dt_jst: datetime.datetime, duration_sec: int, raw_title: str, url: str, extra_tags: list, dry_run: bool = False
):
    """
    既存の 0:00:00 予定枠があれば実時間・開始時刻・URLで更新し ('updated_placeholder')、
    既に登録済みの配信と重複していれば ('duplicate')、完全な新規枠なら ('new') を返す。
    """
    norm_t = tc_mod.normalize_title_for_match(raw_title)

    for s in streams:
        if isinstance(s, dict) and str(s.get('url') or '').strip() == url:
            return 'duplicate', s

    best_ph = None
    best_ph_score = -1.0
    for s in streams:
        if not isinstance(s, dict):
            continue
        s_sec = int(s.get('seconds') or round(float(s.get('hours') or 0) * 3600))
        if s_sec > 0 or str(s.get('url') or '').strip():
            continue
        sdt = tc_mod.parse_stream_jst_dt(s)
        if not sdt:
            continue
        diff_min = abs((sdt - dt_jst).total_seconds()) / 60.0
        same_day = (sdt.date() == dt_jst.date())
        if not same_day and diff_min > 360:
            continue
        sim = tc_mod.compute_title_similarity(norm_t, tc_mod.normalize_title_for_match(s.get('title') or ''))
        if diff_min <= 75 or (same_day and sim >= 0.45):
            sc = sim * 50.0 + max(0.0, 40.0 - diff_min * 0.3)
            if sc > best_ph_score:
                best_ph_score = sc
                best_ph = s

    if best_ph is not None:
        if not dry_run:
            y, mo, da = dt_jst.year, dt_jst.month, dt_jst.day
            hh, mn = dt_jst.hour, dt_jst.minute
            best_ph['year'] = y
            best_ph['month'] = mo
            best_ph['day'] = da
            best_ph['hour'] = hh
            best_ph['dow'] = js_day_of_week(dt_jst.date())
            best_ph['dateStr'] = f'{y}/{mo:02d}/{da:02d} {hh:02d}:{mn:02d}'
            best_ph['sortKey'] = f'{y}{mo:02d}{da:02d}{hh:02d}{mn:02d}'
            if duration_sec and duration_sec > 0:
                best_ph['seconds'] = int(duration_sec)
                best_ph['hours'] = round((duration_sec / 3600.0) * 1000) / 1000
            best_ph['url'] = url
            cur_tags = list(best_ph.get('tags') or [])
            for et in (extra_tags or []):
                if et not in cur_tags:
                    cur_tags.append(et)
            if cur_tags:
                best_ph['tags'] = cur_tags
        return 'updated_placeholder', best_ph

    for s in streams:
        if not isinstance(s, dict):
            continue
        sdt = tc_mod.parse_stream_jst_dt(s)
        if not sdt:
            continue
        diff_min = abs((sdt - dt_jst).total_seconds()) / 60.0
        sim = tc_mod.compute_title_similarity(norm_t, tc_mod.normalize_title_for_match(s.get('title') or ''))
        if diff_min <= 18:
            if not str(s.get('url') or '').strip() and not dry_run:
                s['url'] = url
                return 'linked_existing', s
            return 'duplicate', s
        if sdt.date() == dt_jst.date() and sim >= 0.78 and diff_min <= 180:
            if not str(s.get('url') or '').strip() and not dry_run:
                s['url'] = url
                return 'linked_existing', s
            return 'duplicate', s

    return 'new', None

def sync_youtube_activities(data: dict, opener, args, canonical_registry: dict, game_keywords: set, known_collabs: list, cutoffs: tuple):
    stream_cutoff_dt, full_cutoff_date, short_cutoff_date = cutoffs
    full_videos = data.setdefault('fullVideos', [])
    short_videos = data.setdefault('shortVideos', [])
    streams = data.setdefault('streams', [])
    song_meta = data.setdefault('songMeta', {})
    if not isinstance(song_meta, dict):
        song_meta = {}
        data['songMeta'] = song_meta

    known_yt_ids = set()
    time_missing_by_yt_id = {}
    for col in (full_videos, short_videos, streams, data.get('youtubeVideos') or []):
        for it in col:
            if not isinstance(it, dict):
                continue
            vid = extract_youtube_id(it.get('url') or '')
            if vid:
                known_yt_ids.add(vid)
                if col in (full_videos, short_videos) and not it.get('time') and ' ' not in str(it.get('dateStr') or ''):
                    time_missing_by_yt_id[vid] = it

    max_pages = 15 if args.all_history or args.since else args.max_yt_pages
    discovered, rss_map, _ = crawl_youtube_main_channel(opener, args.youtube_url, known_yt_ids, max_pages_per_tab=max_pages)

    stats = {
        'added_full': [],
        'added_short': [],
        'added_yt_stream': [],
        'updated_placeholder': [],
        'filled_video_times': 0,
        'upgraded_short_rel': 0,
    }

    for vid, rec in list(time_missing_by_yt_id.items()):
        if vid not in discovered and vid not in rss_map:
            continue
        r_hint = rss_map.get(vid)
        dt_jst = r_hint['dt_jst'] if (r_hint and r_hint.get('dt_jst')) else None
        if not dt_jst:
            time.sleep(0.25)
            det = fetch_youtube_watch_details(opener, vid, rss_hint=r_hint)
            if det.get('has_exact_time') and det.get('dt_jst'):
                dt_jst = det['dt_jst']
        if dt_jst:
            if not args.dry_run:
                y, mo, da = dt_jst.year, dt_jst.month, dt_jst.day
                tm = f'{dt_jst.hour:02d}:{dt_jst.minute:02d}'
                rec['year'], rec['month'], rec['day'] = y, mo, da
                rec['time'] = tm
                rec['dateStr'] = f'{y}/{mo:02d}/{da:02d} {tm}'
                rec['sortKey'] = f'{y}{mo:02d}{da:02d}{dt_jst.hour:02d}{dt_jst.minute:02d}'
            stats['filled_video_times'] += 1

    candidates = [it for vid, it in discovered.items() if vid not in known_yt_ids]
    if not candidates:
        return stats

    tab_order = {'videos': 0, 'unknown': 1, 'shorts': 2, 'streams': 3}
    candidates.sort(key=lambda x: tab_order.get(x.get('tab_kind') or 'unknown', 1))

    full_song_keys = {
        normalize_song_cross_key(v.get('title') or '')
        for v in full_videos
        if isinstance(v, dict) and not v.get('isExcluded') and normalize_song_cross_key(v.get('title') or '')
    }

    for cand in candidates:
        vid = cand['video_id']
        tab_kind = cand.get('tab_kind') or 'unknown'
        r_hint = rss_map.get(vid)

        time.sleep(0.28)
        det = fetch_youtube_watch_details(opener, vid, rss_hint=r_hint)
        if det.get('is_live_now'):
            continue
        dt_jst = det.get('dt_jst')
        if not dt_jst:
            continue

        raw_title = det.get('title') or cand.get('title') or ''
        if not raw_title:
            continue
        dur_sec = det.get('duration_sec') if det.get('duration_sec') is not None else cand.get('duration_sec')
        desc = det.get('description') or ''

        is_short = (
            tab_kind == 'shorts' or
            (tab_kind == 'unknown' and (det.get('is_vertical') or bool(re.search(r'#shorts?\b', raw_title + ' ' + desc, re.I))))
        )
        is_stream = (
            not is_short and (
                tab_kind == 'streams' or
                (tab_kind == 'unknown' and det.get('is_live_content') and (dur_sec or 0) >= 900)
            )
        )

        y, mo, da = dt_jst.year, dt_jst.month, dt_jst.day
        tm_str = f'{dt_jst.hour:02d}:{dt_jst.minute:02d}' if det.get('has_exact_time') else ''
        date_str = f'{y}/{mo:02d}/{da:02d} {tm_str}' if tm_str else f'{y}/{mo:02d}/{da:02d}'
        sort_key = f'{y}{mo:02d}{da:02d}{tm_str.replace(":", "")}' if tm_str else f'{y}{mo:02d}{da:02d}'

        if is_stream:
            if dt_jst < stream_cutoff_dt:
                continue
            yt_live_url = f'https://www.youtube.com/watch?v={vid}'
            status, target_rec = try_fill_placeholder_or_detect_dup_stream(
                streams, dt_jst, dur_sec or 0, raw_title, yt_live_url, ['YouTubeLive'], dry_run=args.dry_run
            )
            if status == 'updated_placeholder':
                stats['updated_placeholder'].append(target_rec)
                known_yt_ids.add(vid)
                continue
            if status in ('duplicate', 'linked_existing'):
                known_yt_ids.add(vid)
                continue

            tags, collab_str = infer_stream_tags_and_collab(raw_title, True, game_keywords, known_collabs)
            sec_val = int(dur_sec or 0)
            hh_val, mn_val = dt_jst.hour, dt_jst.minute
            new_st = {
                '_uid': make_uid('st'),
                'year': y,
                'month': mo,
                'day': da,
                'hour': hh_val,
                'dow': js_day_of_week(dt_jst.date()),
                'dateStr': f'{y}/{mo:02d}/{da:02d} {hh_val:02d}:{mn_val:02d}',
                'sortKey': f'{y}{mo:02d}{da:02d}{hh_val:02d}{mn_val:02d}',
                'title': raw_title,
                'tags': tags,
                'seconds': sec_val,
                'hours': round((sec_val / 3600.0) * 1000) / 1000,
                'isError': False,
                'url': yt_live_url,
            }
            if collab_str:
                new_st['collab'] = collab_str
            if not args.dry_run:
                streams.append(new_st)
            stats['added_yt_stream'].append(new_st)
            known_yt_ids.add(vid)
            continue

        if is_short:
            if dt_jst.date() < short_cutoff_date:
                continue
            parsed_t = parse_yukimi_youtube_title(raw_title, is_short=True, canonical_registry=canonical_registry)
            cross_k = normalize_song_cross_key(parsed_t['title'])

            dup_sv = None
            for sv in short_videos:
                if not isinstance(sv, dict):
                    continue
                if sv.get('year') == y and sv.get('month') == mo and sv.get('day') == da:
                    if normalize_song_cross_key(sv.get('title') or '') == cross_k and str(sv.get('platform') or 'YouTube') == 'YouTube':
                        dup_sv = sv
                        break
            if dup_sv is not None:
                if not str(dup_sv.get('url') or '').strip() and not args.dry_run:
                    dup_sv['url'] = f'https://www.youtube.com/shorts/{vid}'
                known_yt_ids.add(vid)
                continue

            desc_cred = parse_credits_from_description(desc, self_video_id=vid, canonical_registry=canonical_registry)
            composer = desc_cred['composer'] or parsed_t['composer_hint'] or ''
            all_partners = list(parsed_t['collab_partners'])
            for vp in desc_cred['vocal_partners']:
                if vp not in all_partners:
                    all_partners.append(vp)

            is_full_rel = bool(cross_k and cross_k in full_song_keys)
            short_rec = {
                '_uid': make_uid('sv'),
                'year': y,
                'month': mo,
                'day': da,
                'dateStr': date_str,
                'sortKey': sort_key,
                'title': parsed_t['title'],
                'url': f'https://www.youtube.com/shorts/{vid}',
                'composer': composer,
                'platform': 'YouTube',
                'category': 'Full関連' if is_full_rel else 'Shortのみ',
                'isExcluded': bool(parsed_t['is_excluded']),
            }
            if tm_str:
                short_rec['time'] = tm_str
            if all_partners:
                short_rec['collab'] = ', '.join(all_partners)
            if desc_cred['orig_url']:
                short_rec['origUrl'] = desc_cred['orig_url']
                if cross_k and not args.dry_run and cross_k not in song_meta:
                    song_meta[cross_k] = {'origUrl': desc_cred['orig_url'], 'title': parsed_t['title']}

            if not args.dry_run:
                short_videos.append(short_rec)
            stats['added_short'].append(short_rec)
            known_yt_ids.add(vid)
            continue

        # Full 動画 (/videos)
        if dt_jst.date() < full_cutoff_date:
            continue
        parsed_t = parse_yukimi_youtube_title(raw_title, is_short=False, canonical_registry=canonical_registry)
        cross_k = normalize_song_cross_key(parsed_t['title'])

        dup_fv = None
        for fv in full_videos:
            if not isinstance(fv, dict) or not (fv.get('year') and fv.get('month') and fv.get('day')):
                continue
            try:
                f_date = datetime.date(int(fv['year']), int(fv['month']), int(fv['day']))
            except ValueError:
                continue
            if abs((f_date - dt_jst.date()).days) <= 3 and normalize_song_cross_key(fv.get('title') or '') == cross_k:
                if str(fv.get('platform') or 'YouTube') == 'YouTube':
                    dup_fv = fv
                    break
        if dup_fv is not None:
            if not str(dup_fv.get('url') or '').strip() and not args.dry_run:
                dup_fv['url'] = f'https://www.youtube.com/watch?v={vid}'
            known_yt_ids.add(vid)
            continue

        desc_cred = parse_credits_from_description(desc, self_video_id=vid, canonical_registry=canonical_registry)
        composer = desc_cred['composer'] or parsed_t['composer_hint'] or ''
        all_partners = list(parsed_t['collab_partners'])
        for vp in desc_cred['vocal_partners']:
            if vp not in all_partners:
                all_partners.append(vp)

        full_type = parsed_t['type']
        if full_type == 'Solo' and all_partners:
            full_type = 'Collab'

        full_rec = {
            '_uid': make_uid('fv'),
            'year': y,
            'month': mo,
            'day': da,
            'dateStr': date_str,
            'sortKey': sort_key,
            'title': parsed_t['title'],
            'url': f'https://www.youtube.com/watch?v={vid}',
            'illustrator': desc_cred['illustrator'] or '',
            'mix': desc_cred['mix'] or '',
            'movie': desc_cred['movie'] or '',
            'composer': composer,
            'vocal': ensure_yukimi_in_vocal(all_partners),
            'platform': 'YouTube',
            'type': full_type,
            'isExcluded': bool(parsed_t['is_excluded']),
        }
        if tm_str:
            full_rec['time'] = tm_str
        if desc_cred['orig_url']:
            full_rec['origUrl'] = desc_cred['orig_url']
            if cross_k and not args.dry_run:
                song_meta[cross_k] = {'origUrl': desc_cred['orig_url'], 'title': parsed_t['title']}

        if not args.dry_run:
            full_videos.append(full_rec)
        if not full_rec['isExcluded'] and cross_k:
            full_song_keys.add(cross_k)
            for sv in short_videos:
                if isinstance(sv, dict) and sv.get('category') == 'Shortのみ':
                    if normalize_song_cross_key(sv.get('title') or '') == cross_k:
                        if not args.dry_run:
                            sv['category'] = 'Full関連'
                            if composer and not sv.get('composer'):
                                sv['composer'] = composer
                        stats['upgraded_short_rel'] += 1

        stats['added_full'].append(full_rec)
        known_yt_ids.add(vid)

    return stats

def sync_twitcasting_activities(data: dict, args, game_keywords: set, known_collabs: list, stream_cutoff_dt: datetime.datetime):
    streams = data.setdefault('streams', [])
    root_dir = os.path.abspath(args.root)
    cookie_file = args.cookies or os.path.join(root_dir, 'tools', 'twitcasting_cookies.txt')
    tc_opener = tc_mod.build_http_opener(cookie_file)

    known_urls = {str(s.get('url') or '').strip() for s in streams if isinstance(s, dict) and s.get('url')}
    users = [DEFAULT_TWITCASTING_USER]

    all_movies_map = tc_mod.load_local_saved_archives(root_dir, users)
    recent_only = not (args.full_tc or args.all_history or bool(args.since))
    max_pages = 500 if not recent_only else 30

    web_mvs = tc_mod.crawl_twitcasting_user(
        tc_opener, DEFAULT_TWITCASTING_USER, known_urls, recent_only=recent_only, max_pages=max_pages
    )
    for mid, mobj in web_mvs.items():
        key = f'{DEFAULT_TWITCASTING_USER}:{mid}'
        all_movies_map[key] = tc_mod.merge_movie_dict(all_movies_map.get(key), mobj)

    all_movies = list(all_movies_map.values())
    stats = {
        'added_tc_stream': [],
        'updated_placeholder': [],
        'linked_existing_urls': 0,
    }
    if not all_movies:
        return stats

    matched = tc_mod.match_movies_to_streams(
        all_movies, streams, target_users=users, reverify_tc=False, overwrite_all=False
    )
    matched_movie_urls = set()
    for s_idx, mv, _ in matched:
        matched_movie_urls.add(mv['url'])
        prev_u = str(streams[s_idx].get('url') or '').strip()
        if prev_u != mv['url']:
            s_sec = int(streams[s_idx].get('seconds') or round(float(streams[s_idx].get('hours') or 0) * 3600))
            if s_sec == 0 and mv.get('duration_sec'):
                if not args.dry_run:
                    dt_jst = mv['dt_jst']
                    y, mo, da, hh, mn = dt_jst.year, dt_jst.month, dt_jst.day, dt_jst.hour, dt_jst.minute
                    streams[s_idx]['year'], streams[s_idx]['month'], streams[s_idx]['day'] = y, mo, da
                    streams[s_idx]['hour'] = hh
                    streams[s_idx]['dow'] = js_day_of_week(dt_jst.date())
                    streams[s_idx]['dateStr'] = f'{y}/{mo:02d}/{da:02d} {hh:02d}:{mn:02d}'
                    streams[s_idx]['sortKey'] = f'{y}{mo:02d}{da:02d}{hh:02d}{mn:02d}'
                    streams[s_idx]['seconds'] = int(mv['duration_sec'])
                    streams[s_idx]['hours'] = round((int(mv['duration_sec']) / 3600.0) * 1000) / 1000
                    streams[s_idx]['url'] = mv['url']
                stats['updated_placeholder'].append(streams[s_idx])
            else:
                if not args.dry_run:
                    streams[s_idx]['url'] = mv['url']
                stats['linked_existing_urls'] += 1

    tz_mode = tc_mod.calibrate_naive_timezone_mode(all_movies, streams)
    unmatched_recent = []
    for mv in all_movies:
        if mv['url'] in matched_movie_urls or mv['url'] in known_urls:
            continue
        dt_jst = mv.get('exact_jst')
        if not dt_jst and mv.get('raw_naive_dt'):
            dt_jst = tc_mod.convert_naive_dt_by_mode(mv['raw_naive_dt'], tz_mode, bool(mv.get('has_time')))
        if not dt_jst or dt_jst < stream_cutoff_dt:
            continue
        unmatched_recent.append((dt_jst, mv))

    unmatched_recent.sort(key=lambda x: x[0])

    for dt_jst, mv in unmatched_recent:
        if not mv.get('has_time') or mv.get('duration_sec') is None or not mv.get('title'):
            time.sleep(0.22)
            mh, _ = tc_mod.fetch_html(tc_opener, mv['url'])
            parsed = tc_mod.parse_single_movie_page_html(mh, DEFAULT_TWITCASTING_USER, mv['movie_id'])
            if parsed:
                mv = tc_mod.merge_movie_dict(mv, parsed)
                if mv.get('exact_jst'):
                    dt_jst = mv['exact_jst']
                elif mv.get('raw_naive_dt') and mv.get('has_time'):
                    dt_jst = tc_mod.convert_naive_dt_by_mode(mv['raw_naive_dt'], tz_mode, True)

        raw_title = clean_one_line(mv.get('title') or '') or '(無題)'
        dur_sec = int(mv.get('duration_sec') or 0)

        status, target_rec = try_fill_placeholder_or_detect_dup_stream(
            streams, dt_jst, dur_sec, raw_title, mv['url'], [], dry_run=args.dry_run
        )
        if status == 'updated_placeholder':
            stats['updated_placeholder'].append(target_rec)
            continue
        if status == 'linked_existing':
            stats['linked_existing_urls'] += 1
            continue
        if status == 'duplicate':
            continue

        tags, collab_str = infer_stream_tags_and_collab(raw_title, False, game_keywords, known_collabs)
        y, mo, da = dt_jst.year, dt_jst.month, dt_jst.day
        hh, mn = dt_jst.hour, dt_jst.minute
        new_st = {
            '_uid': make_uid('st'),
            'year': y,
            'month': mo,
            'day': da,
            'hour': hh,
            'dow': js_day_of_week(dt_jst.date()),
            'dateStr': f'{y}/{mo:02d}/{da:02d} {hh:02d}:{mn:02d}',
            'sortKey': f'{y}{mo:02d}{da:02d}{hh:02d}{mn:02d}',
            'title': raw_title,
            'tags': tags,
            'seconds': dur_sec,
            'hours': round((dur_sec / 3600.0) * 1000) / 1000,
            'isError': False,
            'url': mv['url'],
        }
        if collab_str:
            new_st['collab'] = collab_str
        if not args.dry_run:
            streams.append(new_st)
        stats['added_tc_stream'].append(new_st)

    return stats

def main():
    ap = argparse.ArgumentParser(description='YouTube (@yukimiOfficial) ＆ ツイキャス (@yukimin_2525) の新着データを自動取得します')
    ap.add_argument('--root', default=os.path.dirname(os.path.dirname(os.path.abspath(__file__))), help='プロジェクトルート')
    ap.add_argument('--youtube-url', default=DEFAULT_YOUTUBE_CHANNEL_URL, help='YouTubeメインチャンネルURL')
    ap.add_argument('--since', default='', help='取得開始日を指定 (例: 2026-12-01)')
    ap.add_argument('--all-history', action='store_true', help='日付カットオフを解除して過去分も全件照合する')
    ap.add_argument('--full-tc', action='store_true', help='ツイキャスを全ページ巡回する')
    ap.add_argument('--max-yt-pages', type=int, default=2, help='通常実行時のYouTube各タブ最大巡回ページ数')
    ap.add_argument('--skip-youtube', action='store_true', help='YouTube取得をスキップ')
    ap.add_argument('--skip-twitcasting', action='store_true', help='ツイキャス取得をスキップ')
    ap.add_argument('--cookies', default='', help='ツイキャス用 cookies.txt のパス')
    ap.add_argument('--publish', action='store_true', help='変更があった場合に自動で git commit & push まで実行する')
    ap.add_argument('--task', action='store_true', help='タスクスケジューラ実行モード（tools/auto_sync.log にも結果を追記）')
    ap.add_argument('--dry-run', action='store_true', help='JSONを保存せず検出結果のみプレビュー表示する')
    args, _ = ap.parse_known_args()

    root_dir = os.path.abspath(args.root)
    json_path = os.path.join(root_dir, 'data', 'default_data.json')
    if not os.path.isfile(json_path):
        print(f'[ERROR] {json_path} が見つかりません。')
        return 1

    with open(json_path, 'r', encoding='utf-8-sig') as f:
        data = json.load(f)

    canonical_registry = build_canonical_name_registry(data)
    game_keywords, known_collabs = build_known_game_and_collab_sets(data)
    cutoffs = compute_cutoffs(data, since_str=args.since, all_history=args.all_history)

    print(
        f'[Info] 現在の件数: Streaming {len(data.get("streams") or [])}件 ／ '
        f'Full {len(data.get("fullVideos") or [])}本 ／ Short {len(data.get("shortVideos") or [])}本'
    )

    yt_stats = {'added_full': [], 'added_short': [], 'added_yt_stream': [], 'updated_placeholder': [], 'filled_video_times': 0, 'upgraded_short_rel': 0}
    tc_stats = {'added_tc_stream': [], 'updated_placeholder': [], 'linked_existing_urls': 0}

    if not args.skip_youtube:
        yt_opener = build_youtube_opener()
        yt_stats = sync_youtube_activities(data, yt_opener, args, canonical_registry, game_keywords, known_collabs, cutoffs)

    if not args.skip_twitcasting:
        tc_stats = sync_twitcasting_activities(data, args, game_keywords, known_collabs, cutoffs[0])

    added_streams = yt_stats['added_yt_stream'] + tc_stats['added_tc_stream']
    updated_ph = yt_stats['updated_placeholder'] + tc_stats['updated_placeholder']
    added_full = yt_stats['added_full']
    added_short = yt_stats['added_short']

    total_changes = (
        len(added_streams) +
        len(updated_ph) +
        len(added_full) +
        len(added_short) +
        yt_stats['filled_video_times'] +
        yt_stats['upgraded_short_rel'] +
        tc_stats['linked_existing_urls']
    )

    print('\n============================================================')
    print(f'  新着追加: Streaming +{len(added_streams)}件 ／ Full +{len(added_full)}本 ／ Short +{len(added_short)}本')
    if updated_ph or tc_stats['linked_existing_urls'] or yt_stats['filled_video_times'] or yt_stats['upgraded_short_rel']:
        print(
            f'  既存補完: 予約枠の実時間反映 {len(updated_ph)}件 ／ 配信URL補完 {tc_stats["linked_existing_urls"]}件 ／ '
            f'動画時刻補完 {yt_stats["filled_video_times"]}件 ／ Full関連昇格 {yt_stats["upgraded_short_rel"]}件'
        )
    print('============================================================')

    for label, arr in [
        ('Full追加', added_full),
        ('Short追加', added_short),
        ('Streaming追加', added_streams),
        ('予約枠更新', updated_ph),
    ]:
        if arr:
            print(f'\n[{label}]')
            for rec in arr[:12]:
                extra = f" ({rec.get('type') or rec.get('category') or ','.join(rec.get('tags') or [])})"
                print(f"  + {rec.get('dateStr', '')} | {rec.get('title', '')}{extra}")

    if args.task:
        try:
            log_fp = os.path.join(root_dir, 'tools', 'auto_sync.log')
            now_s = datetime.datetime.now(JST).strftime('%Y-%m-%d %H:%M:%S')
            with open(log_fp, 'a', encoding='utf-8') as lf:
                lf.write(
                    f'[{now_s}] stream+{len(added_streams)} full+{len(added_full)} short+{len(added_short)} '
                    f'placeholder={len(updated_ph)} url_fill={tc_stats["linked_existing_urls"]}\n'
                )
        except Exception:
            pass

    if args.dry_run or total_changes == 0:
        if total_changes == 0:
            print('\n新着の未登録データはありませんでした（最新状態です）。')
        return 0

    flags = data.setdefault('loadedFlags', {})
    if isinstance(flags, dict):
        if data.get('streams'):
            flags['streaming'] = True
        if data.get('fullVideos'):
            flags['song'] = True
        if data.get('shortVideos'):
            flags['short'] = True

    for col_k in ('streams', 'fullVideos', 'shortVideos'):
        if isinstance(data.get(col_k), list):
            data[col_k].sort(key=lambda r: str((r or {}).get('sortKey') or ''), reverse=True)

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

    if args.publish and os.path.isdir(os.path.join(root_dir, '.git')):
        print('\n[Publish] GitHub へ自動コミット＆プッシュを実行中...')
        try:
            subprocess.run(['git', 'add', 'data/default_data.json', 'data/version.json', 'index.html'], cwd=root_dir, check=False)
            msg = f'auto-sync: +{len(added_streams)} streams, +{len(added_full)} full, +{len(added_short)} short'
            subprocess.run(['git', 'commit', '-m', msg], cwd=root_dir, check=False)
            subprocess.run(['git', 'push'], cwd=root_dir, check=False)
        except Exception as e:
            print(f'  [WARN] git push スキップ: {e}')

    return 0

if __name__ == '__main__':
    raise SystemExit(main())
