@echo off
cd /d "%~dp0"
py -3.14 --version >nul 2>&1
if errorlevel 1 (
  echo Install 64-bit Python 3.14 with the Windows Python launcher, then run setup again.
  exit /b 1
)
if not exist ".venv\Scripts\python.exe" py -3.14 -m venv .venv
if not exist ".venv\Scripts\python.exe" exit /b 1
".venv\Scripts\python.exe" -m pip install --requirement requirements.txt
if errorlevel 1 exit /b 1
".venv\Scripts\python.exe" -m scripts.prepare_workspace
if errorlevel 1 exit /b 1
echo Setup complete. Open Start-AgentPermit.cmd to launch the local workspace.
