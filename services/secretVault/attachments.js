const fs = require('node:fs/promises');
const path = require('node:path');
const { createHash, randomUUID } = require('node:crypto');
const multer = require('multer');
const logger = require('../../utils/logger');

const storageRoot = path.resolve(__dirname, '../../private_data/secret-vault');
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const limit = 16 * 1024 * 1024 + 16;
const requestLimit = 8 * limit + 512 * 1024;
const diskName = (snapshotId, fileId) => createHash('sha256').update(snapshotId + fileId).digest('hex');
const reject = status => Object.assign(new Error('Invalid attachment request'), { vaultStatus: status });

async function directory(dir) {
  if (await fs.realpath(dir) !== dir) throw new Error('Unexpected attachment storage path');
  return dir;
}

async function cleanup(dir) {
  try {
    await fs.rm(dir, { recursive: true, force: true });
  } catch {
    logger.warning('Could not retire vault attachment directory', { category: 'secret-vault' });
  }
}

function registerAttachments(router, { model, requireWrite, csrf, validEnvelope, root }) {
  const active = new Set();
  const current = owner => model.findOne({ _id: owner }, { revision: 1, attachmentDirectory: 1 }).lean();
  const ownerPath = owner => path.join(root, String(owner));
  async function snapshot(owner, name) {
    if (!uuid.test(name)) throw new Error('Invalid stored attachment directory');
    return directory(path.join(ownerPath(owner), name));
  }

  router.get('/files/:id', async (req, res) => {
    if (!uuid.test(req.params.id)) return res.sendStatus(404);
    const owner = req.user._id;
    const row = await current(owner);
    if (!row?.attachmentDirectory) return res.sendStatus(404);
    try {
      const dir = await snapshot(owner, row.attachmentDirectory);
      const file = path.join(dir, diskName(row.attachmentDirectory, req.params.id));
      if (!(await fs.lstat(file)).isFile()) throw new Error('Invalid attachment storage entry');
      res.set('Content-Disposition', 'attachment').type('application/octet-stream');
      await new Promise((resolve, rejectSend) => res.sendFile(file, { cacheControl: false }, err => err ? rejectSend(err) : resolve()));
    } catch (error) {
      if (error.code === 'ENOENT') return res.sendStatus(404);
      throw error;
    }
  });

  router.put('/files', requireWrite, csrf.requireToken, async (req, res) => {
    const owner = String(req.user._id);
    if (req.get('x-vault-owner') !== owner) return res.sendStatus(409);
    if (!req.is('multipart/form-data')) return res.sendStatus(415);
    if (Number(req.get('content-length')) > requestLimit) return res.sendStatus(413);
    if (active.has(owner) || active.size >= 4) return res.sendStatus(429);
    active.add(owner);
    let staged;
    let safeToRemove = true;
    let status = 204;
    try {
      const row = await current(owner);
      if (!row || String(row.revision) !== req.get('x-vault-revision')) throw reject(409);
      await fs.mkdir(ownerPath(owner), { recursive: true, mode: 0o700 });
      await directory(ownerPath(owner));
      const name = randomUUID();
      const dest = path.join(ownerPath(owner), name);
      await fs.mkdir(dest, { mode: 0o700 });
      staged = dest;
      const added = new Set();
      const receive = multer({
        storage: multer.diskStorage({ destination: dest, filename: (request, file, cb) => {
          const id = file.originalname;
          if (!uuid.test(id) || added.has(id)) return cb(reject(400));
          added.add(id);
          cb(null, diskName(name, id));
        } }),
        limits: { files: 8, fields: 2, parts: 11, fileSize: limit + 1, fieldSize: 350 * 1024, fieldNameSize: 32 },
      }).array('file', 8);
      // Also bound chunked multipart framing and ignored bytes.
      let received = 0;
      const count = chunk => {
        received += chunk.length;
        if (received > requestLimit) req.destroy();
      };
      req.on('data', count);
      try {
        await new Promise((resolve, fail) => receive(req, res, err => err ? fail(err) : resolve()));
      } finally {
        req.off('data', count);
      }
      if (Object.keys(req.body).length !== 2 || req.files.some(f => f.size < 16 || f.size > limit)) throw reject(400);
      let envelope, ids;
      try {
        envelope = JSON.parse(req.body.envelope);
        ids = JSON.parse(req.body.ids);
      } catch { throw reject(400); }
      if (!validEnvelope(envelope) || envelope.revision !== row.revision + 1 || !Array.isArray(ids)
        || ids.length > 8 || !ids.every(id => typeof id === 'string' && uuid.test(id))
        || new Set(ids).size !== ids.length || [...added].some(id => !ids.includes(id))) throw reject(400);
      const old = row.attachmentDirectory && await snapshot(owner, row.attachmentDirectory);
      for (const id of ids.filter(id => !added.has(id))) {
        if (!old) throw reject(400);
        const source = path.join(old, diskName(row.attachmentDirectory, id));
        if (!(await fs.lstat(source)).isFile()) throw reject(400);
        await fs.link(source, path.join(dest, diskName(name, id)));
      }
      // A transport failure can occur after MongoDB commits. Preserve the candidate until reconciled.
      safeToRemove = false;
      const result = await model.updateOne({ _id: req.user._id, revision: row.revision },
        { $set: { ...envelope, attachmentDirectory: ids.length ? name : null } });
      safeToRemove = !result.matchedCount || !ids.length;
      if (!result.matchedCount) throw reject(409);
      if (old) await cleanup(old);
    } catch (error) {
      if (error instanceof multer.MulterError) status = 413;
      else if (error.vaultStatus) status = error.vaultStatus;
      else if (error.code === 'ENOENT') status = 409;
      else throw error;
    } finally {
      if (staged && safeToRemove) await cleanup(staged);
      active.delete(owner);
    }
    res.sendStatus(status);
  });
}

module.exports = { registerAttachments, storageRoot };
