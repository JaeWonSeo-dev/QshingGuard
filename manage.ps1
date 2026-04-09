param(
    [ValidateSet('up','infra','mobile','ngrok','deploy','stop','status','logs')]
    [string]$Command = 'up'
)

$ErrorActionPreference = 'Stop'

$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$MobileDir = Join-Path $Root 'mobile'
$NgrokExe = 'C:\ngrok\ngrok.exe'
$ServeScript = Join-Path $Root 'node_modules\serve\build\main.js'
$StateDir = Join-Path $Root '.manage'
$LogsDir = Join-Path $StateDir 'logs'
$StateFile = Join-Path $StateDir 'state.json'
$RpcUrl = 'http://127.0.0.1:8545'
$WebUrl = 'http://127.0.0.1:3000'
$NgrokApiUrl = 'http://127.0.0.1:4040/api/tunnels'

New-Item -ItemType Directory -Force -Path $StateDir | Out-Null
New-Item -ItemType Directory -Force -Path $LogsDir | Out-Null

function Write-Step($message) {
    Write-Host "`n==> $message" -ForegroundColor Cyan
}

function Read-State() {
    if (Test-Path $StateFile) {
        return Get-Content $StateFile -Raw | ConvertFrom-Json
    }
    return [pscustomobject]@{ processes = [pscustomobject]@{} }
}

function Save-State($state) {
    $state | ConvertTo-Json -Depth 10 | Set-Content -Path $StateFile -Encoding UTF8
}

function Remove-State() {
    if (Test-Path $StateFile) {
        Remove-Item $StateFile -Force
    }
}

function Test-ProcessAlive([int]$pid) {
    try {
        $null = Get-Process -Id $pid -ErrorAction Stop
        return $true
    } catch {
        return $false
    }
}

function Register-Process($name, $process, $stdoutLog, $stderrLog) {
    $state = Read-State
    $state.processes | Add-Member -NotePropertyName $name -NotePropertyValue ([pscustomobject]@{
        pid = $process.Id
        stdout = $stdoutLog
        stderr = $stderrLog
        startedAt = (Get-Date).ToString('o')
    }) -Force
    Save-State $state
}

function Start-ManagedProcess($name, $workingDir, $command) {
    $stdoutLog = Join-Path $LogsDir "$name.out.log"
    $stderrLog = Join-Path $LogsDir "$name.err.log"

    Write-Step "Starting $name"
    $process = Start-Process powershell -ArgumentList @(
        '-NoProfile',
        '-ExecutionPolicy', 'Bypass',
        '-Command', "Set-Location '$workingDir'; $command"
    ) -WorkingDirectory $workingDir -RedirectStandardOutput $stdoutLog -RedirectStandardError $stderrLog -PassThru

    Register-Process $name $process $stdoutLog $stderrLog
    Write-Host "$name started (PID $($process.Id))"
    Write-Host "  stdout: $stdoutLog"
    Write-Host "  stderr: $stderrLog"
}

function Wait-ForRpc([int]$timeoutSeconds = 30) {
    $deadline = (Get-Date).AddSeconds($timeoutSeconds)
    while ((Get-Date) -lt $deadline) {
        try {
            $payload = @{ jsonrpc = '2.0'; method = 'eth_chainId'; params = @(); id = 1 } | ConvertTo-Json -Compress
            $response = Invoke-RestMethod -Uri $RpcUrl -Method Post -ContentType 'application/json' -Body $payload -TimeoutSec 3
            if ($response.result) { return $true }
        } catch {
            Start-Sleep -Seconds 1
        }
    }
    return $false
}

function Wait-ForHttp($url, [int]$timeoutSeconds = 30) {
    $deadline = (Get-Date).AddSeconds($timeoutSeconds)
    while ((Get-Date) -lt $deadline) {
        try {
            $null = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 3
            return $true
        } catch {
            Start-Sleep -Seconds 1
        }
    }
    return $false
}

function Wait-ForNgrokUrl([int]$timeoutSeconds = 30) {
    $deadline = (Get-Date).AddSeconds($timeoutSeconds)
    while ((Get-Date) -lt $deadline) {
        try {
            $response = Invoke-RestMethod -Uri $NgrokApiUrl -TimeoutSec 3
            $public = $response.tunnels | Where-Object { $_.public_url -like 'https://*' } | Select-Object -First 1
            if ($public) { return $public.public_url }
        } catch {
            Start-Sleep -Seconds 1
        }
        Start-Sleep -Milliseconds 500
    }
    return $null
}

