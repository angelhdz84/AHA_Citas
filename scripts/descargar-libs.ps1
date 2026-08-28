$base = Resolve-Path "$PSScriptRoot\..\assets"
$cssDir = "$base\css"
$jsDir = "$base\js\libs"
$fontsDir = "$base\fonts"
@($cssDir, $jsDir, $fontsDir) | ForEach-Object { if (!(Test-Path $_)) { New-Item -ItemType Directory -Force -Path $_ | Out-Null } }

$libs = @(
  @{ Name = "tailwind.min.css"; Path = "$cssDir\tailwind.min.css"; Url = "https://cdn.jsdelivr.net/npm/tailwindcss@2.2.19/dist/tailwind.min.css" }
  @{ Name = "daisyui.min.css"; Path = "$cssDir\daisyui.min.css"; Url = "https://cdn.jsdelivr.net/npm/daisyui@3.9.4/dist/full.css" }
  @{ Name = "bootstrap-icons.css"; Path = "$cssDir\bootstrap-icons.css"; Url = "https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.css" }
  @{ Name = "animate.min.css"; Path = "$cssDir\animate.min.css"; Url = "https://cdnjs.cloudflare.com/ajax/libs/animate.css/4.1.1/animate.min.css" }
  @{ Name = "bootstrap-icons.woff2"; Path = "$fontsDir\bootstrap-icons.woff2"; Url = "https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/fonts/bootstrap-icons.woff2" }
  @{ Name = "alpine.js"; Path = "$jsDir\alpine.js"; Url = "https://cdn.jsdelivr.net/npm/alpinejs@3.14.1/dist/cdn.min.js" }
  @{ Name = "dexie.js"; Path = "$jsDir\dexie.js"; Url = "https://cdn.jsdelivr.net/npm/dexie@4.0.8/dist/dexie.min.js" }
  @{ Name = "crypto-js.js"; Path = "$jsDir\crypto-js.js"; Url = "https://cdnjs.cloudflare.com/ajax/libs/crypto-js/4.2.0/crypto-js.min.js" }
  @{ Name = "pako.js"; Path = "$jsDir\pako.js"; Url = "https://cdnjs.cloudflare.com/ajax/libs/pako/2.1.0/pako.min.js" }
  @{ Name = "chart.js"; Path = "$jsDir\chart.js"; Url = "https://cdn.jsdelivr.net/npm/chart.js@4.4.7/dist/chart.umd.min.js" }
  @{ Name = "flexsearch.js"; Path = "$jsDir\flexsearch.js"; Url = "https://cdn.jsdelivr.net/npm/flexsearch/dist/flexsearch.min.js" }
  @{ Name = "pdf.min.js"; Path = "$jsDir\pdf.min.js"; Url = "https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/legacy/build/pdf.min.js" }
  @{ Name = "pdf.worker.min.js"; Path = "$jsDir\pdf.worker.min.js"; Url = "https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/legacy/build/pdf.worker.min.js" }
)

$ok = 0; $fail = 0
foreach ($lib in $libs) {
  try {
    Write-Host "  [$($ok+$fail+1)/$($libs.Count)] $($lib.Name)..." -NoNewline
    Invoke-WebRequest -Uri $lib.Url -OutFile $lib.Path -UseBasicParsing -ErrorAction Stop
    Write-Host " OK" -ForegroundColor Green
    $ok++
  } catch {
    Write-Host " FAIL" -ForegroundColor Red
    Write-Host "    $_" -ForegroundColor DarkRed
    $fail++
  }
}
# ONNX Runtime Web (para embeddings IA Jutia)
# Build WASM-only (ort.wasm.min.js) que resuelve el WASM relativo a su URL.
Write-Host "Descargando onnxruntime-web..." -ForegroundColor Yellow
Invoke-WebRequest -Uri "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.21.1/dist/ort.wasm.min.js" -OutFile "$jsDir\ort.min.js" -UseBasicParsing
Invoke-WebRequest -Uri "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.21.1/dist/ort-wasm-simd-threaded.mjs" -OutFile "$jsDir\ort-wasm-simd-threaded.mjs" -UseBasicParsing
Invoke-WebRequest -Uri "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.21.1/dist/ort-wasm-simd-threaded.wasm" -OutFile "$jsDir\ort-wasm-simd-threaded.wasm" -UseBasicParsing
Write-Host "  onnxruntime-web OK" -ForegroundColor Green

# Modelos ONNX + tokenizer de embeddings (IA Jutia Full) — NO se commitean al repo.
# Se descargan aquí para reproducir los assets en cualquier entorno (sin git).
# Fuente: Xenova/paraphrase-multilingual-MiniLM-L12-v2 (HuggingFace).
$modelDir = "$base\models"
if (!(Test-Path $modelDir)) { New-Item -ItemType Directory -Force -Path $modelDir | Out-Null }
$models = @(
  @{ Name = "minilm-l12-v2-int8.onnx";       Out = "$modelDir\minilm-l12-v2-int8.onnx";       Url = "https://huggingface.co/Xenova/paraphrase-multilingual-MiniLM-L12-v2/resolve/main/onnx/model_quantized.onnx" }
  @{ Name = "minilm-l12-v2-tokenizer.json";  Out = "$modelDir\minilm-l12-v2-tokenizer.json";  Url = "https://huggingface.co/Xenova/paraphrase-multilingual-MiniLM-L12-v2/resolve/main/tokenizer.json" }
)
Write-Host "Descargando modelos de embeddings (miniML-L12-v2)..." -ForegroundColor Yellow
foreach ($m in $models) {
  try {
    Write-Host "  [$($m.Name)]..." -NoNewline
    # curl.exe con resume (robusto en descargas grandes ~113 MB); retry con -C -
    & curl.exe -L -C - --fail --silent --show-error -o $m.Out $m.Url
    if ($LASTEXITCODE -ne 0) { throw "curl falló (exit $LASTEXITCODE)" }
    $mb = [math]::Round((Get-Item $m.Out).Length / 1MB, 1)
    Write-Host " OK ($mb MB)" -ForegroundColor Green
  } catch {
    Write-Host " FAIL" -ForegroundColor Red
    Write-Host "    $_" -ForegroundColor DarkRed
    $fail++
  }
}
Write-Host "  modelos OK" -ForegroundColor Green

Write-Host ""; Write-Host "  Librerias descargadas: $ok/$($libs.Count)" -ForegroundColor $(if ($fail -eq 0) { "Green" } else { "Yellow" })
if ($fail -gt 0) { Write-Host "  Fallos: $fail" -ForegroundColor Red }
Write-Host ""; Write-Host "Presiona una tecla para salir..." -NoNewline; $null = $Host.UI.RawUI.ReadKey("NoEcho,IncludeKeyDown")