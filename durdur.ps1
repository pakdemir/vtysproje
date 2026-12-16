# ==============================================================================
# ÖĞRENCİ BİLGİ SİSTEMİ (OBS) - DURDURMA BETİĞİ
# ==============================================================================
# SADECE 5280 (Backend) ve 5273 (Frontend) portlarını kapatır.
# Kesinlikle diğer portlara (5173, 5000 vb.) veya başka süreçlere dokunmaz!
# ==============================================================================
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "   OBS SÜREÇLERİ DURDURULUYOR (Port 5280 & 5273)" -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan

$targetPorts = @(5280, 5273)
$stoppedAny = $false

foreach ($port in $targetPorts) {
    try {
        $pids = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue |
            Where-Object { $_.OwningProcess -gt 0 } |
            Select-Object -ExpandProperty OwningProcess -Unique

        if ($pids) {
            foreach ($pidToKill in $pids) {
                $proc = Get-Process -Id $pidToKill -ErrorAction SilentlyContinue
                if ($proc) {
                    Write-Host "Port $port üzerinde çalışan süreç durduruluyor: $($proc.ProcessName) (PID: $pidToKill)..." -ForegroundColor Yellow
                    Stop-Process -Id $pidToKill -Force -ErrorAction SilentlyContinue
                    $stoppedAny = $true
                }
            }
        } else {
            Write-Host "Port $port boşta." -ForegroundColor Gray
        }
    } catch {
        Write-Host "Port $port kontrol edilirken hata: $($_.Exception.Message)" -ForegroundColor Red
    }
}

if ($stoppedAny) {
    Write-Host "`nOBS süreçleri başarıyla sonlandırıldı." -ForegroundColor Green
} else {
    Write-Host "`nDurdurulacak aktif OBS süreci bulunamadı." -ForegroundColor Cyan
}
Write-Host "==========================================================" -ForegroundColor Cyan
