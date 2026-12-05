@echo off
title Publish photos
cd /d "%~dp0"
where node >nul 2>nul || (echo Node.js is not installed. Get it from https://nodejs.org & pause & exit /b 1)
if not exist node_modules\sharp (echo First time setup, please wait... & call npm install --no-fund --no-audit)
node scripts\publish-photos.mjs
echo.
pause
