const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const { randomUUID } = require('node:crypto');
const pdf = require('../../utils/pdf');
jest.mock('../../utils/pdf', () => ({ ...jest.requireActual('../../utils/pdf') }));
let root, directory, jobId, readSelectedPages;
const limits = { maxPages: 5, maxFile: 16, maxBatch: 24 };
const read = (pages, actor = 'owner', id = jobId, bounds = limits) =>
  readSelectedPages({ jobId: id, pages }, actor, bounds);

beforeAll(async () => {
  root = await fs.mkdtemp(path.join(os.tmpdir(), 'pdf-handoff-'));
  pdf.PDF_TEMP_ROOT = root;
  ({ readSelectedPages } = require('../../services/pdfHandoff'));
});
beforeEach(async () => {
  jobId = 'pdfjob-' + randomUUID();
  directory = path.join(root, jobId);
  await fs.mkdir(directory);
  const images = [];
  for (let pageNumber = 1; pageNumber <= 12; pageNumber++) {
    const fileName = 'page-' + pageNumber + '.jpg';
    await fs.writeFile(path.join(directory, fileName), 'page' + pageNumber);
    images.push({ pageNumber, fileName });
  }
  await fs.writeFile(path.join(directory, 'manifest.json'), JSON.stringify({ owner: 'owner', jobId, images }));
});
afterAll(async () => { if (root) await fs.rm(root, { force: true, recursive: true }); });

test('selected pages are independent copies in PDF order', async () => {
  const files = await read(['3', '1']);
  await fs.rm(directory, { recursive: true });
  expect(files.map(f => f.buffer.toString())).toEqual(['page1', 'page3']);
  expect(files[0]).toMatchObject({ originalname: 'page-1.jpg', mimetype: 'image/jpeg', size: 5 });
});
test('honors the five- and twelve-page destination limits', async () => {
  const pages = Array.from({ length: 12 }, (_, i) => String(i + 1));
  await expect(read(pages.slice(0, 5), 'owner', jobId, { maxPages: 5, maxFile: 16 })).resolves.toHaveLength(5);
  await expect(read(pages.slice(0, 6))).rejects.toThrow('between 1 and 5');
  await expect(read(pages, 'owner', jobId, { maxPages: 12, maxFile: 16 })).resolves.toHaveLength(12);
  await expect(read([...pages, '13'], 'owner', jobId, { maxPages: 12, maxFile: 16 })).rejects.toThrow('between 1 and 12');
});
test('rejects missing, duplicate, foreign, invalid and oversized selections', async () => {
  for (const pages of [[], ['1', '1'], '2x', '13', '../1']) await expect(read(pages)).rejects.toThrow();
  await expect(read('1', 'other')).rejects.toThrow('Conversion unavailable');
  await expect(read('1', 'owner', '../' + jobId)).rejects.toThrow('Conversion unavailable');
  await expect(read(['1','2','3','4','5'])).rejects.toThrow('file limits');
  await fs.writeFile(path.join(directory, 'page-1.jpg'), Buffer.alloc(17));
  await expect(read('1')).rejects.toThrow('file limits');
});
test('rejects symlinked page files and expired conversions', async () => {
  await fs.unlink(path.join(directory, 'page-1.jpg'));
  await fs.symlink(path.join(directory, 'manifest.json'), path.join(directory, 'page-1.jpg'));
  await expect(read('1')).rejects.toThrow('Conversion unavailable');
  await fs.rm(directory, { recursive: true });
  await expect(read('1')).rejects.toThrow('Conversion unavailable');
});
