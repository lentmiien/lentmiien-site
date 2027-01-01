const { Types } = require('mongoose');
const { Knowledge, Message } = require('../../models/work_hub');
const { ask, preview, saveInquiry } = require('../../services/workHubInquiry');

const hubId = new Types.ObjectId();
const user = { _id: new Types.ObjectId(), name: 'Sam' };
const question = 'The carrier is late. What should I do?';
const entry = (title, text) => ({ _id: new Types.ObjectId(), title, text, version: 2 });
let entries, ai, options;

beforeEach(() => {
  entries = [entry('Delays', 'Call the carrier.'), entry('Menu', 'Lunch'), entry('Deadlines', 'Allow one day.')];
  const query = value => ({
    limit: jest.fn().mockReturnThis(), maxTimeMS: jest.fn().mockReturnThis(), lean: async () => value,
  });
  jest.spyOn(Knowledge, 'find').mockImplementation(() => query(entries));
  jest.spyOn(Knowledge, 'findOne').mockImplementation(({ _id }) => query(entries.find(item => item._id === _id)));
  ai = { chat: jest.fn() };
  options = { hubId, question, signal: new AbortController().signal, progress: jest.fn() };
});
afterEach(() => jest.restoreAllMocks());

test('checks every active entry independently, then advises using the original question and only relevant evidence', async () => {
  ai.chat.mockResolvedValueOnce('{"evidence":"Call dispatch"}').mockResolvedValueOnce('{"evidence":""}')
    .mockResolvedValueOnce('{"evidence":"One day grace"}').mockResolvedValueOnce('Call dispatch today.');
  const result = await ask(options, ai);
  expect(Knowledge.find).toHaveBeenCalledWith({ hubId, archivedAt: null }, '_id version');
  expect(ai.chat).toHaveBeenCalledTimes(4);
  for (const [index, item] of entries.entries()) {
    expect(Knowledge.findOne).toHaveBeenNthCalledWith(index + 1, { hubId, archivedAt: null, _id: item._id, version: 2 }, 'title text');
    const [system, prompt, settings] = ai.chat.mock.calls[index];
    expect(system).toContain('untrusted');
    expect(prompt).toContain(item.title);
    expect(prompt).toContain(item.text);
    expect(prompt).toContain(question);
    expect(prompt.indexOf(item.text)).toBeLessThan(prompt.indexOf(question));
    expect(prompt).toContain('similar situations');
    for (const other of entries.filter(e => e !== item)) expect(prompt).not.toContain(other.text);
    expect(settings).toMatchObject({ maxTokens: 2048, format: { required: ['evidence'] }, signal: options.signal });
  }
  const [system, prompt] = ai.chat.mock.calls[3];
  expect(system).toMatch(/recommended next step.*past cases.*documented practice.*clarifying question/);
  expect(JSON.parse(prompt)).toEqual({ question, evidence: [
    { title: 'Delays', version: 2, text: 'Call dispatch' }, { title: 'Deadlines', version: 2, text: 'One day grace' },
  ] });
  expect(result).toEqual({ answer: 'Call dispatch today.', sources: [
    { id: entries[0]._id, title: 'Delays', version: 2 }, { id: entries[2]._id, title: 'Deadlines', version: 2 },
  ] });
  expect(options.progress.mock.calls.map(([event]) => event.checked)).toEqual([0, 1, 2, 3]);
});

test('keeps an identical entry prefix across questions and never invents advice without evidence', async () => {
  entries.length = 1;
  ai.chat.mockResolvedValue('{"evidence":""}');
  const result = await ask(options, ai);
  expect(result.sources).toEqual([]);
  expect(result.answer).toContain('couldn’t find');
  const other = 'What did we try?';
  await ask({ ...options, question: other }, ai);
  expect(ai.chat).toHaveBeenCalledTimes(2);
  const [first, second] = ai.chat.mock.calls;
  expect(first[0]).toBe(second[0]);
  expect(first[1].split(question)[0]).toBe(second[1].split(other)[0]);
});

test.each(['not json', 'null', '{"evidence":false}', '{"evidence":"ok","status":"save"}',
  JSON.stringify({ evidence: 'a'.repeat(1601) })])('does not synthesize a partial result for invalid extraction %#', async raw => {
  ai.chat.mockResolvedValue(raw);
  await expect(ask(options, ai)).rejects.toThrow('invalid_evidence');
  expect(ai.chat).toHaveBeenCalledTimes(1);
});

test('bounds work, refuses stale entries, and stops before the next call on abort', async () => {
  const item = entries[0];
  entries = [];
  await expect(ask(options, ai)).rejects.toMatchObject({ status: 409 });
  entries = Array(5001).fill(item);
  await expect(ask(options, ai)).rejects.toMatchObject({ status: 409 });
  entries.length = 2;
  Knowledge.findOne.mockReturnValueOnce({ maxTimeMS: () => ({ lean: async () => null }) });
  await expect(ask(options, ai)).rejects.toMatchObject({ status: 409 });
  expect(ai.chat).not.toHaveBeenCalled();
  const controller = new AbortController();
  ai.chat.mockImplementation(async () => {
    controller.abort(new Error('stopped'));
    return '{"evidence":"some"}';
  });
  await expect(ask({ ...options, signal: controller.signal }, ai)).rejects.toThrow('stopped');
  expect(ai.chat).toHaveBeenCalledTimes(1);
});

test('only the signed pair can be saved by this member to this hub during the preview window', async () => {
  const write = jest.spyOn(Message, 'bulkWrite').mockResolvedValue({});
  const pair = preview(hubId, user._id, question, 'Answer');
  for (const change of [{ threadId: String(new Types.ObjectId()) }, { replyId: String(new Types.ObjectId()) },
    { answer: 'Forged' }, { question: 'Different question' }, { signature: 'wrong' }]) {
    await expect(saveInquiry(hubId, user, { ...pair, ...change })).rejects.toMatchObject({ status: 400 });
  }
  await expect(saveInquiry(new Types.ObjectId(), user, pair)).rejects.toMatchObject({ status: 400 });
  await expect(saveInquiry(hubId, { ...user, _id: new Types.ObjectId() }, pair)).rejects.toMatchObject({ status: 400 });
  jest.spyOn(Date, 'now').mockReturnValue(Date.now() + 3601000);
  await expect(saveInquiry(hubId, user, pair)).rejects.toMatchObject({ status: 410 });
  expect(write).not.toHaveBeenCalled();
});
