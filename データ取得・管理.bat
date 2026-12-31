@echo off
chcp 65001 >nul
setlocal EnableDelayedExpansion
cd /d "%~dp0"
set "PYTHONUTF8=1"
set "PYTHONIOENCODING=utf-8"

set "SELF_BAT=%~f0"
set "TASK_NAME=YukimiReport_AutoSync"

:: -------------------------------------------------------------------------
:: コマンドライン引数判定（タスクスケジューラ自動実行 --task 等に対応）
:: -------------------------------------------------------------------------
set "IS_TASK=0"
set "CLI_MODE="
for %%A in (%*) do (
  if /I "%%~A"=="--task" set "IS_TASK=1"
  if /I "%%~A"=="--no-pause" set "IS_TASK=1"
  if /I "%%~A"=="--all" set "CLI_MODE=ALL"
  if /I "%%~A"=="--tc-status" set "CLI_MODE=TC_STATUS"
)

if "!CLI_MODE!"=="ALL" goto CLI_RUN_ALL
if "!CLI_MODE!"=="TC_STATUS" goto CLI_RUN_TC_STATUS
if "!IS_TASK!"=="1" goto CLI_RUN_TASK

:: -------------------------------------------------------------------------
:: 対話型メインメニュー
:: -------------------------------------------------------------------------
:MAIN_MENU
call :COUNT_LEGACY_BATS
echo.
echo ====================================================================
echo   YUKIMI REPORT - データ取得・メンテナンス統合メニュー
echo ====================================================================
if !LEGACY_CNT! GTR 0 echo   [案内] 統合済みの旧batファイルが !LEGACY_CNT! 個あります → [C] で整理できます
if !LEGACY_CNT! GTR 0 echo --------------------------------------------------------------------
echo   [一括おまかせ]
echo     [A] 新着＆各種データをまとめて一括取得  (1〜6を順番に実行)
echo     [S] 一括取得してそのまま GitHub 公開まで実行 ([A] + 更新して公開)
echo.
echo   [個別データ取得]
echo     [1] 新着データを自動取得        (YouTube本垢 / ツイキャス新着枠)
echo     [2] YouTubeチャンネル動画を取得  (サブ垢 / モノパレ / 外部出演等)
echo     [3] X (旧Twitter) Shortサムネ＆投稿時刻を取得
echo     [4] 動画の投稿時刻を自動補完    (Full / Short / YouTube)
echo     [5] ツイキャス録画URLを取得・紐づけ
echo     [6] ツイキャス公開状態を取得    (公開 / 鍵付 / 非公開  ※全件再取得は 6F)
echo.
echo   [画像整理・自動実行・公開]
echo     [7] 画像分離＆JSON軽量化のみ    (公開せずローカル保存のみ)
echo     [8] 未使用サムネイル画像を整理  (images\thumbs の孤立画像を退避/削除)
echo     [9] Windows タスク自動実行を設定 (毎日定時 / ログオン時の自動取得)
echo     [P] 更新して公開                (更新して公開.bat を実行)
if !LEGACY_CNT! GTR 0 echo     [C] 旧batファイルを一括整理     (旧bat !LEGACY_CNT!個を退避してフォルダ整理)
echo     [0] 終了
echo ====================================================================
set "CHOICE="
set /p "CHOICE=番号またはキーを入力してください: "

if "!CHOICE!"=="" goto EXIT_CLEAN
if "!CHOICE!"=="0" goto EXIT_CLEAN
if /I "!CHOICE!"=="Q" goto EXIT_CLEAN
if /I "!CHOICE!"=="A" goto MENU_ALL
if /I "!CHOICE!"=="S" goto MENU_ALL_AND_PUB
if "!CHOICE!"=="1" goto MENU_1
if "!CHOICE!"=="2" goto MENU_2
if "!CHOICE!"=="3" goto MENU_3
if "!CHOICE!"=="4" goto MENU_4
if "!CHOICE!"=="5" goto MENU_5
if "!CHOICE!"=="6" goto MENU_6
if /I "!CHOICE!"=="6F" goto MENU_6F
if "!CHOICE!"=="7" goto MENU_7
if "!CHOICE!"=="8" goto MENU_8
if "!CHOICE!"=="9" goto MENU_9
if /I "!CHOICE!"=="T" goto MENU_9
if /I "!CHOICE!"=="P" goto MENU_PUB
if /I "!CHOICE!"=="C" goto MENU_CLEANUP_BATS

echo [WARN] 無効な選択です: !CHOICE!
goto MAIN_MENU

