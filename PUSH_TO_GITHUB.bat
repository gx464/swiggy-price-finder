@echo off
cls
echo ========================================
echo   Push to GitHub (gx464 account)
echo ========================================
echo.
echo Git detected you're logged in as: ag863k
echo But we need to push to: gx464
echo.
echo ========================================
echo   SOLUTION: Use GitHub Desktop (Easiest!)
echo ========================================
echo.
echo 1. Download GitHub Desktop: https://desktop.github.com
echo 2. Install and sign in with gx464 account
echo 3. In GitHub Desktop:
echo    - File → Add Local Repository
echo    - Browse to this folder
echo    - Click "Publish repository"
echo    - Uncheck "Keep this code private"
echo    - Click "Publish repository"
echo.
echo DONE! Your code will be on GitHub!
echo.
echo ========================================
echo   Alternative: Use Personal Access Token
echo ========================================
echo.
echo 1. Go to: https://github.com/settings/tokens
echo 2. Sign in as gx464
echo 3. Click "Generate new token (classic)"
echo 4. Give it a name: "Swiggy Deploy"
echo 5. Check "repo" permission
echo 6. Click "Generate token"
echo 7. COPY the token (you won't see it again!)
echo 8. Run this command:
echo.
echo    git push https://YOUR-TOKEN@github.com/gx464/swiggy-price-finder.git main
echo.
echo Replace YOUR-TOKEN with the token you copied
echo.
echo ========================================
pause
