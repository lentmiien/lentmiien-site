jest.mock('axios', () => ({ get: jest.fn(), post: jest.fn() }));
jest.mock('node:crypto', () => {
  const crypto = jest.requireActual('node:crypto');
  return { ...crypto, randomInt: jest.fn(crypto.randomInt) };
});
jest.mock('node:child_process', () => {
  const child = jest.requireActual('node:child_process');
  return { ...child, execFile: jest.fn(child.execFile) };
});
jest.mock('../../utils/logger', () => ({ warning: jest.fn(), error: jest.fn(), notice: jest.fn() }));
jest.mock('../../utils/apiDebugLogger', () => ({ createApiDebugLogger: () => jest.fn() }));
jest.mock('../../models/useraccount', () => ({ findById: jest.fn() }));
jest.mock('../../models/role', () => ({ findOne: jest.fn() }));
jest.mock('../../services/gptImageService', () => ({
  ...jest.requireActual('../../services/gptImageService'), createImageGeneration: jest.fn(),
}));
jest.mock('../../services/gptImageStorageService', () => ({
  ...jest.requireActual('../../services/gptImageStorageService'), readPrivateImage: jest.fn(),
}));
jest.mock('../../services/newsPublishing', () => ({ publishArticle: jest.fn() }));

const fs = require('node:fs/promises');
const { randomInt } = require('node:crypto');
const { execFile } = require('node:child_process');
const path = require('node:path');
const os = require('node:os');
const sharp = require('sharp');
const axios = require('axios');
const logger = require('../../utils/logger');
const User = require('../../models/useraccount');
const Role = require('../../models/role');
const NewsItem = require('../../models/news_item');
const { createImageGeneration } = require('../../services/gptImageService');
const { readPrivateImage } = require('../../services/gptImageStorageService');
const publishing = require('../../services/newsPublishing');
const seeds = require('../../services/data/toolSeeds');
const handlers = require('../../services/toolHandlerRegistry');
const seed = seeds.find(tool => tool.name === 'publish_news');
const user = { _id: 'a'.repeat(24), type_user: 'admin', name: 'editor' };
const args = { title: 'Garden opens', articleText: 'First paragraph.\n\nSecond paragraph.', imagePrompt: 'An orchard', language: 'en' };
const run = (input = args, context = { user }) => handlers[seed.handlerKey].execute(input, context);
const voices = [
  { voice_id: 'piper_sv', language: 'sv', backend: 'wyoming_piper' },
  { voice_id: 'other', language: 'en', backend: 'openaudio' },
  { voice_id: 'piper_en', language: 'en', backend: 'wyoming_piper' },
  { voice_id: 'amy', language: 'en-US', backend: 'piper' },
  { voice_id: 'metan', language: 'ja', backend: 'voicevox', display_name: 'Metan' },
];
let root;

beforeAll(async () => {
  root = await fs.mkdtemp(path.join(os.tmpdir(), 'test-news-'));
  publishing.mediaRoot = root;
  // Synthetic 100 ms mono PCM fixture for the real FFmpeg encoder.
  const wav = Buffer.from('524946466406000057415645666d74201000000001000100401f0000803e0000020010006461746140060000', 'hex');
  axios.post.mockResolvedValue({ data: Buffer.concat([wav, Buffer.alloc(1600)]) });
  readPrivateImage.mockResolvedValue(await sharp({ create: { width: 720, height: 480, channels: 3, background: 'blue' } }).png().toBuffer());
});
afterAll(async () => { if (root) await fs.rm(root, { recursive: true, force: true }); });
beforeEach(() => {
  const env = { ...process.env };
  delete env.FFMPEG_PATH;
  jest.replaceProperty(process, 'env', env);
  User.findById.mockResolvedValue(user);
  Role.findOne.mockResolvedValue(null);
  axios.get.mockResolvedValue({ data: { voices } });
  createImageGeneration.mockResolvedValue({ images: [{ outputFileName: 'private.png' }] });
  publishing.publishArticle.mockImplementation(async ({ slug, ...fields }) => {
    await new NewsItem({ ...fields, _id: slug }).validate();
    return { upsertedCount: 1 };
  });
});
afterEach(async () => {
  jest.restoreAllMocks();
  for (const file of await fs.readdir(root)) await fs.unlink(path.join(root, file));
});

test('registers four required inputs and an optional publication date', () => {
  expect(seed.enabled).toBe(true);
  expect(seed.toolDefinition.parameters).toMatchObject({
    properties: { publishDate: { type: 'string', maxLength: 10 } },
    required: Object.keys(args), additionalProperties: false,
  });
});

