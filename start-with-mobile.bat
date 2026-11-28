@echo off
cls
echo ========================================
echo   Swiggy Price Finder - Mobile Access
echo ========================================
echo.

echo Finding your IP address...
echo.

REM Get WiFi IP address
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /C:"IPv4 Address" ^| findstr /V "169.254"') do (
    set IP=%%a
)

REM Remove leading spaces
set IP=%IP: =%

echo ========================================
echo   YOUR MOBILE URLS:
echo ========================================
echo.
echo   Desktop: http://localhost:5173
echo   Mobile:  http://%IP%:5173
echo.
echo ========================================
echo   Instructions:
echo ========================================
echo   1. Connect your phone to SAME WiFi
echo   2. Open browser on phone
echo   3. Enter: http://%IP%:5173
echo.
echo ========================================
echo.
echo Starting server...
echo.

npm run dev
