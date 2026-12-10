@echo off
chcp 65001 >nul
setlocal enabledelayedexpansion
cd /d "%~dp0"

echo ========================================================
echo   YUKIMI REPORT : 画像分離 ＆ GitHub 自動公開ツール
echo ========================================================
echo.

REM --- 1. Python 検出＆埋め込み画像の自動分離 ---
set "PY_CMD="
where py >nul 2>&1 && set "PY_CMD=py"
if "%PY_CMD%"=="" (where python >nul 2>&1 && set "PY_CMD=python")
if "%PY_CMD%"=="" (where python3 >nul 2>&1 && set "PY_CMD=python3")

if "%PY_CMD%"=="" (
  echo [WARN] Python が見つからないため、画像分離ステップをスキップします。
) else (
  echo [1/4] 埋め込み画像の切り出し ＆ JSON 軽量化を実行中...
  %PY_CMD% tools\extract_embedded_thumbs.py --json data\default_data.json --out images\thumbs --pull-downloads --no-bak
  if errorlevel 1 (
    echo [ERROR] 画像分離処理でエラーが発生しました。
    pause
    exit /b 1
  )
)

echo.
echo [2/4] 変更ファイルを確認中...
git add -- index.html css/ js/ tools/ data/default_data.json images/ "更新して公開.bat" "画像分離のみ.bat" 2>nul

set "HAS_STAGED=0"
git diff --cached --quiet
if errorlevel 1 set "HAS_STAGED=1"

if "%HAS_STAGED%"=="1" (
  git status -s
  echo.
  for /f "tokens=1-3 delims=/- " %%a in ("%date%") do set "DSTR=%%a-%%b-%%c"
  set "TSTR=%time:~0,5%"
  set "TSTR=!TSTR: =0!"
  echo [3/4] 変更をコミット中...
  git commit -m "update: !DSTR! !TSTR! data & thumbs"
  if errorlevel 1 (
    echo [ERROR] git commit に失敗しました。
    pause
    exit /b 1
  )
) else (
  echo [INFO] 新規の変更はありません（未送信コミットの有無を確認します）。
)

echo.
echo [4/4] GitHub と同期してアップロード中...
git pull --rebase --autostash
if errorlevel 1 (
  echo.
  echo [ERROR] GitHub 側の変更と競合（コンフリクト）が発生しました。
  echo         安全のため同期を中断します。
  git rebase --abort 2>nul
  echo         PowerShell で git status を確認するか、エラー内容をお知らせください。
  pause
  exit /b 1
)

git push
if errorlevel 1 (
  echo [ERROR] git push に失敗しました。ネットワークや認証を確認してください。
  pause
  exit /b 1
)

echo.
echo ========================================================
echo   完了！GitHub Pages にまもなく反映されます。
echo ========================================================
pause
