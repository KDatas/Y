@echo off
chcp 65001 >nul
setlocal enabledelayedexpansion
cd /d "%~dp0"
set "PYTHONUTF8=1"
set "PYTHONIOENCODING=utf-8"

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
  echo [ERROR] Python 3 was not found. Please install Python 3.
  pause
  exit /b 1
)

!PY_CMD! tools\fetch_youtube_channels.py --json data\default_data.json
echo.
pause
exit /b 0
