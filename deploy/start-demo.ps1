# 이음 시연 기동 스크립트 (Windows PowerShell 5.1)
#
#   켜기:  powershell -ExecutionPolicy Bypass -File deploy\start-demo.ps1            (옵션 없이 = tailscale serve, DB 그대로, 기존 dist)
#   공개:  powershell -ExecutionPolicy Bypass -File deploy\start-demo.ps1 -Funnel    (QR 로 아무 폰이나 접속, 폰에 Tailscale 불필요)
#   끄기:  powershell -ExecutionPolicy Bypass -File deploy\start-demo.ps1 -Stop      (Funnel 도 같이 닫힘)
#
# 옵션 (모두 선택. 안 주면 예전과 같게 동작):
#   -Db   Keep | Setup | Reset     DB 를 어떻게 할지.  Keep(기본) = 그대로
#                                   Setup = DB · 테이블 만들기/업그레이드 + 시드 계정 (이미 있으면 건너뜀, 데이터 안 지움)
#                                   Reset = DB 의 모든 데이터를 지우고 테이블 · 시드를 다시 만듦 (DB 이름을 직접 입력해야 진행)
#   -Mode Local | Serve | Funnel   접속 방식.  Serve(기본) = tailscale serve (같은 tailnet 기기만)
#                                   Local = 이 PC 에서만 (http://127.0.0.1:8000, Tailscale 안 씀)
#                                   Funnel = tailscale funnel (인터넷 공개).  -Funnel 만 써도 같다
#   -Refine On | Off               AI 정제(Claude 호출). 안 주면 환경 변수 → backend\.env → 기본값(켜짐) 순서로 따른다
#   -Dist Existing | Build         화면 파일.  Existing(기본) = 있는 frontend\dist 그대로, Build = npm run build 후 사용.  -Build 만 써도 같다
#
# 하는 일: 사전 점검 -> PostgreSQL 서비스 -> 8000 포트 확인 -> (DB 준비) -> 백엔드(app.server) 기동 -> 상태 확인
#          -> tailscale serve(https 443 -> 127.0.0.1:8000) 또는 funnel(인터넷 공개) (Local 이면 건너뜀)
#          -> 자체 점검(/api/dev/* 가 막혀 있는지)
# 비밀 값(.env 내용, 토큰)은 출력하거나 기록하지 않는다. funnel(공개 노출)은 -Funnel 이나 -Mode Funnel 을 줄 때만 쓴다.
param(
    [switch]$Build,
    [switch]$Stop,
    [switch]$Funnel,
    [ValidateSet('Keep', 'Setup', 'Reset')][string]$Db = 'Keep',
    [ValidateSet('Local', 'Serve', 'Funnel')][string]$Mode,
    [ValidateSet('On', 'Off')][string]$Refine,
    [ValidateSet('Existing', 'Build')][string]$Dist = 'Existing'
)

$ErrorActionPreference = 'Stop'
$Root     = Split-Path -Parent $PSScriptRoot
$Backend  = Join-Path $Root 'backend'
$Frontend = Join-Path $Root 'frontend'
$RunDir   = Join-Path $PSScriptRoot 'run'
$LogDir   = Join-Path $PSScriptRoot 'logs'
$PidFile  = Join-Path $RunDir 'uvicorn.pid'
$Port     = 8000
$Base     = "http://127.0.0.1:$Port"

function Fail([string]$what, [string]$next) {
    Write-Host ""
    Write-Host "[실패] $what" -ForegroundColor Red
    if ($next) { Write-Host "       다음 행동: $next" -ForegroundColor Yellow }
    exit 1
}
function Ok([string]$msg)   { Write-Host "[확인] $msg" -ForegroundColor Green }
function Warn([string]$msg) { Write-Host "[주의] $msg" -ForegroundColor Yellow }
function Step([string]$msg) { Write-Host ""; Write-Host "== $msg" -ForegroundColor Cyan }

