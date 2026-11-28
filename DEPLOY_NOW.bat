@echo off
cls
echo ========================================
echo   Quick Deploy to GitHub + Vercel
echo ========================================
echo.
echo GitHub Account: gx464
echo.
echo This will:
echo  1. Initialize Git
echo  2. Add all files
echo  3. Create initial commit
echo  4. Push to GitHub
echo.
pause
echo.

REM Initialize Git
echo [1/5] Initializing Git...
git init
if %errorLevel% neq 0 goto :error

REM Add all files
echo [2/5] Adding files...
git add .
if %errorLevel% neq 0 goto :error

REM Create commit
echo [3/5] Creating commit...
git commit -m "Initial commit - Swiggy Price Finder"
if %errorLevel% neq 0 goto :error

REM Set branch to main
echo [4/5] Setting branch to main...
git branch -M main
if %errorLevel% neq 0 goto :error

REM Add remote (you need to create the repo first)
echo [5/5] Setting up remote...
echo.
echo ========================================
echo   BEFORE CONTINUING:
echo ========================================
echo.
echo 1. Go to: https://github.com/new
echo 2. Repository name: swiggy-price-finder
echo 3. Make it PUBLIC
echo 4. DO NOT add README or .gitignore
echo 5. Click "Create repository"
echo.
echo After creating the repo, press any key...
pause >nul
echo.

REM Add remote and push
echo Connecting to GitHub...
git remote add origin https://github.com/gx464/swiggy-price-finder.git

echo.
echo Pushing to GitHub...
git push -u origin main

if %errorLevel% neq 0 (
    echo.
    echo ========================================
    echo   Authentication Needed!
    echo ========================================
    echo.
    echo You'll need to authenticate with GitHub.
    echo.
    echo Option 1: GitHub Desktop (Easiest)
    echo   - Download: https://desktop.github.com
    echo   - Sign in with gx464 account
    echo   - Then run this script again
    echo.
    echo Option 2: Personal Access Token
    echo   - Go to: https://github.com/settings/tokens
    echo   - Generate new token (classic)
    echo   - Give it 'repo' permission
    echo   - Copy the token
    echo   - Paste when prompted for password
    echo.
    pause
    goto :end
)

echo.
echo ========================================
echo   SUCCESS! Code pushed to GitHub!
echo ========================================
echo.
echo GitHub: https://github.com/gx464/swiggy-price-finder
echo.
echo NEXT: Deploy to Vercel
echo   1. Go to: https://vercel.com
echo   2. Sign in with GitHub (gx464 account)
echo   3. Click "New Project"
echo   4. Import: gx464/swiggy-price-finder
echo   5. Click "Deploy"
echo   6. Wait 2 minutes
echo   7. DONE! You get a live URL!
echo.
echo ========================================
pause
goto :end

:error
echo.
echo ERROR: Something went wrong!
echo Please check the error above.
pause
goto :end

:end
