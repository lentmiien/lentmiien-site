jest.mock('../../utils/logger', () => ({ error: jest.fn(), warning: jest.fn(), notice: jest.fn() }));
jest.mock('../../services/workHubHistory', () => ({ history: jest.fn() }));
jest.mock('../../models/work_hub', () => ({
  Hub: { findOneAndUpdate: jest.fn(), updateOne: jest.fn() },
  Report: { find: jest.fn(), findOneAndUpdate: jest.fn() },
  TopicPlan: { findOne: jest.fn(), findOneAndUpdate: jest.fn() },
  Suggestion: { exists: jest.fn(), updateOne: jest.fn() },
  Knowledge: { exists: jest.fn(), find: jest.fn(), updateOne: jest.fn() },
}));

const logger = require('../../utils/logger');
const { history } = require('../../services/workHubHistory');
const { Hub, Report, TopicPlan, Suggestion, Knowledge } = require('../../models/work_hub');
const { midnight, processDay } = require('../../services/workHubNightly');
const { catchUp } = require('../../schedulers/workHubNightly');
const { NightlyError } = require('../../services/workHubInference');

const start = new Date('2026-01-01T15:00:00Z');
const end = new Date('2026-01-02T15:00:00Z');
const hub = {
  _id: 'a', createdAt: new Date('2026-01-02T03:00:00Z'),
  workflows: [
    { _id: 'w1', name: 'Incidents', enabled: true, systemPrompt: 'First system', summaryPrompt: 'Find incidents' },
    { _id: 'w2', name: 'Tasks', enabled: true, systemPrompt: 'Second system', summaryPrompt: 'List tasks' },
    { _id: 'w3', enabled: false },
  ],
};
const today = { thread: 'chat:1', source: 'Chat5', sender: 'Author', text: 'Today', at: start };
const topics = ['Cache expiry', 'Log retention', 'Backup cadence'];
const draft = JSON.stringify({ target: 0, title: 'New', text: 'Draft', status: 'accepted', knowledgeId: 'wrong' });
let ai, reports, suggestions, entries, plan;

beforeEach(() => {
  plan = null;
  reports = [];
  suggestions = [];
  entries = [];
  ai = {
    threshold: 0.72,
    embed: jest.fn(async () => ({ embedding: [1, 0], embeddingModel: 'model' })),
    chat: jest.fn(async (system, prompt, options) => {
      if (options?.format?.properties.topics) return JSON.stringify({ topics });
      if (options?.format) return draft;
      if (system.includes('continuing conversation')) return 'Short background';
      return 'Completed report';
    }),
  };
  Hub.updateOne.mockResolvedValue({ matchedCount: 1 });
  history.mockImplementation((hubId, { thread }) => thread ? [] : [today]);
  Report.find.mockImplementation(() => ({ lean: async () => [...reports] }));
  Report.findOneAndUpdate.mockImplementation(async (key, update) => {
    const row = { _id: key.workflowId, ...key, ...update.$setOnInsert };
    reports.push(row);
    return row;
  });
  TopicPlan.findOne.mockImplementation(() => ({ lean: async () => plan }));
  TopicPlan.findOneAndUpdate.mockImplementation(async (key, update) => {
    plan = { ...key, topics: update.$setOnInsert.topics.map((t, i) => ({ ...t, _id: 'topic' + i })) };
    return plan;
  });
  Knowledge.exists.mockResolvedValue(true);
  Suggestion.exists.mockImplementation(async key => suggestions.some(s => s.reportId === key.reportId));
  Suggestion.updateOne.mockImplementation(async (key, update) => {
    suggestions.push({ ...key, ...update.$setOnInsert });
  });
  Knowledge.find.mockImplementation(() => {
    const rows = { limit: () => rows, maxTimeMS: () => rows, lean: () => rows, cursor: () => ({
      [Symbol.asyncIterator]: async function* () { yield* entries; }, close: jest.fn(),
    }) };
    return rows;
  });
  Knowledge.updateOne.mockResolvedValue({ matchedCount: 1 });
});

