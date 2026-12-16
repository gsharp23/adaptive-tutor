@echo off
rem Double-click to start Adaptive Tutor. Keep this window open (minimized) while you study.
cd /d "%~dp0"
if not exist node_modules call npm.cmd install
start "" /min cmd /c "timeout /t 5 /nobreak >nul & start http://localhost:5173"
call npm.cmd run dev
