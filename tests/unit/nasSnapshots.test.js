const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { sources, copySource, databases, selectSnapshot, publish, snapshots, notify } = require('../../scripts/nas-backup');

let dir;
beforeEach(() => { dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nas-snapshots-')); });
afterEach(() => {
  jest.restoreAllMocks();
  fs.rmSync(dir, { recursive: true, force: true });
});

test('includes GPT Image, detects missing previously enrolled stores and excludes imgen', () => {
  const keys = sources({}, ['private_data/secret-json-vault']).map(([key]) => key);
  expect(keys).toEqual(expect.arrayContaining(['private_data/gpt-image', 'private_data/secret-json-vault',
    'private_data/local-ai-inputs', 'private_data/local-ai-outputs', 'public/img', 'cache/default_models.json']));
  expect(keys).not.toContain('public/imgen');
  expect(sources({ skipLocalAI: true }).map(([key]) => key)).not.toContain('private_data/local-ai-inputs');
});

test('copies nested files exclusively and refuses directory links', () => {
  const source = path.join(dir, 'source');
  const dest = path.join(dir, 'dest');
  fs.mkdirSync(path.join(source, 'nested'), { recursive: true });
  fs.writeFileSync(path.join(source, 'nested/file'), 'test');
  copySource(source, dest);
  expect(fs.readFileSync(path.join(dest, 'nested/file'), 'utf8')).toBe('test');
  expect(() => copySource(source, dest)).toThrow();
  fs.symlinkSync(dest, path.join(source, 'link'), 'junction');
  expect(() => copySource(source, path.join(dir, 'copy'))).toThrow('Unsupported');
});

test('rejects empty and system-only MongoDB dumps', () => {
  fs.mkdirSync(path.join(dir, 'admin'));
  fs.writeFileSync(path.join(dir, 'admin/roles.bson'), '');
  expect(() => databases(dir)).toThrow('BSON');
  fs.mkdirSync(path.join(dir, 'site'));
  fs.writeFileSync(path.join(dir, 'site/items.bson'), 'fixture');
  expect(databases(dir)).toEqual(['site']);
});

const id = 'a'.repeat(64);
const newer = 'a'.repeat(8) + 'b'.repeat(56);
test('only completed snapshots can be restored and ambiguous selections fail', () => {
  const list = snapshots(() => JSON.stringify([
    { id, time: '2026-12-01', tags: ['lentmiien-complete'] },
    { id: 'f'.repeat(64), time: '2026-12-03', tags: ['lentmiien-pending'] },
    { id: newer, time: '2026-12-02', tags: ['lentmiien-complete'] }
  ]));
  expect(selectSnapshot(list, 'latest').id).toBe(newer);
  expect(selectSnapshot(list, id).id).toBe(id);
  expect(() => selectSnapshot(list, id.slice(0, 8))).toThrow();
  expect(() => selectSnapshot(list, 'ffffffff')).toThrow();
});

test('never publishes a snapshot with a failed manifest comparison', () => {
  const tool = jest.fn().mockReturnValueOnce(JSON.stringify({ snapshot_id: id })).mockReturnValueOnce('wrong');
  expect(() => publish(tool, dir, { format: 1 })).toThrow('Manifest mismatch');
  expect(tool).toHaveBeenCalledTimes(2);
});

test('Windows restic lookup uses the newest versioned WinGet binary if the alias is missing', () => {
  const platform = Object.getOwnPropertyDescriptor(process, 'platform');
  const original = process.env.LOCALAPPDATA;
  const pkg = path.join(dir, 'Microsoft', 'WinGet', 'Packages', 'restic.restic_Microsoft.Winget.Source_8wekyb3d8bbwe');
  fs.mkdirSync(pkg, { recursive: true });
  for (const file of ['restic_0.9.0_windows_amd64.exe', 'restic_0.20.0_windows_amd64.exe', 'restic_0.99.0_windows_amd64.exe.bak']) {
    fs.writeFileSync(path.join(pkg, file), '');
  }
  const spawn = jest.spyOn(require('node:child_process'), 'spawnSync').mockReturnValue({ status: 0, stdout: '' });
  try {
    Object.defineProperty(process, 'platform', { ...platform, value: 'win32' });
    process.env.LOCALAPPDATA = dir;
    jest.isolateModules(() => {
      const { resticClient } = require('../../scripts/nas-backup');
      resticClient('repository', 'synthetic')(['init']);
    });
    expect(spawn.mock.calls[0].slice(0, 2)).toEqual([path.join(pkg, 'restic_0.20.0_windows_amd64.exe'), ['-r', 'repository', 'init']]);
  } finally {
    Object.defineProperty(process, 'platform', platform);
    if (original === undefined) delete process.env.LOCALAPPDATA;
    else process.env.LOCALAPPDATA = original;
  }
});

test('sends the original n8n status and file fields and refuses redirects', async () => {
  const request = jest.spyOn(global, 'fetch').mockResolvedValue({ ok: true });
  await notify('https://example.invalid/hook?', 'ok', id);
  const [url, options] = request.mock.calls[0];
  expect(url.searchParams.get('status')).toBe('ok');
  expect(url.searchParams.get('file')).toBe(id);
  expect(options.redirect).toBe('error');
  await expect(notify('http://example.invalid', 'fail', 'backup')).rejects.toThrow();
  request.mockResolvedValue({ ok: false });
  await expect(notify('https://example.invalid', 'fail', 'backup')).rejects.toThrow();
});
