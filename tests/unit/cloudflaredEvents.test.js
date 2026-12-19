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
    [pscustomobject]@{ State='Running'; DisplayName='Agent'; PathName=$line }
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
      $name = if ($env:CASE -eq 'crash') { 'Agent' } else { 'Other' }
      return [pscustomobject]@{ Properties=@([pscustomobject]@{ Value=$name }) }
    }
    if ($env:CASE -eq 'overflow') { return 1..4097 }
    $event = [pscustomobject]@{ ProviderName='Cloudflared'; Message='--token-file private' }
    if ($env:CASE -eq 'message') { $event.Message = '--token private' }
    $event | Add-Member ScriptMethod ToXml { if ($env:CASE -eq 'xml') { return '--TOKEN=private' }; return '<Event/>' }
    return $event
  }
  & $env:CHECK_SCRIPT -Retired:($env:CASE -eq 'retired')
  exit $LASTEXITCODE
`;

(available ? test : test.skip).each([
  ['file', 0, {}], ['retired', 0, { servicePresent: false }],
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
