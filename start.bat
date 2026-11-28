@echo off
title Swiggy Price Finder - Public Access
echo ==========================================
echo   Starting Swiggy Price Finder
echo ==========================================
echo.

REM Start server in background
start /MIN "Swiggy Server" cmd /c "cd /d %~dp0 && npm start"

echo Waiting for server to start...
timeout /t 10 /nobreak >nul

echo.
echo ==========================================
echo   Creating Public Tunnel
echo ==========================================
echo.
echo Your public URL will appear below:
echo Copy it and use on ANY device!
echo.

REM Start ngrok tunnel
ngrok http 8080
