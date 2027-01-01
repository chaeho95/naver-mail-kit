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
echo Windows용 Node.js와 npm을 설치하세요. 26.x는 26.15.1부터, 24.x는 24.24.0부터 지원합니다.
echo Install Node.js for Windows with npm and reopen this launcher. Use 26.15.1 or later 26.x, or 24.24.0 or later 24.x.
echo https://nodejs.org/en/download
goto wait
:missing
echo 실행에 필요한 파일이 없습니다. 원래 설치한 폴더를 확인하세요.
echo Required files are missing. Check the original installation directory.
:wait
echo https://github.com/chaeho95/naver-agent-kit
if "%NMAIL_ACTION%"=="--check" exit /b 1
pause
exit /b 1
