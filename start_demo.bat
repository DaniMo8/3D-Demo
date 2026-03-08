@echo off
setlocal

cd /d "%~dp0"

echo Starting Vite dev server...
start "GPT Game Dev Server" cmd /k "cd /d "%~dp0" && npm run dev"

echo Waiting for the server to boot...
timeout /t 4 /nobreak >nul

echo Opening browser at http://localhost:5173/
start "" "http://localhost:5173/"

endlocal
