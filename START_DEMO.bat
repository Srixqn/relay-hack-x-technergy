@echo off
rem Starts Video Publisher in LIVE mode (real YouTube) and opens the browser.
rem Installs everything it needs on the first run.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\demo.ps1" start
if errorlevel 1 pause
