@echo off
rem Double-click to start Adaptive Tutor. Keep this window open (minimized) while you study.
cd /d "%~dp0"
if not exist node_modules call npm.cmd install
rem Open the browser only once the app answers, so the first page is never blank.
start "" /min powershell -NoProfile -WindowStyle Hidden -Command "for ($i = 0; $i -lt 90; $i++) { try { Invoke-WebRequest -UseBasicParsing -TimeoutSec 3 http://localhost:5173/src/main.tsx | Out-Null; break } catch { Start-Sleep -Seconds 1 } }; Start-Sleep -Seconds 2; Start-Process http://localhost:5173"
call npm.cmd run dev
echo.
echo Adaptive Tutor has stopped. If you did not close it yourself, the lines above say why.
pause
