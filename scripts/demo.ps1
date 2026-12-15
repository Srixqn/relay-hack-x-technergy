# Starts or stops the Video Publisher demo. Only ever touches ports 3100 and 8100,
# and only processes whose command line points inside this demo's own folder.
param([Parameter(Mandatory = $true)][ValidateSet("start", "stop")] [string]$Action, [switch]$NoBrowser)

$ErrorActionPreference = "Stop"
$Root = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$Py = Join-Path $Root "backend\.venv\Scripts\python.exe"
$Logs = Join-Path $Root "logs"
$Ports = @(8100, 3100)

function Get-DemoProcesses([int]$Port) {
    $found = @()
    $conns = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
    foreach ($c in $conns) {
        $p = Get-CimInstance Win32_Process -Filter "ProcessId=$($c.OwningProcess)" -ErrorAction SilentlyContinue
        if ($p) { $found += $p }
    }
    return $found
}

function Test-IsDemo($proc) {
    return ($proc.CommandLine -and $proc.CommandLine.ToLower().Contains($Root.ToLower()))
}

if ($Action -eq "stop") {
    $stopped = 0
    foreach ($port in $Ports) {
        foreach ($p in (Get-DemoProcesses $port)) {
            if (-not (Test-IsDemo $p)) {
                Write-Host "Port $port is used by another program (PID $($p.ProcessId)); leaving it alone."
                continue
            }
            # The venv launcher is the parent of the real python process; stop both.
            $parent = Get-CimInstance Win32_Process -Filter "ProcessId=$($p.ParentProcessId)" -ErrorAction SilentlyContinue
            Stop-Process -Id $p.ProcessId -Force -ErrorAction SilentlyContinue
            if ($parent -and (Test-IsDemo $parent)) {
                Stop-Process -Id $parent.ProcessId -Force -ErrorAction SilentlyContinue
            }
            Write-Host "Stopped Video Publisher on port $port (PID $($p.ProcessId))."
            $stopped++
        }
    }
    if ($stopped -eq 0) { Write-Host "Video Publisher was not running." }
    exit 0
}

# ---------- start ----------
foreach ($port in $Ports) {
    $procs = Get-DemoProcesses $port
    foreach ($p in $procs) {
        if (Test-IsDemo $p) {
            Write-Host "Video Publisher is already running on port $port."
        } else {
            Write-Host "ERROR: port $port is already used by another program (PID $($p.ProcessId))."
            Write-Host "Close that program first. Nothing was started."
            exit 1
        }
    }
}

if (-not (Test-Path $Py)) {
    Write-Host "First run: installing the demo's own Python packages (one minute)..."
    $base = (Get-Command py -ErrorAction SilentlyContinue)
    if ($base) { & py -3.11 -m venv (Join-Path $Root "backend\.venv") } else { & python -m venv (Join-Path $Root "backend\.venv") }
    & $Py -m pip install -q -r (Join-Path $Root "backend\requirements.txt")
}
if (-not (Test-Path (Join-Path $Root ".env"))) {
    Copy-Item (Join-Path $Root ".env.example") (Join-Path $Root ".env")
    Write-Host "Created .env from .env.example. Add your Google Client ID and Secret to it."
}
New-Item -ItemType Directory -Force $Logs | Out-Null

if (-not (Get-DemoProcesses 8100)) {
    Start-Process -FilePath $Py -ArgumentList "`"$Root\backend\run.py`"" -WorkingDirectory "$Root\backend" `
        -WindowStyle Hidden -RedirectStandardOutput "$Logs\backend.out.log" -RedirectStandardError "$Logs\backend.log"
}
if (-not (Get-DemoProcesses 3100)) {
    Start-Process -FilePath $Py -ArgumentList "`"$Root\frontend\serve.py`"" -WorkingDirectory "$Root\frontend" `
        -WindowStyle Hidden -RedirectStandardOutput "$Logs\frontend.log" -RedirectStandardError "$Logs\frontend.err.log"
}

Write-Host "Waiting for the demo to start..."
$ready = $false
for ($i = 0; $i -lt 40; $i++) {
    try {
        $b = Invoke-WebRequest "http://127.0.0.1:8100/api/health" -UseBasicParsing -TimeoutSec 2
        $f = Invoke-WebRequest "http://127.0.0.1:3100/" -UseBasicParsing -TimeoutSec 2
        if ($b.StatusCode -eq 200 -and $f.StatusCode -eq 200) { $ready = $true; break }
    } catch { }
    Start-Sleep -Milliseconds 500
}
if (-not $ready) {
    Write-Host "ERROR: the demo did not start. See the logs folder: $Logs"
    exit 1
}
Write-Host "Video Publisher is running: http://localhost:3100"
if (-not $NoBrowser) { Start-Process "http://localhost:3100" }
