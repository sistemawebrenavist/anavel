# Script de Automacao de Deploy VPS ANAVEL (Isolado na VPS 209.50.245.165)
$VPS_USER = "root"
$VPS_HOST = "209.50.245.165"

Write-Host "======================================================" -ForegroundColor Cyan
Write-Host "        INICIANDO DEPLOY NA VPS - ANAVEL API          " -ForegroundColor Cyan
Write-Host "======================================================" -ForegroundColor Cyan

$gitStatus = git status --porcelain
if ($gitStatus) {
    Write-Host "`n[!] Ha arquivos modificados nao commitados:" -ForegroundColor Yellow
    git status -s
    $confirm = Read-Host "`nDeseja prosseguir mesmo assim? (S/N)"
    if ($confirm -ne 'S' -and $confirm -ne 's') { exit 1 }
}

Write-Host "`n[1/3] Enviando alteracoes (git push origin main)..." -ForegroundColor Yellow
git push origin main
if ($LASTEXITCODE -ne 0) { exit 1 }

Write-Host "`n[2/3] Executando /opt/anavel/deploy.sh via SSH..." -ForegroundColor Yellow
ssh -o StrictHostKeyChecking=no "$VPS_USER@$VPS_HOST" "chmod +x /opt/anavel/deploy.sh; /opt/anavel/deploy.sh"
if ($LASTEXITCODE -ne 0) { exit 1 }

Write-Host "`n[3/3] Validando https://api.anavel.com.br/health..." -ForegroundColor Yellow
try {
    $health = Invoke-RestMethod -Uri "https://api.anavel.com.br/health" -Method Get -TimeoutSec 10
    Write-Host "API Online: $($health | ConvertTo-Json -Compress)" -ForegroundColor Green
} catch {
    Write-Host "Aviso: Verifique DNS/SSL de https://api.anavel.com.br/health ($($_.Exception.Message))" -ForegroundColor DarkYellow
}
