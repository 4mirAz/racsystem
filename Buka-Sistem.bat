@echo off
setlocal
title Sistem Tempahan RAC - Pratonton UI
cd /d "%~dp0"

echo ============================================
echo   Sistem Tempahan Sumber RAC - Pratonton UI
echo ============================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo [RALAT] Node.js tidak dijumpai. Pasang Node.js 20 atau lebih baharu dari https://nodejs.org
  pause
  exit /b 1
)

if not exist "node_modules\" (
  echo Memasang pakej kali pertama. Ini mungkin ambil beberapa minit...
  call npm install
  if errorlevel 1 (
    echo [RALAT] npm install gagal.
    pause
    exit /b 1
  )
)

echo Memulakan pelayan di http://localhost:3000 ...
echo Pelayar akan dibuka sendiri. Tutup tetingkap ini untuk hentikan sistem.
echo.
start "" /min powershell -NoProfile -Command "for($i=0;$i -lt 90;$i++){try{Invoke-WebRequest http://localhost:3000/login -UseBasicParsing -TimeoutSec 60 | Out-Null; break}catch{Start-Sleep 2}}; Start-Process http://localhost:3000/login"
call npm run dev -- -p 3000

pause
