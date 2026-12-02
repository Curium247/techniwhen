@echo off
setlocal
set "SCRIPT_DIR=%~dp0"
set "PID_FILE=%SCRIPT_DIR%data\notifier.pid"

if exist "%PID_FILE%" (
    set /p TARGET_PID=<"%PID_FILE%"
    if defined TARGET_PID (
        taskkill /PID %TARGET_PID% /F >nul 2>&1
        if not errorlevel 1 (
            echo [techniwhen] Stopped background notifier (PID %TARGET_PID%).
        ) else (
            echo [techniwhen] Process %TARGET_PID% was not running.
        )
    )
    del /F /Q "%PID_FILE%" >nul 2>&1
    exit /b 0
)

echo [techniwhen] No notifier.pid file found. Checking for running pythonw notifier process...
powershell -NoProfile -NonInteractive -Command "Get-CimInstance Win32_Process -Filter \"Name='pythonw.exe'\" | Where-Object { $_.CommandLine -like '*run_background.pyw*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }"
echo [techniwhen] Done.
exit /b 0
