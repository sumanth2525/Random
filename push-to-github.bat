@echo off
echo ========================================
echo  Push to GitHub - CSV Dashboard
echo ========================================
echo.
echo IMPORTANT: First create a repository on GitHub at https://github.com/new
echo.
set /p REPO_URL="Enter your GitHub repository URL (e.g., https://github.com/username/repo.git): "

if "%REPO_URL%"=="" (
    echo Error: Repository URL is required!
    pause
    exit /b 1
)

echo.
echo Adding remote origin...
git remote add origin %REPO_URL% 2>nul
if errorlevel 1 (
    echo Remote already exists. Updating...
    git remote set-url origin %REPO_URL%
)

echo.
echo Renaming branch to main...
git branch -M main

echo.
echo Pushing to GitHub...
git push -u origin main

if errorlevel 1 (
    echo.
    echo ========================================
    echo  Push failed!
    echo ========================================
    echo.
    echo Possible reasons:
    echo 1. Authentication failed - use Personal Access Token
    echo 2. Repository doesn't exist - create it first at https://github.com/new
    echo 3. Network issues
    echo.
    echo For authentication help, see GITHUB_PUSH.md
) else (
    echo.
    echo ========================================
    echo  Success! Code pushed to GitHub
    echo ========================================
    echo.
    echo Visit your repository: %REPO_URL%
)

echo.
pause
