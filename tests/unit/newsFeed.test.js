jest.mock('../../utils/logger', () => ({ error: jest.fn(), warning: jest.fn() }));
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
const session = {};
const adminPath = '/admin/news/' + slug;
app.use('/admin/news', express.urlencoded({ extended: false }), (req, res, next) => {
  const role = req.get('x-role');
  req.session = session;
  req.isAuthenticated = () => Boolean(role);
  if (role) req.user = { _id: 'principal', type_user: role, name: 'reader' };
  next();
}, require('../../routes/newsAdmin'));
let server;
beforeAll(async () => {
  server = await new Promise(resolve => {
    const listener = app.listen(0, '127.0.0.1', () => resolve(listener));
  });
});
afterAll(() => new Promise(resolve => server.close(resolve)));
afterEach(() => jest.restoreAllMocks());
async function request(url, status, role, form, headers = {}) {
  const response = await fetch('http://127.0.0.1:' + server.address().port + url, {
    redirect: 'manual', headers: { ...(role && { 'x-role': role }), ...headers },
    ...(form && { method: 'POST', body: new URLSearchParams(form) })
  });
  const text = await response.text();
  expect(response.status).toBe(status);
  return { text, headers: response.headers };
}

const get = request;

function mockList(rows) {
  const query = {
    sort: jest.fn().mockReturnThis(), limit: jest.fn().mockReturnThis(),
    maxTimeMS: jest.fn().mockReturnThis(), lean: jest.fn().mockResolvedValue(rows)
  };
  const find = jest.spyOn(NewsItem, 'find').mockReturnValue(query);
  return { find, query };
}

test('feed includes the whole 14-day window and marks only today and yesterday in UTC', async () => {
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const { query, find } = mockList([today, new Date(today - 86400000), ...Array(20).fill(new Date(today - 86400001))]
    .map(publishedAt => ({ ...article, publishedAt })));
  const res = await get('/news', 200);
  const range = find.mock.calls[0][0].publishedAt;
  expect(range.$lte.getTime() - range.$gte.getTime()).toBe(14 * 86400000);
  expect(query.sort).toHaveBeenCalledWith({ publishedAt: -1, _id: -1 });
  expect(query.limit).not.toHaveBeenCalled();
  expect(res.text).toContain('/news/' + slug);
  expect(res.text).toContain('/news/archive');
  expect(res.text.match(/news-story/g)).toHaveLength(22);
  expect(res.text.match(/>NEW</g)).toHaveLength(2);
});

