@echo off
cls
echo ========================================
echo   Swiggy Price Finder
echo   Firewall Setup (One-Time Only)
echo ========================================
echo.
echo This will allow mobile access by opening
echo ports 5173 and 4000 in Windows Firewall.
echo.
echo You need to run this as Administrator.
echo.
pause
echo.
echo Setting up firewall rules...
echo.

REM Check if running as administrator
net session >nul 2>&1
if %errorLevel% neq 0 (
    echo ERROR: Please run this file as Administrator!
    echo.
    echo Right-click the file and select "Run as administrator"
    echo.
    pause
    exit /b 1
)

REM Add firewall rule for Vite dev server (port 5173)
netsh advfirewall firewall add rule name="Swiggy Price Finder - Frontend" dir=in action=allow protocol=TCP localport=5173
if %errorLevel% equ 0 (
    echo [SUCCESS] Frontend port 5173 allowed
) else (
    echo [INFO] Rule might already exist for port 5173
)

REM Add firewall rule for Express API server (port 4000)
netsh advfirewall firewall add rule name="Swiggy Price Finder - Backend" dir=in action=allow protocol=TCP localport=4000
if %errorLevel% equ 0 (
    echo [SUCCESS] Backend port 4000 allowed
) else (
    echo [INFO] Rule might already exist for port 4000
)

echo.
echo ========================================
echo   Setup Complete!
echo ========================================
echo.
echo Your mobile device can now connect.
echo.
echo Next step: Run start-with-mobile.bat
echo.
pause
