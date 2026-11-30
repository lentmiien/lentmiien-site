const fs = require('node:fs/promises');
const { constants } = require('node:fs');
const path = require('node:path');
const { PDF_TEMP_ROOT, validJobId } = require('../utils/pdf');

class PdfSelectionError extends Error {}

async function readSelectedPages({ jobId, pages }, owner, { maxPages, maxFile, maxBatch = maxFile * maxPages }) {
  const missing = 'Conversion unavailable. Please convert the PDF again.';
  if (!validJobId(jobId) || !owner) throw new PdfSelectionError(missing);
  const values = Array.isArray(pages) ? pages : [pages];
  if (!values.length || values.length > maxPages || values.some(value => typeof value !== 'string' || !/^[1-9]\d{0,7}$/.test(value))
      || new Set(values).size !== values.length) {
    throw new PdfSelectionError(`Select between 1 and ${maxPages} different pages.`);
  }
  const directory = path.join(PDF_TEMP_ROOT, jobId);
  try {
    if (!(await fs.lstat(directory)).isDirectory()) throw new PdfSelectionError(missing);
    const manifestFile = await fs.open(path.join(directory, 'manifest.json'), constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
    let manifest;
    try {
      if (!(await manifestFile.stat()).isFile()) throw new PdfSelectionError(missing);
      manifest = JSON.parse(await manifestFile.readFile('utf8'));
    } finally {
      await manifestFile.close();
    }
    if (manifest.owner !== owner || manifest.jobId !== jobId) throw new PdfSelectionError(missing);

    const files = [];
    let total = 0;
    for (const number of values.map(Number).sort((a, b) => a - b)) {
      const page = manifest.images.find(image => image.pageNumber === number);
      if (!page || !/^page-\d+\.jpg$/.test(page.fileName)) throw new PdfSelectionError('Selected page unavailable.');
      const handle = await fs.open(path.join(directory, page.fileName), constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
      try {
        const stat = await handle.stat();
        total += stat.size;
        if (!stat.isFile() || !stat.size || stat.size > maxFile || total > maxBatch) {
          throw new PdfSelectionError('Selected pages exceed the destination file limits.');
        }
        files.push({ originalname: page.fileName, mimetype: 'image/jpeg', size: stat.size, buffer: await handle.readFile() });
      } finally {
        await handle.close();
      }
    }
    return files;
  } catch (error) {
    if (['ENOENT', 'ENOTDIR', 'ELOOP'].includes(error.code)) throw new PdfSelectionError(missing);
    throw error;
  }
}

module.exports = { readSelectedPages, PdfSelectionError };
