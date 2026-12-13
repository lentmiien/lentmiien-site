'use strict';

const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawnSync } = require('node:child_process');
const { randomUUID } = require('node:crypto');
const { nasRoot } = require('./test-nas-backup');
const logger = require('../utils/logger');

const windows = process.platform === 'win32';
const site = path.resolve(__dirname, '..');
const work = windows ? path.join(process.env.LOCALAPPDATA, 'LentmiienBackup') : path.join(os.homedir(), '.lentmiien-backup');
const nas = '192.168.0.45';
const ready = 'lentmiien-complete';
const systemDbs = ['admin', 'config', 'local'];
const required = [
  'public/img', 'public/audio', 'public/mp3', 'public/video', 'public/ocr', 'public/ocr_tts',
  'public/html', 'public/yaml', 'public/news-media', 'public/pixal3d-models', 'public/trellis2-models',
  'private_data/comfy-output', 'private_data/ocr', 'private_data/secret-vault',
  'cache/chat3vdb.json', 'cache/default_models.json', 'cache/embedding.json'
];
const optional = ['private_data/secret-json-vault', 'private_data/embeddinggemma2_test', 'private_data/local-ai'];
const timeout = 6 * 3600 * 1000;

function requireCondition(ok, message) {
  if (!ok) throw Object.assign(new Error(message), { safeReason: message });
}

function settings() {
  if (windows) return JSON.parse(fs.readFileSync(0, 'utf8'));
  const file = path.join(work, 'settings.json');
  for (const entry of [work, file]) {
    const stat = fs.lstatSync(entry);
    requireCondition(!stat.isSymbolicLink() && stat.uid === process.getuid() && !(stat.mode & 0o077), 'Check Linux permissions');
  }
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function run(binary, args, options = {}) {
  const result = spawnSync(binary, args, {
    windowsHide: true, encoding: 'utf8', timeout, maxBuffer: 32 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'ignore'], ...options
  });
  // Tool diagnostics can contain URIs, private paths or document contents.
  if (result.error || result.status !== 0) {
    throw new Error('Tool failure', { cause: result.error || { code: 'EXIT_' + result.status } });
  }
  return result.stdout;
}

function resticBinary() {
  if (!windows) return 'restic';
  const winget = path.join(process.env.LOCALAPPDATA, 'Microsoft', 'WinGet');
  const link = path.join(winget, 'Links', 'restic.exe');
  if (fs.existsSync(link)) return link;
  // WinGet can install only the versioned executable, without a restic.exe alias.
  const pkg = path.join(winget, 'Packages', 'restic.restic_Microsoft.Winget.Source_8wekyb3d8bbwe');
  if (fs.existsSync(pkg)) {
    const names = fs.readdirSync(pkg).filter(name => /^restic_\d+\.\d+\.\d+_windows_(amd64|arm64|386)\.exe$/i.test(name));
    names.sort((a, b) => b.localeCompare(a, 'en', { numeric: true }));
    if (names.length) return path.join(pkg, names[0]);
  }
  return 'restic.exe';
}

function resticClient(repo, password) {
  const binary = resticBinary();
  const env = { ...process.env };
  for (const key of Object.keys(env)) {
    if (/^RESTIC_/i.test(key)) delete env[key];
  }
  env.RESTIC_PASSWORD = password;
  if (!windows) env.GODEBUG = 'asyncpreemptoff=1';
  return (args, cwd = work) => run(binary, ['-r', repo, ...args], { cwd, env });
}

function mongoTool(name, config) {
  const fallback = path.join(os.homedir(), 'Downloads', 'mongodb-database-tools-windows-x86_64-100.11.0', 'bin');
  const dir = config.mongoTools || (windows && fs.existsSync(path.join(fallback, name + '.exe')) && fallback);
  return dir ? path.join(dir, name + (windows ? '.exe' : '')) : name;
}

function mongoRun(name, uri, args, config, temp) {
  const file = path.join(temp, 'mongo.yml');
  fs.writeFileSync(file, 'uri: ' + JSON.stringify(uri) + '\n', { mode: 0o600, flag: 'wx' });
  try {
    run(mongoTool(name, config), ['--config', file, '--quiet', ...args]);
  } finally {
    fs.unlinkSync(file);
  }
}

function sources(config, previous = []) {
  const items = required.map(key => [key, path.join(site, key)]);
  for (const key of optional) {
    const source = path.join(site, key);
    if (previous.includes(key) || fs.lstatSync(source, { throwIfNoEntry: false })) items.push([key, source]);
  }
  items.push(['private_data/gpt-image', config.gptRoot || (windows ? 'C:\\LennartWebPrivate\\gpt-image' : path.join(site, 'private_data/gpt-image'))]);
  if (!config.skipLocalAI) {
    for (const kind of ['inputs', 'outputs']) {
      const key = 'private_data/local-ai-' + kind;
      items.push([key, config[kind] || (windows ? path.join('C:\\ProgramData\\LennartWebLocalAI', kind) : path.join(site, key))]);
    }
  }
  return items;
}

