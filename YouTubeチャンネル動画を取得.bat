@echo off
chcp 65001 >nul
setlocal enabledelayedexpansion
cd /d "%~dp0"
set "PYTHONUTF8=1"
set "PYTHONIOENCODING=utf-8"

set "PY_EXE="
set "PY_ARGS="
py -3 -c "import sys" >nul 2>&1
if not errorlevel 1 (
  set "PY_EXE=py"
  set "PY_ARGS=-3"
)
if "!PY_EXE!"=="" (
  py -c "import sys" >nul 2>&1
  if not errorlevel 1 set "PY_EXE=py"
)
if "!PY_EXE!"=="" (
  python -c "import sys" >nul 2>&1
  if not errorlevel 1 set "PY_EXE=python"
)
if "!PY_EXE!"=="" (
  python3 -c "import sys" >nul 2>&1
  if not errorlevel 1 set "PY_EXE=python3"
)
if "!PY_EXE!"=="" (
  for /d %%D in ("%LocalAppData%\Programs\Python\Python3*" "C:\Python3*") do (
    if "!PY_EXE!"=="" if exist "%%~D\python.exe" (
      "%%~D\python.exe" -c "import sys" >nul 2>&1
      if not errorlevel 1 set "PY_EXE=%%~D\python.exe"
    )
  )
)

if "!PY_EXE!"=="" (
  echo [ERROR] Python 3 was not found. Please install Python 3.
  pause
  exit /b 1
)

"!PY_EXE!" !PY_ARGS! tools\fetch_youtube_channels.py --json data\default_data.json
if errorlevel 1 (
  echo.
  echo [ERROR] Failed to fetch YouTube channel videos.
  pause
  exit /b 1
)

echo.
pause
exit /b 0
