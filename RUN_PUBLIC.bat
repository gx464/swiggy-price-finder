@echo off
echo ============================================
echo   Swiggy Price Finder - Public Access
echo ============================================
echo.
echo Checking if cloudflared is installed...
where cloudflared >nul 2>&1
if %ERRORLEVEL% NEQ 0 (
    echo.
    echo cloudflared not found! Installing now...
    echo.
    powershell -Command "irm https://bin.equinox.io/c/VdrWdbjqyF/cloudflared-stable-windows-amd64.msi -OutFile cloudflared.msi; Start-Process msiexec.exe -ArgumentList '/i', 'cloudflared.msi', '/quiet' -Wait; Remove-Item cloudflared.msi"
    echo.
    echo Installation complete!
    timeout /t 3
)
echo.
echo Step 1: Starting the app on localhost:8080
echo.
start "Swiggy Server" cmd /k "cd /d %~dp0 && npm run build && npm start"
echo Waiting for server to start...
timeout /t 8
echo.
echo Step 2: Creating public tunnel (NO ACCOUNT NEEDED!)
echo.
echo Your public URL will appear below:
echo ============================================
cloudflared tunnel --url http://localhost:8080