test('summarizes only earlier days of active threads once, then gives that context and today to every enabled workflow', async () => {
  history.mockImplementation((hubId, { thread }) => {
    if (thread === today.thread) return [{ ...today, text: 'Prior days only', at: new Date(+start - 1) }];
    if (thread) return [];
    return [today, { ...today, text: 'Answer', sender: 'Assistant' },
      { ...today, source: 'Custom', thread: 'custom:2', text: 'New email' }];
  });
  expect(midnight(new Date(+end - 1))).toEqual(start);
  expect(await processDay(hub, start, ai)).toEqual(end);
  expect(history.mock.calls).toEqual([
    ['a', { start, end }],
    ['a', { thread: today.thread, end: start, reverse: true, limit: 10 }],
    ['a', { thread: 'custom:2', end: start, reverse: true, limit: 10 }],
  ]);
  const [previous, first, second] = ai.chat.mock.calls;
  expect(previous[1]).toContain('Prior days only');
  expect(previous[1]).not.toContain('Today');
  expect(first[0]).toContain('First system');
  expect(first[1]).toContain('Find incidents');
  expect(second[0]).toContain('Second system');
  expect(second[1]).toContain('List tasks');
  for (const [, prompt] of [first, second]) {
    for (const expected of ['Short background', 'Today', 'Answer', 'New email', '2026-01-02']) expect(prompt).toContain(expected);
    expect(prompt).not.toContain('Prior days only');
  }
  expect(reports).toHaveLength(2);
  expect(reports[0]).toMatchObject({ day: '2026-01-02', hubId: 'a', name: 'Incidents', workflowId: 'w1' });
  expect(suggestions).toHaveLength(3);
  expect(suggestions[0]).toMatchObject({ hubId: 'a', knowledgeId: null, status: 'pending', title: 'New', text: 'Draft' });
  expect(Knowledge.updateOne).not.toHaveBeenCalled();
  expect(Report.find).toHaveBeenCalledWith({ hubId: 'a', day: '2026-01-02' });
  expect(Knowledge.find).toHaveBeenCalledWith({ hubId: 'a', archivedAt: null }, expect.any(String));
});

test('limits background to the latest ten whole messages while keeping all daily evidence', async () => {
  const previous = Array.from({ length: 500 }, (_, i) => ({
    ...today, at: new Date(+start - 500 + i), text: 'Earlier ' + i,
  }));
  previous[495].text = 'x'.repeat(24000) + 'continuation';
  const daily = Array.from({ length: 15 }, (_, i) => ({ ...today, text: 'Daily ' + i }));
  history.mockImplementation((id, { thread, reverse, limit }) => {
    if (!thread) return daily;
    return (reverse ? previous.toReversed() : previous).slice(0, limit);
  });

  await processDay(hub, start, ai);

  const [background, ...workflows] = ai.chat.mock.calls;
  const records = prompt => prompt.split('Records (JSON lines):\n')[1].split('\n').map(line => JSON.parse(line));
  const prior = records(background[1]);
  expect(prior.filter(row => !row.continued).map(row => row.text)).toEqual(
    previous.slice(-10).map(row => row.text.slice(0, 24000))
  );
  expect(prior[6]).toMatchObject({ continued: true, text: 'continuation' });
  expect(workflows).toHaveLength(6);
  for (const [, prompt, options] of workflows) {
    const rows = records(prompt);
    if (!options?.format) expect(rows.shift()).toEqual({ thread: today.thread, background: 'Short background' });
    expect(rows.map(row => row.text)).toEqual(daily.map(row => row.text));
  }
});

test('rolls oversized days through multiple calls without dropping the start or end', async () => {
  history.mockImplementation((id, { thread }) => thread ? [] : [{ ...today, text: 'Start' + '聞'.repeat(85000) + 'Finish' }]);
  await processDay({ ...hub, workflows: [hub.workflows[0]] }, start, ai);
  const calls = ai.chat.mock.calls.filter(([system]) => system.includes('First system'));
  expect(calls).toHaveLength(2);
  expect(calls[0][1]).toContain('Start');
  expect(calls[1][1]).toContain('Completed report');
  expect(calls[1][1]).toContain('Finish');
  const structured = ai.chat.mock.calls.filter(([, , options]) => options?.format);
  expect(structured).toHaveLength(8);
  for (let i = 0; i < structured.length; i += 2) {
    expect(structured[i][1]).toContain('Start');
    expect(structured[i + 1][1]).toContain('Finish');
    expect(structured[i + 1][1]).toContain('Previous draft');
  }
});

