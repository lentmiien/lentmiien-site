const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const logger = require('../../utils/logger');
const { privatePdfPages } = require('../../utils/pdf');
const { MAX_BATCH, MAX_FILE, MAX_PAGES, VaultError } = require('./policy');

function selectedPdf(files) {
  const file = files.find(f => /\.pdf$/i.test(f.originalname) || f.mimetype === 'application/pdf');
  if (!file) return null;
  if (files.length !== 1) throw new VaultError(422, 'Upload one PDF at a time, separately from image scans.');
  if (!/\.pdf$/i.test(file.originalname) || file.mimetype !== 'application/pdf' ||
      !file.buffer.subarray(0, 5).equals(Buffer.from('%PDF-'))) {
    throw new VaultError(415, 'Choose a PDF with a matching file type and .pdf extension.');
  }
  if (file.buffer.length > MAX_FILE) throw new VaultError(413, 'The PDF exceeds 8 MiB.');
  return file;
}

async function convertPdf(file) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'vault-pdf-'));
  try {
    const source = path.join(dir, 'input.pdf');
    await fs.writeFile(source, file.buffer, { mode: 0o600 });
    const scans = [];
    let total = 0;
    try {
      for await (const buffer of privatePdfPages(source, MAX_PAGES)) {
        total += buffer.length;
        if (buffer.length > MAX_FILE || total > MAX_BATCH) throw new VaultError(413, 'Converted pages exceed the vault scan size limits.');
        scans.push({ originalname: 'page-' + (scans.length + 1) + '.jpg', mimetype: 'image/jpeg', size: buffer.length, buffer });
      }
    } catch (error) {
      if (error instanceof VaultError) throw error;
      if (error instanceof RangeError) throw new VaultError(422, 'Choose a PDF with at most 12 pages.');
      if (error.name === 'AbortError') {
        logger.warning('Document vault PDF conversion exceeded its time limit', { category: 'document_vault' });
        throw new VaultError(422, 'The PDF took too long to convert. Try a smaller PDF.');
      }
      if (error.code) throw error;
      throw new VaultError(422, 'The PDF could not be converted. Check that it opens without a password and try again.');
    }
    return scans;
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
}
module.exports = { selectedPdf, convertPdf };