test('publishes a valid article, WebP cover, feed thumbnail and MP3', async () => {
  const result = await run();
  const bundled = path.resolve(__dirname, '../../node_modules/@seankit/ffmpeg-win32-x64/bin/ffmpeg.exe');
  const expectedEncoder = process.platform === 'win32' && require('node:fs').existsSync(bundled) ? bundled : 'ffmpeg';
  expect(execFile.mock.calls[0][0]).toBe(expectedEncoder);
  const [record] = publishing.publishArticle.mock.calls[0];
  expect(result.url).toBe('/news/' + record.slug);
  expect(record).toMatchObject({
    title: args.title, summary: 'First paragraph.', paragraphs: args.articleText.split('\n\n'),
    publishedAt: expect.any(Date), narrationCredit: expect.stringMatching(/^Piper/),
  });
  expect(axios.post).toHaveBeenCalledWith(expect.stringMatching(/\/tts$/), {
    text: args.title + '\n\n' + args.articleText, voice_id: expect.stringMatching(/^(piper_en|amy)$/),
  }, expect.objectContaining({ maxRedirects: 0, timeout: 60000 }));
  expect(createImageGeneration).toHaveBeenCalledWith(expect.objectContaining({
    user, selectedImageIds: [], rawOptions: expect.objectContaining({
      model: 'gpt-image-2.5-flare', n: 1, quality: 'high', sizePreset: '1536x1024', prompt: args.imagePrompt,
    }),
  }));
  expect(readPrivateImage).toHaveBeenCalledWith('private.png');
  // Read buffers so Sharp's file cache cannot lock the fixtures during Windows cleanup.
  const cover = await fs.readFile(path.join(root, record.image));
  const thumbnail = await fs.readFile(path.join(root, record.thumbnail));
  expect(await sharp(cover).metadata()).toMatchObject({ format: 'webp', width: 720 });
  expect(await sharp(thumbnail).metadata()).toMatchObject({ format: 'webp', width: 640, height: 392 });
  expect((await fs.readFile(path.join(root, record.audio))).toString('ascii', 0, 3)).toBe('ID3');
});

const omniIds = ['omni_anny_en', 'omni_lennart_en', 'omni_popok_en'];
test.each(omniIds)('includes %s alongside English Piper and sends one complete OmniVoice narration', async voiceId => {
  const catalog = [
    ...voices,
    { voice_id: 'omni_other_en', language: 'en', backend: 'omnivoice' },
    ...omniIds.map(id => ({ voice_id: id, language: 'en', backend: 'omnivoice' })),
  ];
  axios.get.mockResolvedValueOnce({ data: { voices: catalog } });
  randomInt.mockReturnValueOnce(2 + omniIds.indexOf(voiceId));
  const articleText = 'A long garden story. '.repeat(100).trim();
  const result = await run({ ...args, articleText });
  expect(randomInt).toHaveBeenCalledWith(5);
  expect(result.voiceId).toBe(voiceId);
  expect(axios.post).toHaveBeenCalledTimes(1);
  expect(axios.post).toHaveBeenCalledWith(expect.stringMatching(/\/tts$/), {
    voice_id: voiceId, text: args.title + '\n\n' + articleText, timeout_sec: 1800,
    params: { num_step: 32, speed: 1, guidance_scale: 2, audio_chunk_duration: 15, audio_chunk_threshold: 30 },
  }, expect.objectContaining({ timeout: 1_830_000, maxContentLength: 64 * 1024 * 1024, maxRedirects: 0 }));
  expect(publishing.publishArticle.mock.calls[0][0].narrationCredit).toBe('OmniVoice: ' + voiceId);
});

test.each([{}, { publishDate: '' }, { publishDate: '  ' }])('publishes immediately for %j', async overrides => {
  const before = Date.now();
  await run({ ...args, ...overrides });
  const [{ publishedAt }] = publishing.publishArticle.mock.calls[0];
  expect(publishedAt.getTime()).toBeGreaterThanOrEqual(before);
  expect(publishedAt.getTime()).toBeLessThanOrEqual(Date.now());
});

test.each(['2024-02-29', '2099-01-01'])('uses midnight UTC for publishDate %s', async publishDate => {
  await run({ ...args, publishDate });
  const [record] = publishing.publishArticle.mock.calls[0];
  expect(record.publishedAt.toISOString()).toBe(publishDate + 'T00:00:00.000Z');
});

test('a missing configured encoder fails without falling back or exposing its path', async () => {
  process.env.FFMPEG_PATH = path.join(root, 'private encoder.exe');
  await expect(run()).rejects.toThrow('FFmpeg was not found');
  expect(execFile).toHaveBeenCalledTimes(1);
  expect(execFile.mock.calls[0][0]).toBe(process.env.FFMPEG_PATH);
  expect(JSON.stringify(logger.error.mock.calls)).not.toContain(root);
  expect(createImageGeneration).not.toHaveBeenCalled();
  expect(publishing.publishArticle).not.toHaveBeenCalled();
});

test('rejects a relative encoder override before requesting narration', async () => {
  process.env.FFMPEG_PATH = 'relative/ffmpeg.exe';
  await expect(run()).rejects.toThrow('absolute executable path');
  expect(axios.get).not.toHaveBeenCalled();
  expect(execFile).not.toHaveBeenCalled();
});

