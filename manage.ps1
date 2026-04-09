param(
    [ValidateSet('up','infra','mobile','ngrok','deploy')]
    [string]$Command = 'up'
)

$ErrorActionPreference = 'Stop'

$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$MobileDir = Join-Path $Root 'mobile'
$NgrokExe = 'C:\ngrok\ngrok.exe'
$ServeScript = Join-Path $Root 'node_modules\serve\build\main.js'
$RpcUrl = 'http://127.0.0.1:8545'

function Write-Step($message) {
    Write-Host "`n==> $message" -ForegroundColor Cyan
}

function Start-ManagedWindow($title, $workingDir, $command) {
    $escapedDir = $workingDir.Replace("'", "''")
    $fullCommand = "Set-Location '$escapedDir'; $command"
    Start-Process powershell -ArgumentList @(
        '-NoExit',
        '-ExecutionPolicy', 'Bypass',
        '-Command', $fullCommand
    ) -WorkingDirectory $workingDir -WindowStyle Normal | Out-Null
}

function Wait-ForRpc($url, [int]$timeoutSeconds = 30) {
    $deadline = (Get-Date).AddSeconds($timeoutSeconds)
    while ((Get-Date) -lt $deadline) {
        try {
            $payload = @{ jsonrpc = '2.0'; method = 'eth_chainId'; params = @(); id = 1 } | ConvertTo-Json -Compress
            $response = Invoke-RestMethod -Uri $url -Method Post -ContentType 'application/json' -Body $payload -TimeoutSec 3
            if ($response.result) {
                return $true
            }
        } catch {
            Start-Sleep -Seconds 1
        }
    }
    return $false
}

function Ensure-ServeInstalled() {
    if (-not (Test-Path $ServeScript)) {
        throw 'serve package not found. Run npm install in the project root first.'
    }
}

function Start-HardhatNode() {
    Write-Step 'Opening Hardhat node window'
    Start-ManagedWindow 'Qshing Hardhat Node' $Root 'npx hardhat node --hostname 0.0.0.0'

    Write-Step 'Waiting for RPC to become ready'
    if (-not (Wait-ForRpc $RpcUrl 30)) {
        throw "Could not connect to Hardhat RPC at $RpcUrl. Check the node window logs."
    }
    Write-Host 'Hardhat RPC is ready' -ForegroundColor Green
}

function Run-Deploy() {
    Write-Step 'Deploying smart contract'
    & npm run deploy
    if ($LASTEXITCODE -ne 0) {
        throw 'Deploy failed'
    }
}

function Start-Web() {
    Ensure-ServeInstalled
    Write-Step 'Opening admin web server window (http://localhost:3000)'
    Start-ManagedWindow 'Qshing Web' $Root "node '$ServeScript' frontend --listen 3000"
}

function Start-Mobile() {
    Write-Step 'Opening Expo dev server window'
    Start-ManagedWindow 'Qshing Mobile' $MobileDir 'npx expo start'
}

function Start-Ngrok() {
    if (-not (Test-Path $NgrokExe)) {
        throw "ngrok executable not found: $NgrokExe"
    }
    Write-Step 'Opening ngrok window for port 8545'
    Start-ManagedWindow 'Qshing ngrok' $Root "& '$NgrokExe' http 8545"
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
    }
    'mobile' {
        Start-Mobile
    }
    'ngrok' {
        Start-Ngrok
    }
    'up' {
        Start-HardhatNode
        Run-Deploy
        Start-Web
        Start-Mobile
        Write-Host "`nAll default services have been started." -ForegroundColor Green
        Write-Host '- Admin web: http://localhost:3000'
        Write-Host '- Mobile: check the Expo window'
        Write-Host '- For external phone testing, run ./manage ngrok as well'
    }
}
