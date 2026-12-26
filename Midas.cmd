@echo off
cd /d "%~dp0"
echo Open http://127.0.0.1:3100/ratios/equity-gold
node.exe scripts/launch.mjs
if errorlevel 1 pause
