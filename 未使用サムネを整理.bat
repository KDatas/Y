@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"

where python >nul 2>nul
if %ERRORLEVEL% EQU 0 (
  python tools\cleanup_unused_thumbs.py %*
  goto :DONE
)

where py >nul 2>nul
if %ERRORLEVEL% EQU 0 (
  py -3 tools\cleanup_unused_thumbs.py %*
  goto :DONE
)

echo [エラー] Python が見つかりませんでした。Python 3 をインストールしてください。

:DONE
echo.
pause
