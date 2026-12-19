@echo off
setlocal enabledelayedexpansion
title NAIA Official Web Auto Deploy

echo ============================================================
echo   NAIA Official Web (naia-official-web) Auto Upload
echo ============================================================
echo.

where git >nul 2>nul
if errorlevel 1 (
    echo [INFO] Git is not installed.
    echo Run: winget install --id Git.Git -e --source winget
    pause
    exit /b 1
)

cd /d "%~dp0"
if not exist ".git" (
    echo [INFO] Put deploy_naia.bat inside naia-official-web folder.
    echo Current folder: %cd%
    pause
    exit /b 1
)

echo [1/4] Checking changed files...
git status -s
for /f %%i in ('git status --porcelain') do set HAS_CHANGES=1
if not defined HAS_CHANGES (
    echo.
    echo [DONE] No changed files. Already up to date!
    pause
    exit /b 0
)

echo.
set /p COMMIT_MSG=Commit message (Press Enter for auto): 
if "!COMMIT_MSG!"=="" set COMMIT_MSG=NAIA official web update

echo.
echo [2/4] Pulling latest from GitHub...
git pull origin main --rebase
if errorlevel 1 (
    echo [ERROR] Pull failed. Check login or conflict.
    pause
    exit /b 1
)

echo [3/4] Committing changes...
git add -A
git commit -m "!COMMIT_MSG!"
if errorlevel 1 (
    echo [ERROR] Commit failed. Check git user.name / user.email.
    pause
    exit /b 1
)

echo [4/4] Pushing to GitHub...
git push origin main
if errorlevel 1 (
    echo [ERROR] Push failed. Please complete GitHub sign-in.
    pause
    exit /b 1
)

echo.
echo ============================================================
echo   [SUCCESS] All changes pushed to GitHub!
echo   Repo: https://github.com/koohwankoh/naia-official-web
echo ============================================================
echo.
pause
