@echo off
setlocal EnableExtensions DisableDelayedExpansion
chcp 65001 >nul
set "NMAIL_ACTION=--start"
if "%~1"=="--check" set "NMAIL_ACTION=--check"
if not exist "%~dp0installer.tgz" goto missing
if not exist "%~dp0starter\install.mjs" goto missing
if not exist "%~dp0.nmail-source.json" goto missing
set "NMAIL_NODE="
for %%I in (node.exe) do set "NMAIL_NODE=%%~$PATH:I"
if not defined NMAIL_NODE if exist "%ProgramFiles%\nodejs\node.exe" set "NMAIL_NODE=%ProgramFiles%\nodejs\node.exe"
if not defined NMAIL_NODE goto setup
"%NMAIL_NODE%" "%~dp0starter\install.mjs" --source %NMAIL_ACTION%
if "%errorlevel%"=="0" exit /b 0
goto wait
:setup
echo Node.js 24.24.0 이상인 24 버전의 Windows 설치 파일과 npm이 필요합니다.
echo Install Node.js 24.24.0 or newer 24.x for Windows with npm, then reopen this launcher.
echo https://nodejs.org/dist/latest-v24.x/
goto wait
:missing
echo GitHub의 Actions - Verify에서 시작용 ZIP을 받아 모두 풀고 그 안의 start.cmd를 여세요.
echo Get the starter ZIP from GitHub Actions - Verify, extract it and open start.cmd inside.
echo https://github.com/chaeho95/naver-mail-mcp/actions/workflows/ci.yml
:wait
echo docs\WINDOWS.ko.md / docs\WINDOWS.md
if "%NMAIL_ACTION%"=="--check" exit /b 1
pause
exit /b 1
