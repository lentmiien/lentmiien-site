const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { nasRoot, testRoundTrip } = require('../../scripts/test-nas-backup');

const mount = '/mnt/lentmiien-backup';
const record = `42 21 0:42 / ${mount} rw - cifs //nas/LentmiienBackup rw`;

test('targets the dedicated Windows share or matching Linux SMB mount', () => {
  expect(nasRoot('192.168.1.50', 'win32')).toBe('\\\\192.168.1.50\\LentmiienBackup\\');
  expect(nasRoot('nas', 'linux', () => record)).toBe(mount);
});

test.each(['', 'nas/other', '..', 'nas\\share', 'nas:445', 'a@nas'])('rejects invalid NAS address %s', host => {
  expect(() => nasRoot(host, 'win32')).toThrow();
});

test.each(['', record.replace('cifs', 'ext4'), record.replace('//nas/', '//other/'),
  record.replace('LentmiienBackup', 'other'), record + '\n' + record])('rejects absent or wrong Linux mount %#', info => {
  expect(() => nasRoot('nas', 'linux', () => info)).toThrow();
});

describe('synthetic NAS file', () => {
  let root;
  beforeEach(() => { root = fs.mkdtempSync(path.join(os.tmpdir(), 'nas-probe-')); });
  afterEach(() => fs.rmSync(root, { recursive: true, force: true }));

  test('writes, verifies and removes only its own file', () => {
    const file = path.join(root, 'keep.txt');
    fs.writeFileSync(file, 'keep');
    testRoundTrip(root);
    expect(fs.readdirSync(root)).toEqual(['keep.txt']);
    expect(fs.readFileSync(file, 'utf8')).toBe('keep');
  });

  test('never deletes on failed exclusive creation', () => {
    const unlinkSync = jest.fn();
    const openSync = jest.fn(() => { throw new Error('exists'); });
    expect(() => testRoundTrip(root, { openSync, unlinkSync })).toThrow('exists');
    expect(openSync).toHaveBeenCalledWith(expect.any(String), 'wx', 0o600);
    expect(unlinkSync).not.toHaveBeenCalled();
  });

  test.each(['writeFileSync', 'fsyncSync', 'readSync'])('cleans up after %s failure', operation => {
    const io = { ...fs, [operation]() { throw new Error('failed'); } };
    expect(() => testRoundTrip(root, io)).toThrow('failed');
    expect(fs.readdirSync(root)).toEqual([]);
  });

  test('rejects extra bytes and reports cleanup failures', () => {
    const io = { ...fs, writeFileSync(fd, data) { fs.writeFileSync(fd, Buffer.concat([data, Buffer.from('!')])); } };
    expect(() => testRoundTrip(root, io)).toThrow('mismatch');
    expect(fs.readdirSync(root)).toEqual([]);
    expect(() => testRoundTrip(root, { ...fs, unlinkSync() { throw new Error('denied'); } })).toThrow('denied');
  });

  (process.platform === 'win32' ? test : test.skip)('Windows enrolls and reuses a synthetic credential only on success', () => {
    const script = path.resolve(__dirname, '../../scripts/Test-NasBackup.ps1');
    // Stub SMB, the interactive prompt and the Node invocation. Use actual Windows DPAPI.
    const command = `
      $ErrorActionPreference = 'Stop'
      function Read-Host { ConvertTo-SecureString 'fake-probe-password' -AsPlainText -Force }
      function New-PSDrive {
        param($Name,$PSProvider,$Root,$Credential,$Scope)
        if ($Root -ne '\\\\nas\\LentmiienBackup' -or $Credential.UserName -ne 'lentmiien_backup' -or
            $Credential.GetNetworkCredential().Password -ne 'fake-probe-password') { throw 'bad enrollment' }
        [pscustomobject]@{Name=$Name}
      }
      function Remove-PSDrive { $global:removed = $true }
      function node { $global:LASTEXITCODE = $global:code }
      $global:code = 1
      & $env:PROBE_SCRIPT -Nas nas
      if ($LASTEXITCODE -ne 1) { throw 'missing credential accepted' }
      & $env:PROBE_SCRIPT -Nas nas -SaveCredential
      if (!$global:removed -or (Test-Path "$env:LOCALAPPDATA/LentmiienBackup/nas-nas.xml")) { throw 'failed enrollment' }
      $global:code = 0
      & $env:PROBE_SCRIPT -Nas nas -SaveCredential
      function Read-Host { throw 'unexpected prompt' }
      $global:removed = $false
      & $env:PROBE_SCRIPT -Nas nas
      if (!$global:removed -or $LASTEXITCODE -ne 0) { throw 'reuse failed' }
    `;
    const output = execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', command], {
      env: { ...process.env, LOCALAPPDATA: root, PROBE_SCRIPT: script }, encoding: 'utf8',
      windowsHide: true, timeout: 15000, stdio: 'pipe'
    });
    expect(output).toContain('Credential saved');
    expect(fs.readFileSync(path.join(root, 'LentmiienBackup', 'nas-nas.xml'), 'utf8')).not.toContain('fake-probe-password');
  }, 20000);
});
