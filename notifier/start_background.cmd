@echo off
setlocal
set "SCRIPT_DIR=%~dp0"
set "VENV_PYTHONW=%SCRIPT_DIR%.venv\Scripts\pythonw.exe"
set "PID_FILE=%SCRIPT_DIR%data\notifier.pid"

if not exist "%VENV_PYTHONW%" (
    echo [techniwhen] Virtual environment not found at "%VENV_PYTHONW%".
    echo Run: python -m venv notifier\.venv ^&^& notifier\.venv\Scripts\pip install -r notifier\requirements.txt
    exit /b 1
)

if exist "%PID_FILE%" (
    set /p EXISTING_PID=<"%PID_FILE%"
    if defined EXISTING_PID (
        tasklist /FI "PID eq %EXISTING_PID%" 2>nul | find /I "%EXISTING_PID%" >nul
        if not errorlevel 1 (
            echo [techniwhen] Background notifier is already running (PID %EXISTING_PID%).
            exit /b 0
        )
    )
)

start "" /B "%VENV_PYTHONW%" "%SCRIPT_DIR%run_background.pyw"
echo [techniwhen] Background notifier started silently on http://127.0.0.1:8788
exit /b 0
