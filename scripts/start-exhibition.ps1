$ErrorActionPreference = 'Stop'
$project = Split-Path -Parent $PSScriptRoot
$python = Join-Path $project '.venv/Scripts/python.exe'
if (!(Test-Path -LiteralPath $python)) { throw 'Follow README local setup first.' }
Push-Location $project
try {
    if ($env:RENDER -eq 'true') { throw 'This launcher is for local exhibition only.' }
    $env:OLLAMA_HOST = '127.0.0.1:11434'
    $env:OLLAMA_MODELS = Join-Path $project 'instance/ollama/models'
    $ollamaExe = Join-Path $project 'instance/ollama/ollama.exe'
    if (Test-Path -LiteralPath $ollamaExe) {
        try { $null = Invoke-RestMethod 'http://127.0.0.1:11434/api/version' -TimeoutSec 2 }
        catch { Start-Process -FilePath $ollamaExe -ArgumentList 'serve' -WindowStyle Hidden }
    }
    & $python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --workers 1
} finally { Pop-Location }
