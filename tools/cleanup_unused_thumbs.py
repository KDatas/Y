#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Yukimi Report - 未使用サムネイル画像（孤立ファイル）検出・退避・整理スクリプト (v179)

役割:
  data/default_data.json から参照されている全ローカル画像パス（images/thumbs/...）を再帰的に収集し、
  images/thumbs/ 配下に存在するものの、どのデータからも参照されていない孤立画像ファイルを一覧表示します。
  検出された未使用画像は、Git公開対象外の退避フォルダ（_unused_thumbs/<日時>/）へ安全に移動するか、
  直接削除してリポジトリの肥大化を防ぐことができます。

使い方:
  python tools/cleanup_unused_thumbs.py               # 対話モード（一覧確認後に退避 / 削除 / キャンセルを選択）
  python tools/cleanup_unused_thumbs.py --dry-run     # 一覧確認のみ（変更なし）
  python tools/cleanup_unused_thumbs.py --quarantine  # 確認なしで _unused_thumbs/<日時>/ へ一括退避
  python tools/cleanup_unused_thumbs.py --delete      # 確認なしで未使用画像を直接削除
"""

import argparse
import datetime
import hashlib
import json
import os
import re
import shutil
import sys
import urllib.parse
from pathlib import Path

IMAGE_EXTS = {".webp", ".jpg", ".jpeg", ".png", ".gif", ".avif", ".svg"}
THUMB_PATH_RE = re.compile(r'(?:^\.?/+)?(images/thumbs/[^?#"\'\s\\]+)', re.IGNORECASE)

def normalize_thumb_rel_path(raw_str: str) -> str:
    """任意の文字列から 'images/thumbs/...' 形式の正規化相対パスを抽出（該当しなければ空文字）"""
    if not raw_str or not isinstance(raw_str, str):
        return ""
    s = raw_str.strip()
    if not s or s.startswith("data:"):
        return ""
    s = s.replace("\\", "/")
    s = urllib.parse.unquote(s)
    s = s.split("?", 1)[0].split("#", 1)[0].strip()
    while s.startswith("./"):
        s = s[2:]
    s = s.lstrip("/")
    if s.lower().startswith("images/thumbs/"):
        parts = [p for p in s.split("/") if p and p != "."]
        if len(parts) >= 3:
            return "images/thumbs/" + "/".join(parts[2:])
    m = THUMB_PATH_RE.search(s)
    if m:
        cand = m.group(1).replace("\\", "/")
        parts = [p for p in cand.split("/") if p and p != "."]
        if len(parts) >= 3:
            return "images/thumbs/" + "/".join(parts[2:])
    return ""

def collect_referenced_thumb_paths(json_obj) -> set:
    """JSONデータ全体を走査し、参照されている 'images/thumbs/...' パス（小文字正規化キー）をすべて収集"""
    refs_lower = set()
    refs_exact = set()

    def walk(node):
        if isinstance(node, dict):
            for v in node.values():
                walk(v)
        elif isinstance(node, list):
            for v in node:
                walk(v)
        elif isinstance(node, str):
            norm = normalize_thumb_rel_path(node)
            if norm:
                refs_exact.add(norm)
                refs_lower.add(norm.lower())

    walk(json_obj)
    return refs_exact, refs_lower

def scan_unused_thumbnails(project_root: Path, data_obj: dict):
    """
    images/thumbs/ 配下を走査して
    (unused_files, used_files, missing_refs) を返す。
    unused_files / used_files の要素は (rel_posix_path, abs_path, size_bytes)
    """
    refs_exact, refs_lower = collect_referenced_thumb_paths(data_obj)
    thumbs_root = project_root / "images" / "thumbs"

    unused_files = []
    used_files = []
    existing_lower = set()

    if thumbs_root.is_dir():
        for dirpath, _, filenames in os.walk(thumbs_root):
            for fn in sorted(filenames):
                if fn.startswith(".") or fn.lower() in ("thumbs.db", "desktop.ini"):
                    continue
                ext = Path(fn).suffix.lower()
                if ext not in IMAGE_EXTS:
                    continue
                abs_fp = Path(dirpath) / fn
                if not abs_fp.is_file():
                    continue
                rel_posix = abs_fp.relative_to(project_root).as_posix()
                existing_lower.add(rel_posix.lower())
                sz = abs_fp.stat().st_size
                if rel_posix.lower() in refs_lower:
                    used_files.append((rel_posix, abs_fp, sz))
                else:
                    unused_files.append((rel_posix, abs_fp, sz))

    unused_files.sort(key=lambda t: t[0])
    used_files.sort(key=lambda t: t[0])
    missing_refs = sorted(r for r in refs_exact if r.lower() not in existing_lower)
    return unused_files, used_files, missing_refs

def remove_empty_thumb_subdirs(thumbs_root: Path):
    """空になった年別サブフォルダを掃除"""
    if not thumbs_root.is_dir():
        return
    for dirpath, dirnames, filenames in os.walk(thumbs_root, topdown=False):
        p = Path(dirpath)
        if p == thumbs_root:
            continue
        visible = [f for f in filenames if f.lower() not in ("thumbs.db", "desktop.ini")]
        if not visible and not any((p / d).exists() for d in dirnames):
            try:
                for junk in filenames:
                    (p / junk).unlink(missing_ok=True)
                p.rmdir()
            except OSError:
                pass

def quarantine_unused_files(project_root: Path, unused_files: list) -> Path:
    """_unused_thumbs/<YYYYMMDD_HHMMSS>/ へ退避し、Git追跡除外用の .gitignore (*) を自動生成"""
    jst = datetime.timezone(datetime.timedelta(hours=9))
    stamp = datetime.datetime.now(jst).strftime("%Y%m%d_%H%M%S")
    q_base = project_root / "_unused_thumbs"
    q_dir = q_base / stamp
    q_dir.mkdir(parents=True, exist_ok=True)

    gitignore_fp = q_base / ".gitignore"
    if not gitignore_fp.is_file():
        gitignore_fp.write_text("*\n", encoding="utf-8", newline="\n")

    for rel_posix, abs_fp, _ in unused_files:
        # images/thumbs/2026/xxx.webp -> _unused_thumbs/<stamp>/2026/xxx.webp
        sub_rel = rel_posix[len("images/thumbs/"):] if rel_posix.lower().startswith("images/thumbs/") else rel_posix
        dst_fp = q_dir / sub_rel
        dst_fp.parent.mkdir(parents=True, exist_ok=True)
        shutil.move(str(abs_fp), str(dst_fp))

    remove_empty_thumb_subdirs(project_root / "images" / "thumbs")
    return q_dir

def delete_unused_files(project_root: Path, unused_files: list) -> int:
    deleted = 0
    for _, abs_fp, _ in unused_files:
        try:
            abs_fp.unlink()
            deleted += 1
        except OSError as e:
            print(f"  [警告] 削除できませんでした: {abs_fp} ({e})")
    remove_empty_thumb_subdirs(project_root / "images" / "thumbs")
    return deleted

def sync_version_json_data_hash(project_root: Path):
    """data/default_data.json の現在のハッシュと data/version.json の dataHash に差異があれば同期"""
    data_fp = project_root / "data" / "default_data.json"
    ver_fp = project_root / "data" / "version.json"
    if not data_fp.is_file():
        return None

    data_hash = hashlib.sha256(data_fp.read_bytes()).hexdigest()[:12]
    existing = {}
    if ver_fp.is_file():
        try:
            existing = json.loads(ver_fp.read_text(encoding="utf-8"))
        except Exception:
            existing = {}

    if existing.get("dataHash") == data_hash and existing.get("version"):
        return existing

    jst = datetime.timezone(datetime.timedelta(hours=9))
    now_jst = datetime.datetime.now(jst)

    index_fp = project_root / "index.html"
    disk_ver = ""
    if index_fp.is_file():
        m = re.search(r'<meta\s+name="app-build-version"\s+content="([^"]+)"', index_fp.read_text(encoding="utf-8", errors="replace"))
        if m:
            disk_ver = m.group(1).strip()

    code_hash = existing.get("codeHash") or ""
    if not code_hash:
        code_hasher = hashlib.sha256()
        for r, _, fs in os.walk(project_root):
            if "_unused_thumbs" in Path(r).parts or ".git" in Path(r).parts:
                continue
            for fn in sorted(fs):
                if fn.endswith((".html", ".css", ".js")):
                    fp = Path(r) / fn
                    rel = fp.relative_to(project_root).as_posix()
                    code_hasher.update(rel.encode("utf-8"))
                    code_hasher.update(fp.read_bytes())
        code_hash = code_hasher.hexdigest()[:12]

    ver_str = disk_ver or str(existing.get("version") or now_jst.strftime("%Y%m%d%H%M%S"))
    content_hash = hashlib.sha256(f"{data_hash}:{code_hash}".encode("utf-8")).hexdigest()[:12]
    ver_obj = {
        "version": ver_str,
        "dataHash": data_hash,
        "codeHash": code_hash,
        "contentHash": content_hash,
        "updatedAt": now_jst.isoformat(timespec="seconds"),
    }
    ver_fp.parent.mkdir(parents=True, exist_ok=True)
    ver_fp.write_text(json.dumps(ver_obj, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8", newline="\n")
    return ver_obj

def format_bytes_label(num_bytes: int) -> str:
    if num_bytes >= 1024 * 1024:
        return f"{num_bytes / (1024 * 1024):.2f} MB ({round(num_bytes / 1024):,} KB)"
    return f"{max(1, round(num_bytes / 1024)):,} KB" if num_bytes > 0 else "0 KB"

def main() -> int:
    parser = argparse.ArgumentParser(description="default_data.json から参照されていない未使用サムネイル画像を検出・整理します。")
    parser.add_argument("--dry-run", action="store_true", help="一覧表示のみ行い、移動や削除を行いません")
    parser.add_argument("--quarantine", "--move", dest="quarantine", action="store_true", help="未使用画像を _unused_thumbs/<日時>/ へ退避します（Git対象外）")
    parser.add_argument("--delete", action="store_true", help="未使用画像を直接削除します")
    args = parser.parse_args()

    project_root = Path(__file__).resolve().parent.parent
    data_fp = project_root / "data" / "default_data.json"

    print("==================================================================")
    print("  Yukimi Report - 未使用サムネイル画像 検出・整理ツール v179")
    print("==================================================================")

    if not data_fp.is_file():
        print(f"\n[エラー] データファイルが見つかりません: {data_fp}")
        return 1

    try:
        data_obj = json.loads(data_fp.read_text(encoding="utf-8"))
    except Exception as e:
        print(f"\n[エラー] default_data.json の読み込みに失敗しました: {e}")
        return 1

    ver_info = sync_version_json_data_hash(project_root)
    if ver_info:
        print(f"  version.json : version={ver_info.get('version')} / dataHash={ver_info.get('dataHash')}")

    unused_files, used_files, missing_refs = scan_unused_thumbnails(project_root, data_obj)
    used_bytes = sum(t[2] for t in used_files)
    unused_bytes = sum(t[2] for t in unused_files)

    print(f"  使用中サムネ : {len(used_files):,} 枚 ({format_bytes_label(used_bytes)})")
    print(f"  未使用サムネ : {len(unused_files):,} 枚 ({format_bytes_label(unused_bytes)})")
    if missing_refs:
        print(f"  [参考] JSON側で参照されているがファイル未存在のパス: {len(missing_refs)} 件")

    if not unused_files:
        print("\n[完了] 未使用（孤立）のサムネイル画像はありません。クリーンな状態です！")
        return 0

    print(f"\n--- 未使用サムネイル一覧 ({len(unused_files)}枚 / 合計 {format_bytes_label(unused_bytes)}) ---")
    for idx, (rel_posix, _, sz) in enumerate(unused_files, 1):
        kb = max(1, round(sz / 1024))
        print(f"  [{idx:3d}] {rel_posix} ({kb:,} KB)")

    if args.dry_run:
        print("\n[Dry Run完了] ファイルの移動・削除は行いませんでした。")
        return 0

    if args.quarantine:
        q_dir = quarantine_unused_files(project_root, unused_files)
        print(f"\n[退避完了] {len(unused_files)}枚（{format_bytes_label(unused_bytes)}）を退避しました:")
        print(f"  保存先: {q_dir.relative_to(project_root).as_posix()}/ （※ .gitignore により Git 公開対象外）")
        return 0

    if args.delete:
        cnt = delete_unused_files(project_root, unused_files)
        print(f"\n[削除完了] {cnt}枚（{format_bytes_label(unused_bytes)}）の未使用画像を削除しました。")
        return 0

    if not sys.stdin.isatty():
        print("\n[情報] 非対話環境のため一覧表示のみで終了します（退避は --quarantine、削除は --delete を指定）。")
        return 0

    print("\n------------------------------------------------------------------")
    print("  操作を選択してください:")
    print("    [1] _unused_thumbs/ フォルダへ退避する（推奨・Git公開対象外）")
    print("    [2] 完全に削除する")
    print("    [Enter] 何もしないで終了（一覧確認のみ）")
    print("------------------------------------------------------------------")
    try:
        choice = input("  番号を入力 [1 / 2 / Enter]: ").strip()
    except EOFError:
        choice = ""

    if choice == "1":
        q_dir = quarantine_unused_files(project_root, unused_files)
        print(f"\n[退避完了] {len(unused_files)}枚（{format_bytes_label(unused_bytes)}）を退避しました！")
        print(f"  退避先: {q_dir.relative_to(project_root).as_posix()}/")
        print("  ※ _unused_thumbs/.gitignore を自動作成したため、GitHub 等への公開容量には含まれません。")
    elif choice == "2":
        confirm = input(f"  本当に {len(unused_files)}枚の未使用画像を完全削除しますか？ [y/N]: ").strip().lower()
        if confirm in ("y", "yes"):
            cnt = delete_unused_files(project_root, unused_files)
            print(f"\n[削除完了] {cnt}枚（{format_bytes_label(unused_bytes)}）の未使用画像を削除しました！")
        else:
            print("\n[キャンセル] 削除を中止しました。")
    else:
        print("\n[終了] ファイルは変更せず終了しました。")

    return 0

if __name__ == "__main__":
    sys.exit(main())