function copySource(source, dest) {
  const stat = fs.lstatSync(source);
  requireCondition(stat.isDirectory() || stat.isFile(), 'Unsupported file type');
  if (stat.isDirectory()) {
    fs.mkdirSync(dest, { recursive: true, mode: 0o700 });
    for (const name of fs.readdirSync(source)) copySource(path.join(source, name), path.join(dest, name));
  } else {
    fs.mkdirSync(path.dirname(dest), { recursive: true, mode: 0o700 });
    fs.copyFileSync(source, dest, fs.constants.COPYFILE_EXCL);
    const after = fs.lstatSync(source);
    requireCondition(stat.size === after.size && stat.mtimeMs === after.mtimeMs && stat.ino === after.ino, 'File changed during copy');
    fs.utimesSync(dest, stat.atime, stat.mtime);
  }
}

function databases(folder) {
  const names = fs.readdirSync(folder, { withFileTypes: true })
    .filter(d => d.isDirectory() && !systemDbs.includes(d.name))
    .filter(d => fs.readdirSync(path.join(folder, d.name)).some(f => f.endsWith('.bson')))
    .map(d => d.name).sort();
  requireCondition(names.length > 0, 'No application BSON files');
  return names;
}

function snapshots(restic) {
  return JSON.parse(restic(['snapshots', '--json', '--tag', ready]))
    .filter(s => s.tags.includes(ready) && /^[0-9a-f]{64}$/.test(s.id))
    .sort((a, b) => Date.parse(b.time) - Date.parse(a.time));
}

function selectSnapshot(list, selector) {
  if (selector === 'latest' && list.length) return list[0];
  const matches = list.filter(s => /^[0-9a-f]{8,64}$/.test(selector) && s.id.startsWith(selector));
  requireCondition(matches.length === 1, 'Missing or ambiguous snapshot');
  return matches[0];
}

function publish(restic, stage, manifest) {
  const text = JSON.stringify(manifest);
  fs.writeFileSync(path.join(stage, 'manifest.json'), text, { flag: 'wx' });
  const result = restic(['backup', '--json', '--quiet', '--tag', 'lentmiien-pending', '.'], stage);
  const id = JSON.parse(result.trim().split('\n').at(-1)).snapshot_id;
  requireCondition(/^[0-9a-f]{64}$/.test(id), 'Missing snapshot ID');
  requireCondition(restic(['dump', id, '/manifest.json']) === text, 'Manifest mismatch');
  // Failed/partial backups must never become candidates for "latest".
  const change = JSON.parse(restic(['tag', '--json', '--set', ready, id]).trim().split('\n')[0]);
  requireCondition(change.old_snapshot_id === id && /^[0-9a-f]{64}$/.test(change.new_snapshot_id), 'Tag failed');
  return change.new_snapshot_id;
}

