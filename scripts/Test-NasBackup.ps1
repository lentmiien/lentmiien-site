#requires -Version 5.1
# Manual Windows SMB probe. See documentation/README-Backups.md for enrollment.
[CmdletBinding()]
param(
  [Parameter(Mandatory)]
  [ValidateLength(1, 128)]
  [ValidatePattern('\A[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*\z')]
  [string]$Nas,
  [switch]$SaveCredential
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$stage = 'Windows credential setup'
try {
  if ([Environment]::OSVersion.Platform -ne [PlatformID]::Win32NT) { throw 'Windows required' }
  $user = 'lentmiien_backup'
  $folder = Join-Path $env:LOCALAPPDATA 'LentmiienBackup'
  $credentialPath = Join-Path $folder "nas-$Nas.xml"
  if ($SaveCredential) {
    $password = Read-Host "NAS password for $user on $Nas" -AsSecureString
    $credential = [pscredential]::new($user, $password)
  } else {
    $stage = 'loading credential (run with -SaveCredential first)'
    $credential = Import-Clixml -LiteralPath $credentialPath
  }
  if ($credential -isnot [pscredential] -or $credential.UserName -cne $user -or !$credential.Password.Length) {
    throw 'Invalid credential'
  }

  $stage = 'SMB connection (check address, login and existing Windows sessions)'
  $id = [guid]::NewGuid().ToString('N')
  $drive = New-PSDrive -Name "Nas$id" -PSProvider FileSystem -Root "\\$Nas\LentmiienBackup" -Credential $credential -Scope Script
  try {
    $stage = 'running Node.js file test'
    node (Join-Path $PSScriptRoot 'test-nas-backup.js') $Nas
    $result = $LASTEXITCODE
  } finally {
    try { Remove-PSDrive -Name $drive.Name -Scope Script } catch {
      $stage = 'removing temporary PowerShell drive'
      throw
    }
  }

  if ($result -ne 0) { exit $result }
  if ($SaveCredential) {
    $stage = 'saving Windows credential'
    [IO.Directory]::CreateDirectory($folder) | Out-Null
    $credential | Export-Clixml -LiteralPath $credentialPath
    Write-Output 'Credential saved for this Windows user and PC.'
  }
} catch {
  [Console]::Error.WriteLine("NAS test failed during $stage.")
  try {
    $logger = Join-Path $PSScriptRoot '..\utils\logger.js'
    node -e "require(process.argv[1]).error('NAS connection test failed', {category:'backup:nas',metadata:{stage:process.argv[2]}})" $logger $stage
  } catch {
    [Console]::Error.WriteLine('Could not record NAS test failure in application logs.')
  }
  exit 1
}