function Ensure-File($path, $message) {
    if (-not (Test-Path $path)) {
        throw $message
    }
}

function Start-HardhatNode() {
    Start-ManagedProcess 'hardhat' $Root 'npx hardhat node --hostname 0.0.0.0'
    Write-Step 'Waiting for Hardhat RPC'
    if (-not (Wait-ForRpc 30)) {
        throw 'Hardhat RPC did not become ready in time. Check .manage/logs/hardhat.err.log'
    }
    Write-Host 'Hardhat RPC ready' -ForegroundColor Green
}

function Run-Deploy() {
    Write-Step 'Deploying contract'
    & npm run deploy
    if ($LASTEXITCODE -ne 0) {
        throw 'Deploy failed'
    }
}

function Start-Web() {
    Ensure-File $ServeScript 'serve package not found. Run npm install in the project root first.'
    Start-ManagedProcess 'web' $Root "node '$ServeScript' frontend --listen 3000"
    Write-Step 'Waiting for web server'
    if (-not (Wait-ForHttp $WebUrl 30)) {
        throw 'Web server did not become ready in time. Check .manage/logs/web.err.log'
    }
    Write-Host 'Web server ready at http://localhost:3000' -ForegroundColor Green
}

function Start-Ngrok() {
    Ensure-File $NgrokExe "ngrok executable not found: $NgrokExe"
    Start-ManagedProcess 'ngrok' $Root "& '$NgrokExe' http 8545"
    Write-Step 'Waiting for ngrok tunnel'
    $publicUrl = Wait-ForNgrokUrl 30
    if (-not $publicUrl) {
        throw 'ngrok tunnel URL could not be detected. Check .manage/logs/ngrok.err.log'
    }

    $state = Read-State
    $state | Add-Member -NotePropertyName ngrokUrl -NotePropertyValue $publicUrl -Force
    Save-State $state

    Write-Host "ngrok public URL: $publicUrl" -ForegroundColor Green
}

function Start-MobileForeground() {
    Write-Step 'Starting Expo in current VSCode terminal'
    Set-Location $MobileDir
    & npx expo start
}

function Stop-All() {
    $state = Read-State
    foreach ($prop in $state.processes.PSObject.Properties) {
        $name = $prop.Name
        $pid = $prop.Value.pid
        if ($pid -and (Test-ProcessAlive $pid)) {
            Write-Host "Stopping $name (PID $pid)"
            Stop-Process -Id $pid -Force
        }
    }
    Remove-State
    Write-Host 'All managed processes stopped.' -ForegroundColor Green
}

function Show-Status() {
    $state = Read-State
    if (-not $state.processes.PSObject.Properties.Count) {
        Write-Host 'No managed processes recorded.'
        return
    }

    foreach ($prop in $state.processes.PSObject.Properties) {
        $name = $prop.Name
        $info = $prop.Value
        $alive = $false
        if ($info.pid) { $alive = Test-ProcessAlive $info.pid }
        Write-Host ("{0,-10} PID={1,-8} Alive={2}" -f $name, $info.pid, $alive)
    }

    if ($state.ngrokUrl) {
        Write-Host "ngrok URL: $($state.ngrokUrl)"
    }
}

function Show-Logs() {
    Get-ChildItem $LogsDir | Sort-Object LastWriteTime | Format-Table LastWriteTime, Name, Length -AutoSize
}

Set-Location $Root

switch ($Command) {
    'deploy' {
        Run-Deploy
    }
    'infra' {
        Start-HardhatNode
        Run-Deploy
        Start-Web
        Start-Ngrok
        Write-Host "`nInfrastructure is ready." -ForegroundColor Green
        Show-Status
    }
    'mobile' {
        Start-MobileForeground
    }
    'ngrok' {
        Start-Ngrok
    }
    'stop' {
        Stop-All
    }
    'status' {
        Show-Status
    }
    'logs' {
        Show-Logs
    }
    'up' {
        Start-HardhatNode
        Run-Deploy
        Start-Web
        Start-Ngrok

        Write-Host "`nEverything except Expo is ready." -ForegroundColor Green
        Write-Host 'Admin web: http://localhost:3000'

        $state = Read-State
        if ($state.ngrokUrl) {
            Write-Host "ngrok URL: $($state.ngrokUrl)"
            Write-Host 'Use this ngrok URL in the mobile app if you are outside the local Wi-Fi.'
        }

        Start-MobileForeground
    }
}
