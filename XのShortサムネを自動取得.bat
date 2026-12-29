@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"

echo ==================================================================
echo   Yukimi Report - X（旧Twitter）サムネイル＆投稿時刻 自動取得
echo ==================================================================
echo.

where python >nul 2>nul
if %ERRORLEVEL% EQU 0 (
  python tools\fetch_x_short_thumbs.py %*
  goto :DONE
)

where py >nul 2>nul
if %ERRORLEVEL% EQU 0 (
  py -3 tools\fetch_x_short_thumbs.py %*
  goto :DONE
)

echo [エラー] Python が見つかりませんでした。Python 3 をインストールしてください。

:DONE
echo.
pause
