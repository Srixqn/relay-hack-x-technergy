@echo off
rem Starts Video Publisher in MOCK mode: YouTube is simulated, nothing is uploaded,
rem no Google credentials are needed. Good for rehearsals.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\demo.ps1" start -Mock
if errorlevel 1 pause
