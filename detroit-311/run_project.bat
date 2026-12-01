@echo off
title Detroit 311 Dashboard - Setup and Run
cd /d "%~dp0"
echo ============================================================
echo   Detroit 311 Service Request Dashboard
echo ============================================================
echo.

rem --- find a real Python (skip the Microsoft Store "python" shortcut) ---
set "PY="
for /d %%D in ("%LOCALAPPDATA%\Python\pythoncore-3*") do if exist "%%D\python.exe" set "PY=%%D\python.exe"
if not defined PY for /d %%D in ("%LOCALAPPDATA%\Programs\Python\Python3*") do if exist "%%D\python.exe" set "PY=%%D\python.exe"
if not defined PY (where py >nul 2>nul && set "PY=py")
if not defined PY (echo Python was not found. Install it from python.org and try again. & pause & exit /b 1)
echo Using Python: %PY%
"%PY%" --version

if not exist ".venv\Scripts\python.exe" (
    echo.
    echo [1/4] Creating virtual environment...
    "%PY%" -m venv .venv || (pause & exit /b 1)
)
set VPY=.venv\Scripts\python.exe

echo.
echo [2/4] Installing packages (first run takes a few minutes)...
%VPY% -m pip install --upgrade pip -q
%VPY% -m pip install -r requirements.txt || (echo Package install failed. & pause & exit /b 1)

echo.
echo [3/4] Running tests...
%VPY% -m pytest -q

echo.
echo [4/4] Downloading real Detroit data and running the analysis pipeline...
if exist "data\raw\improve_detroit_issues.csv" (
    %VPY% run_pipeline.py --skip-download
) else (
    %VPY% run_pipeline.py
)
if errorlevel 1 (echo. & echo Pipeline failed - copy the error above and send it to Claude. & pause & exit /b 1)

echo.
echo ============================================================
echo   Done! Key findings:
echo ============================================================
type reports\findings.md
echo.
call start_dashboard.bat
