@echo off
chcp 65001 >nul
cd /d "%~dp0"

echo 음플릭스 칼림바 연습실 로컬 서버를 시작합니다...
echo 브라우저가 열리지 않으면 http://localhost:8780 으로 접속하세요.
echo 종료하려면 이 창에서 Ctrl+C 를 누르거나 창을 닫으세요.
echo.

start "" cmd /c "timeout /t 1 /nobreak >nul & start http://localhost:8780"

where python >nul 2>nul
if %errorlevel% equ 0 (
  python -m http.server 8780
) else (
  py -3 -m http.server 8780
)
