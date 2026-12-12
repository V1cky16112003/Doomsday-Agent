@echo off
rem Keeps the District booking runner alive; started at logon by the "DoomsdayAgent" scheduled task.
cd /d "%~dp0"
:loop
node local_run.js >> run.log 2>&1
if exist booked.flag exit /b
"%SystemRoot%\System32\timeout.exe" /t 60 /nobreak >nul
goto loop
