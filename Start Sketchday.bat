@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is required to start Sketchday with Google sign-in.
  echo You can still open index.html for guest mode.
  pause
  exit /b 1
)
node "%~dp0server.cjs"
pause