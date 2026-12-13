param([switch]$NoBrowser)
$ErrorActionPreference = 'Stop'
$project = Split-Path -Parent $PSScriptRoot
$base = 'http://127.0.0.1:8000'
function Get-ExhibitionHealth {
    try { Invoke-RestMethod "$base/api/health" -TimeoutSec 2 -MaximumRedirection 0 } catch { $null }
}
function Test-LocalPort {
    $client = New-Object Net.Sockets.TcpClient
    try { $client.Connect('127.0.0.1', 8000); return $true } catch { return $false } finally { $client.Dispose() }
}
Push-Location -LiteralPath $project
try {
    $railwayMarkers = 'RAILWAY_SERVICE_ID','RAILWAY_DEPLOYMENT_ID','RAILWAY_PROJECT_ID','RAILWAY_PUBLIC_DOMAIN','RAILWAY_ENVIRONMENT_ID'
    if ($env:RENDER -eq 'true' -or ($railwayMarkers | Where-Object { Test-Path "Env:$_" })) { throw 'Use this launcher on the local exhibition laptop.' }
    foreach ($file in @('app/main.py','web/public/build/console.js','deploy/agentpermit-guard.zip')) {
        if (!(Test-Path -LiteralPath $file)) { throw "Missing $file. Follow the repository setup and frontend build instructions." }
    }
    $python = @($env:AGENTPERMIT_PYTHON, (Join-Path $project 'instance/deployment-release-env/Scripts/python.exe'), (Join-Path $project '.venv/Scripts/python.exe')) |
        Where-Object { $_ -and (Test-Path -LiteralPath $_) } | Select-Object -First 1
    if (!$python) { throw 'Set up the Python environment using README first.' }
    & $python -c "import fastapi, uvicorn; from scripts.public_release import verify_exhibition; verify_exhibition()"
    if ($LASTEXITCODE) { throw 'The Python runtime or frozen model verification failed.' }
    $env:AGENTPERMIT_ARTIFACT_DIR = Join-Path $project 'artifacts'
    if (!$env:AGENTPERMIT_DB_PATH) { $env:AGENTPERMIT_DB_PATH = Join-Path $project 'instance/exhibition.sqlite' }
    $health = Get-ExhibitionHealth
    if ((Test-LocalPort) -and ($health.guard_protocol -ne 3 -or !$health.model_ready -or $health.mode -ne 'fictional localhost sandbox')) {
        throw 'Port 8000 is occupied by an incompatible service. Close it yourself and retry.'
    }
    $env:OLLAMA_HOST = '127.0.0.1:11434'
    $ollamaExe = Join-Path $project 'instance/ollama/ollama.exe'
    try { $tags = Invoke-RestMethod 'http://127.0.0.1:11434/api/tags' -TimeoutSec 2 }
    catch {
        if (Test-Path -LiteralPath $ollamaExe) {
            $env:OLLAMA_MODELS = Join-Path $project 'instance/ollama/models'
            Start-Process -FilePath $ollamaExe -ArgumentList 'serve' -WindowStyle Hidden
            for ($attempt = 0; $attempt -lt 8; $attempt++) {
                Start-Sleep -Milliseconds 600
                try { $tags = Invoke-RestMethod 'http://127.0.0.1:11434/api/tags' -TimeoutSec 2; break } catch { $tags = $null }
            }
        }
    }
    $modelName = if ($env:OLLAMA_MODEL) { $env:OLLAMA_MODEL } else { 'functiongemma:270m' }
    if ($tags.models.name -contains $modelName) { Write-Host "Installed local Ollama model: $modelName. Arena checks inference when requested." }
    else { Write-Host 'Local planner unavailable. Archived Arena evidence and the labeled simulation remain available.' }
    if (!$health) {
        $service = Start-Process -FilePath $python -ArgumentList '-m uvicorn app.main:app --host 127.0.0.1 --port 8000 --workers 1 --no-access-log' -WorkingDirectory $project -WindowStyle Hidden -PassThru
        for ($attempt = 0; $attempt -lt 30 -and !$service.HasExited; $attempt++) {
            $health = Get-ExhibitionHealth
            if ($health.guard_protocol -eq 3 -and $health.model_ready) { break }
            Start-Sleep -Milliseconds 500
        }
        if ($service.HasExited -or $health.guard_protocol -ne 3 -or !$health.model_ready) {
            if (!$service.HasExited) { $service.Kill() }
            throw 'The local gateway did not become ready. Check port 8000 and the Python setup.'
        }
        Write-Host "Gateway process $($service.Id). To stop this instance and its Python worker: taskkill /PID $($service.Id) /T /F"
    }
    Write-Host "Ready at $base. Sign in, open Browser Guard and generate a connection code."
    if (!$NoBrowser) { Start-Process $base }
} finally { Pop-Location }
