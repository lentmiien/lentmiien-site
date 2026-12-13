const express = require('express');
const path = require('node:path');
const NewsItem = require('../../models/news_item');
const router = require('../../routes/news');
const record = require('../../content/news/emberwake-frontiers.json');
const { slug, ...fields } = record;
const article = new NewsItem({ ...fields, _id: slug }).toObject();
const app = express();
app.set('views', path.resolve(__dirname, '../../views'));
app.set('view engine', 'pug');
app.use('/news', router);
let server;
beforeAll(async () => {
  server = await new Promise(resolve => {
    const listener = app.listen(0, '127.0.0.1', () => resolve(listener));
  });
});
afterAll(() => new Promise(resolve => server.close(resolve)));
afterEach(() => jest.restoreAllMocks());
async function get(url, status) {
  const response = await fetch('http://127.0.0.1:' + server.address().port + url);
  expect(response.status).toBe(status);
  return { text: await response.text() };
}

test('feed links each thumbnail to a published article and pages older stories', async () => {
  const query = { sort: jest.fn().mockReturnThis(), limit: jest.fn().mockReturnThis(), lean: jest.fn().mockResolvedValue(Array(21).fill(article)) };
  const find = jest.spyOn(NewsItem, 'find').mockReturnValue(query);
  const res = await get('/news', 200);
  expect(find.mock.calls[0][0].publishedAt.$lte).toBeInstanceOf(Date);
  expect(query.sort).toHaveBeenCalledWith({ publishedAt: -1, _id: -1 });
  expect(query.limit).toHaveBeenCalledWith(21);
  expect(res.text).toContain('/news/' + slug);
  expect(res.text).toContain('/news?before=' + slug);
});

test('article escapes body text, plays supplied audio and omits the player without narration', async () => {
  const find = jest.spyOn(NewsItem, 'findOne');
  for (const audio of [article.audio, undefined]) {
    find.mockReturnValue({ lean: async () => ({ ...article, audio, paragraphs: ['<script>example</script>'] }) });
    const res = await get('/news/' + slug, 200);
    expect(res.text).toContain('&lt;script&gt;example&lt;/script&gt;');
    expect(res.text.includes('<audio')).toBe(Boolean(audio));
    if (audio) expect(res.text).toMatch(/<audio[^>]*autoplay/);
    expect(find.mock.lastCall[0]).toEqual({ _id: slug, publishedAt: { $lte: expect.any(Date) } });
  }
});

test('malformed cursors and article identifiers cannot trigger a database query', async () => {
  const find = jest.spyOn(NewsItem, 'findOne');
  await get('/news?before=invalid!', 400);
  await get('/news/invalid!', 404);
  expect(find).not.toHaveBeenCalled();
  await expect(new NewsItem({ ...article, image: '../secret.png' }).validate()).rejects.toThrow();
});

test('article shows an escaped voice credit and does not repeat the opening paragraph as a deck', async () => {
  const story = { ...article, summary: 'Opening…', paragraphs: ['Opening paragraph'], narrationCredit: 'VOICEVOX: <voice>' };
  jest.spyOn(NewsItem, 'findOne').mockReturnValue({ lean: async () => story });
  const res = await get('/news/' + slug, 200);
  expect(res.text).toContain('VOICEVOX: &lt;voice&gt;');
  expect(res.text).toContain('Opening paragraph');
  expect(res.text).not.toContain('Opening…');
});

test('publication verifies files and returns the database insert result', async () => {
  const { publishArticle } = require('../../services/newsPublishing');
  const update = jest.spyOn(NewsItem, 'updateOne').mockResolvedValue({ upsertedCount: 1 });
  await expect(publishArticle({ ...record, audio: 'missing-narration.mp3' })).rejects.toMatchObject({ code: 'ENOENT' });
  expect(update).not.toHaveBeenCalled();
  await expect(publishArticle(record)).resolves.toEqual({ upsertedCount: 1 });
  expect(update).toHaveBeenCalledWith({ _id: slug }, { $setOnInsert: article }, { upsert: true });
});
