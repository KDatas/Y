@echo off
chcp 65001 >nul
setlocal EnableDelayedExpansion
cd /d "%~dp0"

set "IS_TASK=0"
for %%A in (%*) do (
  if /I "%%~A"=="--task" set "IS_TASK=1"
  if /I "%%~A"=="--no-pause" set "IS_TASK=1"
)

if "!IS_TASK!"=="0" (
  echo ============================================================
  echo   Yukimi Report - YouTube / ツイキャス 新着データ自動取得
  echo   YouTube: @yukimiOfficial ^(Full / Short / YouTubeLive^)
  echo   TwitCasting: @yukimin_2525 ^(Streaming^)
  echo ============================================================
  echo.
)

set "PY_CMD="
where py >nul 2>nul
if %ERRORLEVEL% EQU 0 (
  py -3 --version >nul 2>nul
  if !ERRORLEVEL! EQU 0 set "PY_CMD=py -3"
)

if not defined PY_CMD (
  where python >nul 2>nul
  if %ERRORLEVEL% EQU 0 (
    python --version >nul 2>nul
    if !ERRORLEVEL! EQU 0 set "PY_CMD=python"
  )
)

if not defined PY_CMD (
  for /d %%D in ("%LocalAppData%\Programs\Python\Python3*") do (
    if exist "%%D\python.exe" set "PY_CMD="%%D\python.exe""
  )
)

if not defined PY_CMD (
  echo [エラー] Python 3 が見つかりませんでした。
  if "!IS_TASK!"=="0" pause
  exit /b 1
)

%PY_CMD% "tools\sync_new_activities.py" --root "." %*
set "EXIT_CODE=%ERRORLEVEL%"

if "!IS_TASK!"=="0" (
  echo.
  if !EXIT_CODE! EQU 0 (
    echo 完了しました。公開サイトへ反映する場合は「更新して公開.bat」を実行してください。
  ) else (
    echo 処理中にエラーが発生しました（終了コード: !EXIT_CODE!）。
  )
  echo.
  pause
)
exit /b %EXIT_CODE%
