@echo off
chcp 65001 >nul
cd /d "%~dp0"
title ULIS TeachLab

set "NODE_VERSION=v24.24.0"
set "NODE_SHA256=97cde0e6f2bfc44422cdb37ea507ca06f257b8bd70852ee532d44684e46561fc"
set "NODE_NAME=node-%NODE_VERSION%-win-x64"
set "NODE_URL=https://nodejs.org/dist/%NODE_VERSION%/%NODE_NAME%.zip"
set "SYSTEM=%SystemRoot%\System32"

set "NODE=node"
node -e "process.exit(process.versions.node.split('.')[0] >= 20 ? 0 : 1)" >nul 2>&1
if not errorlevel 1 goto run

set "NODE=.node\node.exe"
if exist "%NODE%" goto run

echo Lần đầu chạy trên máy này. Đang tải Node.js từ nodejs.org, khoảng 38 MB.
if not exist .node mkdir .node
"%SYSTEM%\curl.exe" -fL --progress-bar -o .node\node.zip "%NODE_URL%"
if errorlevel 1 goto download_failed
"%SYSTEM%\certutil.exe" -hashfile .node\node.zip SHA256 | "%SYSTEM%\findstr.exe" /i "%NODE_SHA256%" >nul
if errorlevel 1 goto download_failed
"%SYSTEM%\tar.exe" -xf .node\node.zip -C .node --strip-components=1 "%NODE_NAME%/node.exe"
if errorlevel 1 goto download_failed
del .node\node.zip

:run
"%NODE%" server.js --open
if errorlevel 1 pause
exit /b

:download_failed
if exist .node\node.zip del .node\node.zip
echo.
echo Chưa tải được Node.js. Kiểm tra mạng rồi bấm đúp lại file này.
pause
exit /b 1