function Find-Tailscale {
    $cmd = Get-Command tailscale -ErrorAction SilentlyContinue
    if ($cmd) { return $cmd.Source }
    $default = Join-Path $env:ProgramFiles 'Tailscale\tailscale.exe'
    if (Test-Path $default) { return $default }
    return $null
}

# 응답 코드만 돌려준다 (404 등도 예외 없이). 연결 자체가 안 되면 0.
function Get-HttpStatus([string]$method, [string]$url) {
    try {
        $r = Invoke-WebRequest -Uri $url -Method $method -UseBasicParsing -TimeoutSec 5
        return [int]$r.StatusCode
    } catch {
        if ($_.Exception.Response) { return [int]$_.Exception.Response.StatusCode }
        return 0
    }
}

function Get-DemoProcess {
    if (-not (Test-Path $PidFile)) { return $null }
    $id = (Get-Content $PidFile -ErrorAction SilentlyContinue | Select-Object -First 1)
    if (-not $id) { return $null }
    $p = Get-Process -Id ([int]$id) -ErrorAction SilentlyContinue
    if (-not $p) { return $null }
    $cim = Get-CimInstance Win32_Process -Filter "ProcessId=$($p.Id)" -ErrorAction SilentlyContinue
    if ($cim -and $cim.CommandLine -match 'app\.server:app') { return $p }
    return $null   # PID 가 재사용된 다른 프로그램이면 건드리지 않는다
}

# 설정 값(1/0, true/false, on/off ...)을 켜짐/꺼짐으로. 비었거나 모르는 값이면 $null
function ConvertTo-Flag($value) {
    if ($null -eq $value) { return $null }
    $v = ([string]$value).Trim().ToLower()
    if ($v -match '^(1|true|t|yes|y|on)$')  { return $true }
    if ($v -match '^(0|false|f|no|n|off)$') { return $false }
    return $null
}

# ------------------------------------------------------------------ 옵션 정리 (아무것도 바꾸기 전에)
if ($Funnel) {
    if ($Mode -and $Mode -ne 'Funnel') { Fail "-Funnel 과 -Mode $Mode 를 같이 줄 수 없습니다." '하나만 쓰세요 (-Mode Funnel 과 -Funnel 은 같은 뜻).' }
    $Mode = 'Funnel'
}
if (-not $Mode) { $Mode = 'Serve' }
if ($Build -and $Dist -eq 'Existing' -and $PSBoundParameters.ContainsKey('Dist')) { Fail '-Build 와 -Dist Existing 을 같이 줄 수 없습니다.' '하나만 쓰세요 (-Build 와 -Dist Build 는 같은 뜻).' }
$DoBuild = $Build -or ($Dist -eq 'Build')

$ts = Find-Tailscale

# ------------------------------------------------------------------ 끄기
if ($Stop) {
    Step '시연 서버 끄기'
    $p = Get-DemoProcess
    if ($p) { Stop-Process -Id $p.Id -Force; Ok "백엔드(PID $($p.Id))를 껐습니다." } else { Warn '이 스크립트가 켠 백엔드가 없습니다.' }
    if (Test-Path $PidFile) { Remove-Item $PidFile -Force }
    if ($ts) {
        Warn 'tailscale funnel · serve(443) 설정을 해제합니다.'
        & { $ErrorActionPreference = 'Continue'; & $ts funnel --https=443 off 2>&1 | Out-Null }
        & { $ErrorActionPreference = 'Continue'; & $ts serve --https=443 off 2>&1 | Out-Null }
        $left = & { $ErrorActionPreference = 'Continue'; & $ts funnel status 2>&1 | Out-String }
        if ($left -match 'Funnel on') { Warn "아직 공개 설정이 남아 있습니다. tailscale funnel reset 으로 지우세요.`n$left" } else { Ok '공개 주소 닫힘' }
    }
    exit 0
}

