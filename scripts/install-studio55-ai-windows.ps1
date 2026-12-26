param(
    [switch]$DownloadOnly,
    [switch]$SkipDesktopApps,
    [switch]$PullTextModel
)

$ErrorActionPreference = 'Stop'
if ($env:OS -ne 'Windows_NT' -or -not [Environment]::Is64BitOperatingSystem -or
    ($env:PROCESSOR_ARCHITECTURE -eq 'ARM64') -or ($env:PROCESSOR_ARCHITEW6432 -eq 'ARM64')) {
    throw 'Questo pacchetto è per Windows x64.'
}

$root = Join-Path $env:LOCALAPPDATA 'Studio55AI'
$runtime = Join-Path $root 'stable-diffusion-cpu'
New-Item -ItemType Directory -Path $root -Force | Out-Null

function Receive-VerifiedFile($Name, $Url, $ExpectedHash) {
    $filename = Join-Path $root $Name
    if ((Test-Path -LiteralPath $filename) -and
        (Get-FileHash -LiteralPath $filename -Algorithm SHA256).Hash -eq $ExpectedHash) {
        return $filename
    }
    $partial = $filename + '.partial'
    curl.exe --fail --location --retry 3 --silent --show-error --output $partial $Url
    if ($LASTEXITCODE -ne 0) { throw "Download interrotto per $Name." }
    if ((Get-FileHash -LiteralPath $partial -Algorithm SHA256).Hash -ne $ExpectedHash) {
        throw "SHA256 non corrispondente per $Name. Il file non verrà eseguito."
    }
    Move-Item -LiteralPath $partial -Destination $filename -Force
    return $filename
}

$sdZip = Receive-VerifiedFile 'stable-diffusion-cpu.zip' `
    'https://github.com/leejet/stable-diffusion.cpp/releases/download/master-1218-1f84309/sd-master-1f84309-bin-win-cpu-x64.zip' `
    '9b6e7e1c28bc116352c8b18982409292fea04c24dc3df5f57621122549331c78'
$model = Receive-VerifiedFile 'sd-v1-5-q4.gguf' `
    'https://huggingface.co/second-state/stable-diffusion-v1-5-GGUF/resolve/main/stable-diffusion-v1-5-pruned-emaonly-Q4_0.gguf?download=true' `
    'b8944e9fe0b69b36ae1b5bb0185b3a7b8ef14347fe0fa9af6c64c4829022261f'
if (-not $SkipDesktopApps) {
    $openDesign = Receive-VerifiedFile 'OpenDesign-0.27.4.exe' `
        'https://github.com/nexu-io/open-design/releases/download/open-design-v0.27.4/open-design-0.27.4-win-x64-setup.exe' `
        '1be3dd03ca75355cb6b4e75c092ffc64eeb2c47e13cbc394a1e095912fdef416'
    $ollama = Receive-VerifiedFile 'Ollama-0.40.21.exe' `
        'https://github.com/ollama/ollama/releases/download/v0.40.21/OllamaSetup.exe' `
        '613c3d713a2b2e40a24782a96a36748260e147c847d7be2d38a1666752db5cd2'
}
if ($DownloadOnly) {
    Write-Output "File verificati e scaricati in $root. Esegui lo script senza -DownloadOnly per installarli."
    exit
}

Expand-Archive -LiteralPath $sdZip -DestinationPath $runtime -Force
$server = Get-ChildItem -LiteralPath $runtime -Recurse -Filter 'sd-server.exe' | Select-Object -First 1
if (-not $server) { throw 'Eseguibile sd-server.exe non trovato nel pacchetto ufficiale.' }
$launcher = Join-Path $root 'Avvia-Studio55-Immagini.cmd'
@"
@echo off
cd /d "$($server.DirectoryName)"
"$($server.FullName)" --listen-ip 127.0.0.1 --listen-port 7860 --cors-origins "https://studio55-cloud.quadrellif90.workers.dev,http://127.0.0.1:3000" --model "$model"
"@ | Set-Content -LiteralPath $launcher -Encoding ASCII

if (-not $SkipDesktopApps) {
    $currentOrigins = [Environment]::GetEnvironmentVariable('OLLAMA_ORIGINS', 'User')
    $origins = (@($currentOrigins -split ',') + @('https://studio55-cloud.quadrellif90.workers.dev', 'http://127.0.0.1:3000') |
        ForEach-Object { $_.Trim() } | Where-Object { $_ } | Select-Object -Unique) -join ','
    [Environment]::SetEnvironmentVariable('OLLAMA_ORIGINS', $origins, 'User')
    $env:OLLAMA_ORIGINS = $origins
    foreach ($installer in @($openDesign, $ollama)) {
        $process = Start-Process -FilePath $installer -Wait -PassThru
        if ($process.ExitCode -ne 0) { throw "Installazione interrotta per $installer." }
    }
    if ($PullTextModel) {
        $ollamaCommand = Get-Command ollama.exe -ErrorAction SilentlyContinue
        $ollamaBinary = if ($ollamaCommand) { $ollamaCommand.Source } else { Join-Path $env:LOCALAPPDATA 'Programs\Ollama\ollama.exe' }
        if (-not (Test-Path -LiteralPath $ollamaBinary)) { throw 'Ollama è stato installato. Aprilo e avvia ollama pull qwen3:4b.' }
        & $ollamaBinary pull qwen3:4b
        if ($LASTEXITCODE -ne 0) { throw 'Avvia Ollama e ripeti ollama pull qwen3:4b.' }
    }
}
Write-Output "Per avviare il motore immagini apri $launcher. In Studio55 scegli Stable Diffusion locale."
