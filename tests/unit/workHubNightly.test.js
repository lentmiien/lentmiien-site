jest.mock('../../utils/logger', () => ({ error: jest.fn(), warning: jest.fn() }));
jest.mock('../../services/workHubHistory', () => ({ history: jest.fn() }));
jest.mock('../../models/work_hub', () => ({
  Hub: { findOneAndUpdate: jest.fn(), updateOne: jest.fn() },
  Report: { find: jest.fn(), findOneAndUpdate: jest.fn() },
  Suggestion: { exists: jest.fn(), updateOne: jest.fn() },
  Knowledge: { find: jest.fn(), updateOne: jest.fn() },
}));

const logger = require('../../utils/logger');
const { history } = require('../../services/workHubHistory');
const { Hub, Report, Suggestion, Knowledge } = require('../../models/work_hub');
const { midnight, processDay } = require('../../services/workHubNightly');
const { catchUp } = require('../../schedulers/workHubNightly');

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
const draft = JSON.stringify({ title: 'New', text: 'Draft', status: 'accepted', knowledgeId: 'wrong' });
let ai, reports, suggestions, entries;

beforeEach(() => {
  reports = [];
  suggestions = [];
  entries = [];
  ai = {
    threshold: 0.72,
    embed: jest.fn(async () => ({ embedding: [1, 0], embeddingModel: 'model' })),
    chat: jest.fn(async (system, prompt, options) => {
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
    ['a', { start, end }], ['a', { thread: today.thread, end: start }], ['a', { thread: 'custom:2', end: start }],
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
  expect(suggestions).toHaveLength(2);
  expect(suggestions[0]).toMatchObject({ hubId: 'a', knowledgeId: null, status: 'pending', title: 'New', text: 'Draft' });
  expect(Knowledge.updateOne).not.toHaveBeenCalled();
  expect(Report.find).toHaveBeenCalledWith({ hubId: 'a', day: '2026-01-02' });
  expect(Knowledge.find).toHaveBeenCalledWith({ hubId: 'a' }, expect.any(String));
});

test('rolls oversized days through multiple calls without dropping the start or end', async () => {
  history.mockImplementation((id, { thread }) => thread ? [] : [{ ...today, text: 'Start' + '聞'.repeat(85000) + 'Finish' }]);
  await processDay({ ...hub, workflows: [hub.workflows[0]] }, start, ai);
  const calls = ai.chat.mock.calls.filter(([system]) => system.includes('First system'));
  expect(calls).toHaveLength(2);
  expect(calls[0][1]).toContain('Start');
  expect(calls[1][1]).toContain('Completed report');
  expect(calls[1][1]).toContain('Finish');
});

test('a missing or stale embedding is refreshed against the specific version, then cosine selects an update or a new entry', async () => {
  entries.push(
    { _id: 'different', version: 2, embeddingModel: 'model', embedding: [0, 1], text: 'unrelated' },
    { _id: 'match', title: 'Known', text: 'existing facts', version: 3 },
  );
  ai.embed.mockResolvedValueOnce({ embedding: [1, 0], embeddingModel: 'model' })
    .mockResolvedValueOnce({ embedding: [1, 0], embeddingModel: 'model' })
    .mockResolvedValueOnce({ embedding: [0.6, -0.8], embeddingModel: 'model' });
  await processDay(hub, start, ai);
  expect(Knowledge.updateOne).toHaveBeenCalledWith({ _id: 'match', hubId: 'a', version: 3 },
    { $set: { embedding: [1, 0], embeddingModel: 'model' } }, { timestamps: false });
  expect(ai.chat.mock.calls[2][1]).toContain('existing facts');
  expect(ai.chat.mock.calls[2][1]).not.toContain('unrelated');
  expect(suggestions[0]).toMatchObject({ knowledgeId: 'match', baseVersion: 3, status: 'pending' });
  expect(suggestions[1]).toMatchObject({ knowledgeId: null, baseVersion: 0, status: 'pending' });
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
  expect(suggestions).toHaveLength(2);
  expect(suggestions[0].status).toBe('rejected');
  expect(ai.chat).toHaveBeenCalledTimes(4);
});

test('a failure retains the day for retry and redacts private content from logs', async () => {
  Hub.findOneAndUpdate.mockResolvedValueOnce(hub).mockResolvedValueOnce(null);
  ai.chat.mockRejectedValueOnce(new Error('secret transcript'));
  await catchUp(ai, new Date(+end + 10 * 60000));
  expect(Hub.updateOne).toHaveBeenCalledWith({ _id: 'a', leaseToken: expect.any(String) },
    { $set: { leaseUntil: expect.any(Date) }, $unset: { leaseToken: 1 } }, { timestamps: false });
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
    { $set: { processedThrough: end }, $unset: { leaseToken: 1, leaseUntil: 1 } }, { timestamps: false });
  expect(ai.chat).not.toHaveBeenCalled();
});
