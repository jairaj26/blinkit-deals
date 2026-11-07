@echo off
title Blinkit Deal Sniper - Install Task

:: Auto-elevate to Administrator so Register-ScheduledTask succeeds
net session >nul 2>&1
if %errorLevel% neq 0 (
    powershell -Command "Start-Process '%~f0' -Verb RunAs"
    exit /b
)

cd /d "%~dp0"
echo ========================================================
echo   ⚡ Registering Blinkit Deal Sniper in Windows Task Scheduler...
echo ========================================================
echo.
python blinkit_telegram_sniper.py --install-task
echo.
pause
