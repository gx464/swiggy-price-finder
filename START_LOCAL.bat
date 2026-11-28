@echo off
title Swiggy Price Finder - Local Network Access
cls
echo ==========================================
echo   Swiggy Price Finder
echo   Local Network Access
echo ==========================================
echo.

REM Get laptop IP address
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /c:"IPv4 Address"') do (
    set IP=%%a
    goto :found
)
:found
set IP=%IP:~1%

echo Starting server...
echo.
echo ==========================================
echo   Access from your phone:
echo   http://%IP%:8080
echo ==========================================
echo.
echo Make sure your phone is on the SAME WiFi!
echo.
echo Press Ctrl+C to stop the server.
echo.

npm start
