# Preview by default. Run -Apply elevated as the operator with the direct grant.
param([switch]$Apply)
$ErrorActionPreference = 'Stop'
$root = 'C:\ProgramData\LennartWebLocalAI'
$identity = [Security.Principal.WindowsIdentity]::GetCurrent()
$operator = $identity.User
$principal = [Security.Principal.WindowsPrincipal]::new($identity)
if ($Apply -and !$principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
  throw 'Run -Apply in elevated Windows PowerShell.'
}
if ((Get-CimInstance Win32_Service -Filter "Name='LennartWeb'").StartName -ne 'LocalSystem') {
  throw 'Expected the LocalSystem web service.'
}
function Test-LocalAiStoragePolicy([string]$Directory) {
  & "$env:SystemRoot\System32\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -NonInteractive -ExecutionPolicy Bypass -File (Join-Path $PSScriptRoot 'assert-gpt-image-acl.ps1') -StoragePath $Directory -AsLocalSystem
  return ($LASTEXITCODE -eq 0)
}

# Only remove the known operator grant from the dedicated tree. Never
# replace child ACLs or traverse reparse points to repair individual files.
$directories = @($root, (Join-Path $root 'inputs'), (Join-Path $root 'outputs'))
foreach ($dir in $directories) {
  $item = Get-Item -LiteralPath $dir -Force
  if (!$item.PSIsContainer -or ($item.Attributes -band [IO.FileAttributes]::ReparsePoint)) {
    throw 'Expected a plain storage directory.'
  }
  $acl = [IO.Directory]::GetAccessControl($dir, 'Access,Owner')
  $rules = $acl.GetAccessRules($true, $true, [Security.Principal.SecurityIdentifier])
  if ($acl.AreAccessRulesProtected -ne ($dir -eq $root) -or
      $acl.GetOwner([Security.Principal.SecurityIdentifier]).Value -notin @('S-1-5-18', 'S-1-5-32-544') -or
      $rules.Count -ne 3) { throw 'Unexpected storage ACL. Inspect manually.' }
  foreach ($sid in @('S-1-5-18', 'S-1-5-32-544', $operator.Value)) {
    $grant = @($rules | Where-Object { $_.IdentityReference.Value -eq $sid })
    if ($grant.Count -ne 1 -or $grant[0].IsInherited -ne ($dir -ne $root) -or
        $grant[0].AccessControlType -ne 'Allow' -or $grant[0].FileSystemRights -ne 'FullControl' -or
        $grant[0].InheritanceFlags -ne 'ContainerInherit,ObjectInherit' -or $grant[0].PropagationFlags -ne 'None') {
      throw 'Unexpected storage grant. Inspect manually.'
    }
  }
  if ($dir -eq $root) {
    $updated = $acl
    $updated.RemoveAccessRuleSpecific(($rules | Where-Object { $_.IdentityReference -eq $operator }))
  }
}
if (!$Apply) {
  Write-Output 'Preview passed. Would remove the operator grant from the Local AI tree, leaving SYSTEM and Administrators.'
  return
}
[IO.Directory]::SetAccessControl($root, $updated)
foreach ($dir in $directories) {
  if (!(Test-LocalAiStoragePolicy $dir)) { throw 'LocalSystem storage ACL validation failed after repair.' }
}
Write-Output 'LocalSystem storage ACL checks passed.'
