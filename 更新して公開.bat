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
  echo [WARN] Python が見つからないため、画像分離ステップをスキップして公開処理のみ進めます。
) else (
  echo [1/3] 埋め込み画像の切り出し ＆ JSON 軽量化を実行中...
  %PY_CMD% tools\extract_embedded_thumbs.py --json data\default_data.json --out images\thumbs --pull-downloads --no-bak
  if errorlevel 1 (
    echo [ERROR] 画像分離処理でエラーが発生しました。
    pause
    exit /b 1
  )
)

echo.
echo [2/3] 変更ファイルを確認中...
git add -- index.html css/ js/ tools/ data/default_data.json images/ "更新して公開.bat" "画像分離のみ.bat" 2>nul

git diff --cached --quiet
if not errorlevel 1 (
  echo.
  echo [INFO] 公開する変更はありませんでした（すでに最新状態です）。
  pause
  exit /b 0
)

git status -s
echo.

REM --- 3. コミット＆プッシュ ---
for /f "tokens=1-3 delims=/- " %%a in ("%date%") do set "DSTR=%%a-%%b-%%c"
set "TSTR=%time:~0,5%"
set "TSTR=%TSTR: =0%"

echo [3/3] GitHub へアップロード中...
git commit -m "update: %DSTR% %TSTR% data & thumbs"
if errorlevel 1 (
  echo [ERROR] git commit に失敗しました。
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
