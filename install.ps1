<#
.SYNOPSIS
  Installs the Conversation favorites plugin into a DeepSeek Harness profile.

.DESCRIPTION
  Links this folder into <profile>/node_modules and registers the bundle in the
  profile manifest, then asks you to restart the app. Running it again updates
  the registration; -Uninstall removes it.

.EXAMPLE
  .\install.ps1

.EXAMPLE
  .\install.ps1 -Profile work

.EXAMPLE
  .\install.ps1 -Uninstall
#>
[CmdletBinding()]
param(
  [string]$Profile = 'desktop',
  [switch]$Uninstall
)

$ErrorActionPreference = 'Stop'

$packageName = '@local/dsh-chat-favorites'
$packageDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$profileDir = Join-Path $env:USERPROFILE (Join-Path '.dsh\profiles' $Profile)
$manifest = Join-Path $profileDir 'package.json'

Write-Host ''
Write-Host 'Conversation favorites - installer' -ForegroundColor Cyan
Write-Host "  plugin : $packageDir"
Write-Host "  profile: $profileDir"
Write-Host ''

if (-not (Test-Path $manifest)) {
  Write-Host "Profile not found: $profileDir" -ForegroundColor Red
  Write-Host 'Start DeepSeek Harness once, or pass -Profile <name>.'
  exit 1
}

$stamp = Get-Date -Format 'yyyyMMddHHmmss'
Copy-Item $manifest "$manifest.bak-$stamp"
Write-Host "Backed up manifest: package.json.bak-$stamp"

$json = Get-Content $manifest -Raw | ConvertFrom-Json
if ($null -eq $json.dependencies) {
  $json | Add-Member -NotePropertyName dependencies -NotePropertyValue ([pscustomobject]@{})
}
if ($null -eq $json.dsh) {
  $json | Add-Member -NotePropertyName dsh -NotePropertyValue ([pscustomobject]@{})
}
if ($null -eq $json.dsh.profile) {
  $json.dsh | Add-Member -NotePropertyName profile -NotePropertyValue ([pscustomobject]@{})
}

$bundles = @()
if ($null -ne $json.dsh.profile.bundles) {
  $bundles = @($json.dsh.profile.bundles)
}

$scopeDir = Join-Path $profileDir 'node_modules\@local'
$linkDir = Join-Path $scopeDir 'dsh-chat-favorites'

if ($Uninstall) {
  if ($json.dependencies.PSObject.Properties.Name -contains $packageName) {
    $json.dependencies.PSObject.Properties.Remove($packageName)
  }
  $bundles = @($bundles | Where-Object { $_ -ne $packageName })
  if (Test-Path $linkDir) {
    (Get-Item $linkDir).Delete()
  }
  Write-Host 'Removed from the profile.'
} else {
  $link = 'link:' + ($packageDir -replace '\\', '/')
  $json.dependencies | Add-Member -NotePropertyName $packageName -NotePropertyValue $link -Force
  if ($bundles -notcontains $packageName) {
    $bundles += $packageName
  }
  if (Test-Path $linkDir) {
    (Get-Item $linkDir).Delete()
  }
  New-Item -ItemType Directory -Path $scopeDir -Force | Out-Null
  New-Item -ItemType Junction -Path $linkDir -Target $packageDir | Out-Null
  Write-Host "Linked to: $linkDir"
}

$json.dsh.profile | Add-Member -NotePropertyName bundles -NotePropertyValue $bundles -Force

$out = $json | ConvertTo-Json -Depth 20
$utf8 = New-Object System.Text.UTF8Encoding($false)
[System.IO.File]::WriteAllText($manifest, $out, $utf8)

Write-Host "Updated manifest: $manifest"
Write-Host ''
Write-Host 'Restart DeepSeek Harness to load the plugin.' -ForegroundColor Green
Write-Host ''
