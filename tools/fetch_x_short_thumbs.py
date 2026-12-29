#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Yukimi Report - X（旧Twitter）投稿のShort動画サムネイル自動取得スクリプト (v168)

役割:
  data/default_data.json 内の shortVideos（および fullVideos / youtubeVideos / events / streams）のうち、
  URLが X（x.com / twitter.com の /status/<ID>）であり、まだサムネイル画像が未設定（または画像ファイル欠損）の項目を検索し、
  認証不要の公開エンドポイント（Syndication / FxTwitter / VxTwitter / yt-dlp）から動画サムネイルを自動取得して
  images/thumbs/<年>/<sortKey>_<_uid>.webp（Pillow未導入環境では .jpg）として保存し、JSONとビルドバージョンを更新します。

使い方:
  python tools/fetch_x_short_thumbs.py            # サムネ未設定のX投稿のみ自動取得（通常実行）
  python tools/fetch_x_short_thumbs.py --force    # 既にサムネ設定済みのX投稿も再取得して上書き
  python tools/fetch_x_short_thumbs.py --dry-run  # 保存せず対象件数と取得可否のみ確認
"""

import argparse
import datetime
import hashlib
import io
import json
import math
import os
import re
import shutil
import subprocess
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

try:
    from PIL import Image
    HAS_PILLOW = True
except ImportError:
    HAS_PILLOW = False

X_STATUS_RE = re.compile(
    r'(?:https?://)?(?:www\.|mobile\.)?(?:x\.com|twitter\.com)/(?:[^/\s]+/status|i/status|i/web/status)/(\d+)',
    re.IGNORECASE,
)

API_USER_AGENT = "YukimiReportThumbFetcher/1.0 (+https://yukimi-report.local)"
BROWSER_USER_AGENT = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
    "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
)

def extract_x_tweet_id(raw_url: str) -> str:
    m = X_STATUS_RE.search(str(raw_url or "").strip())
    return m.group(1) if m else ""

def compute_syndication_token(tweet_id: str) -> str:
    """Twitter embed syndication 用の base-36 トークンを算出"""
    try:
        val = (int(tweet_id) / 1e15) * math.pi
    except ValueError:
        return "x"
    digits = "0123456789abcdefghijklmnopqrstuvwxyz"
    int_part = int(val)
    frac_part = val - int_part
    out = []
    if int_part == 0:
        out.append("0")
    else:
        n = int_part
        rev = []
        while n > 0:
            n, rem = divmod(n, 36)
            rev.append(digits[rem])
        out.extend(reversed(rev))
    for _ in range(11):
        frac_part *= 36
        d = int(frac_part)
        out.append(digits[max(0, min(35, d))])
        frac_part -= d
    token = "".join(out).replace("0", "")
    return token or "x"

def http_get_json(url: str, user_agent: str = API_USER_AGENT, timeout: float = 12.0):
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": user_agent,
            "Accept": "application/json, text/plain, */*",
        },
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        raw = resp.read()
        return json.loads(raw.decode("utf-8", errors="replace"))

def resolve_x_thumb_via_syndication(tweet_id: str) -> str:
    token = compute_syndication_token(tweet_id)
    for tk in (token, "x"):
        url = f"https://cdn.syndication.twimg.com/tweet-result?id={tweet_id}&token={tk}&lang=ja"
        try:
            data = http_get_json(url, user_agent=BROWSER_USER_AGENT)
            if not isinstance(data, dict):
                continue
            media_details = data.get("mediaDetails")
            if isinstance(media_details, list):
                for m in media_details:
                    if isinstance(m, dict):
                        u = m.get("media_url_https") or m.get("media_url")
                        if u:
                            return str(u).strip()
            video_obj = data.get("video")
            if isinstance(video_obj, dict) and video_obj.get("poster"):
                return str(video_obj["poster"]).strip()
            photos = data.get("photos")
            if isinstance(photos, list):
                for p in photos:
                    if isinstance(p, dict) and p.get("url"):
                        return str(p["url"]).strip()
        except Exception:
            continue
    return ""

def resolve_x_thumb_via_fxtwitter(tweet_id: str) -> str:
    url = f"https://api.fxtwitter.com/status/{tweet_id}"
    try:
        data = http_get_json(url, user_agent=API_USER_AGENT)
        tweet = data.get("tweet") if isinstance(data, dict) else None
        media = tweet.get("media") if isinstance(tweet, dict) else None
        if isinstance(media, dict):
            for v in media.get("videos") or []:
                if isinstance(v, dict) and v.get("thumbnail_url"):
                    return str(v["thumbnail_url"]).strip()
            for m in media.get("all") or []:
                if isinstance(m, dict):
                    u = m.get("thumbnail_url") or m.get("url")
                    if u and not str(u).lower().endswith(".mp4"):
                        return str(u).strip()
            for p in media.get("photos") or []:
                if isinstance(p, dict) and p.get("url"):
                    return str(p["url"]).strip()
    except Exception:
        pass
    return ""

def resolve_x_thumb_via_vxtwitter(tweet_id: str) -> str:
    url = f"https://api.vxtwitter.com/Twitter/status/{tweet_id}"
    try:
        data = http_get_json(url, user_agent=API_USER_AGENT)
        if isinstance(data, dict):
            for m in data.get("media_extended") or []:
                if isinstance(m, dict):
                    u = m.get("thumbnail_url") or (m.get("url") if m.get("type") == "image" else "")
                    if u and not str(u).lower().endswith(".mp4"):
                        return str(u).strip()
            for u in data.get("mediaURLs") or []:
                if isinstance(u, str) and re.search(r'\.(?:jpe?g|png|webp)(?:\?|$)', u, re.I):
                    return u.strip()
    except Exception:
        pass
    return ""

def resolve_x_thumb_via_ytdlp(tweet_id: str) -> str:
    ytdlp_bin = shutil.which("yt-dlp")
    cmd = [ytdlp_bin] if ytdlp_bin else [sys.executable, "-m", "yt_dlp"]
    cmd += ["--dump-single-json", "--no-warnings", "--no-playlist", f"https://x.com/i/status/{tweet_id}"]
    try:
        proc = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=25)
        if proc.returncode == 0 and proc.stdout.strip():
            first_line = proc.stdout.strip().splitlines()[0]
            info = json.loads(first_line)
            if isinstance(info, dict):
                if info.get("thumbnail"):
                    return str(info["thumbnail"]).strip()
                thumbs = info.get("thumbnails")
                if isinstance(thumbs, list) and thumbs:
                    for t in reversed(thumbs):
                        if isinstance(t, dict) and t.get("url"):
                            return str(t["url"]).strip()
    except Exception:
        pass
    return ""

def resolve_x_post_thumbnail_url(tweet_id: str):
    """4段階フォールバックで X ポストからサムネイル画像URLを取得"""
    for source_name, fn in (
        ("Syndication", resolve_x_thumb_via_syndication),
        ("FxTwitter", resolve_x_thumb_via_fxtwitter),
        ("VxTwitter", resolve_x_thumb_via_vxtwitter),
        ("yt-dlp", resolve_x_thumb_via_ytdlp),
    ):
        thumb_url = fn(tweet_id)
        if thumb_url:
            return thumb_url, source_name
    return "", ""

def download_image_bytes(img_url: str, timeout: float = 15.0) -> bytes:
    """pbs.twimg.com 等から高画質サイズの画像バイナリを取得"""
    candidates = []
    if "pbs.twimg.com/" in img_url and "name=" not in img_url and not img_url.endswith(":large"):
        sep = "&" if "?" in img_url else "?"
        candidates.append(f"{img_url}{sep}name=large")
    candidates.append(img_url)

    last_err = None
    for u in candidates:
        try:
            req = urllib.request.Request(
                u,
                headers={
                    "User-Agent": BROWSER_USER_AGENT,
                    "Accept": "image/webp,image/apng,image/*,*/*;q=0.8",
                    "Referer": "https://x.com/",
                },
            )
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                data = resp.read()
                if data and len(data) > 256:
                    return data
        except Exception as e:
            last_err = e
    if last_err:
        raise last_err
    raise RuntimeError("Empty image response")

def convert_or_prepare_image(raw_bytes: bytes):
    """Pillow があれば最大1280x1920・高画質WebPへ変換、なければ元の拡張子を維持して返す"""
    if HAS_PILLOW:
        with Image.open(io.BytesIO(raw_bytes)) as im:
            if im.mode not in ("RGB", "RGBA"):
                im = im.convert("RGBA" if "A" in im.getbands() else "RGB")
            max_w, max_h = 1280, 1920
            w, h = im.size
            if w > max_w:
                h = max(1, round(h * (max_w / w)))
                w = max_w
            if h > max_h:
                w = max(1, round(w * (max_h / h)))
                h = max_h
            if (w, h) != im.size:
                resample = getattr(getattr(Image, "Resampling", Image), "LANCZOS", Image.BICUBIC)
                im = im.resize((w, h), resample)
            out_buf = io.BytesIO()
            im.save(out_buf, format="WEBP", quality=90, method=6)
            return out_buf.getvalue(), "webp"

    if raw_bytes.startswith(b"\x89PNG\r\n\x1a\n"):
        return raw_bytes, "png"
    if raw_bytes[:4] == b"RIFF" and raw_bytes[8:12] == b"WEBP":
        return raw_bytes, "webp"
    return raw_bytes, "jpg"

def sanitize_token(val: str, fallback: str) -> str:
    s = re.sub(r"[^0-9A-Za-z_-]", "", str(val or ""))
    return s or fallback

def is_local_thumb_present(project_root: Path, thumb_val: str) -> bool:
    s = str(thumb_val or "").strip()
    if not s:
        return False
    if s.startswith("data:image/"):
        return True
    if s.startswith(("http://", "https://")):
        return True
    rel = s[2:] if s.startswith("./") else s.lstrip("/")
    return (project_root / rel).is_file()

def stamp_project_version(project_root: Path):
    """tools/stamp_build_version.py があれば呼び出し、なければ同等のバージョン刻印を実施"""
    sbv_path = project_root / "tools" / "stamp_build_version.py"
    if sbv_path.is_file():
        try:
            import importlib.util
            spec = importlib.util.spec_from_file_location("stamp_build_version", str(sbv_path))
            mod = importlib.util.module_from_spec(spec)
            spec.loader.exec_module(mod)
            if hasattr(mod, "stamp_project"):
                return mod.stamp_project(str(project_root))
        except Exception:
            pass

    jst = datetime.timezone(datetime.timedelta(hours=9))
    now_jst = datetime.datetime.now(jst)
    new_ver = now_jst.strftime("%Y%m%d%H%M%S")

    index_fp = project_root / "index.html"
    if index_fp.is_file():
        html = index_fp.read_text(encoding="utf-8")
        html = re.sub(r'(<meta\s+name="app-build-version"\s+content=")[^"]+("\s*/?>)', rf"\g<1>{new_ver}\2", html)
        html = re.sub(r"(window\.__APP_BUILD_VERSION__\s*=\s*')[^']+(';)", rf"\g<1>{new_ver}\2", html)
        html = re.sub(r'(\./(?:css|js)/[^"\'\s?]+\.(?:css|js)\?v=)[^"\'\s]+', rf"\g<1>{new_ver}", html)
        index_fp.write_text(html, encoding="utf-8", newline="\n")

    data_fp = project_root / "data" / "default_data.json"
    data_bytes = data_fp.read_bytes() if data_fp.is_file() else b""
    data_hash = hashlib.sha256(data_bytes).hexdigest()[:12]

    code_hasher = hashlib.sha256()
    for r, _, fs in os.walk(project_root):
        for fn in sorted(fs):
            if fn.endswith((".html", ".css", ".js")):
                fp = Path(r) / fn
                rel = fp.relative_to(project_root).as_posix()
                code_hasher.update(rel.encode("utf-8"))
                code_hasher.update(fp.read_bytes())
    code_hash = code_hasher.hexdigest()[:12]
    content_hash = hashlib.sha256(f"{data_hash}:{code_hash}".encode("utf-8")).hexdigest()[:12]

    ver_obj = {
        "version": new_ver,
        "dataHash": data_hash,
        "codeHash": code_hash,
        "contentHash": content_hash,
        "updatedAt": now_jst.isoformat(timespec="seconds"),
    }
    ver_fp = project_root / "data" / "version.json"
    ver_fp.parent.mkdir(parents=True, exist_ok=True)
    ver_fp.write_text(json.dumps(ver_obj, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    return ver_obj

def main() -> int:
    parser = argparse.ArgumentParser(description="X（旧Twitter）投稿のShort動画サムネイルを自動取得します。")
    parser.add_argument("--force", action="store_true", help="既にサムネイルが設定済みのX投稿も再取得して上書きします")
    parser.add_argument("--dry-run", action="store_true", help="ファイルを書き込まず対象と取得URLのみ確認します")
    parser.add_argument("--shorts-only", action="store_true", help="shortVideos のみを対象にします")
    args = parser.parse_args()

    project_root = Path(__file__).resolve().parent.parent
    data_path = project_root / "data" / "default_data.json"

    print("============================================================")
    print("  Yukimi Report - X（旧Twitter）動画サムネイル自動取得")
    print("============================================================")

    if not data_path.is_file():
        print(f"[エラー] データファイルが見つかりません: {data_path}")
        return 1

    if not HAS_PILLOW:
        print("[情報] Pillow 未導入のため元画像形式 (.jpg/.png) で保存します（WebP変換したい場合は pip install Pillow）")

    try:
        data = json.loads(data_path.read_text(encoding="utf-8"))
    except Exception as e:
        print(f"[エラー] default_data.json の読み込みに失敗しました: {e}")
        return 1

    collections = [("shortVideos", "thumbUrl", "sv", "Short動画")]
    if not args.shorts_only:
        collections.extend([
            ("fullVideos", "thumbUrl", "fv", "Full動画"),
            ("youtubeVideos", "thumbUrl", "yt", "Youtubeタブ動画"),
            ("events", "thumb", "ev", "イベント"),
            ("streams", "thumb", "st", "配信"),
        ])

    targets = []
    already_set_cnt = 0

    for col_key, thumb_field, prefix, label_ja in collections:
        arr = data.get(col_key)
        if not isinstance(arr, list):
            continue
        for idx, item in enumerate(arr):
            if not isinstance(item, dict):
                continue
            raw_url = str(item.get("url") or "").strip()
            tweet_id = extract_x_tweet_id(raw_url)
            if not tweet_id:
                continue
            cur_thumb = str(item.get(thumb_field) or "").strip()
            if not args.force and is_local_thumb_present(project_root, cur_thumb):
                already_set_cnt += 1
                continue
            targets.append((col_key, thumb_field, prefix, label_ja, idx, item, tweet_id))

    if not targets:
        print(f"\n[完了] 新規取得が必要なX投稿はありません（設定済みスキップ: {already_set_cnt}件）。")
        if already_set_cnt > 0:
            print("       ※再取得して上書きしたい場合は --force オプションを付けて実行してください。")
        return 0

    print(f"\n対象件数: {len(targets)}件（設定済みスキップ: {already_set_cnt}件）\n")

    fetched_cnt = 0
    failed_items = []

    for seq_no, (col_key, thumb_field, prefix, label_ja, idx, item, tweet_id) in enumerate(targets, 1):
        title = str(item.get("title") or "(無題)").replace("\n", " ").strip()
        date_str = str(item.get("dateStr") or "").strip()
        print(f"[{seq_no}/{len(targets)}] ({label_ja}) {date_str} {title}")
        print(f"    X Post ID: {tweet_id}")

        remote_thumb_url, via_source = resolve_x_post_thumbnail_url(tweet_id)
        if not remote_thumb_url:
            print("    -> [失敗] サムネイルURLを取得できませんでした（削除済み・非公開・画像なしポストの可能性があります）")
            failed_items.append((date_str, title, f"https://x.com/i/status/{tweet_id}"))
            continue

        if args.dry_run:
            print(f"    -> [確認OK / {via_source}] {remote_thumb_url}")
            fetched_cnt += 1
            continue

        try:
            raw_img = download_image_bytes(remote_thumb_url)
            out_bytes, ext = convert_or_prepare_image(raw_img)

            year_str = sanitize_token(item.get("year") or str(date_str)[:4], "unknown")
            sk_raw = str(item.get("sortKey") or "").strip()[:8] or sanitize_token(date_str.replace("/", ""), "nodate")
            sk_str = sanitize_token(sk_raw, "nodate")
            uid_str = sanitize_token(item.get("_uid") or f"{prefix}_{tweet_id}", f"{prefix}_{idx}")

            rel_dir = Path("images") / "thumbs" / year_str
            abs_dir = project_root / rel_dir
            abs_dir.mkdir(parents=True, exist_ok=True)

            base_stem = f"{sk_str}_{uid_str}"
            for old_ext in ("webp", "jpg", "jpeg", "png"):
                old_fp = abs_dir / f"{base_stem}.{old_ext}"
                if old_fp.is_file() and old_ext != ext:
                    try:
                        old_fp.unlink()
                    except OSError:
                        pass

            out_rel = f"images/thumbs/{year_str}/{base_stem}.{ext}"
            out_abs = project_root / out_rel
            out_abs.write_bytes(out_bytes)

            item[thumb_field] = f"./{out_rel}"
            kb = max(1, round(len(out_bytes) / 1024))
            print(f"    -> [保存完了 / {via_source}] ./{out_rel} ({kb} KB)")
            fetched_cnt += 1
        except Exception as e:
            print(f"    -> [失敗] 画像ダウンロードエラー: {e}")
            failed_items.append((date_str, title, f"https://x.com/i/status/{tweet_id}"))

        if seq_no < len(targets):
            time.sleep(0.35)

    if not args.dry_run and fetched_cnt > 0:
        tmp_json_path = data_path.with_suffix(".json.tmp")
        json_text = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
        tmp_json_path.write_text(json_text, encoding="utf-8")
        tmp_json_path.replace(data_path)

        ver_info = stamp_project_version(project_root)
        print("\n------------------------------------------------------------")
        print(f"  更新保存完了: {fetched_cnt}件のサムネイルを保存しました！")
        print(f"  Build Version: {ver_info.get('version')} (dataHash={ver_info.get('dataHash')})")
        print("  ※ 公開サイトへ反映する場合は「更新して公開.bat」を実行してください。")
        print("------------------------------------------------------------")
    elif args.dry_run:
        print(f"\n[Dry Run完了] 取得可能: {fetched_cnt} / {len(targets)}件")
    else:
        print("\n[終了] 新しく保存されたサムネイルはありませんでした。")

    if failed_items:
        print(f"\n[未取得リスト ({len(failed_items)}件)] ※手動で編集画面から Ctrl+V 貼り付けも可能です:")
        for d_s, t_s, u_s in failed_items:
            print(f"  - {d_s} {t_s} ({u_s})")

    return 0

if __name__ == "__main__":
    sys.exit(main())
