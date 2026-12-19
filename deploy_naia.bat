@echo off
chcp 65001 >nul
setlocal enabledelayedexpansion

title NAIA 공식 홈페이지 원클릭 GitHub 자동 업로드 (deploy_naia)

echo ============================================================
echo   NAIA 공식 홈페이지 (naia-official-web) 원클릭 자동 업로드
echo ============================================================
echo.

:: 1. Git 설치 확인
where git >nul 2>nul
if errorlevel 1 (
    echo [안내] Git 프로그램이 아직 설치되어 있지 않습니다.
    echo 아래 주소에서 Git for Windows를 1회 설치한 뒤 다시 실행해주세요.
    echo https://git-scm.com/download/win
    echo.
    pause
    exit /b 1
)

:: 2. 현재 폴더가 Git 저장소인지 확인
cd /d "%~dp0"
if not exist ".git" (
    echo [안내] 이 파일(deploy_naia.bat)을 naia-official-web 저장소 폴더 안에 넣어주세요.
    echo 현재 위치: %cd%
    echo.
    pause
    exit /b 1
)

:: 3. 변경된 파일 확인
echo [1/4] 변경된 파일을 확인하는 중...
git status -s
for /f %%i in ('git status --porcelain') do set HAS_CHANGES=1
if not defined HAS_CHANGES (
    echo.
    echo [완료] 새로 바뀐 파일이 없습니다. 이미 최신 상태입니다!
    echo.
    pause
    exit /b 0
)

echo.
:: 4. 커밋 메시지 입력 (그냥 엔터 누르면 날짜·시간으로 자동 입력)
for /f "tokens=1-3 delims=-/ " %%a in ("%date%") do set TODAY=%%a-%%b-%%c
set DEFAULT_MSG=NAIA official web update (%TODAY%)
set /p COMMIT_MSG=업데이트 메모를 입력하고 엔터를 누르세요 (그냥 엔터 = %DEFAULT_MSG%): 
if "!COMMIT_MSG!"=="" set COMMIT_MSG=%DEFAULT_MSG%

:: 5. 최신본 동기화 → 스테이징 → 커밋 → 푸시
echo.
echo [2/4] GitHub 최신 상태를 확인하는 중...
git pull origin main --rebase
if errorlevel 1 (
    echo.
    echo [주의] GitHub 최신 파일과 충돌이 발생했거나 로그인이 필요합니다.
    echo 다시 시도하시거나 GitHub Desktop을 확인해주세요.
    echo.
    pause
    exit /b 1
)

echo [3/4] 변경된 모든 파일을 묶는 중 (commit)...
git add -A
git commit -m "!COMMIT_MSG!"
if errorlevel 1 (
    echo.
    echo [오류] 커밋에 실패했습니다. 위 메시지를 확인해주세요.
    echo.
    pause
    exit /b 1
)

echo [4/4] GitHub에 업로드하는 중 (push)...
git push origin main
if errorlevel 1 (
    echo.
    echo [오류] 업로드(Push)에 실패했습니다.
    echo 처음 실행 시 뜨는 브라우저 창에서 GitHub 로그인을 완료한 뒤 다시 실행해주세요.
    echo.
    pause
    exit /b 1
)

echo.
echo ============================================================
echo   [성공] 모든 수정 파일이 GitHub에 자동으로 반영되었습니다!
echo   저장소: https://github.com/koohwankoh/naia-official-web
echo ============================================================
echo.
pause
