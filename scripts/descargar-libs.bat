@echo off
chcp 65001 >nul
title ⚡ Descargando Librerías - AHA Citas
cls
echo ====================================================
echo  ⚡ AHA CITAS - DESCARGA DE LIBRERÍAS
echo ====================================================
echo  Base: DaisyUI + Bootstrap Icons + Alpine + Dexie + CryptoJS + Pako + ApexCharts + FlexSearch
echo ====================================================
if not exist "..\assets\css" mkdir "..\assets\css"
if not exist "..\assets\js\libs" mkdir "..\assets\js\libs"
if not exist "..\assets\fonts" mkdir "..\assets\fonts"

set "CURL=curl -f -L --retry 3 --retry-delay 2 -# -o"

echo --- Base: CSS y Fuentes ---
%CURL% "..\assets\css\tailwind.min.css" "https://cdn.jsdelivr.net/npm/tailwindcss@2.2.19/dist/tailwind.min.css"
%CURL% "..\assets\css\daisyui.min.css" "https://cdn.jsdelivr.net/npm/daisyui@3.9.4/dist/full.css"
%CURL% "..\assets\css\bootstrap-icons.css" "https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.css"
%CURL% "..\assets\css\animate.min.css" "https://cdnjs.cloudflare.com/ajax/libs/animate.css/4.1.1/animate.min.css"
%CURL% "..\assets\fonts\bootstrap-icons.woff2" "https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/fonts/bootstrap-icons.woff2"

echo --- Base: JavaScript ---
%CURL% "..\assets\js\libs\alpine.js" "https://cdn.jsdelivr.net/npm/alpinejs@3.14.1/dist/cdn.min.js"
%CURL% "..\assets\js\libs\dexie.js" "https://unpkg.com/dexie@4.0.8/dist/dexie.min.js"
%CURL% "..\assets\js\libs\crypto-js.js" "https://cdnjs.cloudflare.com/ajax/libs/crypto-js/4.2.0/crypto-js.min.js"
%CURL% "..\assets\js\libs\pako.js" "https://cdnjs.cloudflare.com/ajax/libs/pako/2.1.0/pako.min.js"
%CURL% "..\assets\js\libs\apexcharts.js" "https://cdn.jsdelivr.net/npm/apexcharts@3.49.1/dist/apexcharts.min.js"

echo --- IA Jutia Lite ---
%CURL% "..\assets\js\libs\flexsearch.js" "https://cdn.jsdelivr.net/npm/flexsearch/dist/flexsearch.min.js"

echo.
echo ✅ Descarga finalizada. Presiona una tecla para salir.
pause >nul
