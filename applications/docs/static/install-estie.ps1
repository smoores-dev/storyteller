#requires -Version 5.1
$ErrorActionPreference = "Stop"

if ($PSVersionTable.PSVersion.Major -lt 7) {
  [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
}

$packageUrl = "https://gitlab.com/api/v4/projects/storyteller-platform%2Fstoryteller/packages/generic/estie/latest"
$assetName = "estie-windows-x64.exe"

if ([string]::IsNullOrWhiteSpace($env:LOCALAPPDATA)) {
  throw "LOCALAPPDATA is not set; cannot determine the user installation directory."
}
if (-not ([Environment]::Is64BitOperatingSystem) -or $env:PROCESSOR_ARCHITECTURE -ne "AMD64") {
  throw "This installer supports 64-bit x64 Windows only."
}

$installDir = Join-Path $env:LOCALAPPDATA "Programs\estie"
$installPath = Join-Path $installDir "estie.exe"
$tempDir = Join-Path ([System.IO.Path]::GetTempPath()) ("estie-install-" + [guid]::NewGuid().ToString("N"))
$tempInstallPath = $null

New-Item -ItemType Directory -Path $tempDir -Force | Out-Null

try {
  $downloadPath = Join-Path $tempDir $assetName
  Write-Host "Downloading $assetName"
  $expectedChecksum = ""
  $webClient = New-Object System.Net.WebClient
  try {
    $webClient.DownloadFile("$packageUrl/$assetName", $downloadPath)
    if ($null -ne $webClient.ResponseHeaders) {
      $expectedChecksum = $webClient.ResponseHeaders["X-Checksum-SHA256"]
    }
  } finally {
    $webClient.Dispose()
  }

  if (-not (Test-Path $downloadPath) -or (Get-Item $downloadPath).Length -eq 0) {
    throw "The downloaded file is empty."
  }

  $expectedChecksum = ([string]$expectedChecksum).Trim()

  if ($expectedChecksum) {
    $actualChecksum = (Get-FileHash -Algorithm SHA256 -Path $downloadPath).Hash
    if ($actualChecksum -ne $expectedChecksum) {
      throw "Checksum mismatch; the existing installation was not changed."
    }
    Write-Host "Checksum verified."
  } else {
    Write-Warning "GitLab did not provide a checksum; continuing without checksum verification."
  }

  New-Item -ItemType Directory -Path $installDir -Force | Out-Null
  $tempInstallPath = Join-Path $installDir (".estie-" + [guid]::NewGuid().ToString("N") + ".tmp")
  Copy-Item $downloadPath $tempInstallPath -Force
  Move-Item $tempInstallPath $installPath -Force
  $tempInstallPath = $null
  Write-Host "Installed estie at $installPath"

  try {
    $userPath = [Environment]::GetEnvironmentVariable("Path", "User")
    if ([string]::IsNullOrWhiteSpace($userPath)) {
      $pathEntries = @()
    } else {
      $pathEntries = @(([string]$userPath) -split ";")
    }
    if ($pathEntries -notcontains $installDir) {
      $pathEntries += $installDir
      [Environment]::SetEnvironmentVariable("Path", ($pathEntries -join ";"), "User")
    }
  } catch {
    Write-Warning "Could not update your user PATH: $($_.Exception.Message)"
  }

  $currentPathEntries = @(([string]$env:Path) -split ";")
  if ($currentPathEntries -notcontains $installDir) {
    $env:Path = "$installDir;$env:Path"
  }
  Write-Host "Open a new terminal if estie is not found immediately."
} finally {
  if ($tempInstallPath -and (Test-Path $tempInstallPath)) {
    Remove-Item $tempInstallPath -Force -ErrorAction SilentlyContinue
  }
  Remove-Item $tempDir -Recurse -Force -ErrorAction SilentlyContinue
}