:: -------------------------------------------------------------------------
:: 各メニュー処理
:: -------------------------------------------------------------------------
:MENU_ALL
call :SUB_RUN_ALL_FETCH
goto ASK_CONTINUE

:MENU_ALL_AND_PUB
call :SUB_RUN_ALL_FETCH
echo.
call :SUB_RUN_PUBLISH
goto ASK_CONTINUE

:MENU_1
call :SUB_SYNC_NEW
goto ASK_CONTINUE

:MENU_2
call :SUB_FETCH_YT_CHANNELS
goto ASK_CONTINUE

:MENU_3
call :SUB_FETCH_X_THUMBS
goto ASK_CONTINUE

:MENU_4
call :SUB_FETCH_VIDEO_TIMES
goto ASK_CONTINUE

:MENU_5
call :SUB_FETCH_TC_URLS
goto ASK_CONTINUE

:MENU_6
call :SUB_SYNC_TC_STATUS
goto ASK_CONTINUE

:MENU_6F
call :SUB_SYNC_TC_STATUS -ForceRecheckAll
goto ASK_CONTINUE

:MENU_7
call :SUB_EXTRACT_IMAGES_ONLY
goto ASK_CONTINUE

:MENU_8
call :SUB_CLEANUP_UNUSED_THUMBS
goto ASK_CONTINUE

:MENU_9
call :SUB_TASK_SCHEDULER_MENU
goto MAIN_MENU

:MENU_PUB
call :SUB_RUN_PUBLISH
goto ASK_CONTINUE

:MENU_CLEANUP_BATS
call :SUB_CLEANUP_LEGACY_BATS
goto MAIN_MENU

:ASK_CONTINUE
echo.
echo --------------------------------------------------------------------
set "CONT_ANS="
set /p "CONT_ANS=続けて他の操作を行いますか？ (Enter=メニューに戻る / 0=終了): "
if "!CONT_ANS!"=="0" goto EXIT_CLEAN
if /I "!CONT_ANS!"=="N" goto EXIT_CLEAN
if /I "!CONT_ANS!"=="Q" goto EXIT_CLEAN
goto MAIN_MENU

:: -------------------------------------------------------------------------
:: CLI / タスクスケジューラ直接実行モード
:: -------------------------------------------------------------------------
:CLI_RUN_TASK
call :ENSURE_PYTHON
if errorlevel 1 exit /b 1
"!PY_EXE!" !PY_ARGS! "tools\sync_new_activities.py" --root "." %*
exit /b !ERRORLEVEL!

:CLI_RUN_ALL
call :SUB_RUN_ALL_FETCH
exit /b !ERRORLEVEL!

:CLI_RUN_TC_STATUS
call :SUB_SYNC_TC_STATUS
exit /b !ERRORLEVEL!

:: -------------------------------------------------------------------------
:: サブルーチン群
:: -------------------------------------------------------------------------
:SUB_RUN_ALL_FETCH
echo.
echo ====================================================================
echo   [一括取得] 新着データ・YouTube・ツイキャス・X・投稿時刻を順番に更新
echo ====================================================================
call :ENSURE_PYTHON
if errorlevel 1 exit /b 1

echo.
echo --- [1/6] YouTube本垢 / ツイキャス 新着データ自動取得 ---
if exist "tools\sync_new_activities.py" "!PY_EXE!" !PY_ARGS! "tools\sync_new_activities.py" --root "." --no-pause

echo.
echo --- [2/6] YouTube各チャンネル動画の取得 ---
if exist "tools\fetch_youtube_channels.py" "!PY_EXE!" !PY_ARGS! "tools\fetch_youtube_channels.py" --json "data\default_data.json"

echo.
echo --- [3/6] ツイキャス録画URLの取得・紐づけ ---
if exist "tools\fetch_twitcasting_urls.py" "!PY_EXE!" !PY_ARGS! "tools\fetch_twitcasting_urls.py" --root "."

echo.
echo --- [4/6] ツイキャス公開状態（公開 / 鍵付 / 非公開）の自動判定 ---
call :SUB_SYNC_TC_STATUS

echo.
echo --- [5/6] X (旧Twitter) Shortサムネイル＆投稿時刻の取得 ---
if exist "tools\fetch_x_short_thumbs.py" "!PY_EXE!" !PY_ARGS! "tools\fetch_x_short_thumbs.py"

echo.
echo --- [6/6] 動画の投稿時刻を自動補完 ---
if exist "tools\fetch_video_times.py" "!PY_EXE!" !PY_ARGS! "tools\fetch_video_times.py" --json "data\default_data.json"

echo.
echo ====================================================================
echo   一括データ取得が完了しました！
echo   公開サイトへ反映する場合は [P] または「更新して公開.bat」を実行してください。
echo ====================================================================
exit /b 0