# ------------------------------------------------------------------ 1. 사전 점검
Step '1. 사전 점검'
$distText = if ($DoBuild) { 'Build (새로 빌드)' } else { 'Existing (있는 dist 그대로)' }
Write-Host "선택한 옵션: DB=$Db / 접속=$Mode / 화면=$distText / 정제=$(if ($Refine) { $Refine } else { '(설정을 따름)' })"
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
if (-not $envValues['JWT_SECRET']) { Fail 'backend\.env 의 JWT_SECRET 이 비어 있습니다.' '.env.example 안내대로 긴 임의 문자열을 넣으세요. (값은 이 화면에 출력하지 않습니다)' }
if ($envValues.ContainsKey('DEV_TOOLS') -or $env:DEV_TOOLS) {
    Fail 'DEV_TOOLS 가 설정되어 있습니다 (backend\.env 또는 환경 변수). 시연 서버에서는 /dev/reset 등을 열면 안 됩니다.' '.env 에서 DEV_TOOLS 줄을 지우고, 이 창의 환경 변수는 Remove-Item Env:DEV_TOOLS 로 지운 뒤 다시 실행하세요.'
}
Ok '.env 확인 (JWT_SECRET 있음, DEV_TOOLS 없음)'

# AI 정제: -Refine 이 있으면 그 값을 백엔드에 넘기고, 없으면 지금 설정(환경 변수 → .env → 기본값 켜짐)을 그대로 따른다
$hasKey = [bool]($env:ANTHROPIC_API_KEY -or $envValues['ANTHROPIC_API_KEY'])
if ($Refine) {
    $refineOn = ($Refine -eq 'On')
    $env:REFINE_ENABLED = if ($refineOn) { '1' } else { '0' }   # 백엔드(자식 프로세스)가 .env 보다 먼저 읽는다
    $refineSource = '-Refine 옵션'
} else {
    $refineOn = ConvertTo-Flag $env:REFINE_ENABLED
    $refineSource = '환경 변수'
    if ($null -eq $refineOn) { $refineOn = ConvertTo-Flag $envValues['REFINE_ENABLED']; $refineSource = 'backend\.env' }
    if ($null -eq $refineOn) { $refineOn = $true; $refineSource = '기본값' }
}
if ($refineOn) {
    if (-not $hasKey) {
        if ($Refine) { Fail '-Refine On 인데 ANTHROPIC_API_KEY 가 없습니다.' 'backend\.env 에 키를 넣거나 -Refine Off 로 실행하세요.' }
        Warn 'AI 정제가 켜져 있지만 ANTHROPIC_API_KEY 가 없습니다. 학부모 메시지 정제가 실패로 남습니다.'
    }
    Ok "AI 정제: 켜짐 ($refineSource)"
    Warn 'AI 정제가 켜져 있으면 학부모 메시지마다 Claude 를 호출합니다 (건당 약 $0.006). 끄려면 -Refine Off.'
} else {
    Ok "AI 정제: 꺼짐 ($refineSource) - 학부모 메시지는 「정제하지 못했습니다」로 남고, 시연 서버에서는 화면 스위치가 없습니다."
}

if ($Mode -ne 'Local' -and -not $ts) {
    Fail 'tailscale 명령을 찾지 못했습니다.' 'Tailscale 을 설치하고 로그인하거나 (deploy\README.md 1번), 이 PC 에서만 쓰려면 -Mode Local 로 실행하세요.'
}

$py = Join-Path $Backend '.venv\Scripts\python.exe'
if (-not (Test-Path $py)) { Fail "$py 가 없습니다." 'README 대로 backend\.venv 를 먼저 만드세요.' }
Ok 'backend\.venv 확인'

if ($DoBuild) {
    Warn 'frontend\dist 를 새로 빌드합니다 (기존 dist 는 덮어씁니다).'
    Push-Location $Frontend
    try { & npm run build; if ($LASTEXITCODE -ne 0) { Fail 'npm run build 가 실패했습니다.' '위 오류 메시지를 확인하세요.' } } finally { Pop-Location }
}
if (-not (Test-Path (Join-Path $Frontend 'dist\index.html'))) {
    Fail 'frontend\dist\index.html 이 없습니다.' 'frontend 폴더에서 npm run build 를 하거나, 이 스크립트를 -Dist Build (또는 -Build) 로 다시 실행하세요.'
}
Ok 'frontend\dist 확인'

