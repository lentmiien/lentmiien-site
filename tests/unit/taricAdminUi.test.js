const fs = require('fs');
const path = require('path');
const pug = require('pug');
test('existing contaminated v1 drafts default to diagnostic mode and keep release controls closed', async () => {
  const { JSDOM } = await import('jsdom');
  const dom = new JSDOM(pug.renderFile(path.join(__dirname, '../../views/admin_taric.pug'), { csrfToken: 'synthetic' }), { url: 'http://localhost/admin/taric', runScripts: 'outside-only' });
  const doc = dom.window.document; const benchmarkId = 'a'.repeat(32); const runId = 'b'.repeat(32);
  const adapter = 'taric-diagnostic';
  dom.window.fetch = jest.fn(async url => ({ ok: true, json: async () => url.endsWith('/state')
    ? { settings: { enabled: true, testAdapters: { names: [adapter], default: adapter }, catalog: null, runtime: { adapters: [] } },
      gateway: { ready: true }, inference: { blocked: false }, benchmark: { ready: true },
      test: { ready: false, reasons: ['CONFIG_NOT_READY'] }, normal: { identityCapability: 'UNAVAILABLE' } }
    : url.endsWith('/inspect/benchmarks') ? [{ _id: benchmarkId, version: 1, state: 'draft', contaminated: true,
      releaseEligible: false, manifest: { accepted: 500 }, review: { targetsReviewed: false, independent: false, trainingExcluded: false } }]
      : url.endsWith(`/inspect/runs/${runId}`) ? { _id: runId, mode: 'diagnostic', state: 'complete', passed: true,
        requestedCount: 500, actualCount: 500, exact: 500, invalid: 0, score: 1, results: [] }
        : { id: runId, mode: 'diagnostic' } }));
  const settle = () => new Promise(setImmediate);
  try {
    dom.window.eval(fs.readFileSync(path.join(__dirname, '../../public/js/taric-admin.js'), 'utf8')); await settle();
    const mode = doc.querySelector('#benchmark-mode');
    expect(mode.value).toBe('diagnostic');
    expect(doc.querySelector('#run').disabled).toBe(false);
    expect(doc.querySelector('#publish').disabled).toBe(true);
    expect(doc.querySelector('#execution-help').textContent).toContain('Diagnostic benchmarks are available');
    expect(doc.querySelector('#test').disabled).toBe(true);
    mode.value = 'release'; mode.dispatchEvent(new dom.window.Event('change'));
    expect(doc.querySelector('#run').disabled).toBe(true);
    expect(doc.querySelector('#benchmark-mode-help').textContent).toContain('Use Diagnostic mode');
    mode.value = 'diagnostic'; mode.dispatchEvent(new dom.window.Event('change'));
    doc.querySelector('#run').click(); await settle();
    const queued = dom.window.fetch.mock.calls.find(([url]) => url.endsWith('/runs'));
    expect(queued[0]).toBe(`/admin/taric/benchmarks/${benchmarkId}/runs`);
    expect(JSON.parse(queued[1].body)).toEqual({ adapter, mode: 'diagnostic' });
    expect(queued[1].headers['X-CSRF-Token']).toBe('synthetic');
    doc.querySelector('#run-progress').click(); await settle();
    expect(doc.querySelector('#run-progress-output').textContent).toContain('never release qualification');
    expect(dom.window.fetch.mock.calls.some(([url]) => /\/(publish|imports|adapters)$/.test(url))).toBe(false);
  } finally { dom.window.close(); }
});
test('test adapter editor saves a new default and the benchmark selector uses saved names independently', async () => {
  const { JSDOM } = await import('jsdom');
  const dom = new JSDOM(pug.renderFile(path.join(__dirname, '../../views/admin_taric.pug'), { csrfToken: 'synthetic' }), { url: 'http://localhost/admin/taric', runScripts: 'outside-only' });
  const doc = dom.window.document; const old = 'taric-v1-20260917-2'; const next = 'taric-v1.1-20261007';
  let settings = { enabled: true, testAdapters: { names: [old], default: old } };
  const benchmark = { _id: 'a'.repeat(32), version: 0, state: 'draft', contaminated: true };
  dom.window.fetch = jest.fn(async (url, options) => {
    if (url === '/admin/taric/config') settings = JSON.parse(options.body);
    const value = url === '/admin/taric/state' ? { settings, gateway: { ready: true }, inference: { blocked: false }, test: { ready: true, adapter: settings.testAdapters.default }, benchmark: { ready: true } }
      : url === '/admin/taric/inspect/benchmarks' ? [benchmark] : { id: 'b'.repeat(32) };
    return { ok: true, json: async () => value };
  });
  const settle = () => new Promise(setImmediate);
  dom.window.eval(fs.readFileSync(path.join(__dirname, '../../public/js/taric-admin.js'), 'utf8')); await settle();
  expect(doc.querySelector('#default-test-adapter').value).toBe(old);
  const edit = names => { doc.querySelector('#test-adapters').value = names; doc.querySelector('#test-adapters').dispatchEvent(new dom.window.Event('input')); };
  edit(`${old}\n${next}`); doc.querySelector('#default-test-adapter').value = next;
  expect(doc.querySelector('#adapter').options).toHaveLength(1);
  doc.querySelector('#save-config').click(); await settle();
  expect(settings.testAdapters).toEqual({ names: [old, next], default: next });
  expect(doc.querySelector('#test-adapter-status').textContent).toContain(next);
  expect(doc.querySelector('#adapter').options).toHaveLength(2);
  doc.querySelector('#adapter').value = next;
  doc.querySelector('#run').click(); await settle();
  const queued = dom.window.fetch.mock.calls.find(([url]) => url.endsWith('/runs'));
  expect(JSON.parse(queued[1].body)).toEqual({ adapter: next, mode: 'diagnostic' });
  doc.querySelector('#refresh').click(); await settle();
  expect(doc.querySelector('#adapter').value).toBe(next);
  doc.querySelector('#adapter').value = old;
  doc.querySelector('#test').click(); await settle();
  const testCall = dom.window.fetch.mock.calls.find(([url]) => url.endsWith('/test'));
  expect(JSON.parse(testCall[1].body)).toMatchObject({ test: true });
  expect(JSON.parse(testCall[1].body).adapter).toBeUndefined();
  const count = dom.window.fetch.mock.calls.filter(([url]) => url.endsWith('/config')).length;
  edit(`${old}\n${old}`); doc.querySelector('#save-config').click(); await settle();
  expect(doc.querySelector('#status').textContent).toContain('unique adapter names');
  expect(dom.window.fetch.mock.calls.filter(([url]) => url.endsWith('/config'))).toHaveLength(count);
  edit('<img src=x onerror="window.compromised=true">');
  expect(doc.querySelectorAll('img')).toHaveLength(0); expect(dom.window.compromised).toBeUndefined();
  expect(dom.window.fetch.mock.calls.some(([url]) => url.endsWith('/adapters'))).toBe(false);
  dom.window.close();
});
test('management page renders private source strings as inert text and starts closed', async () => {
  const { JSDOM } = await import('jsdom');
  const attack = '</textarea><img src=x onerror="window.compromised=true"><script>window.compromised=true</script>';
  const html = pug.renderFile(path.join(__dirname, '../../views/admin_taric.pug'), { csrfToken: 'synthetic-csrf' });
  const dom = new JSDOM(html, { url: 'http://localhost/admin/taric', runScripts: 'outside-only' });
  dom.window.fetch = jest.fn(async () => ({ ok: true, json: async () => ({
    normal: { ready: false, reason: 'RELEASE_CLOSED' }, test: { ready: false },
    settings: { enabled: false, runtime: { adapters: [{ trustSource: attack }] }, catalog: null },
    credential: { active: false }, template: { provenance: attack },
  }) }));
  dom.window.eval(fs.readFileSync(path.join(__dirname, '../../public/js/taric-admin.js'), 'utf8'));
  await new Promise(setImmediate);
  expect(dom.window.document.querySelector('#readiness').textContent).toContain('RELEASE_CLOSED');
  expect(dom.window.document.querySelector('#runtime').value).toContain(attack.replace(/"/g, '\\"'));
  expect(dom.window.document.querySelector('#enabled').checked).toBe(false);
  expect(dom.window.document.querySelectorAll('img')).toHaveLength(0);
  expect(dom.window.compromised).toBeUndefined();
  expect(dom.window.document.querySelectorAll('script:not([src])')).toHaveLength(0);
  expect(dom.window.document.querySelector('#secret-panel').hidden).toBe(true);
  expect(dom.window.fetch.mock.calls[0][1].headers['X-CSRF-Token']).toBe('synthetic-csrf');
  dom.window.close();
});
test('app mounts terminal private machine router before legacy parsers/auth and exempts admin parser', () => {
  const source = fs.readFileSync(path.join(__dirname, '../../app.js'), 'utf8');
  const machine = source.indexOf("app.use('/api/taric/v1'");
  expect(machine).toBeLessThan(source.indexOf('const legacyJsonParser'));
  expect(machine).toBeLessThan(source.indexOf("app.use('/api', isAuthenticated"));
  expect(source).toContain('isTaricAdminPath(req)) ? next() : legacyJsonParser');
  expect(source.indexOf("app.use('/admin/taric'")).toBeLessThan(source.indexOf("app.use('/admin', isAuthenticated"));
});

test('benchmark selector defaults newest, preserves older choice, paginates, autoselects import and handles empty lists', async () => {
  const { JSDOM } = await import('jsdom');
  const dom = new JSDOM(pug.renderFile(path.join(__dirname, '../../views/admin_taric.pug'), { csrfToken: 'synthetic' }), { url: 'http://localhost/admin/taric', runScripts: 'outside-only' });
  const doc = dom.window.document;
  const rows = Array.from({ length: 27 }, (_, i) => ({ _id: String(i + 1).padStart(32, '0'), version: 27 - i,
    state: 'draft', contaminated: i === 26, manifest: { accepted: 67 }, review: { provenance: '<img src=x onerror=alert(1)>' } }));
  let data = [...rows]; let deleted = false;
  dom.window.fetch = jest.fn(async (url, options) => {
    let result;
    if (url === '/admin/taric/state') result = { settings: { enabled: false } };
    else if (url === '/admin/taric/inspect/benchmarks') result = data.slice(0, 25);
    else if (url.includes('/inspect/benchmarks?before=')) result = data.slice(25);
    else if (url.includes('/inspect/benchmarks/')) result = deleted ? null : rows.find(r => url.endsWith(r._id));
    else if (url === '/admin/taric/imports') {
      const meta = JSON.parse(options.body.get('metadata'));
      result = meta.action === 'preview' ? { sha256: 'synthetic' } : { id: rows[1]._id };
    }
    return { ok: true, json: async () => result };
  });
  const settle = () => new Promise(setImmediate);
  dom.window.eval(fs.readFileSync(path.join(__dirname, '../../public/js/taric-admin.js'), 'utf8')); await settle();
  const select = doc.querySelector('#benchmark-id');
  expect(select.tagName).toBe('SELECT'); expect(select.value).toBe(rows[0]._id); expect(select.options).toHaveLength(25);
  doc.querySelector('#benchmarks-more').click(); await settle();
  expect(select.options).toHaveLength(27); expect(doc.querySelector('#benchmarks-more').disabled).toBe(true);
  select.value = rows[26]._id; doc.querySelector('#refresh').click(); await settle();
  expect(select.value).toBe(rows[26]._id); expect(doc.querySelectorAll('img')).toHaveLength(0);
  Object.defineProperty(doc.querySelector('#csv'), 'files', { value: [new dom.window.File(['synthetic'], 'synthetic.csv')] });
  doc.querySelector('#preview').click(); await settle(); doc.querySelector('#import').click(); await settle();
  expect(select.value).toBe(rows[1]._id);
  deleted = true; data = []; doc.querySelector('#refresh').click(); await settle();
  expect(select.options).toHaveLength(0); expect(select.disabled).toBe(true); expect(doc.querySelector('#run').disabled).toBe(true);
  expect(doc.querySelector('#benchmark-help').textContent).toContain('Import');
  dom.window.close();
});
test('test diagnostics display literal rejected text without executing HTML and list failures are actionable', async () => {
  const { JSDOM } = await import('jsdom');
  const dom = new JSDOM(pug.renderFile(path.join(__dirname, '../../views/admin_taric.pug'), { csrfToken: 'synthetic' }), { url: 'http://localhost/admin/taric', runScripts: 'outside-only' });
  const attack = '<img src=x onerror="window.compromised=true">';
  dom.window.fetch = jest.fn(async url => ({ ok: !url.endsWith('/benchmarks'), json: async () => url.endsWith('/test') ?
    { id: 'a'.repeat(32), result: null, error: 'CATALOG_REJECTED', diagnostics: { label: 'REJECTED', visibleText: attack } } : url.endsWith('/benchmarks') ? { error: 'STORAGE_FAILED' } : { settings: {}, gateway: { ready: true }, test: { ready: true } } }));
  dom.window.eval(fs.readFileSync(path.join(__dirname, '../../public/js/taric-admin.js'), 'utf8')); await new Promise(setImmediate);
  expect(dom.window.document.querySelector('#benchmark-help').textContent).toContain('Refresh to retry');
  dom.window.document.querySelector('#test').click(); await new Promise(setImmediate);
  expect(dom.window.document.querySelector('#test-result').textContent).toContain('REJECTED');
  expect(dom.window.document.querySelectorAll('img')).toHaveLength(0); expect(dom.window.compromised).toBeUndefined();
  dom.window.close();
});

test('action errors include safe HTTP, stage and permission context and stay inert', async () => {
  const { JSDOM } = await import('jsdom');
  const dom = new JSDOM(pug.renderFile(path.join(__dirname, '../../views/admin_taric.pug'), { csrfToken: 'synthetic' }), { url: 'http://localhost/admin/taric', runScripts: 'outside-only' });
  const attack = '<img src=x onerror="window.compromised=true">';
  let denied = false;
  dom.window.fetch = jest.fn(async url => {
    if (url.endsWith('/credential/rotate')) return { ok: false, status: 403, json: async () => {
      if (denied) throw new Error('private upstream body');
      return { error: 'FORBIDDEN', action: 'credential.rotate', stage: 'request.operation', message: attack, requestId: 'a'.repeat(32) };
    } };
    return { ok: true, json: async () => url.endsWith('/benchmarks') ? [] : { settings: {}, gateway: { ready: false } } };
  });
  dom.window.eval(fs.readFileSync(path.join(__dirname, '../../public/js/taric-admin.js'), 'utf8')); await new Promise(setImmediate);
  const doc = dom.window.document; doc.querySelector('#rotate').click(); await new Promise(setImmediate);
  expect(doc.querySelector('#status').textContent).toContain('Create / rotate key: credential.rotate failed — HTTP 403, FORBIDDEN, stage request.operation');
  expect(doc.querySelector('#status').textContent).toContain(attack); expect(doc.querySelectorAll('img')).toHaveLength(0);
  expect(dom.window.compromised).toBeUndefined();
  denied = true; doc.querySelector('#rotate').click(); await new Promise(setImmediate);
  expect(doc.querySelector('#status').textContent).toContain('permission or CSRF');
  expect(doc.querySelector('#status').textContent).not.toContain('private upstream body');
  dom.window.close();
});

test('unheld current state clears stale recovery controls and 67 errors are not presented as successful completion', async () => {
  const { JSDOM } = await import('jsdom');
  const dom = new JSDOM(pug.renderFile(path.join(__dirname, '../../views/admin_taric.pug'), { csrfToken: 'synthetic' }), { url: 'http://localhost/admin/taric', runScripts: 'outside-only' });
  const doc = dom.window.document;
  let blocked = true;
  dom.window.fetch = jest.fn(async url => ({ ok: true, json: async () => {
    if (url === '/admin/taric/state') return { settings: { enabled: true }, gateway: { ready: true }, inference: { blocked, epoch: 7 }, test: { ready: !blocked, adapter: 'taric-v1-20260917-2' } };
    if (url === '/admin/taric/inference/status') return { control: { blocked, epoch: 7 }, ownership: { available: false }, remote: { capabilityProof: { protocol: 'owned-v1' } }, pending: [], queuedRequests: 0 };
    if (url.startsWith('/admin/taric/inspect/runs/')) return { _id: 'a'.repeat(32), state: 'complete', requestedCount: 67,
      attemptedCount: 67, actualCount: 67, successfulGenerations: 1, invalid: 67, errorCount: 67, exact: 0,
      score: 0, passed: false, sessionCount: 67, sessionEndReasons: { uncertain_operation: 66, finished: 1 } };
    return [];
  } }));
  const settle = () => new Promise(setImmediate);
  dom.window.eval(fs.readFileSync(path.join(__dirname, '../../public/js/taric-admin.js'), 'utf8')); await settle();
  doc.querySelector('#remote-status').click(); await settle();
  expect(doc.querySelector('#resume').disabled).toBe(false);
  blocked = false; doc.querySelector('#refresh').click(); await settle();
  expect(doc.querySelector('#resume').disabled).toBe(true);
  expect(doc.querySelector('#resume').textContent).toBe('Recovery not needed');
  expect(doc.querySelector('#test').disabled).toBe(false);
  expect(doc.querySelector('#recovery-help').textContent).toContain('No inference hold');
  doc.querySelector('#run-id').value = 'a'.repeat(32); doc.querySelector('#run-progress').click(); await settle();
  const summary = JSON.parse(doc.querySelector('#run-progress-output').textContent);
  expect(summary).toMatchObject({ state: 'Completed with 67 errors', recorded: 67, successfulGenerations: 1, validOutputs: 0, exact: 0, errors: 67, passed: false });
  expect(dom.window.fetch.mock.calls.some(([url]) => /\/model|\/adapters/.test(url))).toBe(false);
  dom.window.close();
});

test('credential section shows the stored expiry on load and updates after rotation and revocation', async () => {
  const { JSDOM } = await import('jsdom');
  const dom = new JSDOM(pug.renderFile(path.join(__dirname, '../../views/admin_taric.pug'), { csrfToken: 'synthetic' }),
    { url: 'http://localhost/admin/taric', runScripts: 'outside-only' });
  const doc = dom.window.document;
  let credential = { active: true, expiresAt: '2020-01-02T03:04:05Z' };
  dom.window.fetch = jest.fn(async url => {
    let data = [];
    if (url.endsWith('/state')) data = { credential, settings: { testAdapters: { names: [], default: '' } } };
    if (url.endsWith('/credential/rotate')) data = { secret: 'synthetic', expires_at: '2099-06-01T12:00:00Z' };
    if (url.endsWith('/credential/revoke')) credential = { active: false };
    return { ok: true, json: async () => data };
  });
  try {
    dom.window.eval(fs.readFileSync(path.join(__dirname, '../../public/js/taric-admin.js'), 'utf8'));
    await new Promise(setImmediate);
    const expiry = doc.querySelector('#credential-expiry');
    expect(expiry.textContent).toContain('expired Thu, 02 Jan 2020 03:04:05 GMT');
    doc.querySelector('#rotate').click();
    await new Promise(setImmediate);
    expect(expiry.textContent).toContain('expires Mon, 01 Jun 2099 12:00:00 GMT');
    expect(doc.querySelector('#secret').textContent).toBe('synthetic');
    doc.querySelector('#revoke').click();
    await new Promise(setImmediate);
    expect(expiry.textContent).toBe('No active key.');
  } finally { dom.window.close(); }
});