async function importDatabase(config, dump, temp) {
  const uri = config.restoreMongo;
  // A separate local standalone instance only. Reject replica discovery and URI options that redirect traffic.
  requireCondition(/^mongodb:\/\/(?:[^@/?#\s]+@)?(?:localhost|127\.0\.0\.1)(?::\d+)?\/?(?:\?authSource=admin)?$/.test(uri), 'Invalid restore URI');
  const { MongoClient } = require('mongoose').mongo;
  const client = new MongoClient(uri, { directConnection: true, serverSelectionTimeoutMS: 5000 });
  try {
    const admin = client.db('admin');
    const hello = await admin.command({ hello: 1 });
    requireCondition(!hello.setName && hello.msg !== 'isdbgrid', 'Use an isolated standalone target');
    const list = async () => (await admin.command({ listDatabases: 1, nameOnly: true, authorizedDatabases: false }))
      .databases.map(db => db.name).filter(name => !systemDbs.includes(name)).sort();
    requireCondition(!(await list()).length, 'Target contains data');
    mongoRun('mongorestore', uri, ['--stopOnError', ...systemDbs.flatMap(db => ['--nsExclude', db + '.*']), dump], config, temp);
    requireCondition(JSON.stringify(await list()) === JSON.stringify(databases(dump)), 'Database inventory mismatch');
  } finally {
    await client.close();
  }
}

async function notify(webhook, status, file) {
  if (!webhook) return;
  const url = new URL(webhook);
  requireCondition(url.protocol === 'https:', 'HTTPS required');
  url.searchParams.set('status', status);
  url.searchParams.set('file', file);
  const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(15000) });
  await response.body?.cancel();
  requireCondition(response.ok, 'Webhook rejected');
}

async function execute(action, selector, config, step) {
  requireCondition(config.password?.length >= 16, 'Repository password required');
  step('connecting to NAS');
  requireCondition(!config.connectionFailed, 'SMB unavailable');
  const root = nasRoot(nas);
  requireCondition(fs.statSync(root).isDirectory(), 'Share unavailable');
  const repo = path.join(root, 'lentmiien-restic-v1');
  const restic = resticClient(repo, config.password);
  if (action === 'init' || action === 'check') {
    step('restic ' + action);
    if (action === 'init' && fs.existsSync(repo)) {
      requireCondition(fs.readdirSync(repo).length === 0, 'Repository directory already contains data. Use List or Check');
    }
    restic([action]);
    process.stdout.write('Repository ' + action + ' succeeded.\n');
    return;
  }

  step('listing completed snapshots');
  const list = snapshots(restic);
  if (action === 'list') {
    for (const s of list) process.stdout.write(s.time + '  ' + s.id + '\n');
    if (!list.length) process.stdout.write('No completed snapshots.\n');
    return;
  }

  const temp = fs.mkdtempSync(path.join(work, 'run-'));
  try {
    if (action === 'restore') {
      step('selecting completed snapshot');
      const { id } = selectSnapshot(list, selector);
      const target = fs.mkdtempSync(path.join(work, 'restore-' + id.slice(0, 12) + '-'));
      process.stdout.write('Private recovery directory ' + target + '\n');
      step('restoring and verifying snapshot');
      restic(['restore', id, '--target', target, '--verify', '--overwrite', 'never']);
      const manifest = JSON.parse(fs.readFileSync(path.join(target, 'manifest.json'), 'utf8'));
      const dump = path.join(target, 'mongo');
      requireCondition(manifest.format === 1 && JSON.stringify(manifest.databases) === JSON.stringify(databases(dump)), 'Wrong recovery set');
      for (const key of manifest.sources) {
        requireCondition(fs.existsSync(path.join(target, 'site', key)), 'Missing restored source');
      }
      if (config.restoreMongo) {
        step('checking empty local MongoDB and importing application databases');
        await importDatabase(config, dump, temp);
      }
      process.stdout.write('Verified recovery of ' + id + (config.restoreMongo ? ' including MongoDB import' : ' including BSON dump') + '\n');
      return;
    }

    step('checking source selection');
    requireCondition(/^mongodb:\/\/\S+$/.test(config.mongo), 'Configure a MongoDB URI');
    const previous = list.length ? JSON.parse(restic(['dump', list[0].id, '/manifest.json'])) : null;
    const items = sources(config, previous?.sources);
    const stage = path.join(temp, 'payload');
    fs.mkdirSync(stage);
    const started = new Date().toISOString();
    for (const [key, source] of items) {
      step('checking ' + key);
      const stat = fs.lstatSync(source);
      requireCondition(key.startsWith('cache/') ? stat.isFile() : stat.isDirectory(), 'Invalid source');
      fs.accessSync(source, fs.constants.R_OK);
    }
    if (config.skipLocalAI) process.stdout.write('Local AI inputs and outputs excluded by configuration.\n');
    step('dumping MongoDB');
    const dump = path.join(stage, 'mongo');
    mongoRun('mongodump', config.mongo, ['--out', dump], config, temp);
    const names = databases(dump);
    requireCondition(!previous || previous.databases.every(name => names.includes(name)), 'Previously saved database missing');
    for (const [key, source] of items) {
      step('copying ' + key);
      copySource(source, path.join(stage, 'site', key));
    }
    step('uploading and checking encrypted snapshot');
    const id = publish(restic, stage, {
      format: 1, started, finished: new Date().toISOString(), run: randomUUID(),
      databases: names, sources: items.map(([key]) => key), skipLocalAI: Boolean(config.skipLocalAI)
    });
    process.stdout.write('Completed snapshot ' + id + '\n');
    return id;
  } finally {
    // Only this run's freshly allocated private directory, never a configured source or restore.
    try {
      fs.rmSync(temp, { recursive: true, force: true, maxRetries: 3 });
    } catch (error) {
      step('removing private run directory');
      throw error;
    }
  }
}

async function main() {
  const [action, selector = 'latest'] = process.argv.slice(2);
  let config;
  let id;
  let stage = 'loading private backup settings';
  try {
    requireCondition(['init', 'check', 'list', 'backup', 'restore'].includes(action), 'Unknown action');
    config = settings();
    if (!windows) {
      delete config.restoreMongo;
      if (action === 'restore' && process.argv[4] === '--import-mongo') {
        config.restoreMongo = fs.readFileSync(0, 'utf8').trim();
        requireCondition(config.restoreMongo, 'Restore URI required on stdin');
      }
    }
    id = await execute(action, selector, config, value => { stage = value; });
  } catch (error) {
    process.exitCode = 1;
    const code = error.cause?.code || error.code;
    const reason = error.safeReason ? ' (' + error.safeReason + ')' : /^[A-Z0-9_]+$/.test(String(code)) ? ' (' + code + ')' : '';
    await logger.error('NAS operation failed while ' + stage + reason, { category: 'backup:nas' });
  }
  if (action === 'backup' && config?.webhook) {
    try {
      await notify(config.webhook, id ? 'ok' : 'fail', id || 'lentmiien-backup');
    } catch {
      process.exitCode ||= 2;
      await logger.warning('NAS backup status notification failed', { category: 'backup:nas' });
    }
  }
}

if (require.main === module) main();

module.exports = { sources, copySource, databases, selectSnapshot, publish, snapshots, resticClient, notify };
