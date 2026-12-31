@echo off
chcp 65001 >nul
setlocal EnableDelayedExpansion
cd /d "%~dp0"
set "PYTHONUTF8=1"
set "PYTHONIOENCODING=utf-8"

set "NO_PAUSE=0"
for %%A in (%*) do (
  if /I "%%~A"=="--no-pause" set "NO_PAUSE=1"
  if /I "%%~A"=="--task" set "NO_PAUSE=1"
)

echo ========================================================
echo   YUKIMI REPORT : 画像分離・時刻補完・バージョン更新・公開
echo ========================================================
echo.

call :DETECT_PYTHON
if "!PY_EXE!"=="" goto NO_PYTHON

set "YT_BAK_FILE=%TEMP%\yukimi_report_yt_preserve.json"

echo [1/6] 埋め込みサムネイル画像の分離・JSON軽量化...
if exist "tools\preserve_youtube_data.py" "!PY_EXE!" !PY_ARGS! "tools\preserve_youtube_data.py" --mode snapshot --json "data\default_data.json" --backup "!YT_BAK_FILE!"
"!PY_EXE!" !PY_ARGS! "tools\extract_embedded_thumbs.py" --json "data\default_data.json" --out "images\thumbs" --pull-downloads --no-bak
set "EXT_ERR=!ERRORLEVEL!"
if exist "tools\preserve_youtube_data.py" "!PY_EXE!" !PY_ARGS! "tools\preserve_youtube_data.py" --mode restore --json "data\default_data.json" --backup "!YT_BAK_FILE!"
if not "!EXT_ERR!"=="0" goto ERR_PY

echo [2/6] 動画の投稿時刻を自動補完 (Full / Short / YouTube)...
if not exist "tools\fetch_video_times.py" goto SKIP_VTIME
"!PY_EXE!" !PY_ARGS! "tools\fetch_video_times.py" --json "data\default_data.json" --no-pull-downloads
if errorlevel 1 echo [WARN] 投稿時刻の自動補完をスキップしました。
:SKIP_VTIME

echo [3/6] キャッシュ更新用のビルドバージョンを刻印...
if not exist "tools\stamp_build_version.py" goto STEP_GIT
"!PY_EXE!" !PY_ARGS! "tools\stamp_build_version.py" --root "."
if errorlevel 1 echo [WARN] バージョン刻印をスキップしました。
goto STEP_GIT

:NO_PYTHON
echo [WARN] Python が見つからないため、画像分離・時刻補完・バージョン刻印をスキップします。

:STEP_GIT
echo.
echo [4/6] 更新ファイルをステージング中...
git add -A -- index.html css js tools data/default_data.json "*.bat" 2>nul
if exist "scripts" git add -A -- scripts 2>nul
if exist "data\version.json" git add -A -- data/version.json 2>nul
if exist "images" git add -A -- images 2>nul

git diff --cached --quiet
if not errorlevel 1 goto NO_CHANGES

git status -s
echo.
for /f "tokens=1-3 delims=/- " %%a in ("%date%") do set "DSTR=%%a-%%b-%%c"
set "TSTR=%time:~0,5%"
set "TSTR=%TSTR: =0%"
echo [5/6] 変更をコミット中...
git commit -m "update: %DSTR% %TSTR% data & thumbs"
if errorlevel 1 goto ERR_COMMIT
goto STEP_PUSH

:NO_CHANGES
echo [INFO] 新しいローカル変更はありません。リモートとの同期を確認します。

:STEP_PUSH
echo.
echo [6/6] GitHub と同期して公開中 (git pull / git push)...
git pull --rebase --autostash
if errorlevel 1 goto ERR_PULL

git push
if errorlevel 1 goto ERR_PUSH

echo.
echo ========================================================
echo   完了！ GitHub Pages への公開が完了しました。
echo ========================================================
if "!NO_PAUSE!"=="0" pause
exit /b 0

:ERR_PY
echo [ERROR] 画像分離スクリプトでエラーが発生しました。
if "!NO_PAUSE!"=="0" pause
exit /b 1

:ERR_COMMIT
echo [ERROR] git commit に失敗しました。
if "!NO_PAUSE!"=="0" pause
exit /b 1

:ERR_PULL
git rebase --abort 2>nul
echo [ERROR] GitHub リモートとの競合が検出されたため、安全に中断しました。
if "!NO_PAUSE!"=="0" pause
exit /b 1

:ERR_PUSH
echo [ERROR] git push に失敗しました。通信環境または認証状態を確認してください。
if "!NO_PAUSE!"=="0" pause
exit /b 1

:DETECT_PYTHON
set "PY_EXE="
set "PY_ARGS="
py -3 -c "import sys" >nul 2>&1
if not errorlevel 1 set "PY_EXE=py" & set "PY_ARGS=-3" & exit /b 0
py -c "import sys" >nul 2>&1
if not errorlevel 1 set "PY_EXE=py" & exit /b 0
python -c "import sys" >nul 2>&1
if not errorlevel 1 set "PY_EXE=python" & exit /b 0
python3 -c "import sys" >nul 2>&1
if not errorlevel 1 set "PY_EXE=python3" & exit /b 0
for /d %%D in ("%LocalAppData%\Programs\Python\Python3*" "C:\Python3*") do (
  if "!PY_EXE!"=="" if exist "%%~D\python.exe" (
    "%%~D\python.exe" -c "import sys" >nul 2>&1
    if not errorlevel 1 set "PY_EXE=%%~D\python.exe"
  )
)
exit /b 0
