@echo off
title Detroit 311 - Refresh data
cd /d "%~dp0"
echo Re-running the analysis pipeline (uses the data already downloaded)...
.venv\Scripts\python.exe run_pipeline.py --skip-download || (pause & exit /b 1)
echo.
type reports\findings.md
echo.
call start_dashboard.bat