test('uses exactly three focused topics with no summary workflows and passes daily evidence to each step', async () => {
  await processDay({ ...hub, workflows: [] }, start, ai);
  expect(reports).toEqual([]);
  expect(ai.chat).toHaveBeenCalledTimes(4);
  expect(ai.embed.mock.calls.flat()).toEqual(topics);
  expect(suggestions.map(s => s.topic)).toEqual(topics);
  expect(ai.chat.mock.calls[0][1]).toContain('Today');
  for (const [i, [, prompt, options]] of ai.chat.mock.calls.slice(1).entries()) {
    expect(prompt).toContain('Today');
    expect(prompt).toContain(`"focus":"${topics[i]}"`);
    expect(prompt).toContain(JSON.stringify(topics.filter((_, j) => i !== j)));
    expect(options.format.properties.target.enum).toEqual([0]);
  }
});

test('refreshes stale embeddings, ranks two candidates and lets the model choose either or neither', async () => {
  entries.push(
    { _id: 'different', version: 2, embeddingModel: 'model', embedding: [0, 1], text: 'unrelated' },
    { _id: 'second', version: 5, embeddingModel: 'model', embedding: [0.6, 0.8], text: 'second facts' },
    { _id: 'match', title: 'Known', text: 'existing facts', version: 3 },
  );
  ai.chat.mockResolvedValueOnce(JSON.stringify({ topics }))
    .mockResolvedValueOnce(JSON.stringify({ target: 2, title: 'Two', text: 'Edit' }))
    .mockResolvedValueOnce(JSON.stringify({ target: 1, title: 'One', text: 'Edit' }));
  await processDay({ ...hub, workflows: [] }, start, ai);
  expect(Knowledge.updateOne).toHaveBeenCalledWith({ _id: 'match', hubId: 'a', version: 3, archivedAt: null },
    { $set: { embedding: [1, 0], embeddingModel: 'model' } }, { timestamps: false });
  const prompt = ai.chat.mock.calls[1][1];
  expect(prompt).toContain('existing facts');
  expect(prompt).toContain('second facts');
  expect(prompt).not.toContain('unrelated');
  expect(suggestions[0]).toMatchObject({ knowledgeId: 'second', baseVersion: 5, status: 'pending' });
  expect(suggestions[1]).toMatchObject({ knowledgeId: 'match', baseVersion: 3 });
  expect(suggestions[2]).toMatchObject({ knowledgeId: null, baseVersion: 0 });
});

test.each([
  { topics: ['one'] },
  { topics: ['one', 'two', ' ONE '] },
  { topics: ['one', 'two', 'three', 'four'] },
])('rejects invalid topic plan $topics', async ({ topics: invalid }) => {
  ai.chat.mockResolvedValueOnce(JSON.stringify({ topics: invalid }));
  await expect(processDay({ ...hub, workflows: [] }, start, ai)).rejects.toThrow('invalid_topics');
  expect(suggestions).toEqual([]);
});

test('rejects out-of-range targets and resumes only the missing topics after a partial failure', async () => {
  ai.chat.mockResolvedValueOnce(JSON.stringify({ topics })).mockResolvedValueOnce(draft)
    .mockResolvedValueOnce(JSON.stringify({ target: 1, title: 'Bad', text: 'Draft' }));
  const paused = { ...hub, workflows: [] };
  await expect(processDay(paused, start, ai)).rejects.toThrow('invalid_proposal');
  expect(suggestions).toHaveLength(1);
  suggestions[0].status = 'accepted';
  await processDay(paused, start, ai);
  expect(suggestions.map(s => s.topic)).toEqual(topics);
  expect(suggestions[0].status).toBe('accepted');
  expect(TopicPlan.findOneAndUpdate).toHaveBeenCalledTimes(1);
});

