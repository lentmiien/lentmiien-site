const { spawnSync } = require('node:child_process');
const path = require('node:path');

const shell = process.platform === 'win32' ? 'powershell.exe' : 'pwsh';
const available = spawnSync(shell, ['-NoProfile', '-NonInteractive', '-Command', 'exit 0'], { timeout: 10000 }).status === 0;
const script = path.resolve(__dirname, '../../scripts/Test-CloudflaredEvents.ps1');
// Supply synthetic CIM and event objects. Never query a developer's real service or logs.
const command = `
  function Get-CimInstance {
    if ($env:CASE -eq 'retired') { return }
    $line = 'cloudflared tunnel run --token-file "private path"'
    if ($env:CASE -eq 'literal') { $line = 'cloudflared tunnel run --token=private' }
    if ($env:CASE -eq 'empty') { $line = 'cloudflared tunnel run --token-file ""' }
    if ($env:CASE -eq 'unreadable') { $line = $null }
    [pscustomobject]@{ State='Running'; StartMode='Auto'; DisplayName='Agent'; PathName=$line }
  }
  function Get-WinEvent {
    if ($args -contains '-Oldest') {
      if ($env:CASE -eq 'short') { return [pscustomobject]@{ TimeCreated=[DateTime]::UtcNow } }
      return [pscustomobject]@{ TimeCreated=[DateTime]::UtcNow.AddHours(-1) }
    }
    if ($env:CASE -eq 'quiet') {
      throw [System.Management.Automation.ErrorRecord]::new(
        [Exception]::new('private'), 'NoMatchingEventsFound,Microsoft.PowerShell.Commands.GetWinEventCommand',
        [System.Management.Automation.ErrorCategory]::ObjectNotFound, $null)
    }
    if ($env:CASE -eq 'denied') { throw 'private' }
    $filter = $args[1]
    if ($filter.LogName -eq 'System') {
      if ($filter.Id -notcontains 7031 -or $filter.Id -notcontains 7034) { throw 'private' }
      $name = if ($env:CASE -eq 'crash') { 'Agent' } else { 'Other' }
      return [pscustomobject]@{ Properties=@([pscustomobject]@{ Value=$name }) }
    }
    if ($env:CASE -eq 'overflow') { return 1..4097 }
    $event = [pscustomobject]@{ ProviderName='Cloudflared'; Message='--token-file private' }
    if ($env:CASE -eq 'error') { $event | Add-Member NoteProperty Level 2 }
    if ($env:CASE -eq 'message') { $event.Message = '--token private' }
    $event | Add-Member ScriptMethod ToXml { if ($env:CASE -eq 'xml') { return '--TOKEN=private' }; return '<Event/>' }
    return $event
  }
  & $env:CHECK_SCRIPT -Retired:($env:CASE -eq 'retired')
  exit $LASTEXITCODE
`;

(available ? test : test.skip).each([
  ['file', 0, { automatic: true }], ['retired', 0, { servicePresent: false }],
  ['empty', 1, { tokenFileFlag: false }], ['unreadable', 2, null], ['error', 0, { applicationErrors: 1 }],
  ['literal', 1, { literalTokenFlag: true }], ['message', 1, { literalTokenEvents: 1 }],
  ['xml', 1, { literalTokenEvents: 1 }], ['crash', 1, { unexpectedTerminations: 1 }],
  ['quiet', 0, { applicationEvents: 0, unexpectedTerminations: 0 }],
  ['denied', 2, null], ['overflow', 2, null], ['short', 2, null],
])('native connector check reports only safe results for %s', (scenario, status, fields) => {
  const result = spawnSync(shell, ['-NoProfile', '-NonInteractive', '-Command', command], {
    env: { ...process.env, CASE: scenario, CHECK_SCRIPT: script }, encoding: 'utf8', timeout: 10000,
  });
  expect(result.stdout + result.stderr).not.toContain('private');
  expect(result.status).toBe(status);
  if (fields) expect(JSON.parse(result.stdout)).toMatchObject({ ok: status === 0, ...fields });
  else expect(result.stderr).toContain('check incomplete');
}, 15000);

const repair = path.resolve(__dirname, '../../scripts/Repair-CloudflaredService.ps1');
const simulate = String.raw`
  $global:writes = 0
  $global:line = '"C:\Program Files\Cloudflared\cloudflared.exe" tunnel run --token private=='
  switch ($env:CASE) {
    'extra' { $global:line += ' --custom' }
    'wrapper' { $global:line = 'C:\wrapper.exe tunnel run --token private' }
    'spaces' { $global:line = $global:line.Replace('"','') }
    'retire' { $global:line = 'C:\bin\cloudflared.exe tunnel run --token=private' }
  }
  function Get-CimInstance {
    param($ClassName, $Filter, $OperationTimeoutSec)
    if ($ClassName -ne "Win32_Service" -or $Filter -ne "Name='Cloudflared'") { throw 'private' }
    if ($env:CASE -eq 'denied') { throw 'private' }
    $state = if ($env:CASE -eq 'running') { 'Running' } else { 'Stopped' }
    $mode = if ($env:CASE -eq 'automatic') { 'Auto' } else { 'Disabled' }
    $owner = if ($env:CASE -eq 'custom') { 'private' } else { 'LocalSystem' }
    [pscustomobject]@{ Name='Cloudflared'; State=$state; StartMode=$mode; StartName=$owner; PathName=$global:line }
  }
  function Invoke-CimMethod {
    param($InputObject, $MethodName, $Arguments, $OperationTimeoutSec)
    $global:writes++
    $expected = '"C:\Program Files\Cloudflared\cloudflared.exe" tunnel run --token-file "C:\ProgramData\CloudflaredPrivate\tunnel.token"'
    if ($env:CASE -eq 'retire') { $expected = '"C:\bin\cloudflared.exe"' }
    if ($MethodName -ne 'Change' -or $InputObject.Name -ne 'Cloudflared' -or
        $Arguments.Count -ne 1 -or $Arguments.PathName -cne $expected) { throw 'private' }
    if ($env:CASE -eq 'writeDenied') { return [pscustomobject]@{ ReturnValue=2 } }
    if ($env:CASE -ne 'mismatch') { $global:line = $Arguments.PathName }
    [pscustomobject]@{ ReturnValue=0 }
  }
  $choice = if ($env:CASE -eq 'retire') { 'Retire' } else { 'TokenFile' }
  & $env:CHECK_SCRIPT -Mode $choice -Apply:($env:CASE -ne 'preview')
  $result = $LASTEXITCODE
  Write-Output "writes=$global:writes"
  exit $result
`;

(available ? test : test.skip).each([
  ['preview', 0, 0], ['file', 0, 1], ['retire', 0, 1],
  ['running', 1, 0], ['automatic', 1, 0], ['custom', 1, 0], ['extra', 1, 0],
  ['wrapper', 1, 0], ['spaces', 1, 0], ['denied', 1, 0], ['writeDenied', 1, 1], ['mismatch', 1, 1],
])('legacy service registration %s makes only the intended change', (scenario, status, writes) => {
  const result = spawnSync(shell, ['-NoProfile', '-NonInteractive', '-Command', simulate], {
    env: { ...process.env, CASE: scenario, CHECK_SCRIPT: repair }, encoding: 'utf8', timeout: 10000,
  });
  expect(result.stdout + result.stderr).not.toMatch(/private|Program Files|--token/i);
  expect(result.stdout).toContain('writes=' + writes);
  expect(result.status).toBe(status);
}, 15000);
