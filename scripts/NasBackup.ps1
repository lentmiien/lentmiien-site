#requires -Version 5.1
[CmdletBinding()]
param(
  [Parameter(Mandatory, Position=0)]
  [ValidateSet('Configure','Init','Backup','List','Restore','Check')]
  [string]$Action,
  [string]$Snapshot = 'latest',
  [switch]$ImportMongo,
  [switch]$SkipLocalAI
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$nas = '192.168.0.45'
$folder = Join-Path $env:LOCALAPPDATA 'LentmiienBackup'
$settings = Join-Path $folder 'backup.xml'
$program = Join-Path $PSScriptRoot 'nas-backup.js'
$OutputEncoding = [Text.UTF8Encoding]::new($false)

function Read-BackupSecret([Security.SecureString]$Value) {
  return [pscredential]::new('local', $Value).GetNetworkCredential().Password
}

if ($SkipLocalAI -and $Action -ne 'Configure') { throw 'Use -SkipLocalAI only with Configure.' }
if ($ImportMongo -and $Action -ne 'Restore') { throw 'Use -ImportMongo only with Restore.' }
if ($Action -eq 'Configure') {
  [IO.Directory]::CreateDirectory($folder) | Out-Null
  if ((Get-Item -LiteralPath $folder).Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Unsafe work directory' }
  # Restrict staging, recovered data and credentials to the operator, SYSTEM and administrators.
  $acl = New-Object Security.AccessControl.DirectorySecurity
  $acl.SetAccessRuleProtection($true, $false)
  foreach ($sid in @([Security.Principal.WindowsIdentity]::GetCurrent().User.Value,'S-1-5-18','S-1-5-32-544')) {
    $identity = [Security.Principal.SecurityIdentifier]::new($sid)
    $acl.AddAccessRule([Security.AccessControl.FileSystemAccessRule]::new($identity,'FullControl','ContainerInherit,ObjectInherit','None','Allow'))
  }
  # Persist only the access rules. Set-Acl can request audit privileges on reconfiguration.
  if ($PSVersionTable.PSEdition -eq 'Desktop') {
    [IO.Directory]::SetAccessControl($folder, $acl)
  } else {
    [IO.FileSystemAclExtensions]::SetAccessControl([IO.DirectoryInfo]::new($folder), $acl)
  }
  $password = Read-Host 'Restic repository password (keep a separate recovery copy)' -AsSecureString
  if ($password.Length -lt 16) { throw 'Use at least 16 characters.' }
  $confirm = Read-Host 'Repeat repository password' -AsSecureString
  if ((Read-BackupSecret $password) -cne (Read-BackupSecret $confirm)) { throw 'Passwords differ' }
  $mongo = Read-Host 'Full mongodump URI (blank for restore-only)' -AsSecureString
  $webhook = Read-Host 'Full n8n HTTPS webhook URL (blank disables)' -AsSecureString
  @{ password=$password; mongo=$mongo; webhook=$webhook; skipLocalAI=$SkipLocalAI.IsPresent } |
    Export-Clixml -LiteralPath $settings
  Write-Output 'Saved protected settings for this PC and Windows account.'
  exit 0
}

$saved = Import-Clixml -LiteralPath $settings
$config = @{
  password = Read-BackupSecret $saved.password
  mongo = Read-BackupSecret $saved.mongo
  webhook = Read-BackupSecret $saved.webhook
  skipLocalAI = $saved.skipLocalAI
}
if ($ImportMongo) {
  $target = Read-Host 'URI of a fresh, empty local MongoDB instance for import' -AsSecureString
  if (!$target.Length) { throw 'Restore URI required' }
  $config.restoreMongo = Read-BackupSecret $target
}
$drive = $null
try {
  try {
    $credential = Import-Clixml -LiteralPath (Join-Path $folder "nas-$nas.xml")
    if ($credential.UserName -cne 'lentmiien_backup') { throw 'Invalid SMB account' }
    $drive = New-PSDrive -Name ('Backup'+[guid]::NewGuid().ToString('N')) -PSProvider FileSystem -Root "\\$nas\LentmiienBackup" -Credential $credential -Scope Script
  } catch {
    # Notify even if SMB failed before Node could access the repository.
    $config.connectionFailed = $true
  }
  $config | ConvertTo-Json -Compress | node $program $Action.ToLowerInvariant() $Snapshot
  $result = $LASTEXITCODE
} finally {
  if ($drive) { Remove-PSDrive -Name $drive.Name -Scope Script }
}
exit $result
