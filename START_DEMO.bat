@echo off
rem Starts the Video Publisher demo (page on port 3100, server on port 8100) and opens the browser.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\demo.ps1" start
if errorlevel 1 pause
