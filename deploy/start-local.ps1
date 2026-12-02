# 이음 로컬 실행 스크립트 (Tailscale 없음, Windows PowerShell 5.1)
#
#   켜기:  powershell -ExecutionPolicy Bypass -File deploy\start-local.ps1          (접속: http://127.0.0.1:8000)
#   빌드:  powershell -ExecutionPolicy Bypass -File deploy\start-local.ps1 -Build   (프런트를 새로 빌드한 뒤 켬)
#   끄기:  이 창에서 Ctrl+C  (서버를 이 창에서 직접 돌리므로 같이 종료된다)
#
# 하는 일: 사전 점검 -> (-Build 면 npm run build) -> PostgreSQL 서비스 -> 8000 포트 확인
#          -> uvicorn app.server:app 을 이 창에서 실행  (/api = 백엔드, 그 밖 = frontend/dist)
# DB · 테이블 · 테스트 계정은 만들지 않는다 (처음이면 backend 에서 py dev\dev.py 를 한 번 실행).
param(
    [switch]$Build
)

$ErrorActionPreference = 'Stop'
$Root     = Split-Path -Parent $PSScriptRoot
$Backend  = Join-Path $Root 'backend'
$Frontend = Join-Path $Root 'frontend'
$Port     = 8000

function Fail([string]$what, [string]$next) {
    Write-Host ""
    Write-Host "[실패] $what" -ForegroundColor Red
    if ($next) { Write-Host "       다음 행동: $next" -ForegroundColor Yellow }
    exit 1
}
function Ok([string]$msg)   { Write-Host "[확인] $msg" -ForegroundColor Green }
function Warn([string]$msg) { Write-Host "[주의] $msg" -ForegroundColor Yellow }

# 1. 사전 점검
$envFile = Join-Path $Backend '.env'
if (-not (Test-Path $envFile)) { Fail 'backend\.env 가 없습니다.' 'backend 폴더에서 .env.example 을 .env 로 복사하고 값을 채우세요.' }
$envValues = @{}
foreach ($line in (Get-Content $envFile -Encoding UTF8)) {
    $t = $line.Trim()
    if ($t -and -not $t.StartsWith('#') -and $t.Contains('=')) {
        $k, $v = $t.Split('=', 2)
        $envValues[$k.Trim().ToUpper()] = $v.Trim()
    }
}
if (-not $envValues['DATABASE_URL']) { Fail 'backend\.env 의 DATABASE_URL 이 비어 있습니다.' '.env.example 안내대로 채우세요.' }
if (-not $envValues['JWT_SECRET'])   { Fail 'backend\.env 의 JWT_SECRET 이 비어 있습니다.' '.env.example 안내대로 긴 임의 문자열을 넣으세요.' }
Ok '.env 확인'

$py = Join-Path $Backend '.venv\Scripts\python.exe'
if (-not (Test-Path $py)) { Fail "$py 가 없습니다." 'README 대로 backend\.venv 를 먼저 만드세요.' }
Ok 'backend\.venv 확인'

if ($Build) {
    Warn 'frontend\dist 를 새로 빌드합니다 (기존 dist 는 덮어씁니다).'
    Push-Location $Frontend
    try { & npm run build; if ($LASTEXITCODE -ne 0) { Fail 'npm run build 가 실패했습니다.' '위 오류 메시지를 확인하세요.' } } finally { Pop-Location }
}
if (-not (Test-Path (Join-Path $Frontend 'dist\index.html'))) {
    Fail 'frontend\dist\index.html 이 없습니다.' '이 스크립트를 -Build 로 다시 실행하세요.'
}
Ok 'frontend\dist 확인'

# 2. PostgreSQL
$svc = @(Get-Service -Name 'postgresql*' -ErrorAction SilentlyContinue)
if ($svc.Count -eq 0) {
    if (-not (Get-NetTCPConnection -LocalPort 5432 -State Listen -ErrorAction SilentlyContinue)) {
        Fail 'PostgreSQL 이 꺼져 있는 것 같습니다 (5432 포트).' 'services.msc 에서 PostgreSQL 을 시작하세요.'
    }
    Ok '5432 포트가 열려 있습니다.'
} else {
    foreach ($s in $svc) {
        if ($s.Status -ne 'Running') {
            Warn "$($s.Name) 서비스가 중지 상태입니다. 시작합니다."
            try { Start-Service -Name $s.Name; $s.WaitForStatus('Running', [TimeSpan]::FromSeconds(20)) }
            catch { Fail "$($s.Name) 서비스를 시작하지 못했습니다." '관리자 권한 PowerShell 로 다시 실행하거나 services.msc 에서 직접 시작하세요.' }
        }
        Ok "$($s.Name) 실행 중"
    }
}

# 3. 포트 (남의 프로그램은 끄지 않고 알려 주기만 한다)
$conn = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
if ($conn) {
    $cim = Get-CimInstance Win32_Process -Filter "ProcessId=$($conn.OwningProcess)" -ErrorAction SilentlyContinue
    Warn "$Port 포트를 이미 쓰는 프로그램이 있습니다 (PID $($conn.OwningProcess))."
    if ($cim) { Write-Host "       명령: $($cim.CommandLine)" }
    Fail "$Port 포트가 사용 중입니다." "그 프로그램을 끄세요 (예: Stop-Process -Id $($conn.OwningProcess)). 이전 start-demo.ps1 이 남은 것이면 -Stop 으로 끄세요."
}
Ok "$Port 포트 비어 있음"

# 4. 서버 실행 (이 창에서 계속 돈다. Ctrl+C 로 종료)
Write-Host ""
Write-Host "접속: http://127.0.0.1:$Port   (계정 예: teacher1 / parent1 / test1234)" -ForegroundColor Green
Write-Host "끄기: Ctrl+C" -ForegroundColor Green
Write-Host ""
Push-Location $Backend
try {
    & $py -m uvicorn app.server:app --host 127.0.0.1 --port $Port
} finally {
    Pop-Location
    Write-Host ""
    Write-Host "서버를 종료했습니다." -ForegroundColor Cyan
}
