const sharp = require('sharp');
const vaultPdf = require('../fixtures/vaultPdf');
const { convertPdf, selectedPdf } = require('../../services/documentVault/pdf');
const { MAX_FILE } = require('../../services/documentVault/policy');

const file = (count, overrides) => ({ buffer: vaultPdf(count), originalname: 'scan.PDF', mimetype: 'application/pdf', ...overrides });

test('converts all twelve pages to JPEG in source order', async () => {
  const pages = await convertPdf(file(12));
  expect(pages).toHaveLength(12);
  let previousWidth = 0;
  for (const [i, page] of pages.entries()) {
    expect(page.originalname).toBe('page-' + (i + 1) + '.jpg');
    const info = await sharp(page.buffer).metadata();
    expect(info.format).toBe('jpeg');
    expect(info.width).toBeGreaterThan(previousWidth);
    previousWidth = info.width;
  }
});
test('rejects excessive page counts and unreadable PDF contents', async () => {
  await expect(convertPdf(file(13))).rejects.toMatchObject({ status: 422, message: expect.stringContaining('12 pages') });
  await expect(convertPdf(file(1, { buffer: Buffer.from('%PDF-invalid') }))).rejects.toMatchObject({ status: 422 });
});
test('requires a single size-bounded PDF with consistent signature, MIME and extension', () => {
  const pdf = file(1);
  expect(selectedPdf([pdf])).toBe(pdf);
  expect(() => selectedPdf([pdf, pdf])).toThrow('separately');
  for (const changes of [{ mimetype: 'image/jpeg' }, { originalname: 'scan.png' }, { buffer: Buffer.from('scan') }]) {
    expect(() => selectedPdf([file(1, changes)])).toThrow('matching file type');
  }
  expect(() => selectedPdf([file(1, { buffer: Buffer.concat([pdf.buffer, Buffer.alloc(MAX_FILE)]) })])).toThrow('8 MiB');
});
