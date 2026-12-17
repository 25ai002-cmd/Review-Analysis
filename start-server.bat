@echo off
setlocal
cd /d "%~dp0"

set NETLIFY_CLI_DISABLE_UPDATE_CHECK=1

echo Starting SentiScope on http://localhost:8888 ...

where node >nul 2>nul
if errorlevel 1 (
    echo [ERROR] Node.js is not installed or not in PATH.
    pause
    exit /b 1
)

if not exist "node_modules" (
    echo Installing root dependencies...
    call npm install --no-audit --no-fund
    if errorlevel 1 exit /b 1
)

if not exist "frontend\node_modules" (
    echo Installing frontend dependencies...
    call npm --prefix frontend install --no-audit --no-fund
    if errorlevel 1 exit /b 1
)

echo Opening http://localhost:8888 once server is ready...
start "" powershell -NoProfile -Command "for ($i=0; $i -lt 45; $i++) { try { $r = Invoke-WebRequest -Uri 'http://127.0.0.1:8888' -UseBasicParsing -TimeoutSec 1; if ($r.StatusCode -eq 200) { Start-Process 'http://localhost:8888'; break } } catch {}; Start-Sleep -Milliseconds 500 }"

call npx netlify dev --offline
pause
