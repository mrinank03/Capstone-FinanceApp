@echo off
echo ============================================
echo    FinCraft - Starting Development Server
echo ============================================
echo.
echo Starting all services...
echo.

cd /d "%~dp0"
call npm run dev

echo.
echo ============================================
echo      FinCraft is now running!
echo ============================================
echo.
echo Open in your browser:
echo.
echo   Main App:     http://localhost:5173
echo   API Health:   http://localhost:3001/health
echo.
echo Press Ctrl+C to stop the server
echo ============================================
pause
