@echo off
chcp 65001 >nul
setlocal enabledelayedexpansion
cd /d "%~dp0"

echo ========================================================
echo   YUKIMI REPORT : Image Extract and JSON Compact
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

if "!PY_CMD!"=="" goto NO_PYTHON

echo Running... [!PY_CMD!]
!PY_CMD! tools\extract_embedded_thumbs.py --json data\default_data.json --out images\thumbs --pull-downloads --no-bak
echo.
pause
exit /b 0

:NO_PYTHON
echo [ERROR] Python was not found.
pause
exit /b 1
