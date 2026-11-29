# ============================================================
# Silver Star - Instant Sync to admin.silverstarindia.net
# Target: 129.121.170.111 -> /home/admin.silverstarindia.net/public_html
# ============================================================

param (
    [string]$Message = "sync: update admin.silverstarindia.net"
)

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host " Syncing local workspace to admin.silverstarindia.net" -ForegroundColor Cyan
Write-Host " Server: 129.121.170.111 | Path: /home/admin.silverstarindia.net" -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan

# 1. Check if git status has changes
$status = git status --porcelain
if ($status) {
    Write-Host "`n[1/3] Staging and committing changes..." -ForegroundColor Yellow
    git add -A
    git commit -m "$Message"
} else {
    Write-Host "`n[1/3] Working tree clean, nothing to commit." -ForegroundColor Green
}

# 2. Push directly to VPS remote
Write-Host "`n[2/3] Pushing to VPS (/home/admin.silverstarindia.net/public_html)..." -ForegroundColor Yellow
git push vps main
if ($LASTEXITCODE -ne 0) {
    Write-Host "[WARNING] Direct push to vps remote failed. Falling back to SSH git pull..." -ForegroundColor Yellow
    ssh silverstar-vps "cd /home/admin.silverstarindia.net/public_html && git fetch origin main && git reset --hard origin/main"
}

# 3. Push to GitHub origin main
Write-Host "`n[3/3] Pushing to GitHub origin main..." -ForegroundColor Yellow
git push origin main

# 4. Trigger post-deploy hook & verify
Write-Host "`nVerifying subdomain status..." -ForegroundColor Cyan
try {
    $res = Invoke-RestMethod -Uri "http://admin.silverstarindia.net/api/health" -TimeoutSec 10 -ErrorAction SilentlyContinue
    if ($res.status -eq "healthy") {
        Write-Host " Backend API is Healthy (DB: $($res.database))" -ForegroundColor Green
    }
} catch {
    Write-Host " Backend responding or initializing..." -ForegroundColor Gray
}

Write-Host "`n==========================================================" -ForegroundColor Green
Write-Host " Live Subdomain URLs:" -ForegroundColor Green
Write-Host " Master Portal : https://admin.silverstarindia.net/" -ForegroundColor White
Write-Host " Super Admin   : https://admin.silverstarindia.net/super-admin/" -ForegroundColor White
Write-Host " Operations    : https://admin.silverstarindia.net/ops-admin/" -ForegroundColor White
Write-Host " HR & Payroll  : https://admin.silverstarindia.net/hr-admin/" -ForegroundColor White
Write-Host "==========================================================" -ForegroundColor Green
