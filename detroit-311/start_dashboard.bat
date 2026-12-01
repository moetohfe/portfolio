@echo off
title Detroit 311 Dashboard
cd /d "%~dp0"
rem Stop any dashboard already running on port 8501 so new settings take effect
for /f "tokens=5" %%p in ('netstat -ano ^| findstr ":8501" ^| findstr "LISTENING"') do taskkill /F /PID %%p >nul 2>&1
echo Starting the Detroit 311 dashboard...
start "" cmd /c "timeout /t 7 >nul & start http://localhost:8501 & start http://localhost:8501/app/static/detroit_311_report.html"
.venv\Scripts\python.exe -m streamlit run app.py --server.headless true
pause
