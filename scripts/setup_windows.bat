@echo off
setlocal enabledelayedexpansion
title GestureX AI - Windows Setup

echo ========================================================
echo   GESTUREX AI - Environment Setup (Windows)
echo ========================================================

:: Check Python
where python >nul 2>nul
if %errorlevel% neq 0 (
    echo [ERROR] Python is not installed or not in PATH.
    echo Install Python 3.11, 3.12, or 3.13 from https://www.python.org/
    pause
    exit /b 1
)
for /f "tokens=*" %%v in ('python --version') do echo [OK] %%v

:: Check Node.js
where node >nul 2>nul
if %errorlevel% neq 0 (
    echo [ERROR] Node.js is not installed or not in PATH.
    echo Install Node.js LTS from https://nodejs.org/
    pause
    exit /b 1
)
for /f "tokens=*" %%v in ('node --version') do echo [OK] Node.js %%v

:: Setup backend dependencies
echo.
echo [1/4] Setting up Python virtual environment...
if not exist "backend\.venv" (
    python -m venv backend\.venv
    if %errorlevel% neq 0 (
        echo [WARN] Failed to create venv; continuing with system Python.
    )
)

if exist "backend\.venv\Scripts\python.exe" (
    set "PY=backend\.venv\Scripts\python.exe"
) else (
    set "PY=python"
)

echo [2/4] Installing backend dependencies...
"%PY%" -m pip install --upgrade pip
"%PY%" -m pip install -r backend\requirements.txt
if %errorlevel% neq 0 (
    echo [ERROR] Backend dependency installation failed.
    pause
    exit /b 1
)

echo [3/4] Checking MediaPipe Hand Landmarker model...
if not exist "backend\models\hand_landmarker.task" (
    echo Downloading hand_landmarker.task...
    powershell -Command "Invoke-WebRequest -Uri 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/latest/hand_landmarker.task' -OutFile 'backend\models\hand_landmarker.task'"
) else (
    echo [OK] hand_landmarker.task already present.
)

echo [4/4] Installing frontend dependencies...
pushd frontend
call npm install
if %errorlevel% neq 0 (
    popd
    echo [ERROR] Frontend npm install failed.
    pause
    exit /b 1
)
popd

if not exist ".env" (
    copy .env.example .env >nul
    echo [OK] Created .env from .env.example
)

echo.
echo ========================================================
echo   Setup Complete! Run scripts\start_windows.bat to start.
echo ========================================================
pause
