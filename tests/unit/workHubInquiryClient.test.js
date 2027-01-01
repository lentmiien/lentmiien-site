const fs = require('node:fs');
const pug = require('pug');
const { JSDOM } = require('node:module').createRequire(__filename)('jsdom');
const formAssetUrl = require('../../utils/formAssets').createFormAssets().url;

let dom;
const base = '/work-hubs/' + 'a'.repeat(24);
const hub = { _id: base.split('/').pop(), name: 'Studio', links: [] };
const html = pug.renderFile('views/workHub.pug', {
  formAssetUrl, base, hub, hubs: [hub], tabs: { ask: 'Ask' }, tab: 'ask',
  hasKnowledge: true, questionLimit: 4000, csrfToken: 'fixture-token',
});
const pair = { question: 'What should I do?', answer: 'Call dispatch. <img src=x onerror=alert(1)>', signature: 'fixture' };
const done = { stage: 'done', pair, sources: [{ title: '<script>bad()</script>', version: 2, id: 'b'.repeat(24) }] };
const flush = () => new Promise(resolve => setImmediate(resolve));
const get = id => dom.window.document.getElementById('ask-' + id);

beforeEach(() => {
  dom = new JSDOM(html, { url: 'http://localhost' + base + '?tab=ask', runScripts: 'outside-only' });
  const win = dom.window;
  win.TextDecoder = TextDecoder;
  win.fetch = jest.fn();
  win.eval(fs.readFileSync('public/js/work_hub_ask.js', 'utf8'));
  win.document.querySelector('textarea').value = pair.question;
});
afterEach(() => dom.window.close());

test('streams progress, keeps model and entry text inert, and discards without writing', async () => {
  const { fetch } = dom.window;
  let output;
  fetch.mockResolvedValue(new Response(new ReadableStream({ start(controller) { output = controller; } })));
  get('submit').click();
  output.enqueue(Buffer.from('{"stage":"extract","checked":1,"total":3}\n\n'));
  await flush();
  expect(get('status').textContent).toContain('2 of 3');
  const bytes = Buffer.from(JSON.stringify(done) + '\n');
  output.enqueue(bytes.subarray(0, 25));
  output.enqueue(bytes.subarray(25));
  output.close();
  await flush();
  expect(get('answer').textContent).toBe(pair.answer);
  expect(get('result').querySelector('img,script')).toBeNull();
  expect(get('sources').querySelector('a').href).toContain('?tab=knowledge&entry=' + done.sources[0].id);
  get('discard').click();
  expect(get('result').hidden).toBe(true);
  expect(get('answer').textContent).toBe('');
  expect(fetch).toHaveBeenCalledTimes(1);
});

test('posts only on confirmation and retains the original pair for a failed save retry', async () => {
  const { fetch } = dom.window;
  fetch.mockResolvedValueOnce(new Response(JSON.stringify(done) + '\n'))
    .mockResolvedValueOnce(Response.json({ error: 'Please retry.' }, { status: 503 }))
    .mockResolvedValueOnce(Response.json({ threadId: 'abc' }));
  get('submit').click();
  await flush();
  expect(fetch).toHaveBeenCalledTimes(1);
  get('save').click();
  await flush();
  expect(get('save-status').textContent).toBe('Please retry.');
  get('save').click();
  await flush();
  expect(get('thread').href).toContain('?thread=custom:abc');
  expect(get('save').hidden).toBe(true);
  for (const [i, [url, request]] of fetch.mock.calls.entries()) {
    expect(url).toBe('http://localhost' + base + (i ? '/ask/save' : '/ask'));
    expect(request.method).toBe('POST');
    expect(request.headers['X-CSRF-Token']).toBe('fixture-token');
    expect(JSON.parse(request.body)).toEqual(i ? pair : { question: pair.question });
  }
});

test('stop aborts the request and leaves the question editable', async () => {
  dom.window.fetch.mockImplementation((url, { signal }) => new Promise((resolve, reject) => {
    signal.addEventListener('abort', () => reject(signal.reason));
  }));
  get('submit').click();
  get('stop').click();
  await flush();
  expect(get('status').textContent).toBe('Search stopped.');
  expect(dom.window.document.querySelector('textarea').readOnly).toBe(false);
  expect(get('result').hidden).toBe(true);
});