:SUB_SYNC_NEW
echo.
echo ============================================================
echo   YouTube (@yukimiOfficial) / ツイキャス (@yukimin_2525) 新着取得
echo ============================================================
call :ENSURE_PYTHON
if errorlevel 1 exit /b 1
if not exist "tools\sync_new_activities.py" echo [ERROR] tools\sync_new_activities.py が見つかりません。 & exit /b 1
"!PY_EXE!" !PY_ARGS! "tools\sync_new_activities.py" --root "."
exit /b !ERRORLEVEL!

:SUB_FETCH_YT_CHANNELS
echo.
echo ============================================================
echo   YouTube チャンネル動画（サブ垢・モノパレ・外部出演等）取得
echo ============================================================
call :ENSURE_PYTHON
if errorlevel 1 exit /b 1
if not exist "tools\fetch_youtube_channels.py" echo [ERROR] tools\fetch_youtube_channels.py が見つかりません。 & exit /b 1
"!PY_EXE!" !PY_ARGS! "tools\fetch_youtube_channels.py" --json "data\default_data.json"
exit /b !ERRORLEVEL!

:SUB_FETCH_X_THUMBS
echo.
echo ============================================================
echo   X（旧Twitter）Shortサムネイル＆投稿時刻 自動取得
echo ============================================================
call :ENSURE_PYTHON
if errorlevel 1 exit /b 1
if not exist "tools\fetch_x_short_thumbs.py" echo [ERROR] tools\fetch_x_short_thumbs.py が見つかりません。 & exit /b 1
"!PY_EXE!" !PY_ARGS! "tools\fetch_x_short_thumbs.py"
exit /b !ERRORLEVEL!

:SUB_FETCH_VIDEO_TIMES
echo.
echo ============================================================
echo   動画の投稿時刻 自動補完（Full / Short / YouTube）
echo ============================================================
call :ENSURE_PYTHON
if errorlevel 1 exit /b 1
if not exist "tools\fetch_video_times.py" echo [ERROR] tools\fetch_video_times.py が見つかりません。 & exit /b 1
"!PY_EXE!" !PY_ARGS! "tools\fetch_video_times.py" --json "data\default_data.json"
exit /b !ERRORLEVEL!

:SUB_FETCH_TC_URLS
echo.
echo ============================================================
echo   ツイキャス配信アーカイブURL 自動取得・紐づけ
echo ============================================================
call :ENSURE_PYTHON
if errorlevel 1 exit /b 1
if not exist "tools\fetch_twitcasting_urls.py" echo [ERROR] tools\fetch_twitcasting_urls.py が見つかりません。 & exit /b 1
"!PY_EXE!" !PY_ARGS! "tools\fetch_twitcasting_urls.py" --root "."
exit /b !ERRORLEVEL!

:SUB_SYNC_TC_STATUS
echo.
if exist "scripts\sync_twitcasting_status.ps1" (
  powershell -NoProfile -ExecutionPolicy Bypass -File "scripts\sync_twitcasting_status.ps1" %*
  exit /b !ERRORLEVEL!
)
if exist "sync_twitcasting_status.ps1" (
  powershell -NoProfile -ExecutionPolicy Bypass -File "sync_twitcasting_status.ps1" %*
  exit /b !ERRORLEVEL!
)
echo [ERROR] scripts\sync_twitcasting_status.ps1 が見つかりません。
exit /b 1

:SUB_EXTRACT_IMAGES_ONLY
echo.
echo ============================================================
echo   埋め込みサムネイル画像の分離 ＆ JSON軽量化（ローカル保存のみ）
echo ============================================================
call :ENSURE_PYTHON
if errorlevel 1 exit /b 1
if not exist "tools\extract_embedded_thumbs.py" echo [ERROR] tools\extract_embedded_thumbs.py が見つかりません。 & exit /b 1
set "YT_BAK_FILE=%TEMP%\yukimi_report_yt_preserve.json"
if exist "tools\preserve_youtube_data.py" "!PY_EXE!" !PY_ARGS! "tools\preserve_youtube_data.py" --mode snapshot --json "data\default_data.json" --backup "!YT_BAK_FILE!"
"!PY_EXE!" !PY_ARGS! "tools\extract_embedded_thumbs.py" --json "data\default_data.json" --out "images\thumbs" --pull-downloads --no-bak
set "EXT_ONLY_ERR=!ERRORLEVEL!"
if exist "tools\preserve_youtube_data.py" "!PY_EXE!" !PY_ARGS! "tools\preserve_youtube_data.py" --mode restore --json "data\default_data.json" --backup "!YT_BAK_FILE!"
exit /b !EXT_ONLY_ERR!

