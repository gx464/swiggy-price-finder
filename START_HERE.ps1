#!/usr/bin/env pwsh

# Swiggy Price Finder - Quick Start Script
# Double-click to run

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "   Swiggy Price Finder - Quick Start" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# Get WiFi IP
$ip = (Get-NetIPAddress -AddressFamily IPv4 | Where-Object {
    $_.InterfaceAlias -like "*Wi-Fi*" -or $_.InterfaceAlias -like "*Wireless*"
} | Select-Object -First 1).IPAddress

if (-not $ip) {
    # Fallback to any non-loopback IP
    $ip = (Get-NetIPAddress -AddressFamily IPv4 | Where-Object {
        $_.IPAddress -notlike "127.*" -and $_.IPAddress -notlike "169.254.*"
    } | Select-Object -First 1).IPAddress
}

Write-Host "========================================" -ForegroundColor Green
Write-Host "   YOUR ACCESS URLS:" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Green
Write-Host ""
Write-Host "  Desktop: " -NoNewline; Write-Host "http://localhost:5173" -ForegroundColor Yellow
Write-Host "  Mobile:  " -NoNewline; Write-Host "http://$ip:5173" -ForegroundColor Yellow
Write-Host ""
Write-Host "========================================" -ForegroundColor Green
Write-Host "   Mobile Instructions:" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Green
Write-Host "  1. Connect phone to SAME WiFi"
Write-Host "  2. Open browser on phone"
Write-Host "  3. Enter: http://$ip:5173"
Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "Starting server..." -ForegroundColor Yellow
Write-Host ""

# Start the server
npm run dev
