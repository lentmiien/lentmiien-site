const fs = require('node:fs');
const path = require('node:path');
const pug = require('pug');
const { JSDOM } = require('jsdom');

jest.mock('../../models/role', () => ({ findOne: jest.fn() }));
jest.mock('../../database', () => ({ RoleModel: require('../../models/role') }));
jest.mock('../../services/documentVault/repository', () => ({ directory: jest.fn() }));
jest.mock('../../services/ocrModelService', () => {
  const actual = jest.requireActual('../../services/ocrModelService');
  return { ...actual, getCatalog: jest.fn(async () => ({ models: actual.MODEL_DEFINITIONS })) };
});
const role = require('../../models/role');
const repository = require('../../services/documentVault/repository');
const forms = require('../../services/pdfHandoffForms');
const { DEFAULT_PROMPT } = require('../../services/ocrModelService');
const user = { _id: 'a'.repeat(24), name: 'account', type_user: 'user' };
const render = pug.compileFile(path.resolve(__dirname, '../../views/pdf_to_jpg_output.pug'));
const script = fs.readFileSync(path.resolve(__dirname, '../../public/js/pdf-to-jpg.js'), 'utf8');
const images = Array.from({ length: 12 }, (_, i) => ({ pageNumber: i + 1, previewUrl: '/page-' + (i + 1) }));
function openResults(handoff) {
  return new JSDOM(render({ handoff, imageUrls: images.map(i => i.previewUrl), pdfJob: { images, jobId: 'fixture' }, csrfToken: 'token' }),
    { url: 'http://localhost/mypage/convert_pdf_to_jpg', runScripts: 'outside-only' });
}

test('ineligible accounts see the unavailable messages and no account directory is read', async () => {
  role.findOne.mockResolvedValue(null);
  const result = await forms({ ...user, type_user: 'custom' });
  expect(repository.directory).not.toHaveBeenCalled();
  const dom = openResults(result);
  try {
    const { document } = dom.window;
    expect(document.querySelector('[data-handoff]')).toBeNull();
    expect(document.body.textContent).toContain('OCR hand off not available');
    expect(document.body.textContent).toContain('Document vault hand off not available');
  } finally { dom.window.close(); }
});

test('eligible accounts get the destination defaults, account directory and permitted model choices', async () => {
  role.findOne.mockResolvedValue({ permissions: ['ocr'] });
  repository.directory.mockResolvedValue([user, { _id: 'b'.repeat(24), name: 'Viewer' }]);
  const ordinary = await forms(user);
  expect(ordinary.ocr.models.map(m => m.id)).toEqual(['hunyuanocr']);
  role.findOne.mockResolvedValue({ permissions: ['ocr', 'ocr.jobs.test_models'] });
  const dom = openResults(await forms(user));
  try {
    const { document } = dom.window;
    dom.window.matchMedia = () => ({ matches: false });
    dom.window.fetch = jest.fn(async () => ({ ok: false, json: async () => ({ error: 'Queue full' }) }));
    dom.window.eval(script);
    document.dispatchEvent(new dom.window.Event('DOMContentLoaded'));
    const ocr = document.querySelector('[data-handoff="ocr"]');
    expect(ocr.elements.model.value).toBe('hunyuanocr');
    expect(ocr.elements.prompt.value).toBe(DEFAULT_PROMPT);
    expect(ocr.elements.max_new_tokens.value).toBe('2048');
    const submit = form => form.dispatchEvent(new dom.window.Event('submit', { cancelable: true }));
    submit(ocr);
    expect(dom.window.fetch).not.toHaveBeenCalled();
    expect(ocr.textContent).toContain('Select between 1 and 5 pages');
    ocr.elements.model.value = 'unlimited-ocr';
    ocr.elements.model.dispatchEvent(new dom.window.Event('change'));
    document.querySelectorAll('.page-gallery input').forEach((box, i) => { box.checked = i === 3 || i === 10; });
    submit(ocr);
    const [url, { body }] = dom.window.fetch.mock.calls[0];
    expect(new URL(url).pathname).toBe('/ocr/jobs/from-pdf');
    expect(body.getAll('pages')).toEqual(['4', '11']);
    expect(body.get('max_length')).toBe('2048');
    expect(body.get('_csrf')).toBe('token');
    const vault = document.querySelector('[data-handoff="vault"]');
    expect(vault.elements.ownerId.value).toBe(user._id);
    vault.querySelectorAll('[name="viewerIds"]')[1].checked = true;
    submit(vault);
    const [vaultUrl, submission] = dom.window.fetch.mock.calls[1];
    expect(new URL(vaultUrl).pathname).toBe('/document-vault/upload/from-pdf');
    expect(submission.body.getAll('viewerIds')).toEqual(['b'.repeat(24)]);
    expect(submission.body.getAll('pages')).toEqual(['4', '11']);
    expect(submission.body.get('uploadKey')).toMatch(/^[a-f0-9-]{36}$/);
    await new Promise(setImmediate);
    expect(ocr.querySelector('[role="status"]').textContent).toBe('Queue full');
  } finally { dom.window.close(); }
});