:SUB_CLEANUP_UNUSED_THUMBS
echo.
echo ============================================================
echo   未使用サムネイル画像の確認・整理 (images\thumbs)
echo ============================================================
call :ENSURE_PYTHON
if errorlevel 1 exit /b 1
if not exist "tools\cleanup_unused_thumbs.py" echo [ERROR] tools\cleanup_unused_thumbs.py が見つかりません。 & exit /b 1
"!PY_EXE!" !PY_ARGS! "tools\cleanup_unused_thumbs.py"
exit /b !ERRORLEVEL!

:SUB_RUN_PUBLISH
if not exist "更新して公開.bat" echo [ERROR] 更新して公開.bat が見つかりません。 & exit /b 1
call "%~dp0更新して公開.bat" --no-pause
exit /b !ERRORLEVEL!

:: -------------------------------------------------------------------------
:: Windows タスクスケジューラ設定メニュー
:: -------------------------------------------------------------------------
:SUB_TASK_SCHEDULER_MENU
echo.
echo ============================================================
echo   Windows タスクスケジューラ自動取得 設定 (!TASK_NAME!)
echo ============================================================
echo   [1] 毎日 決まった時刻に自動取得を実行する（既定: 23:30）
echo   [2] PCログオン時に毎回自動取得を実行する
echo   [3] 登録済みの自動取得タスクを解除（削除）する
echo   [0] メニューに戻る
echo.
set "TS_CHOICE="
set /p "TS_CHOICE=番号を選択してください (1/2/3/0): "

if "!TS_CHOICE!"=="1" goto TS_DAILY
if "!TS_CHOICE!"=="2" goto TS_LOGON
if "!TS_CHOICE!"=="3" goto TS_DELETE
exit /b 0

:TS_DAILY
set "RUN_TIME=23:30"
set "INPUT_TIME="
set /p "INPUT_TIME=実行時刻を HH:MM で入力してください（Enterで 23:30）: "
if not "!INPUT_TIME!"=="" set "RUN_TIME=!INPUT_TIME!"
set "PUB_FLAG="
set "AUTO_PUB="
set /p "AUTO_PUB=取得後に自動で GitHub 公開（git push）まで行いますか？ (y/N): "
if /I "!AUTO_PUB!"=="y" set "PUB_FLAG= --publish"
schtasks /Create /TN "!TASK_NAME!" /SC DAILY /ST !RUN_TIME! /TR "\"!SELF_BAT!\" --task!PUB_FLAG!" /F
if !ERRORLEVEL! EQU 0 echo [完了] 毎日 !RUN_TIME! に自動取得を実行するよう登録しました（履歴: tools\auto_sync.log）。
pause
exit /b 0

:TS_LOGON
set "PUB_FLAG="
set "AUTO_PUB="
set /p "AUTO_PUB=取得後に自動で GitHub 公開（git push）まで行いますか？ (y/N): "
if /I "!AUTO_PUB!"=="y" set "PUB_FLAG= --publish"
schtasks /Create /TN "!TASK_NAME!" /SC ONLOGON /TR "\"!SELF_BAT!\" --task!PUB_FLAG!" /F
if !ERRORLEVEL! EQU 0 echo [完了] PCログオン時に自動取得を実行するよう登録しました。
pause
exit /b 0

:TS_DELETE
schtasks /Delete /TN "!TASK_NAME!" /F
echo [完了] 自動取得タスクを解除しました。
pause
exit /b 0

:: -------------------------------------------------------------------------
:: 統合済みの旧batファイル（9種）検出 ＆ 一括退避・整理
:: -------------------------------------------------------------------------
:COUNT_LEGACY_BATS
set "LEGACY_CNT=0"
for %%F in (
  "XのShortサムネを自動取得.bat"
  "YouTubeチャンネル動画を取得.bat"
  "タスク自動実行を設定.bat"
  "ツイキャスURLを取得.bat"
  "ツイキャス公開状態を自動取得.bat"
  "動画投稿時刻を自動取得.bat"
  "新着データを自動取得.bat"
  "未使用サムネを整理.bat"
  "画像分離のみ.bat"
) do (
  if exist "%%~F" set /a "LEGACY_CNT+=1"
)
exit /b 0

:SUB_CLEANUP_LEGACY_BATS
call :COUNT_LEGACY_BATS
if !LEGACY_CNT! EQU 0 echo [INFO] 整理対象の旧batファイルはありません（既にスッキリしています）。 & pause & exit /b 0

