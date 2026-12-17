@echo off
setlocal
cd /d "%~dp0"

echo ==================================================
echo   SentiScope - Starting Full-Stack Server
echo ==================================================
echo.

where node >nul 2>nul
if errorlevel 1 (
    echo [ERROR] Node.js is not installed or not in PATH.
    echo Please install Node.js 18+ from https://nodejs.org/ and try again.
    pause
    exit /b 1
)

if not exist "node_modules" (
    echo [1/3] Installing root dependencies...
    call npm install
    if errorlevel 1 (
        echo [ERROR] Failed to install root dependencies.
        pause
        exit /b 1
    )
)

if not exist "frontend\node_modules" (
    echo [2/3] Installing frontend dependencies...
    call npm --prefix frontend install
    if errorlevel 1 (
        echo [ERROR] Failed to install frontend dependencies.
        pause
        exit /b 1
    )
)

echo [3/3] Starting Netlify Dev server on http://localhost:8888 ...
echo Press Ctrl+C in this window to stop the server.
echo.

start "" cmd /c "timeout /t 5 /nobreak >nul && start http://localhost:8888"
call npm run dev

pause
