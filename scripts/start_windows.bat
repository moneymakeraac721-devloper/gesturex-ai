@echo off
setlocal
title GestureX AI - Launcher

echo ========================================================
echo   GESTUREX AI - Starting Local Engine ^& Web Interface
echo ========================================================

if not exist "backend\run.py" (
    echo [ERROR] Run this script from the GestureX AI project root.
    pause
    exit /b 1
)

if exist "backend\.venv\Scripts\python.exe" (
    set "PY=backend\.venv\Scripts\python.exe"
) else (
    set "PY=python"
)

echo Starting Python CV Engine (http://127.0.0.1:8000)...
start "GestureX AI Backend Engine" cmd /k "cd /d "%CD%\backend" && "%PY%" run.py"

timeout /t 2 /nobreak >nul

echo Starting React Frontend (http://127.0.0.1:5173)...
start "GestureX AI Frontend" cmd /k "cd /d "%CD%\frontend" && npm run dev"

echo.
echo ========================================================
echo   Backend Engine : http://127.0.0.1:8000
echo   API Docs       : http://127.0.0.1:8000/docs
echo   Web Dashboard  : http://127.0.0.1:5173
echo.
echo   Copy the LOCAL PAIRING CODE from the Backend terminal
echo   to pair your browser securely.
echo   Default automation state: DISARMED (Ctrl+Shift+X stops)
echo ========================================================
pause
