@echo off
rem Stops ONLY this copy of Video Publisher (live or mock). Other programs are never touched.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\demo.ps1" stop
ping -n 4 127.0.0.1 >nul
