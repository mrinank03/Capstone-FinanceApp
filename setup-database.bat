@echo off
echo ========================================
echo FinCraft Database Setup
echo ========================================
echo.

echo [1/5] Building shared package first...
cd packages\shared
call npm run build
if %ERRORLEVEL% NEQ 0 (
    echo ERROR: Failed to build shared package
    exit /b 1
)
cd ..\..
echo.

echo [2/5] Installing database dependencies...
cd packages\database
call npm install
if %ERRORLEVEL% NEQ 0 (
    echo ERROR: Failed to install dependencies
    exit /b 1
)
echo.

echo [3/5] Generating Prisma Client...
call npx prisma generate
if %ERRORLEVEL% NEQ 0 (
    echo ERROR: Failed to generate Prisma client
    exit /b 1
)
echo.

echo [4/5] Pushing schema to database...
set "DATABASE_URL=mongodb://localhost:27017/fincraft?replicaSet=rs0"
call npx prisma db push --skip-generate
if %ERRORLEVEL% NEQ 0 (
    echo ERROR: Failed to push database schema
    exit /b 1
)
echo.

echo [5/5] Seeding database with assets...
call npm run seed
if %ERRORLEVEL% NEQ 0 (
    echo ERROR: Failed to seed database
    exit /b 1
)
echo.

cd ..\..
echo ========================================
echo SUCCESS! Database is ready!
echo ========================================
echo.
echo You can now start the application with: npm run dev
echo.
pause
