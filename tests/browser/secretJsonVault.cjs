// Supply a disposable Mongo instance. Each run creates and removes its own randomly named database.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { once } = require('node:events');
const mongoose = require('mongoose');
const express = require('express');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { createRouter } = require('../../routes/jsonVault');
const models = require('../../models/jsonVault');

async function main() {
  assert.ok(process.env.JSON_VAULT_TEST_MONGO_URI, 'Supply a disposable MongoDB URI');
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'json-vault-'));
  let server, browser;
  try {
    await mongoose.connect(process.env.JSON_VAULT_TEST_MONGO_URI, { dbName: 'vault_test_' + randomUUID().replaceAll('-', '') });
    await Promise.all(Object.values(models).map(model => model.init()));
    const alice = new mongoose.Types.ObjectId(), bob = new mongoose.Types.ObjectId(), charlie = new mongoose.Types.ObjectId(), sessions = {};
    const app = express();
    app.set('view engine', 'pug');
    app.use(express.static('public'));
    app.use((req, res, next) => {
      const name = req.get('x-fixture') || 'alice';
      req.user = { _id: name === 'alice' ? alice : name === 'bob' ? bob : charlie, name, type_user: 'user' };
      req.session = sessions[name] ||= {};
      req.isAuthenticated = () => name !== 'anonymous';
      next();
    });
    app.use('/secret-json-vault', createRouter({ root }));
    server = app.listen(0, '127.0.0.1'); await once(server, 'listening');
    const url = 'http://127.0.0.1:' + server.address().port + '/secret-json-vault';
    browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE });
    const context = await browser.newContext();
    let page = await context.newPage();
    page.setDefaultTimeout(6000);
    await page.goto(url);
    await page.click('#generate');
    const key = await page.inputValue('#key');
    await page.click('#unlock');
    await page.waitForFunction(() => document.querySelector('#session').textContent.includes('Unlocked for'));
    await page.close();
    page = await context.newPage();
    await page.goto(url);
    await page.waitForFunction(() => document.querySelector('#session').textContent.startsWith('Unlocked'));
    const second = await context.newPage(); await second.goto(url);
    await second.waitForFunction(() => document.querySelector('#session').textContent.startsWith('Unlocked'));
    await page.click('#compose summary');
    for (const [name, kind, flag] of [['category','json','visible'], ['memo','json','encrypted'],
      ['photo','file','encrypted'], ['document','file','visible']]) {
      await page.fill('#name', name); await page.selectOption('#kind', kind); await page.selectOption('#protection', flag);
      await page.click('#define');
      await page.getByLabel(name + ' ·', { exact: false }).waitFor();
    }
    await page.fill('#presetName', 'Receipt'); await page.click('#savePreset');
    await page.waitForFunction(() => document.querySelector('#status').textContent === 'Preset saved.');
    await page.getByLabel('category · Visible JSON').fill('travel');
    await page.getByLabel('memo · Encrypted JSON').fill('{"private":"fixture-secret-value"}');
    for (const [label, name] of [['photo · Encrypted file','private.bin'], ['document · Visible file','visible.bin']]) {
      await page.getByLabel(label).setInputFiles({ name, mimeType: 'application/octet-stream', buffer: Buffer.from(name + ' content') });
    }
    await page.click('#save'); await page.waitForSelector('#results button');
    const record = await models.Record.findOne().lean();
    assert.equal(record.visible.category, 'travel');
    assert.ok(!JSON.stringify(record).includes('fixture-secret-value'));
    assert.ok(!JSON.stringify(record).includes('private.bin'));
    for (const file of record.files) {
      const bytes = await fs.readFile(path.join(root, record.directory, file.id));
      if (file.field === 'document') assert.equal(bytes.toString(), 'visible.bin content');
      else assert.ok(!bytes.includes('private.bin content'));
    }
    await page.selectOption('#presets','Receipt'); await page.click('#apply'); assert.equal(await page.locator('#inputs label').count(),4);
    await second.click('#lock'); await page.waitForFunction(() => document.querySelector('#session').textContent === 'Locked');
    const other = await browser.newContext({ extraHTTPHeaders: { 'x-fixture': 'bob' } });
    const reader = await other.newPage(); await reader.goto(url);
    await reader.selectOption('#filter','category'); await reader.fill('#term','travel'); await reader.click('#search');
    await reader.click('#results button'); await reader.waitForSelector('#detail strong');
    assert.match(await reader.locator('#detail').innerText(), /Locked or unavailable/);
    await reader.fill('#key',key); await reader.click('#unlock');
    await reader.waitForFunction(() => document.querySelector('#session').textContent.startsWith('Unlocked'));
    await reader.click('#results button');
    await reader.getByText(/fixture-secret-value/).waitFor();
    for (const name of ['private.bin','visible.bin']) {
      const downloading = reader.waitForEvent('download');
      await reader.getByRole('button', { name: 'Download ' + name }).click();
      assert.equal((await fs.readFile(await (await downloading).path())).toString(), name + ' content');
    }
    // This login never sees Alice's key. Check both locked and unrelated-key sessions.
    const third = await browser.newContext({ extraHTTPHeaders: { 'x-fixture': 'charlie' } });
    const viewer = await third.newPage();
    await viewer.goto(url);
    await viewer.selectOption('#filter', 'category'); await viewer.fill('#term', 'travel'); await viewer.click('#search');
    for (const wrongKey of [false, true]) {
      if (wrongKey) {
        await viewer.click('#generate'); await viewer.click('#unlock');
        await viewer.waitForFunction(() => document.querySelector('#session').textContent.startsWith('Unlocked'));
      }
      await viewer.click('#results button');
      await viewer.getByText('Locked or unavailable with this key', { exact: false }).first().waitFor();
      assert.equal(await viewer.locator('#detail pre').innerText(), '"travel"');
      const display = await viewer.locator('#detail').innerText();
      assert.ok(!display.includes('fixture-secret-value') && !display.includes('private.bin'));
      const downloading = viewer.waitForEvent('download');
      await viewer.getByRole('button', { name: 'Download visible.bin' }).click();
      assert.equal((await fs.readFile(await (await downloading).path())).toString(), 'visible.bin content');
    }
    const opaqueFile = await third.request.get(url + '/api/records/' + record._id + '/files/photo');
    assert.equal(opaqueFile.status(), 200);
    assert.ok(!(await opaqueFile.body()).includes('private.bin content'));
    await third.clearCookies({ name: 'jsonVaultUnlock' });
    await viewer.reload();
    await viewer.click('#results button');
    await viewer.getByText('Locked or unavailable with this key', { exact: false }).first().waitFor();
    assert.equal(await viewer.locator('#session').textContent(), 'Locked');
    await third.close();
    const csrf = sessions.bob.csrfToken;
    assert.equal((await other.request.delete(url + '/api/records/' + record._id, { headers: { 'x-csrf-token': csrf } })).status(),404);
    assert.equal((await other.request.post(url + '/api/search', { headers: { 'x-csrf-token': csrf }, data: { field:'memo', value:'test', after:null } })).status(),400);
    assert.equal((await other.request.post(url + '/api/fields', { data: {} })).status(),403);
    assert.equal((await other.request.get(url + '/api/catalog', { headers: { 'x-fixture':'anonymous' } })).status(),401);
    console.log('Shared catalog, presets, browser session, protected and visible files, filtering and authorization passed.');
  } finally {
    await browser?.close();
    if (server) await new Promise(resolve => server.close(resolve));
    if (mongoose.connection.readyState === 1) await mongoose.connection.dropDatabase();
    await mongoose.disconnect(); await fs.rm(root, { recursive:true, force:true });
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