test('an explicit grant permits Japanese publication and long narration uses one VOICEVOX voice', async () => {
  User.findById.mockResolvedValue({ ...user, type_user: 'user' });
  Role.findOne.mockImplementation(({ type }) => type === 'user' ? { permissions: ['news.article.publish'] } : null);
  const articleText = '桜が咲きました。'.repeat(150);
  const title = '春の便り';
  await run({ ...args, articleText, title, language: 'ja' });
  const requests = axios.post.mock.calls.map(([, payload]) => payload);
  expect(requests.length).toBeGreaterThan(1);
  expect(requests.every(r => r.voice_id === 'metan')).toBe(true);
  expect(requests.map(r => r.text).join('')).toBe(title + '\n\n' + articleText);
  expect(publishing.publishArticle.mock.calls[0][0].narrationCredit).toBe('VOICEVOX: Metan');
});

test.each([{}, { language: 'sv' }, { title: ' ' }, { articleText: 1 }, { articleText: 'x'.repeat(6001) },
  { publishDate: '2025-02-29' }, { publishDate: '2026-13-01' }, { publishDate: '2026-1-2' },
  { publishDate: '2026-01-01T12:00:00Z' }, { publishDate: 123 }, { publishDate: ['2026-01-01'] },
  { imagePrompt: 'x'.repeat(4001) }, { voiceId: 'other' }, { slug: '../x' }, { model: 'other' }])(
  'invalid arguments %#: reject before providers', async overrides => {
    await expect(run(Object.keys(overrides).length ? { ...args, ...overrides } : {})).rejects.toMatchObject({ statusCode: 400 });
    expect(axios.get).not.toHaveBeenCalled();
    expect(createImageGeneration).not.toHaveBeenCalled();
  });

test('anonymous, deleted and ungranted users cannot publish even with a spoofed admin role', async () => {
  await expect(run(args, {})).rejects.toMatchObject({ statusCode: 403 });
  for (const type_user of [null, 'family', 'user']) {
    User.findById.mockResolvedValue(type_user && { ...user, type_user });
    await expect(run()).rejects.toMatchObject({ statusCode: 403 });
  }
  expect(axios.get).not.toHaveBeenCalled();
});

test('no matching voice or bad audio stops before image generation', async () => {
  axios.get.mockResolvedValueOnce({ data: { voices: voices.slice(0, 2) } });
  await expect(run()).rejects.toThrow('narration');
  expect(axios.post).not.toHaveBeenCalled();
  axios.post.mockResolvedValueOnce({ data: 'invalid' });
  await expect(run()).rejects.toThrow('narration');
  expect(createImageGeneration).not.toHaveBeenCalled();
});

test('revocation during generation prevents publication', async () => {
  createImageGeneration.mockImplementationOnce(async () => {
    User.findById.mockResolvedValue(null);
    return { images: [{ outputFileName: 'private.png' }] };
  });
  await expect(run()).rejects.toMatchObject({ statusCode: 403 });
  expect(publishing.publishArticle).not.toHaveBeenCalled();
  expect(await fs.readdir(root)).toEqual([]);
});

test('failed publication removes all public files and hides sensitive errors', async () => {
  publishing.publishArticle.mockRejectedValueOnce(new Error('private diagnostic'));
  await expect(run()).rejects.toThrow('News publication failed during database insert.');
  expect(await fs.readdir(root)).toEqual([]);
  expect(JSON.stringify(logger.error.mock.calls)).not.toContain('private diagnostic');
});

test('reports unavailable GPT Image storage without exposing private diagnostics or publishing', async () => {
  createImageGeneration.mockRejectedValueOnce(Object.assign(new Error('private storage path'), {
    code: 'GPT_IMAGE_STORAGE_UNAVAILABLE', status: 503, expose: true,
  }));
  await expect(run()).rejects.toMatchObject({
    statusCode: 503, message: 'GPT Image storage is unavailable. Check the server storage path and permissions.',
  });
  expect(logger.error).toHaveBeenCalledWith(expect.any(String), {
    category: 'news',
    metadata: expect.objectContaining({ stage: 'illustration', code: 'GPT_IMAGE_STORAGE_UNAVAILABLE', status: 503 }),
  });
  expect(JSON.stringify(logger.error.mock.calls)).not.toContain('private storage path');
  expect(publishing.publishArticle).not.toHaveBeenCalled();
  expect(await fs.readdir(root)).toEqual([]);
});

test('concurrent publication is refused, and a failed Studio request leaves no public files', async () => {
  let concurrentError;
  createImageGeneration.mockImplementationOnce(async () => {
    concurrentError = await run().catch(error => error);
    throw new Error('private image prompt');
  });
  await expect(run()).rejects.toThrow('News publication failed during illustration.');
  expect(concurrentError).toMatchObject({ statusCode: 429 });
  expect(axios.get).toHaveBeenCalledTimes(1);
  expect(publishing.publishArticle).not.toHaveBeenCalled();
  expect(await fs.readdir(root)).toEqual([]);
});
