@echo off
cd /d "%~dp0"
node build\listen.mjs --open
if errorlevel 1 pause
