@echo off
chcp 65001 >nul
setlocal EnableDelayedExpansion
cd /d "%~dp0"

set "TASK_NAME=YukimiReport_AutoSync"
set "BAT_PATH=%~dp0新着データを自動取得.bat"

echo ============================================================
echo   Yukimi Report - Windows タスクスケジューラ自動取得 設定
echo ============================================================
echo.
echo   [1] 毎日 決まった時刻に自動取得を実行する（既定: 23:30）
echo   [2] PCログオン時に毎回自動取得を実行する
echo   [3] 登録済みの自動取得タスクを解除（削除）する
echo   [0] キャンセル
echo.
set /p "CHOICE=番号を選択してください (1/2/3/0): "

if "!CHOICE!"=="1" (
  set "RUN_TIME=23:30"
  set /p "INPUT_TIME=実行時刻を HH:MM で入力してください（Enterで 23:30）: "
  if not "!INPUT_TIME!"=="" set "RUN_TIME=!INPUT_TIME!"
  set "PUB_FLAG="
  set /p "AUTO_PUB=取得後に自動で GitHub 公開（git push）まで行いますか？ (y/N): "
  if /I "!AUTO_PUB!"=="y" set "PUB_FLAG= --publish"
  schtasks /Create /TN "!TASK_NAME!" /SC DAILY /ST !RUN_TIME! /TR ""!BAT_PATH!" --task!PUB_FLAG!" /F
  if !ERRORLEVEL! EQU 0 (
    echo.
    echo [完了] 毎日 !RUN_TIME! に新着データを自動取得するよう登録しました。
    echo 実行履歴は tools\auto_sync.log で確認できます。
  )
  echo.
  pause
  exit /b 0
)

if "!CHOICE!"=="2" (
  set "PUB_FLAG="
  set /p "AUTO_PUB=取得後に自動で GitHub 公開（git push）まで行いますか？ (y/N): "
  if /I "!AUTO_PUB!"=="y" set "PUB_FLAG= --publish"
  schtasks /Create /TN "!TASK_NAME!" /SC ONLOGON /TR ""!BAT_PATH!" --task!PUB_FLAG!" /F
  if !ERRORLEVEL! EQU 0 (
    echo.
    echo [完了] PCログオン時に新着データを自動取得するよう登録しました。
  )
  echo.
  pause
  exit /b 0
)

if "!CHOICE!"=="3" (
  schtasks /Delete /TN "!TASK_NAME!" /F
  echo.
  echo [完了] 自動取得タスクを解除しました。
  echo.
  pause
  exit /b 0
)

exit /b 0
