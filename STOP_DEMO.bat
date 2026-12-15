@echo off
rem Stops ONLY the Video Publisher demo (ports 3100 and 8100, processes inside this folder).
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\demo.ps1" stop
ping -n 4 127.0.0.1 >nul