test('archive groups only older articles, scopes pages to UTC months and clamps the current archive month', async () => {
  const cutoff = new Date(Date.now() - 14 * 86400000);
  const latest = cutoff.toISOString().slice(0, 7);
  const option = jest.fn().mockResolvedValue([{ _id: latest, count: 2 }, { _id: '2020-02', count: 21 }]);
  const aggregate = jest.spyOn(NewsItem, 'aggregate').mockReturnValue({ option });
  const { find, query } = mockList(Array(21).fill(article));
  const { text } = await get('/news/archive?month=2020-02', 200);
  expect(text).toContain('2020-02 (21)');
  expect(text).toContain('month=2020-02&amp;before=' + slug);
  expect(query.limit).toHaveBeenCalledWith(21);
  expect(find.mock.calls[0][0].publishedAt).toEqual({ $gte: new Date('2020-02-01'), $lt: new Date('2020-03-01') });
  await get('/news/archive', 200);
  const bound = aggregate.mock.lastCall[0][0].$match.publishedAt.$lt;
  expect(bound.getTime()).toBeGreaterThanOrEqual(cutoff.getTime());
  expect(find.mock.lastCall[0].publishedAt.$lt).toEqual(bound);
  await get('/news/archive?month=2020-13', 400);
  await get('/news/archive?month=2020-01', 404);
  expect(find).toHaveBeenCalledTimes(2);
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

test('startup installs the bundled story once even if its article is later deleted', async () => {
  const { seedArticle } = require('../../services/newsPublishing');
  const seed = require('../../models/news_seed');
  jest.spyOn(seed, 'exists').mockResolvedValueOnce(null).mockResolvedValue({ _id: slug });
  const receipt = jest.spyOn(seed, 'updateOne').mockResolvedValue({});
  const publish = jest.spyOn(NewsItem, 'updateOne').mockResolvedValue({});
  await seedArticle(record);
  await seedArticle(record);
  expect(publish).toHaveBeenCalledTimes(1);
  expect(receipt).toHaveBeenCalledTimes(1);
});

test('scheduled stories are private and the admin list separates upcoming and published dates', async () => {
  const future = { ...article, publishedAt: new Date('2099-01-01T01:00:00.123Z') };
  const { query, find } = mockList([future]);
  jest.spyOn(NewsItem, 'findOne').mockImplementation(filter => ({
    lean: async () => filter.publishedAt?.$lte < future.publishedAt ? null : future
  }));
  await get('/news/' + slug, 404);
  const res = await request('/admin/news', 200, 'admin');
  expect(res.headers.get('cache-control')).toContain('no-store');
  expect(res.text).toContain(adminPath);
  expect(find.mock.lastCall[0]).toEqual({ publishedAt: { $gt: expect.any(Date) } });
  expect(query.sort).toHaveBeenCalledWith({ publishedAt: 1, _id: 1 });
  await request('/admin/news?status=published', 200, 'admin');
  expect(find.mock.lastCall[0]).toEqual({ publishedAt: { $lte: expect.any(Date) } });
  const editor = await request(adminPath + '/edit', 200, 'admin');
  expect(editor.text).toContain('2099-01-01T01:00:00.123');
  expect(editor.text).toContain(session.csrfToken);
});

test('management requires login and grants, with separate authority for deletion', async () => {
  const roles = jest.spyOn(require('../../models/role'), 'findOne').mockResolvedValue(null);
  const lookup = jest.spyOn(NewsItem, 'findById').mockReturnValue({ lean: async () => article });
  const remove = jest.spyOn(NewsItem, 'findOneAndDelete');
  await request('/admin/news', 401);
  await request(adminPath + '/edit', 403, 'family');
  await request(adminPath + '/edit', 403, 'user');
  expect(lookup).not.toHaveBeenCalled();
  roles.mockResolvedValue({ permissions: ['news.article.manage'] });
  const editor = await request(adminPath + '/edit', 200, 'user');
  expect(editor.text).toContain('Save silently');
  expect(editor.text).not.toContain('Delete permanently');
  await request(adminPath + '/delete', 403, 'user', { _csrf: session.csrfToken, confirm: 'delete' });
  expect(remove).not.toHaveBeenCalled();
});

const edit = { title: 'New title', section: 'Games', paragraphs: 'First\r\n\r\nSecond', summary: 'Intro', imageAlt: 'Cover' };

test('CSRF, origin, route and field validation precede any writes', async () => {
  session.csrfToken = 'a'.repeat(43);
  const update = jest.spyOn(NewsItem.collection, 'updateOne');
  await request(adminPath, 403, 'admin', edit);
  const valid = { ...edit, image: article.image, thumbnail: article.thumbnail, _csrf: session.csrfToken };
  await request(adminPath, 403, 'admin', valid, { origin: 'https://untrusted.invalid' });
  await request('/admin/news/bad!', 404, 'admin', valid);
  for (const invalid of [{ title: '' }, { title: 'a'.repeat(181) }, { owner: 'someone' },
    { publishedAt: '2026-02-30T03:40' }, { paragraphs: 'a\n\n'.repeat(101) }]) {
    await request(adminPath, 400, 'admin', { ...valid, ...invalid });
  }
  const invalid = await request(adminPath, 400, 'admin', { ...valid, image: '../secret.png', audio: 'invalid.mp3' });
  expect(invalid.text).toContain('New title');
  expect(invalid.text).not.toContain('src="/news-media/');
  expect(update).not.toHaveBeenCalled();
});

test('silent saves preserve publication time and rescheduling requires a still-future record', async () => {
  session.csrfToken = 'b'.repeat(43);
  const update = jest.spyOn(NewsItem.collection, 'updateOne').mockResolvedValue({ matchedCount: 1 });
  const valid = { ...edit, image: article.image, thumbnail: article.thumbnail, _csrf: session.csrfToken };
  await request(adminPath, 303, 'admin', valid);
  expect(update.mock.lastCall[0]).toEqual({ _id: slug, publishedAt: { $lte: expect.any(Date) } });
  expect(update.mock.lastCall[1]).toEqual({
    $set: { ...edit, image: article.image, thumbnail: article.thumbnail, paragraphs: ['First', 'Second'] },
    $unset: { audio: 1, narrationCredit: 1 }
  });
  const scheduled = { ...valid, publishedAt: '2099-01-01T10:30' };
  await request(adminPath, 303, 'admin', scheduled);
  expect(update.mock.lastCall[0]).toEqual({ _id: slug, publishedAt: { $gt: expect.any(Date) } });
  expect(update.mock.lastCall[1].$set.publishedAt).toEqual(new Date('2099-01-01T10:30Z'));
  update.mockResolvedValue({ matchedCount: 0 });
  await request(adminPath, 409, 'admin', scheduled);
});

test('deletion requires explicit confirmation and valid POST', async () => {
  session.csrfToken = 'c'.repeat(43);
  const remove = jest.spyOn(NewsItem, 'findOneAndDelete').mockReturnValue({ lean: async () => article });
  const url = adminPath + '/delete';
  await request(url, 404, 'admin');
  await request(url, 403, 'admin', { confirm: 'delete' });
  await request(url, 400, 'admin', { _csrf: session.csrfToken });
  expect(remove).not.toHaveBeenCalled();
  await request(url, 303, 'admin', { _csrf: session.csrfToken, confirm: 'delete' });
  expect(remove).toHaveBeenCalledWith({ _id: slug });
});

test('creation requires publish in addition to manage, plus CSRF and safe fields', async () => {
  const roles = jest.spyOn(require('../../models/role'), 'findOne').mockResolvedValue({ permissions: ['news.article.manage'] });
  const insert = jest.spyOn(NewsItem, 'updateOne');
  await request('/admin/news/new', 403, 'user');
  await request('/admin/news', 403, 'user', edit);
  roles.mockResolvedValue({ permissions: ['news.article.publish'] });
  await request('/admin/news/new', 403, 'user');
  const form = await request('/admin/news/new', 200, 'admin');
  expect(form.text).toContain('Publish or schedule');
  expect(form.text).toContain(session.csrfToken);
  await request('/admin/news', 403, 'admin', edit);
  for (const invalid of [{ slug: 'archive' }, { slug: 'bad!' }, { image: '../secret.png' },
    { image: 'absent-cover.webp' }, { audio: '/outside.mp3' }, { userId: 'admin' },
    { publishedAt: '2027-02-29T10:00' }]) {
    await request('/admin/news', 400, 'admin', { ...edit, slug, image: article.image, _csrf: session.csrfToken, ...invalid });
  }
  expect(insert).not.toHaveBeenCalled();
});

test('creation publishes text now, schedules with existing media and preserves duplicates', async () => {
  session.csrfToken = 'd'.repeat(43);
  const insert = jest.spyOn(NewsItem, 'updateOne').mockResolvedValue({ upsertedCount: 1 });
  const form = { ...edit, slug, imageAlt: '', publishedAt: '', _csrf: session.csrfToken };
  const before = Date.now();
  const result = await request('/admin/news', 303, 'admin', form);
  expect(result.headers.get('location')).toBe(adminPath + '/edit');
  const story = insert.mock.lastCall[1].$setOnInsert;
  expect(story.publishedAt.getTime()).toBeGreaterThanOrEqual(before);
  expect(story.publishedAt.getTime()).toBeLessThanOrEqual(Date.now());
  expect(story.image).toBeUndefined();
  jest.spyOn(NewsItem, 'findOne').mockReturnValue({ lean: async () => story });
  const page = await get('/news/' + slug, 200);
  expect(page.text).not.toContain('/news-media/');
  await request('/admin/news', 303, 'admin', { ...form, image: article.image, imageAlt: 'Trees',
    audio: article.audio, publishedAt: '2099-02-01T12:30' });
  expect(insert.mock.lastCall[1].$setOnInsert).toMatchObject({
    image: article.image, thumbnail: article.image, audio: article.audio, publishedAt: new Date('2099-02-01T12:30Z')
  });
  insert.mockResolvedValue({ upsertedCount: 0 });
  const rejected = await request('/admin/news', 409, 'admin', { ...form, title: '<script>test</script>' });
  expect(rejected.text).toContain('already in use');
  expect(rejected.text).toContain('&lt;script&gt;test&lt;/script&gt;');
});
