// PLAYWRIGHT_MODULE and CHROMIUM_EXECUTABLE can point to a local browser installation.
const assert = require('node:assert/strict');
const { once } = require('node:events');
const path = require('node:path');
const express = require('express');
const fs = require('node:fs/promises');
const os = require('node:os');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { createRouter } = require('../../routes/secretVault');

async function main() {
  const app = express();
  const owner = '1'.repeat(24);
  const session = {};
  const attachmentRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'vault-test-'));
  let stored;
  const model = {
    findOne: () => ({ lean: async () => stored || null }),
    create: async ({ _id, ...value }) => { assert.equal(_id, owner); stored = value; },
    updateOne: async (filter, update) => {
      assert.equal(filter._id, owner);
      assert.equal(filter.revision, stored.revision);
      stored = update.$set;
      return { matchedCount: 1 };
    },
  };
  app.set('view engine', 'pug');
  app.set('views', path.resolve(__dirname, '../../views'));
  for (const assets of ['css', 'i']) {
    app.use('/' + assets, express.static(path.resolve(__dirname, '../../public', assets)));
  }
  app.use((req, res, next) => {
    req.user = { name: 'fixture', type_user: 'user', _id: owner };
    req.session = session;
    req.isAuthenticated = () => true;
    next();
  });
  app.use('/secret-vault', createRouter({ model, attachmentRoot, roleModel: { findOne: async () => null } }));
  const server = app.listen(0, '127.0.0.1');
  let browser;
  try {
    await once(server, 'listening');
    browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE });
    const page = await browser.newPage();
    page.setDefaultTimeout(7000);
    const errors = [];
    const uploads = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('request', req => { if (req.method() === 'PUT') uploads.push(req.postData()); });
    const url = 'http://127.0.0.1:' + server.address().port + '/secret-vault';
    await page.goto(url);
    const confirmKey = async () => {
      const key = await page.locator('#generated:visible').inputValue();
      await page.fill('#key', key);
      await page.click('#unlock');
      await page.waitForSelector('#editor:visible');
      return key;
    };
    const key = await confirmKey();
    await page.click('#add');
    const title = '<b>Example</b>';
    const body = 'Private sample memo 📓';
    await page.fill('#title', title);
    await page.fill('#body', body);
    await page.click('#save');
    await page.waitForFunction(() => document.querySelector('#status').textContent === 'Notebook saved.');
    const original = { ...stored };
    assert.equal(stored.revision, 2);
    const put = JSON.stringify(uploads);
    for (const secret of [title, body, key]) assert.ok(!put.includes(secret));

    // Independently open the browser's envelope with Node's native ML-KEM implementation.
    const nativeKem = await crypto.subtle.importKey('raw-seed', Buffer.from(key, 'base64'),
      'ML-KEM-768', false, ['decapsulateBits']);
    const shared = await crypto.subtle.decapsulateBits('ML-KEM-768', nativeKem, Buffer.from(original.capsule, 'base64'));
    const nativeAes = await crypto.subtle.importKey('raw', shared, 'AES-GCM', false, ['decrypt']);
    const plaintext = await crypto.subtle.decrypt({
      name: 'AES-GCM', iv: Buffer.from(original.iv, 'base64'),
      additionalData: Buffer.from(`secret-vault/v1/${owner}/2`), tagLength: 128,
    }, nativeAes, Buffer.from(original.ciphertext, 'base64'));
    assert.deepEqual(JSON.parse(Buffer.from(plaintext).toString()), [{ title, body }]);

    // Directly check cryptographic binding as well as the UI round trip.
    const checks = await page.evaluate(async ({ key, original, owner }) => {
      const { openKey, unseal, seal } = await import('/secret-vault/assets/crypto.mjs');
      const keys = await openKey(key);
      const flip = value => (value[0] === 'A' ? 'B' : 'A') + value.slice(1);
      try {
        for (const [record, id] of [
          [{ ...original, ciphertext: flip(original.ciphertext) }, owner],
          [{ ...original, iv: flip(original.iv) }, owner],
          [{ ...original, capsule: flip(original.capsule) }, owner],
          [{ ...original, revision: 3 }, owner], [original, '2'.repeat(24)],
        ]) {
          try { await unseal(keys, record, id); return false; } catch {}
        }
        const notes = await unseal(keys, original, owner);
        const repeated = await seal(keys, notes, owner, original.revision);
        return repeated.capsule !== original.capsule && repeated.ciphertext !== original.ciphertext;
      } finally {
        keys.reader.destroy();
      }
    }, { key, original, owner });
    assert.ok(checks);

    await page.click('#lock');
    await page.fill('#key', key);
    await page.click('#unlock');
    await page.waitForSelector('#fields:visible');
    assert.equal(await page.inputValue('#body'), body);
    assert.equal(await page.inputValue('#title'), title);
    await page.fill('#body', 'Edited memo');
    const fileBytes = Buffer.from([0, 255, 31, 90]);
    await page.setInputFiles('#file', { name: 'private.bin', mimeType: 'application/octet-stream', buffer: fileBytes });
    await page.waitForSelector('#attachments button');
    await page.click('#save');
    await page.waitForFunction(() => document.querySelector('#status').textContent === 'Notebook saved.');
    const firstDir = path.join(attachmentRoot, owner, stored.attachmentDirectory);
    const [fileId] = await fs.readdir(firstDir);
    assert.notEqual(fileId, 'private.bin');
    const encryptedFile = await fs.readFile(path.join(firstDir, fileId));
    assert.equal(encryptedFile.length, fileBytes.length + 16);
    await page.click('#rotate');
    const nextKey = await confirmKey();
    assert.notEqual(key, nextKey);
    assert.equal(stored.revision, 4);
    await page.click('#lock');
    await page.fill('#key', key);
    await page.click('#unlock');
    await page.waitForFunction(() => document.querySelector('#status').textContent.includes('Unable to unlock'));
    assert.ok(await page.locator('#editor').isHidden());
    await page.fill('#key', nextKey);
    await page.click('#unlock');
    await page.waitForSelector('#fields:visible');
    assert.equal(await page.inputValue('#body'), 'Edited memo');
    const downloading = page.waitForEvent('download');
    await page.getByRole('button', { name: 'private.bin' }).click();
    const download = await downloading;
    assert.equal(download.suggestedFilename(), 'private.bin');
    assert.deepEqual(await fs.readFile(await download.path()), fileBytes);
    const currentDir = path.join(attachmentRoot, owner, stored.attachmentDirectory);
    encryptedFile[0] ^= 1;
    const [rotatedFile] = await fs.readdir(currentDir);
    await fs.writeFile(path.join(currentDir, rotatedFile), encryptedFile);
    await page.getByRole('button', { name: 'private.bin' }).click();
    await page.waitForFunction(() => document.querySelector('#status').textContent.includes('integrity check'));
    page.once('dialog', dialog => dialog.accept());
    await page.click('#remove');
    await page.click('#save');
    await page.waitForFunction(() => document.querySelector('#status').textContent === 'Notebook saved.');
    await page.click('#lock');
    await page.fill('#key', nextKey);
    await page.click('#unlock');
    await page.waitForSelector('#editor:visible');
    assert.equal(await page.locator('#notes option').count(), 0);
    assert.deepEqual(await fs.readdir(path.join(attachmentRoot, owner)), []);
    await page.clock.install();
    await page.click('#add');
    await page.fill('#body', 'Unsaved draft');
    await page.clock.fastForward('10:01');
    await page.waitForSelector('#gate:visible');
    assert.ok(await page.locator('#editor').isHidden());
    assert.equal(await page.inputValue('#body'), '');
    await page.getByRole('link', { name: 'How the vault works' }).click();
    assert.equal(await page.locator('h1').innerText(), 'How Secret vault works');
    assert.deepEqual(errors, []);
    console.log('Secret vault browser checks passed.');
  } finally {
    await browser?.close();
    await fs.rm(attachmentRoot, { force: true, recursive: true });
    await new Promise(resolve => server.close(resolve));
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
