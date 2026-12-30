@echo off
cd /d "%~dp0"
start "" http://localhost:4567
node panel.js
