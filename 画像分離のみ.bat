@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"

echo ========================================================
echo   YUKIMI REPORT : 画像分離 ＆ JSON軽量化（ローカルのみ）
echo ========================================================
echo.

set "PY_CMD="
where py >nul 2>&1 && set "PY_CMD=py"
if "%PY_CMD%"=="" (where python >nul 2>&1 && set "PY_CMD=python")
if "%PY_CMD%"=="" (where python3 >nul 2>&1 && set "PY_CMD=python3")

if "%PY_CMD%"=="" (
  echo [ERROR] Python が見つかりませんでした。
  pause
  exit /b 1
)

%PY_CMD% tools\extract_embedded_thumbs.py --json data\default_data.json --out images\thumbs --pull-downloads --no-bak
echo.
pause
