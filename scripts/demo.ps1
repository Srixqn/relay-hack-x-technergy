# Starts or stops Video Publisher. Works from any folder: every path is relative to this file.
#   demo.ps1 start            -> LIVE mode (real YouTube, needs Google credentials in .env)
#   demo.ps1 start -Mock      -> MOCK mode (fake YouTube, no credentials, nothing uploaded)
#   demo.ps1 stop             -> stops only this copy of Video Publisher
# Stop only touches processes that listen on this app's ports AND run from this folder.
param(
    [Parameter(Mandatory = $true)][ValidateSet("start", "stop")] [string]$Action,
    [switch]$Mock,
    [switch]$NoBrowser
)

$ErrorActionPreference = "Stop"
$Root = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path.TrimEnd("\")
$Backend = Join-Path $Root "backend"
$Frontend = Join-Path $Root "frontend"
$Venv = Join-Path $Backend ".venv"
$Py = Join-Path $Venv "Scripts\python.exe"
$Logs = Join-Path $Root "logs"
$Data = Join-Path $Root "data"
$EnvFile = Join-Path $Root ".env"
$Requirements = Join-Path $Backend "requirements.txt"

function Read-EnvFile {
    $values = @{}
    if (Test-Path $EnvFile) {
        foreach ($line in Get-Content $EnvFile) {
            $t = $line.Trim()
            if ($t -and -not $t.StartsWith("#") -and $t.Contains("=")) {
                $i = $t.IndexOf("=")
                $values[$t.Substring(0, $i).Trim()] = $t.Substring($i + 1).Trim().Trim('"').Trim("'")
            }
        }
    }
    return $values
}

function Get-PortSetting($values, [string]$key, [int]$default) {
    $n = 0
    if ($values.ContainsKey($key) -and [int]::TryParse($values[$key], [ref]$n) -and $n -gt 0) { return $n }
    return $default
}

function Get-Listeners([int]$Port) {
    $found = @()
    $conns = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
    foreach ($c in $conns) {
        $p = Get-CimInstance Win32_Process -Filter "ProcessId=$($c.OwningProcess)" -ErrorAction SilentlyContinue
        if ($p) { $found += $p }
    }
    return $found
}

function Test-IsThisApp($proc) {
    return ($proc.CommandLine -and $proc.CommandLine.ToLower().Contains(($Root + "\").ToLower()))
}

function Find-BasePython {
    # Prefer the Windows "py" launcher with a well-tested version, then any python on PATH.
    $candidates = @()
    if (Get-Command py -ErrorAction SilentlyContinue) {
        foreach ($v in @("3.12", "3.13", "3.11", "3.10", "3")) { $candidates += , @("py", "-$v") }
    }
    if (Get-Command python -ErrorAction SilentlyContinue) { $candidates += , @("python") }
    foreach ($c in $candidates) {
        try {
            $exe = $c[0]; $rest = @($c | Select-Object -Skip 1)
            $ok = & $exe @rest -c "import sys; print(sys.version_info >= (3, 10))" 2>$null
            if ($LASTEXITCODE -eq 0 -and "$ok".Trim() -eq "True") { return , $c }
        } catch { }
    }
    return $null
}

function Initialize-Environment {
    foreach ($dir in @($Logs, $Data, (Join-Path $Data "uploads"))) {
        New-Item -ItemType Directory -Force $dir | Out-Null
    }
    if (-not (Test-Path $EnvFile)) {
        Copy-Item (Join-Path $Root ".env.example") $EnvFile
        Write-Host "Created .env from .env.example."
    }

    # A virtual environment copied from another folder or computer may not run: rebuild it.
    $venvOk = $false
    if (Test-Path $Py) {
        try { & $Py -c "import sys" 2>$null; $venvOk = ($LASTEXITCODE -eq 0) } catch { $venvOk = $false }
    }
    if (-not $venvOk) {
        if (Test-Path $Venv) { Remove-Item -Recurse -Force $Venv }
        $base = Find-BasePython
        if (-not $base) {
            Write-Host "ERROR: Python 3.10 or newer was not found."
            Write-Host "Install it from https://www.python.org/downloads/ (tick 'Add python.exe to PATH'), then run this again."
            exit 1
        }
        Write-Host "Creating the app's private Python environment..."
        $exe = $base[0]; $rest = @($base | Select-Object -Skip 1)
        & $exe @rest -m venv $Venv
        if ($LASTEXITCODE -ne 0 -or -not (Test-Path $Py)) { Write-Host "ERROR: could not create backend\.venv"; exit 1 }
    }

    # Install or update packages whenever requirements.txt has changed (or never installed).
    $stamp = Join-Path $Venv "requirements.sha256"
    $want = (Get-FileHash $Requirements -Algorithm SHA256).Hash
    $have = if (Test-Path $stamp) { (Get-Content $stamp -Raw).Trim() } else { "" }
    & $Py -c "import fastapi, uvicorn, httpx, dotenv" 2>$null
    if ($LASTEXITCODE -ne 0 -or $have -ne $want) {
        Write-Host "Installing Python packages (needs internet, about a minute)..."
        & $Py -m pip install --disable-pip-version-check -q -r $Requirements
        if ($LASTEXITCODE -ne 0) { Write-Host "ERROR: package installation failed. Check the internet connection."; exit 1 }
        Set-Content -Path $stamp -Value $want -Encoding ascii
    }
}

$envValues = Read-EnvFile
$BackendPort = Get-PortSetting $envValues "VP_BACKEND_PORT" 8100
$FrontendPort = Get-PortSetting $envValues "VP_FRONTEND_PORT" 3100

# ---------- stop ----------
if ($Action -eq "stop") {
    $stopped = 0
    foreach ($port in (@($BackendPort, $FrontendPort, 8100, 3100) | Select-Object -Unique)) {
        foreach ($p in (Get-Listeners $port)) {
            if (-not (Test-IsThisApp $p)) {
                Write-Host "Port $port is used by another program (PID $($p.ProcessId)); leaving it alone."
                continue
            }
            # The venv launcher is the parent of the real python process; stop both.
            $parent = Get-CimInstance Win32_Process -Filter "ProcessId=$($p.ParentProcessId)" -ErrorAction SilentlyContinue
            Stop-Process -Id $p.ProcessId -Force -ErrorAction SilentlyContinue
            if ($parent -and (Test-IsThisApp $parent)) {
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
$modeName = if ($Mock) { "MOCK" } else { "LIVE" }
foreach ($port in @($BackendPort, $FrontendPort)) {
    foreach ($p in (Get-Listeners $port)) {
        if (-not (Test-IsThisApp $p)) {
            Write-Host "ERROR: port $port is already used by another program (PID $($p.ProcessId))."
            Write-Host "Close that program, or choose other ports in .env (VP_BACKEND_PORT / VP_FRONTEND_PORT)."
            exit 1
        }
    }
}

$running = @(Get-Listeners $BackendPort | Where-Object { Test-IsThisApp $_ })
if ($running.Count -gt 0) {
    $isMock = [bool]($running | Where-Object { $_.CommandLine -match "mock\\server\.py" })
    if ($isMock -ne [bool]$Mock) {
        $other = if ($isMock) { "MOCK" } else { "LIVE" }
        Write-Host "Video Publisher is already running in $other mode."
        Write-Host "Run STOP_DEMO.bat first, then start $modeName mode."
        exit 1
    }
}

if ($running.Count -eq 0) {
    Initialize-Environment  # not while running: Windows locks package files that are in use
    if ($Mock) {
        $argList = @("`"$Backend\mock\server.py`""); $log = "mock-backend"
    } else {
        $argList = @("`"$Backend\run.py`""); $log = "backend"
    }
    Start-Process -FilePath $Py -ArgumentList $argList -WorkingDirectory $Backend -WindowStyle Hidden `
        -RedirectStandardOutput "$Logs\$log.out.log" -RedirectStandardError "$Logs\$log.log"
}
if (-not (Get-Listeners $FrontendPort | Where-Object { Test-IsThisApp $_ })) {
    Start-Process -FilePath $Py -ArgumentList "`"$Frontend\serve.py`"" -WorkingDirectory $Frontend `
        -WindowStyle Hidden -RedirectStandardOutput "$Logs\frontend.log" -RedirectStandardError "$Logs\frontend.err.log"
}

Write-Host "Starting Video Publisher ($modeName mode)..."
$ready = $false
for ($i = 0; $i -lt 60; $i++) {
    try {
        $b = Invoke-WebRequest "http://127.0.0.1:$BackendPort/api/health" -UseBasicParsing -TimeoutSec 2
        $f = Invoke-WebRequest "http://127.0.0.1:$FrontendPort/" -UseBasicParsing -TimeoutSec 2
        if ($b.StatusCode -eq 200 -and $f.StatusCode -eq 200) { $ready = $true; break }
    } catch { }
    Start-Sleep -Milliseconds 500
}
if (-not $ready) {
    Write-Host "ERROR: Video Publisher did not start. See the logs folder: $Logs"
    exit 1
}
$url = "http://localhost:$FrontendPort"
Write-Host "Video Publisher is running in $modeName mode: $url"
if ($Mock) { Write-Host "MOCK MODE: YouTube is simulated. Nothing will be uploaded." }
if (-not $NoBrowser) { Start-Process $url }
