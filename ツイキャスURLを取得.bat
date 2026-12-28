@echo off
chcp 65001 >nul
setlocal EnableDelayedExpansion
cd /d "%~dp0"

echo ============================================================
echo   Yukimi Report - ツイキャス配信アーカイブURL 自動取得・紐づけ
echo ============================================================
echo.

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
  echo Python をインストールしてから再度実行してください。
  echo.
  pause
  exit /b 1
)

%PY_CMD% "tools\fetch_twitcasting_urls.py" --root "." %*
set "EXIT_CODE=%ERRORLEVEL%"

echo.
if %EXIT_CODE% EQU 0 (
  echo 完了しました。公開サイトへ反映する場合は「更新して公開.bat」を実行してください。
) else (
  echo 処理中にエラーが発生しました（終了コード: %EXIT_CODE%）。
)
echo.
pause
exit /b %EXIT_CODE%
