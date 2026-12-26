@echo off
chcp 65001 >nul
setlocal enabledelayedexpansion
cd /d "%~dp0"
set "PYTHONUTF8=1"
set "PYTHONIOENCODING=utf-8"

echo ========================================================
echo   YUKIMI REPORT : Image Extract, Video Time & Publish
echo ========================================================
echo.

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

if "!PY_EXE!"=="" goto NO_PYTHON

set "YT_BAK_FILE=%TEMP%\yukimi_report_yt_preserve.json"

echo [1/6] Extracting embedded thumbs and compacting JSON...
if exist "tools\preserve_youtube_data.py" (
  "!PY_EXE!" !PY_ARGS! tools\preserve_youtube_data.py --mode snapshot --json data\default_data.json --backup "!YT_BAK_FILE!"
)
"!PY_EXE!" !PY_ARGS! tools\extract_embedded_thumbs.py --json data\default_data.json --out images\thumbs --pull-downloads --no-bak
set "EXT_ERR=!ERRORLEVEL!"
if exist "tools\preserve_youtube_data.py" (
  "!PY_EXE!" !PY_ARGS! tools\preserve_youtube_data.py --mode restore --json data\default_data.json --backup "!YT_BAK_FILE!"
)
if not "!EXT_ERR!"=="0" goto ERR_PY

echo [2/6] Auto-filling missing video publish times from URL (Full / Short / Youtube)...
if exist "tools\fetch_video_times.py" (
  "!PY_EXE!" !PY_ARGS! tools\fetch_video_times.py --json data\default_data.json --no-pull-downloads
  if errorlevel 1 echo [WARN] Video time auto-fill skipped.
)

echo [3/6] Stamping build version for cache-free auto refresh...
if exist "tools\stamp_build_version.py" (
  "!PY_EXE!" !PY_ARGS! tools\stamp_build_version.py --root .
  if errorlevel 1 echo [WARN] Build version stamping skipped.
)
goto STEP2

:NO_PYTHON
echo [WARN] Python was not found. Skipping image extraction, time auto-fill, and version stamp.

:STEP2
echo.
echo [4/6] Staging updated files...
git add -A -- index.html css js tools data/default_data.json *.bat 2>nul
if exist "data\version.json" git add -A -- data/version.json 2>nul
if exist "images" git add -A -- images 2>nul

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