# ------------------------------------------------------------------ 2. DB
Step '2. PostgreSQL'
$svc = @(Get-Service -Name 'postgresql*' -ErrorAction SilentlyContinue)
if ($svc.Count -eq 0) {
    Warn 'postgresql 로 시작하는 Windows 서비스를 찾지 못했습니다. 5432 포트로 대신 확인합니다.'
    $listening = Get-NetTCPConnection -LocalPort 5432 -State Listen -ErrorAction SilentlyContinue
    if (-not $listening) { Fail 'PostgreSQL 이 꺼져 있는 것 같습니다 (5432 포트).' 'services.msc 에서 PostgreSQL 을 시작하거나 설치를 확인하세요.' }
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

# ------------------------------------------------------------------ 3. 포트
Step "3. $Port 포트"
$old = Get-DemoProcess
if ($old) { Warn "이전에 켠 시연 서버(PID $($old.Id))를 먼저 끕니다."; Stop-Process -Id $old.Id -Force; Start-Sleep -Seconds 1 }
$conn = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
if ($conn) {
    $owner = Get-Process -Id $conn.OwningProcess -ErrorAction SilentlyContinue
    $cim = Get-CimInstance Win32_Process -Filter "ProcessId=$($conn.OwningProcess)" -ErrorAction SilentlyContinue
    Warn "$Port 포트를 쓰는 프로그램이 있습니다: $($owner.ProcessName) (PID $($conn.OwningProcess))"
    if ($cim) { Write-Host "       명령: $($cim.CommandLine)" }
    $answer = Read-Host '이 프로그램을 종료하고 계속할까요? (y/N)'
    if ($answer -ne 'y') { Fail "$Port 포트가 사용 중입니다." '그 프로그램을 직접 끄고 다시 실행하세요.' }
    Stop-Process -Id $conn.OwningProcess -Force
    Start-Sleep -Seconds 1
    if (Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue) { Fail "$Port 포트가 아직 사용 중입니다." '관리자 권한으로 다시 시도하세요.' }
}
Ok "$Port 포트 비어 있음"

# ------------------------------------------------------------------ 3-1. DB 준비 (서버를 켜기 전, 8000 이 비어 있는 지금)
Step "3-1. DB 준비 (-Db $Db)"
switch ($Db) {
    'Keep' {
        Ok 'DB 를 그대로 씁니다. 처음이거나 예전 DB 면 -Db Setup (또는 backend 에서 py dev\dev.py 한 번) 으로 준비하세요.'
    }
    'Setup' {
        Push-Location $Backend
        try {
            & $py (Join-Path $Backend 'dev\setup_db.py')
            if ($LASTEXITCODE -ne 0) { Fail 'DB · 테이블 준비(setup_db.py)에 실패했습니다.' '위 메시지를 확인하세요 (.env 의 DATABASE_URL, PostgreSQL 비밀번호).' }
            & $py -m app.db.seed
            if ($LASTEXITCODE -ne 0) { Fail '시드 계정 넣기(app.db.seed)에 실패했습니다.' '위 메시지를 확인하세요.' }
        } finally { Pop-Location }
        Ok 'DB · 테이블 · 시드 준비 완료 (기존 데이터는 지우지 않았습니다)'
    }
    'Reset' {
        Warn 'DB 의 모든 데이터(계정 · 대화 · 메시지 · 공지 등)를 지우고 다시 만듭니다. 되돌릴 수 없습니다.'
        Push-Location $Backend
        try {
            & $py (Join-Path $Backend 'dev\reset_db.py')   # DB 이름을 직접 입력해야 진행된다. 시드까지 넣는다
            if ($LASTEXITCODE -ne 0) { Fail 'DB 초기화가 취소됐거나 실패했습니다. 서버는 켜지 않았습니다.' '위 메시지를 확인하세요.' }
        } finally { Pop-Location }
        Ok 'DB 초기화 + 시드 완료'
        Warn '초기화로 사용자 번호가 다시 시작됩니다. 예전 손님의 로그인 토큰이 새 계정과 겹칠 수 있으니, 이전에 접속한 사람이 있었다면 backend\.env 의 JWT_SECRET 을 바꾸세요.'
    }
}

# ------------------------------------------------------------------ 4. 백엔드
Step '4. 백엔드 기동'
New-Item -ItemType Directory -Force $RunDir, $LogDir | Out-Null
$out = Join-Path $LogDir 'backend.out.log'
$err = Join-Path $LogDir 'backend.err.log'
$proc = Start-Process -FilePath $py `
    -ArgumentList '-m', 'uvicorn', 'app.server:app', '--host', '127.0.0.1', '--port', "$Port" `
    -WorkingDirectory $Backend -WindowStyle Hidden -PassThru `
    -RedirectStandardOutput $out -RedirectStandardError $err
Set-Content -Path $PidFile -Value $proc.Id -Encoding ASCII
Ok "백엔드 시작 (PID $($proc.Id), 로그: deploy\logs\)"

# ------------------------------------------------------------------ 5. 상태 대기
Step '5. 상태 확인 (최대 30초)'
$up = $false
for ($i = 0; $i -lt 30; $i++) {
    if ($proc.HasExited) { Fail '백엔드가 바로 종료되었습니다.' "deploy\logs\backend.err.log 의 마지막 줄을 확인하세요." }
    if ((Get-HttpStatus 'GET' "$Base/api/health") -eq 200) { $up = $true; break }
    Start-Sleep -Seconds 1
}
if (-not $up) { Fail '30초 안에 /api/health 가 200 을 돌려주지 않았습니다.' 'deploy\logs\backend.err.log 를 확인하세요 (DB 연결 문제가 가장 흔합니다).' }
Ok '/api/health 200'

# ------------------------------------------------------------------ 6. 접속 방식
if ($Mode -eq 'Local') {
    Step '6. 로컬 전용 (Tailscale 을 쓰지 않습니다)'
    Ok "이 PC 에서만 접속됩니다: $Base"
} else {
    Step '6. Tailscale Serve (https 443 -> 127.0.0.1:8000)'
    $help = & { $ErrorActionPreference = 'Continue'; & $ts serve --help 2>&1 | Out-String }
    if ($help -notmatch '--bg' -or $help -notmatch '--https') {
        Fail '설치된 Tailscale 의 serve 문법이 예상과 다릅니다 (--bg / --https 옵션 없음).' 'tailscale serve --help 를 확인하고 이 스크립트의 6단계 명령을 맞추세요.'
    }
    $status = & { $ErrorActionPreference = 'Continue'; & $ts serve status 2>&1 | Out-String }
    $rootMap = $status -split "`r?`n" | Where-Object { $_ -match '^\s*\|--\s+/\s' } | Select-Object -First 1
    $target = "127.0.0.1:$Port"
    if ($rootMap -and $rootMap -notmatch [regex]::Escape($target)) {
        Warn "기존 Serve 매핑이 다른 곳을 가리킵니다 (이전 시험용일 수 있음): $($rootMap.Trim())"
        $answer = Read-Host '이 매핑을 해제하고 새로 설정할까요? (y/N)'
        if ($answer -ne 'y') { Fail '기존 Serve 매핑이 남아 있습니다.' 'tailscale serve status 로 확인한 뒤 직접 정리하고 다시 실행하세요.' }
        & $ts serve --https=443 off
    }
    if ($Mode -eq 'Funnel') {
        Warn 'Funnel: 이 주소는 인터넷 누구나 접속할 수 있습니다 (끄기 전까지).'
        & $ts funnel --bg --https=443 "http://$target"
        if ($LASTEXITCODE -ne 0) { Fail 'tailscale funnel 설정에 실패했습니다.' '처음이면 위에 나온 링크를 열어 Funnel 을 허용한 뒤 다시 실행하세요. (deploy\README.md 「Funnel」 절)' }
        Ok 'tailscale funnel 설정 완료 (공개)'
    } else {
        & $ts serve --bg --https=443 "http://$target"
        if ($LASTEXITCODE -ne 0) { Fail 'tailscale serve 설정에 실패했습니다.' 'tailscale status 로 로그인 상태를, 관리 콘솔에서 MagicDNS / HTTPS Certificates 가 켜져 있는지 확인하세요.' }
        Ok 'tailscale serve 설정 완료'
    }
}

# ------------------------------------------------------------------ 7. 자체 점검
Step '7. 자체 점검'
$dev = Get-HttpStatus 'POST' "$Base/api/dev/reset"
if ($dev -ne 404) {
    Stop-Process -Id $proc.Id -Force -ErrorAction SilentlyContinue
    if ($ts -and $Mode -ne 'Local') {
        Warn 'tailscale funnel · serve 를 해제합니다 (안전하지 않은 상태).'
        & { $ErrorActionPreference = 'Continue'; & $ts funnel --https=443 off 2>&1 | Out-Null }
        & { $ErrorActionPreference = 'Continue'; & $ts serve --https=443 off 2>&1 | Out-Null }
    }
    Fail "/api/dev/reset 이 404 가 아니라 $dev 를 돌려주었습니다. 서버를 껐습니다." 'DEV_TOOLS 설정이 남아 있지 않은지 확인하세요.'
}
Ok '/api/dev/reset 404 (차단됨)'
if ((Get-HttpStatus 'GET' "$Base/api/health") -ne 200) { Fail '/api/health 가 200 이 아닙니다.' '로그를 확인하세요.' }
Ok '/api/health 200'
$final = ''
if ($Mode -ne 'Local') {
    $final = & { $ErrorActionPreference = 'Continue'; & $ts serve status 2>&1 | Out-String }
    Write-Host $final
}

# ------------------------------------------------------------------ 8. 안내
Step '8. 완료'
if ($Mode -eq 'Local') {
    Write-Host "이 PC 에서 열 주소: $Base   (계정 예: teacher1 / parent1 / test1234)" -ForegroundColor Green
    Write-Host '로컬 전용이라 폰에서는 접속되지 않습니다. 폰으로 시연하려면 -Mode Serve 또는 -Mode Funnel 로 다시 실행하세요.'
} else {
    $url = [regex]::Match($final, 'https://[A-Za-z0-9.\-]+\.ts\.net').Value
    if ($url) { Write-Host "폰에서 열 주소: $url" -ForegroundColor Green } else { Warn '주소를 상태 출력에서 찾지 못했습니다. 위 tailscale serve status 를 보세요.' }
    if ($Mode -eq 'Funnel') {
        Write-Host '폰에 Tailscale 이 없어도 접속됩니다. QR: PC 에서 위 주소로 teacher1 로그인 → 「학생」 탭 → [QR 보기] (학부모 초대 화면 /join, 코드 EUM2026).'
        Warn '켠 직후 몇 분은 일부 폰에서 「보안 연결을 할 수 없음」이 날 수 있습니다. 시연 10분 전에 켜고 폰으로 한 번 확인하세요.'
        Warn '인터넷 누구나 접속 가능: 시드 계정 비밀번호가 고정값이니 진짜 내용은 넣지 말고, 끝나면 반드시 -Stop.'
    } else {
        Write-Host '폰은 Tailscale 앱이 켜져 있어야 접속됩니다. 설치(홈 화면 추가) 방법은 deploy\README.md 6번.'
    }
}
Write-Host '끄기: powershell -ExecutionPolicy Bypass -File deploy\start-demo.ps1 -Stop'
