# ==============================================================================
# ÖĞRENCİ BİLGİ SİSTEMİ (OBS) - BAŞLATMA BETİĞİ
# ==============================================================================
$ErrorActionPreference = "Continue"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$Host.UI.RawUI.WindowTitle = "OBS Başlatıcı"

$RootDir = $PSScriptRoot
$BackendDir = Join-Path $RootDir "backend\OBS.Api"
$FrontendDir = Join-Path $RootDir "frontend"

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "   ÖĞRENCİ BİLGİ SİSTEMİ (OBS) BAŞLATILIYOR" -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan

# 1. SQL Server Servis Kontrolü
Write-Host "[1/5] SQL Server servisi kontrol ediliyor..." -ForegroundColor Yellow
$sqlService = Get-Service -Name "MSSQLSERVER" -ErrorAction SilentlyContinue
if (-not $sqlService) {
    $sqlService = Get-Service -Name "MSSQL`$SQLEXPRESS" -ErrorAction SilentlyContinue
}

if ($sqlService) {
    if ($sqlService.Status -ne "Running") {
        Write-Host "      SQL Server ($($sqlService.Name)) kapalı, başlatılıyor..." -ForegroundColor Yellow
        try {
            Start-Service -Name $sqlService.Name -ErrorAction Stop
            Start-Sleep -Seconds 3
            Write-Host "      SQL Server başlatıldı." -ForegroundColor Green
        } catch {
            Write-Host "      UYARI: SQL Server otomatik başlatılamadı (Yönetici izni gerekebilir)." -ForegroundColor Red
            Write-Host "      Lütfen SQL Server servisini manuel başlatın veya bu betiği Yönetici olarak çalıştırın." -ForegroundColor Yellow
        }
    } else {
        Write-Host "      SQL Server ($($sqlService.Name)) çalışıyor." -ForegroundColor Green
    }
} else {
    Write-Host "      UYARI: MSSQLSERVER servisi bulunamadı. Harici SQL Server kullanılıyorsa sorun yoktur." -ForegroundColor DarkYellow
}

# 2. Port Kontrolleri (Yalnızca 5280 ve 5273)
Write-Host "[2/5] OBS portları kontrol ediliyor (Backend: 5280, Frontend: 5273)..." -ForegroundColor Yellow
foreach ($port in @(5280, 5273)) {
    $pids = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue |
        Where-Object { $_.OwningProcess -gt 0 } |
        Select-Object -ExpandProperty OwningProcess -Unique

    if ($pids) {
        foreach ($procId in $pids) {
            Write-Host "      Port $port kullanımda (PID: $procId). Yeniden başlatılmak üzere kapatılıyor..." -ForegroundColor DarkYellow
            Stop-Process -Id $procId -Force -ErrorAction SilentlyContinue
        }
        Start-Sleep -Seconds 1
    }
}

# 3. Frontend Bağımlılık Kontrolü
Write-Host "[3/5] Frontend bağımlılıkları kontrol ediliyor..." -ForegroundColor Yellow
if (-not (Test-Path (Join-Path $FrontendDir "node_modules"))) {
    Write-Host "      node_modules bulunamadı, npm install çalıştırılıyor..." -ForegroundColor Yellow
    Push-Location $FrontendDir
    npm install
    Pop-Location
}
Write-Host "      Bağımlılıklar hazır." -ForegroundColor Green

# 4. Backend Başlatma (Yeni Pencerede, EncodedCommand ile)
Write-Host "[4/5] Backend API başlatılıyor (http://localhost:5280)..." -ForegroundColor Yellow
$backendScript = @"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
`$Host.UI.RawUI.WindowTitle = 'OBS Backend (Port 5280)'
Set-Location -LiteralPath '$BackendDir'
Write-Host 'OBS Backend API başlatılıyor (http://localhost:5280)...' -ForegroundColor Cyan
dotnet run --urls http://localhost:5280
"@
$backendEncoded = [Convert]::ToBase64String([System.Text.Encoding]::Unicode.GetBytes($backendScript))
Start-Process powershell -ArgumentList "-NoExit", "-ExecutionPolicy", "Bypass", "-EncodedCommand", $backendEncoded

# 5. Frontend Başlatma (Yeni Pencerede, EncodedCommand ile)
Write-Host "[5/5] Frontend başlatılıyor (http://localhost:5273)..." -ForegroundColor Yellow
$frontendScript = @"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
`$Host.UI.RawUI.WindowTitle = 'OBS Frontend (Port 5273)'
Set-Location -LiteralPath '$FrontendDir'
Write-Host 'OBS Frontend başlatılıyor (http://localhost:5273)...' -ForegroundColor Green
npm run dev
"@
$frontendEncoded = [Convert]::ToBase64String([System.Text.Encoding]::Unicode.GetBytes($frontendScript))
Start-Process powershell -ArgumentList "-NoExit", "-ExecutionPolicy", "Bypass", "-EncodedCommand", $frontendEncoded

# Servislerin Hazır Olmasını Bekle
Write-Host "`nServislerin hazır olması bekleniyor..." -ForegroundColor Cyan
$maxRetries = 45
$backendReady = $false
$frontendReady = $false

for ($i = 1; $i -le $maxRetries; $i++) {
    Start-Sleep -Seconds 1

    if (-not $backendReady) {
        try {
            $res = Invoke-RestMethod -Uri "http://localhost:5280/api/health" -Method Get -TimeoutSec 2 -ErrorAction Stop
            if ($res -and ($res.durum -eq "Hazır" -or $res.sqlServerErisilebilir -eq $true -or $null -ne $res.durum)) {
                $backendReady = $true
                Write-Host "`n>> Backend hazır! (http://localhost:5280)" -ForegroundColor Green
            }
        } catch { }
    }

    if (-not $frontendReady) {
        try {
            $feRes = Invoke-WebRequest -Uri "http://localhost:5273" -UseBasicParsing -TimeoutSec 2 -ErrorAction Stop
            if ($feRes.StatusCode -eq 200) {
                $frontendReady = $true
                Write-Host "`n>> Frontend hazır! (http://localhost:5273)" -ForegroundColor Green
            }
        } catch { }
    }

    if ($backendReady -and $frontendReady) {
        break
    }
    Write-Host "." -NoNewline
}

Write-Host ""
if (-not $backendReady) {
    Write-Host ">> UYARI: Backend beklenenden uzun sürüyor. 'OBS Backend (Port 5280)' penceresini kontrol ediniz." -ForegroundColor Yellow
}
if (-not $frontendReady) {
    Write-Host ">> UYARI: Frontend beklenenden uzun sürüyor. 'OBS Frontend (Port 5273)' penceresini kontrol ediniz." -ForegroundColor Yellow
}

# Tarayıcıda aç
Start-Process "http://localhost:5273"

Write-Host "`n==========================================================" -ForegroundColor Cyan
Write-Host "   OBS BAŞARIYLA BAŞLATILDI" -ForegroundColor Green
Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "Frontend URL : http://localhost:5273" -ForegroundColor White
Write-Host "Backend API  : http://localhost:5280/api" -ForegroundColor White
Write-Host "Swagger UI   : http://localhost:5280/swagger" -ForegroundColor White
Write-Host "`nGİRİŞ BİLGİLERİ:" -ForegroundColor Yellow
Write-Host "  Yönetici (Admin)     : admin     / Admin123!" -ForegroundColor White
Write-Host "  Standart Kullanıcı   : kullanici / Kullanici123!" -ForegroundColor White
Write-Host "`nDurdurmak için: .\durdur.ps1 veya durdur.bat çalıştırabilirsiniz.`n" -ForegroundColor Gray
