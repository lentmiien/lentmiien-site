# Run as the affected Windows operator. Preview by default. Use -Apply from
# elevated Windows PowerShell to retain access through Administrators.
param([switch]$Apply)
$ErrorActionPreference = 'Stop'
$identity = [Security.Principal.WindowsIdentity]::GetCurrent()
$operator = $identity.User
$parent = 'C:\LennartWebPrivate'
$root = Join-Path $parent 'gpt-image'
$service = Get-CimInstance Win32_Service -Filter "Name='LennartWeb'"
if ($service.StartName -ne 'LocalSystem') { throw 'Expected the LocalSystem web service.' }
$principal = [Security.Principal.WindowsPrincipal]::new($identity)
if ($Apply -and !$principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
  throw 'Run -Apply in elevated Windows PowerShell.'
}

# Only handle the known layout. Both directories must have protected ACLs,
# SYSTEM ownership and exactly three explicit, inheritable full-control grants.
$changes = @{}
foreach ($dir in @($parent, $root)) {
  $item = Get-Item -LiteralPath $dir -Force
  if (!$item.PSIsContainer -or ($item.Attributes -band [IO.FileAttributes]::ReparsePoint)) {
    throw 'Expected a plain storage directory.'
  }
  $acl = [IO.Directory]::GetAccessControl($dir, 'Access,Owner')
  $rules = $acl.GetAccessRules($true, $true, [Security.Principal.SecurityIdentifier])
  if (!$acl.AreAccessRulesProtected -or $acl.GetOwner([Security.Principal.SecurityIdentifier]).Value -ne 'S-1-5-18' -or $rules.Count -ne 3) {
    throw 'Unexpected private storage permissions. Inspect manually.'
  }
  foreach ($sid in @('S-1-5-18', 'S-1-5-32-544', $operator.Value)) {
    $match = @($rules | Where-Object { $_.IdentityReference.Value -eq $sid })
    if ($match.Count -ne 1 -or $match[0].AccessControlType -ne 'Allow' -or
        $match[0].FileSystemRights -ne 'FullControl' -or $match[0].PropagationFlags -ne 'None' -or
        $match[0].InheritanceFlags -ne 'ContainerInherit,ObjectInherit') {
      throw 'Unexpected grant. Inspect manually.'
    }
  }
  $operatorRule = $rules | Where-Object { $_.IdentityReference -eq $operator }
  $acl.RemoveAccessRuleSpecific($operatorRule)
  if ($dir -eq $parent) {
    # Keep inherited permissions on siblings. The GPT Image root blocks inheritance.
    $acl.AddAccessRule([Security.AccessControl.FileSystemAccessRule]::new($operator, 'FullControl', 'ContainerInherit,ObjectInherit', 'InheritOnly', 'Allow'))
    $acl.AddAccessRule([Security.AccessControl.FileSystemAccessRule]::new($operator, 'ReadAndExecute', 'Allow'))
  }
  $changes[$dir] = $acl
}
if (!$Apply) {
  Write-Output 'Preview passed. Would restrict operator access on the parent and remove the direct operator grant on the GPT Image root.'
  return
}
foreach ($dir in @($parent, $root)) {
  [IO.Directory]::SetAccessControl($dir, $changes[$dir])
  $actual = [IO.Directory]::GetAccessControl($dir, 'Access')
  # Windows may set the auto-inherited descriptor flag even on a protected DACL.
  $expectedRules = $changes[$dir].GetSecurityDescriptorSddlForm('Access').Replace('D:PAI(', 'D:P(')
  if (!$actual.AreAccessRulesProtected -or $actual.GetSecurityDescriptorSddlForm('Access').Replace('D:PAI(', 'D:P(') -ne $expectedRules) {
    throw 'Updated permissions differ from the requested permissions.'
  }
}
& "$env:SystemRoot\System32\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -NonInteractive -ExecutionPolicy Bypass -File (Join-Path $PSScriptRoot 'assert-gpt-image-acl.ps1') -StoragePath $root -AsLocalSystem
if ($LASTEXITCODE -ne 0) { throw 'Storage ACL validation failed after repair.' }
$probe = Join-Path $root ('.gpt-image-probe-' + [guid]::NewGuid())
$stream = [IO.File]::Open($probe, 'CreateNew', 'Write', 'None')
try {
  try { $stream.WriteByte(42) } finally { $stream.Dispose() }
  if ([IO.File]::ReadAllBytes($probe)[0] -ne 42) { throw 'Storage readback failed.' }
} finally {
  [IO.File]::Delete($probe)
}
Write-Output 'LocalSystem ACL policy and operator file probes passed. Verify file access as the service account.'
