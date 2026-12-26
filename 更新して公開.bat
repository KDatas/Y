@echo off
chcp 65001 >nul
setlocal enabledelayedexpansion
cd /d "%~dp0"
set "PYTHONUTF8=1"
set "PYTHONIOENCODING=utf-8"

echo ========================================================
echo   YUKIMI REPORT : Image Extract and GitHub Auto Publish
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

echo [1/6] Extracting embedded thumbs and compacting JSON... [!PY_CMD!]
!PY_CMD! tools\extract_embedded_thumbs.py --json data\default_data.json --out images\thumbs --pull-downloads --no-bak
if errorlevel 1 goto ERR_PY

echo [2/6] Auto-fetching missing video publish times (YouTube / Niconico)...
!PY_CMD! tools\fetch_video_times.py --json data\default_data.json
if errorlevel 1 echo [WARN] Video publish time auto-fetch skipped.

echo [3/6] Syncing latest uploads from YouTube channels...
if exist "tools\fetch_youtube_channels.py" (
  !PY_CMD! tools\fetch_youtube_channels.py --json data\default_data.json --quick
  if errorlevel 1 echo [WARN] YouTube channel quick sync skipped.
)
goto STEP2

:NO_PYTHON
echo [WARN] Python was not found. Skipping image extraction and YouTube auto-fetch.

:STEP2
echo.
echo [4/6] Staging updated files...
git add -- index.html css/ js/ tools/ data/default_data.json images/ *.bat 2>nul

git diff --cached --quiet
if not errorlevel 1 goto NO_CHANGES

git status -s
echo.
for /f "tokens=1-3 delims=/- " %%a in ("%date%") do set "DSTR=%%a-%%b-%%c"
set "TSTR=%time:~0,5%"
set "TSTR=%TSTR: =0%"
echo [5/6] Committing changes...
git commit -m "update: %DSTR% %TSTR% data & thumbs"
if errorlevel 1 goto ERR_COMMIT
goto STEP4

:NO_CHANGES
echo [INFO] No new local changes to commit.

:STEP4
echo.
echo [6/6] Syncing and pushing to GitHub...
git pull --rebase --autostash
if errorlevel 1 goto ERR_PULL

git push
if errorlevel 1 goto ERR_PUSH

echo.
echo ========================================================
echo   DONE! Changes pushed to GitHub Pages.
echo ========================================================
pause
exit /b 0

:ERR_PY
echo [ERROR] Image extraction script failed.
pause
exit /b 1

:ERR_COMMIT
echo [ERROR] git commit failed.
pause
exit /b 1

:ERR_PULL
git rebase --abort 2>nul
echo [ERROR] Conflict detected with GitHub remote. Sync aborted safely.
pause
exit /b 1

:ERR_PUSH
echo [ERROR] git push failed. Check network or GitHub credentials.
pause
exit /b 1