test('saves reports before proposals, retries incomplete work and never resets a decision', async () => {
  ai.embed.mockRejectedValueOnce(new Error('unavailable'));
  await expect(processDay(hub, start, ai)).rejects.toThrow('unavailable');
  expect(reports).toHaveLength(2);
  expect(suggestions).toHaveLength(0);
  await processDay(hub, start, ai);
  suggestions[0].status = 'rejected';
  await processDay(hub, start, ai);
  expect(reports).toHaveLength(2);
  expect(suggestions).toHaveLength(3);
  expect(suggestions[0].status).toBe('rejected');
  expect(ai.chat).toHaveBeenCalledTimes(6);
});

test('a failure retains the day for retry and redacts private content from logs', async () => {
  Hub.findOneAndUpdate.mockResolvedValueOnce(hub).mockResolvedValueOnce(null);
  ai.chat.mockRejectedValueOnce(new Error('secret transcript'));
  await catchUp(ai, new Date(+end + 10 * 60000));
  expect(Hub.updateOne).toHaveBeenCalledWith({ _id: 'a', leaseToken: expect.any(String) },
    { $set: { leaseUntil: expect.any(Date), failedDay: start }, $unset: { leaseToken: 1 } }, { timestamps: false });
  expect(JSON.stringify(logger.error.mock.calls)).not.toContain('secret transcript');
  expect(reports).toHaveLength(0);
});

test('scheduler claims completed Tokyo days with a lease and advances empty days without spending tokens', async () => {
  Hub.findOneAndUpdate.mockResolvedValueOnce(hub).mockResolvedValueOnce(null);
  history.mockReturnValue([]);
  await catchUp(ai, new Date(+end + 10 * 60000));
  const [criteria, update] = Hub.findOneAndUpdate.mock.calls[0];
  expect(criteria.createdAt).toEqual({ $lt: end });
  expect(criteria.$and[0].$or).toContainEqual({ processedThrough: { $lt: end } });
  expect(Hub.updateOne).toHaveBeenCalledWith({ _id: hub._id, leaseToken: update.$set.leaseToken },
    { $set: { processedThrough: end }, $unset: { leaseToken: 1, leaseUntil: 1, failedDay: 1 } }, { timestamps: false });
  expect(ai.chat).not.toHaveBeenCalled();
});

test('a truncated proposal retries only missing work and reports recovery after committing the checkpoint', async () => {
  const run = async record => {
    Hub.findOneAndUpdate.mockResolvedValueOnce(record).mockResolvedValueOnce(null);
    await catchUp(ai, new Date(+end + 10 * 60000));
  };
  ai.chat.mockResolvedValueOnce('private report').mockResolvedValueOnce('another report')
    .mockResolvedValueOnce(JSON.stringify({ topics })).mockResolvedValueOnce(draft)
    .mockRejectedValueOnce(new NightlyError('generation_truncated'));
  await run(hub);
  expect(logger.error).toHaveBeenCalledWith(expect.any(String), {
    category: 'work_hub', metadata: { day: '2026-01-02', stage: 'proposal', reason: 'generation_truncated' },
  });
  expect(suggestions).toHaveLength(1);
  suggestions[0].status = 'accepted';
  const { failedDay } = Hub.updateOne.mock.calls[0][1].$set;
  expect(failedDay).toEqual(start);
  expect(logger.notice).not.toHaveBeenCalled();

  // Even with all artifacts saved, a lost lease must not announce recovery.
  Hub.updateOne.mockResolvedValueOnce({ matchedCount: 0 });
  await run({ ...hub, failedDay });
  expect(logger.notice).not.toHaveBeenCalled();
  await run({ ...hub, failedDay });
  expect(reports).toHaveLength(2);
  expect(TopicPlan.findOneAndUpdate).toHaveBeenCalledTimes(1);
  expect(suggestions.map(s => s.status)).toEqual(['accepted', 'pending', 'pending']);
  expect(ai.chat).toHaveBeenCalledTimes(7);
  expect(Hub.updateOne.mock.calls.at(-1)[1]).toMatchObject({ $set: { processedThrough: end }, $unset: { failedDay: 1 } });
  expect(logger.notice).toHaveBeenCalledTimes(1);
  expect(logger.notice).toHaveBeenCalledWith('Work hub daily processing recovered', {
    category: 'work_hub', metadata: { day: '2026-01-02' },
  });
});
