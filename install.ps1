<#
.SYNOPSIS
  Installs the Conversation favorites plugin into a DeepSeek Harness profile.

.DESCRIPTION
  Copies this folder into the DSH plugin directory (~/.dsh/plugins) and links
  that installed copy into the profile, then asks you to restart the app. The
  original folder can be moved or deleted afterwards; the installed copy is
  what DSH loads. Running it again refreshes the installed copy; -Uninstall
  removes the registration.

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
$folderName = 'dsh-chat-favorites'
$sourceDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$pluginsRoot = Join-Path $env:USERPROFILE '.dsh\plugins'
$installDir = Join-Path $pluginsRoot $folderName
$profileDir = Join-Path $env:USERPROFILE (Join-Path '.dsh\profiles' $Profile)
$manifest = Join-Path $profileDir 'package.json'

Write-Host ''
Write-Host 'Conversation favorites - installer' -ForegroundColor Cyan
Write-Host "  source : $sourceDir"
Write-Host "  install: $installDir"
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

# The profile gets a real copy as well: DSH only has to resolve a folder, and a
# copy never breaks when the install folder is moved or replaced.
function Install-Copy([string]$from, [string]$to) {
  if (Test-Path $to) {
    Remove-Item $to -Recurse -Force
  }
  New-Item -ItemType Directory -Path $to -Force | Out-Null
  Get-ChildItem -LiteralPath $from -Force | ForEach-Object {
    Copy-Item -LiteralPath $_.FullName -Destination $to -Recurse -Force
  }
}

$scopeDir = Join-Path $profileDir 'node_modules\@local'
$linkDir = Join-Path $scopeDir $folderName

if ($Uninstall) {
  if ($json.dependencies.PSObject.Properties.Name -contains $packageName) {
    $json.dependencies.PSObject.Properties.Remove($packageName)
  }
  $bundles = @($bundles | Where-Object { $_ -ne $packageName })
  if (Test-Path $linkDir) {
    Remove-Item $linkDir -Recurse -Force
  }
  Write-Host 'Removed from the profile.'
  Write-Host "The installed copy is still at: $installDir"
} else {
  # Refresh the installed copy: DSH loads this one, not the source folder.
  $samePath = $false
  try {
    $samePath = ([System.IO.Path]::GetFullPath($sourceDir).TrimEnd('\') -ieq [System.IO.Path]::GetFullPath($installDir).TrimEnd('\'))
  } catch {
    $samePath = $false
  }
  if ($samePath) {
    Write-Host 'Source is already the install folder; skipping the copy.'
  } else {
    if (Test-Path $installDir) {
      Remove-Item $installDir -Recurse -Force
    }
    New-Item -ItemType Directory -Path $installDir -Force | Out-Null
    Get-ChildItem -LiteralPath $sourceDir -Force | Where-Object { $_.Name -notin @('.git', 'node_modules') } | ForEach-Object {
      Copy-Item -LiteralPath $_.FullName -Destination $installDir -Recurse -Force
    }
    Write-Host "Copied into: $installDir"
  }

  $json.dependencies | Add-Member -NotePropertyName $packageName -NotePropertyValue 'file:../../plugins/dsh-chat-favorites' -Force
  if ($bundles -notcontains $packageName) {
    $bundles += $packageName
  }
  New-Item -ItemType Directory -Path $scopeDir -Force | Out-Null
  Install-Copy $installDir $linkDir
  Write-Host "Copied into: $linkDir"
}

$json.dsh.profile | Add-Member -NotePropertyName bundles -NotePropertyValue $bundles -Force

$out = $json | ConvertTo-Json -Depth 20
$utf8 = New-Object System.Text.UTF8Encoding($false)
[System.IO.File]::WriteAllText($manifest, $out, $utf8)

Write-Host "Updated manifest: $manifest"
Write-Host ''
Write-Host 'Restart DeepSeek Harness to load the plugin.' -ForegroundColor Green
Write-Host ''
