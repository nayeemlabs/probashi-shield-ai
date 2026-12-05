# deploy.ps1 — ProbashiShield AI one-command GitHub sync + live deploy (run from repo root)
# Usage:
#   powershell -ExecutionPolicy Bypass -File .\deploy.ps1 [-Message "commit message"] [-SkipGit]
param(
  [string]$Message = "",
  [switch]$SkipGit
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$npmBin = "$env:APPDATA\npm"
$env:PROBASHI_DEPLOYING = '1'

Write-Host "`n=== [1/5] Building web app ===" -ForegroundColor Cyan
Push-Location "$root\web"
try {
  npm run build
  if ($LASTEXITCODE -ne 0) { throw "Web build failed" }
} finally { Pop-Location }

if (-not $SkipGit) {
  Write-Host "`n=== [2/5] Syncing with GitHub (origin/main) ===" -ForegroundColor Cyan
  Push-Location "$root"
  try {
    $status = git status --porcelain
    if ($status) {
      $commitMsg = if ($Message) { $Message } else { "chore: deploy update ($(Get-Date -Format 'yyyy-MM-dd HH:mm'))" }
      git add -A
      git commit -m $commitMsg
      if ($LASTEXITCODE -ne 0) { throw "Git commit failed" }
    }
    git push origin main
    if ($LASTEXITCODE -ne 0) { throw "GitHub push failed" }
  } finally { Pop-Location }
} else {
  Write-Host "`n=== [2/5] Skipping Git sync (-SkipGit) ===" -ForegroundColor DarkGray
}

Write-Host "`n=== [3/5] Deploying to Cloudflare Pages ===" -ForegroundColor Cyan
Push-Location "$root"
try {
  & "$npmBin\wrangler.cmd" pages deploy "$root\web\dist" --project-name probashi-shield --branch main --commit-dirty=true
  if ($LASTEXITCODE -ne 0) { throw "Cloudflare Pages deploy failed" }
} finally { Pop-Location }

Write-Host "`n=== [4/5] Deploying Firebase Firestore rules ===" -ForegroundColor Cyan
Push-Location "$root"
try {
  & "$npmBin\firebase.cmd" deploy --only firestore:rules --project probashi-shield
  if ($LASTEXITCODE -ne 0) { Write-Warning "Firestore rules deploy failed — check 'firebase login'" }
} finally { Pop-Location }

Write-Host "`n=== [5/5] Deploying API Worker ===" -ForegroundColor Cyan
Push-Location "$root\workers\api"
try {
  & "$npmBin\wrangler.cmd" deploy
  if ($LASTEXITCODE -ne 0) { throw "Worker deploy failed" }
} finally { Pop-Location }

Write-Host "`nDone! GitHub (origin/main) + Live site updated: https://probashi-shield.pages.dev" -ForegroundColor Green
