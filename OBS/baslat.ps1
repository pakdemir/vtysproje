$ErrorActionPreference = 'Stop'
$obsRoot = $PSScriptRoot
$backendProject = Join-Path $obsRoot 'backend\OBS.Api\OBS.Api.csproj'
$frontendDir = Join-Path $obsRoot 'frontend'
$logDir = Join-Path $obsRoot 'logs'
$null = New-Item -ItemType Directory -Force -Path $logDir
$backendOut = Join-Path $logDir 'backend.out.log'
$backendErr = Join-Path $logDir 'backend.err.log'
$frontendOut = Join-Path $logDir 'frontend.out.log'
$frontendErr = Join-Path $logDir 'frontend.err.log'

# Dolu portlara dokunma; süreçleri kapatmadan PID ve isimle bildir.
$listeners = @(Get-NetTCPConnection -State Listen -LocalPort 5280,5273 -ErrorAction SilentlyContinue)
if ($listeners.Count -gt 0) {
    $details = $listeners | ForEach-Object {
        $process = Get-Process -Id $_.OwningProcess -ErrorAction SilentlyContinue
        "port $($_.LocalPort): PID $($_.OwningProcess) ($($process.ProcessName))"
    }
    throw "OBS portlarından biri kullanımda; hiçbir süreç kapatılmadı. $($details -join '; ')"
}

if (-not (Test-Path $backendProject)) { throw "Backend projesi bulunamadı: $backendProject" }
if (-not (Test-Path (Join-Path $frontendDir 'node_modules'))) { throw 'Frontend paketleri kurulu değil. Önce frontend klasöründe npm install çalıştırın.' }

# CLI ilk çalıştırma dosyalarını OBS klasöründe tut.
$env:DOTNET_CLI_HOME = Join-Path $obsRoot '.dotnet-home'
$env:DOTNET_SKIP_FIRST_TIME_EXPERIENCE = '1'

$backend = Start-Process -FilePath 'dotnet' `
    -ArgumentList "run --project `"$backendProject`" --launch-profile http" `
    -WorkingDirectory $obsRoot -WindowStyle Hidden -PassThru `
    -RedirectStandardOutput $backendOut -RedirectStandardError $backendErr

$frontend = Start-Process -FilePath $env:ComSpec `
    -ArgumentList '/d /c "npm.cmd run dev"' `
    -WorkingDirectory $frontendDir -WindowStyle Hidden -PassThru `
    -RedirectStandardOutput $frontendOut -RedirectStandardError $frontendErr

function Test-HttpEndpoint([string]$Url) {
    try {
        $request = [System.Net.HttpWebRequest]::Create($Url)
        $request.Timeout = 2000
        $response = $request.GetResponse()
        $status = [int]$response.StatusCode
        $response.Close()
        return ($status -ge 200 -and $status -lt 300)
    } catch {
        return $false
    }
}

$deadline = (Get-Date).AddSeconds(30)
$apiReady = $false
$webReady = $false
do {
    Start-Sleep -Seconds 1
    $backend.Refresh(); $frontend.Refresh()
    $apiReady = Test-HttpEndpoint 'http://localhost:5280/api/health'
    $webReady = Test-HttpEndpoint 'http://localhost:5273/'
} while (-not ($apiReady -and $webReady) -and (Get-Date) -lt $deadline -and (-not $backend.HasExited -or -not $frontend.HasExited))

if ($apiReady) { Write-Host "Backend hazır: http://localhost:5280 (PID $($backend.Id))" -ForegroundColor Green }
else {
    Write-Warning 'Backend sağlık kontrolü yanıt vermedi. SQL/NuGet sorunları için logs/backend.out.log ve logs/backend.err.log dosyalarına bakın.'
    if (Test-Path $backendOut) { Get-Content $backendOut -Tail 15 }
    if (Test-Path $backendErr) { Get-Content $backendErr -Tail 25 }
}
if ($webReady) { Write-Host "Frontend hazır: http://localhost:5273 (PID $($frontend.Id))" -ForegroundColor Green }
else {
    Write-Warning 'Frontend hazır değil. logs/frontend.out.log ve logs/frontend.err.log dosyalarına bakın.'
    if (Test-Path $frontendOut) { Get-Content $frontendOut -Tail 15 }
    if (Test-Path $frontendErr) { Get-Content $frontendErr -Tail 25 }
}

[pscustomobject]@{ BackendPid=$backend.Id; FrontendPid=$frontend.Id; BackendReady=$apiReady; FrontendReady=$webReady } |
    ConvertTo-Json | Set-Content -LiteralPath (Join-Path $logDir 'processes.json') -Encoding utf8
if (-not ($apiReady -and $webReady)) { exit 1 }