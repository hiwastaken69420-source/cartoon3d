@echo off
title Typo short - GPU render
cd /d "%~dp0"
echo ============================================================
echo  The Most Expensive Typo in History - GPU render
echo  Folder: %CD%
echo ============================================================
echo.
if not exist "package.json" (
  echo [PROBLEM] The project files are not next to this script.
  echo This usually means it was opened from INSIDE the zip.
  echo Close this window, right-click the zip, choose "Extract All...",
  echo then open the extracted typo-short folder and run this file again.
  goto :end
)
where node >nul 2>nul
if errorlevel 1 (
  echo [PROBLEM] Node.js is not installed.
  echo Install the LTS version from https://nodejs.org, then run this file again.
  goto :end
)
for /f "delims=" %%v in ('node -v') do echo Node.js %%v found.
echo.
echo [1/3] Installing dependencies. First run takes a few minutes and may look stuck - it is not.
call npm install --no-audit --no-fund --loglevel=http
if errorlevel 1 ( echo [PROBLEM] npm install failed - see the messages above. & goto :end )
if not exist out mkdir out
echo.
echo [2/3] Rendering 1965 frames at 1440x2560 on the graphics card. Progress shows below.
call npx remotion render src/index.ts TypoShort out/video.mp4 --codec h264 --crf 16 --scale 1.3333333333333333 --gl=angle
if errorlevel 1 ( echo [PROBLEM] The render failed - see the messages above. & goto :end )
echo.
echo [3/3] Adding the soundtrack...
call npx remotion ffmpeg -y -v error -i out/video.mp4 -i audio/mix.wav -map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -b:a 256k -shortest -movflags +faststart "The Most Expensive Typo in History.mp4"
if errorlevel 1 ( echo [PROBLEM] Adding the sound failed - see the messages above. & goto :end )
echo.
echo DONE: "The Most Expensive Typo in History.mp4" is in %CD%
:end
echo.
echo Press any key to close this window.
pause >nul
