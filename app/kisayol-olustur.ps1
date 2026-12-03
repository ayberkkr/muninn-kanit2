# Creates "Muninn Proof" shortcuts on the Desktop and in the Start menu.
# They run app/muninn_proof_app.py with pythonw (no console window).
# Usage (from the repo root):  powershell -ExecutionPolicy Bypass -File app\kisayol-olustur.ps1
$ErrorActionPreference = 'Stop'

$appDir = $PSScriptRoot
$script = Join-Path $appDir 'muninn_proof_app.py'
$icon   = Join-Path $appDir 'muninn-proof.ico'

$pythonw = Get-Command pythonw.exe -ErrorAction SilentlyContinue
if (-not $pythonw) { throw 'pythonw.exe not found on PATH. Install Python 3.11+ (python.org) and try again.' }

$shell = New-Object -ComObject WScript.Shell
$targets = @(
  (Join-Path ([Environment]::GetFolderPath('Desktop')) 'Muninn Proof.lnk'),
  (Join-Path ([Environment]::GetFolderPath('Programs')) 'Muninn Proof.lnk')
)
foreach ($path in $targets) {
  $lnk = $shell.CreateShortcut($path)
  $lnk.TargetPath       = $pythonw.Source
  $lnk.Arguments        = '"' + $script + '"'
  $lnk.WorkingDirectory = Split-Path $appDir -Parent
  $lnk.IconLocation     = $icon + ',0'
  $lnk.Description      = 'Muninn Proof: expert-signed memory (local demo)'
  $lnk.Save()
  Write-Output "created: $path"
}