echo.
echo ====================================================================
echo   統合済みの旧batファイル整理（検出: !LEGACY_CNT! 個）
echo ====================================================================
for %%F in (
  "XのShortサムネを自動取得.bat"
  "YouTubeチャンネル動画を取得.bat"
  "タスク自動実行を設定.bat"
  "ツイキャスURLを取得.bat"
  "ツイキャス公開状態を自動取得.bat"
  "動画投稿時刻を自動取得.bat"
  "新着データを自動取得.bat"
  "未使用サムネを整理.bat"
  "画像分離のみ.bat"
) do (
  if exist "%%~F" echo   ・%%~F
)
echo.
echo   整理後は「データ取得・管理.bat」と「更新して公開.bat」の2つだけになります。
echo   [1] _old_bats フォルダへ退避する（推奨・Git公開対象外・いつでも戻せます）
echo   [2] 完全に削除する
echo   [0] キャンセル
echo.
set "CL_MODE=1"
set /p "CL_MODE=番号を選択してください (Enterで 1): "
if "!CL_MODE!"=="0" exit /b 0
if "!CL_MODE!"=="1" goto CL_DO_QUARANTINE
if "!CL_MODE!"=="2" goto CL_DO_DELETE
exit /b 0

:CL_DO_QUARANTINE
call :MIGRATE_SCHEDULED_TASK_IF_NEEDED
if not exist "_old_bats" mkdir "_old_bats"
if not exist "_old_bats\.gitignore" > "_old_bats\.gitignore" echo *
set "MOVED_N=0"
for %%F in (
  "XのShortサムネを自動取得.bat"
  "YouTubeチャンネル動画を取得.bat"
  "タスク自動実行を設定.bat"
  "ツイキャスURLを取得.bat"
  "ツイキャス公開状態を自動取得.bat"
  "動画投稿時刻を自動取得.bat"
  "新着データを自動取得.bat"
  "未使用サムネを整理.bat"
  "画像分離のみ.bat"
) do (
  if exist "%%~F" move /Y "%%~F" "_old_bats\%%~nxF" >nul & set /a "MOVED_N+=1"
)
echo.
echo [完了] !MOVED_N! 個の旧batファイルを _old_bats\ へ退避しました！
echo 作業フォルダ直下のbatは「データ取得・管理.bat」と「更新して公開.bat」の2つのみになりました。
pause
exit /b 0

:CL_DO_DELETE
call :MIGRATE_SCHEDULED_TASK_IF_NEEDED
set "DEL_N=0"
for %%F in (
  "XのShortサムネを自動取得.bat"
  "YouTubeチャンネル動画を取得.bat"
  "タスク自動実行を設定.bat"
  "ツイキャスURLを取得.bat"
  "ツイキャス公開状態を自動取得.bat"
  "動画投稿時刻を自動取得.bat"
  "新着データを自動取得.bat"
  "未使用サムネを整理.bat"
  "画像分離のみ.bat"
) do (
  if exist "%%~F" del /F /Q "%%~F" >nul & set /a "DEL_N+=1"
)
echo.
echo [完了] !DEL_N! 個の旧batファイルを削除しました！
pause
exit /b 0

:MIGRATE_SCHEDULED_TASK_IF_NEEDED
powershell -NoProfile -ExecutionPolicy Bypass -Command "$tn='YukimiReport_AutoSync'; $newBat=$env:SELF_BAT; $t=Get-ScheduledTask -TaskName $tn -ErrorAction SilentlyContinue; if($t){ $hit=$false; foreach($a in $t.Actions){ if(($a.Execute -like '*新着データを自動取得.bat*') -or ($a.Arguments -like '*新着データを自動取得.bat*')){ $hit=$true } }; if($hit){ $arg='--task'; foreach($a in $t.Actions){ if($a.Arguments -like '*--publish*' -or $a.Execute -like '*--publish*'){ $arg='--task --publish' } }; $na=New-ScheduledTaskAction -Execute ('\"'+$newBat+'\"') -Argument $arg; Set-ScheduledTask -TaskName $tn -Action $na | Out-Null; Write-Host '[自動更新] タスクスケジューラの参照先を「データ取得・管理.bat」へ自動移行しました。' -ForegroundColor Cyan } }" 2>nul
exit /b 0

:: -------------------------------------------------------------------------
:: Python 3 検出ヘルパー
:: -------------------------------------------------------------------------
:ENSURE_PYTHON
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
if not "!PY_EXE!"=="" exit /b 0
echo [エラー] Python 3 が見つかりませんでした。Python 3 をインストールしてください。
exit /b 1

:EXIT_CLEAN
exit /b 0
