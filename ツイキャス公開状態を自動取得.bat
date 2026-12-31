@echo off
chcp 65001 >nul
cd /d "%~dp0"

if exist "scripts\sync_twitcasting_status.ps1" (
  powershell -NoProfile -ExecutionPolicy Bypass -File "scripts\sync_twitcasting_status.ps1" %*
) else if exist "sync_twitcasting_status.ps1" (
  powershell -NoProfile -ExecutionPolicy Bypass -File "sync_twitcasting_status.ps1" %*
) else (
  echo [ERROR] scripts\sync_twitcasting_status.ps1 が見つかりません。
)

echo.
pause
