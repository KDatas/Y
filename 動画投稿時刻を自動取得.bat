@echo off
chcp 65001 >nul
setlocal enabledelayedexpansion
cd /d "%~dp0"

echo ========================================================
echo   YUKIMI REPORT : Auto-Fetch Video Publish Times (JST)
echo ========================================================
echo.

set "PY_CMD="
for %%C in ("py -3" "py" "python" "python3") do (
  if "!PY_CMD!"=="" (
    %%~C -c "import sys" >nul 2>&1
    if not errorlevel 1 set "PY_CMD=%%~C"
  )
)
if "!PY_CMD!"=="" (
  for /d %%D in ("%LocalAppData%\Programs\Python\Python3*" "C:\Python3*") do (
    if "!PY_CMD!"=="" if exist "%%~D\python.exe" (
      "%%~D\python.exe" -c "import sys" >nul 2>&1
      if not errorlevel 1 set "PY_CMD="%%~D\python.exe""
    )
  )
)

if "!PY_CMD!"=="" (
  echo [ERROR] Python 3 was not found on this PC.
  pause
  exit /b 1
)

!PY_CMD! tools\extract_embedded_thumbs.py --json data\default_data.json --out images\thumbs --pull-downloads --no-bak
!PY_CMD! tools\fetch_video_times.py --json data\default_data.json

echo.
echo ========================================================
echo   DONE! Video publish times updated in default_data.json
echo ========================================================
pause
exit /b 0
