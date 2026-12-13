const { SECTIONS, allows, canCloseAccounts } = require('./accountSurfacePolicy');
const { READ: HARDWARE_READ } = require('./hardwareWatch/definitions');
const { createDashboardData } = require('./accountDashboardData');
const { tokyoDay } = require('../utils/scheduleTaskDates');
const { buildDueReminder } = require('../utils/myLifeLogReminderRules');
const accountBalances = require('../utils/accountBalances');
const logger = require('../utils/logger');

const PREVIEW_LIMIT = 2;
const HOUR = 3600000;
const lastFiveDays = instant => ({ $gte: new Date(instant.getTime() - 5 * 24 * HOUR), $lte: instant });
const OVERVIEW_SECTIONS = [
  ['tasks', 'Next 24 hours', 'No deadlines in the next 24 hours.'],
  ['cooking', 'Scheduled today', 'Nothing planned for today.'],
  ['life', 'Due reminders', 'No reminders due.'],
  ['accounting', 'Finalize last month', 'No accounts need finalizing.'],
  ['ask', 'Awaiting your response', 'No pending requests.'],
  ['codex', 'Running & queued sessions', 'No active sessions.'],
  ['chats', 'Active in the last 6 hours', 'No chats in the last 6 hours.'],
].map(([id, subtitle, emptyText]) => {
  const section = SECTIONS.find(s => s.id === id);
  return { access: section, id, title: section.title, href: id === 'accounting' ? '/accounting/close-month/' : section.href, subtitle, emptyText };
}).concat([
  { access: {}, id: 'news', title: 'News', href: '/news',
    subtitle: 'Published in the last 5 days', emptyText: 'No news in the last 5 days.' },
  { access: { capability: HARDWARE_READ }, id: 'hardware', title: 'Hardware Watch', href: '/hardware-watch',
    subtitle: 'Alerts & digests · 5 days', emptyText: 'No alerts or digests in the last 5 days.' },
]);

function overviewSections(policy) {
  return OVERVIEW_SECTIONS.filter(section => allows(policy, section.access)
    && (section.id !== 'accounting' || canCloseAccounts(policy))).map(({ access, ...section }) => ({ ...section,
    href: section.id === 'accounting' && !policy.capabilities.includes('accounting') ? '/budget/close-month/' : section.href,
  }));
}

const text = value => String(value ?? '').slice(0, 180);
const row = (title, detail, href, at = null) => ({ title: text(title), detail: text(detail), href,
  at: at && Number.isFinite(new Date(at).getTime()) ? new Date(at).toISOString() : null });

function createAccountOverviewData({ model = name => require(`../models/${name}`), now = () => new Date(), data = createDashboardData({ model, now }) } = {}) {
  const aggregate = (Model, pipeline) => Model.aggregate(pipeline).option({ maxTimeMS: 2000, allowDiskUse: false }).exec();
  const facet = projection => ({ $facet: {
    rows: [{ $limit: PREVIEW_LIMIT }, { $project: projection }], total: [{ $count: 'value' }],
  } });
  const unpack = result => ({ rows: result[0]?.rows || [], count: result[0]?.total[0]?.value || 0 });
  const summary = async (Model, filter, projection, sort) => unpack(await aggregate(Model, [
    { $match: filter }, { $sort: sort }, facet(projection),
  ]));
  const preview = rows => ({ rows: rows.slice(0, PREVIEW_LIMIT), count: rows.length });

  const sources = {
    async tasks(policy, instant) {
      const result = await summary(model('scheduleTask/Task'), {
        userId: policy.user.name, done: false, type: { $in: ['todo', 'tobuy'] },
        $or: [{ start: null }, { start: { $lte: instant } }],
        end: { $gte: instant, $lte: new Date(instant.getTime() + 24 * HOUR) },
      }, { title: 1, type: 1, end: 1 }, { end: 1, _id: 1 });
      return { ...result, rows: result.rows.map(t => row(t.title, t.type === 'tobuy' ? 'Buy' : 'To do', '/scheduleTask/upcoming', t.end)) };
    },
    async cooking(policy) {
      const result = await data.load('cooking', policy);
      return { ...preview(result.rows), countIsLowerBound: result.rows.length === 12 };
    },
    async life(_policy, instant) {
      const reminders = await data.read('my_life_log_reminder', { enabled: true },
        'type label scheduleType intervalDays weekdays monthDates', { _id: 1 }, 101);
      if (reminders.length > 100) throw new Error('Reminder summary limit reached');
      const latest = reminders.length ? await aggregate(model('my_life_log_entry'), [
        { $match: { timestamp: { $lte: instant }, $or: reminders.map(r => ({ type: r.type, label: r.label })) } },
        { $group: { _id: { type: '$type', label: '$label' }, timestamp: { $max: '$timestamp' } } }, { $limit: 100 },
      ]) : [];
      // The shared rules use local calendar getters; represent Tokyo days at local noon.
      const calendarDate = date => {
        const [year, month, day] = tokyoDay(new Date(date)).key.split('-').map(Number);
        return new Date(year, month - 1, day, 12);
      };
      const due = reminders.map(reminder => {
        const last = latest.find(e => e._id.type === reminder.type && e._id.label === reminder.label);
        return buildDueReminder({ reminder, lastEntry: last ? { timestamp: calendarDate(last.timestamp) } : null, today: calendarDate(instant) });
      }).filter(Boolean).sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.id.localeCompare(b.id));
      return preview(due.map(r => row(r.label, `${r.typeLabel} · ${r.statusLabel}`, '/admin/life_log')));
    },
    async accounting(policy, instant) {
      const dates = accountBalances.period(instant);
      const accounts = await data.read('account_db', {}, 'name balance_date', { name: 1, _id: 1 }, 101);
      if (accounts.length > 100) throw new Error('Account summary limit reached');
      const href = policy.capabilities.includes('accounting') ? '/accounting/close-month/' : '/budget/close-month/';
      const [year, monthNumber] = tokyoDay(instant).key.split('-').map(Number);
      const month = new Intl.DateTimeFormat('en', { timeZone: 'Asia/Tokyo', month: 'long', year: 'numeric' })
        .format(new Date(Date.UTC(year, monthNumber - 2, 1)));
      return preview(accounts.filter(a => accountBalances.eligible(a, dates))
        .map(a => row(a.name, `Finalize ${month}`, `${href}#account-${encodeURIComponent(String(a._id))}`)));
    },
    async ask() {
      const result = await summary(model('human_tool_request'), { status: 'pending' }, { variant: 1, createdAt: 1 }, { createdAt: 1, _id: 1 });
      return { ...result, rows: result.rows.map(r => row(r.variant === 'codex' ? 'Codex request' : 'General request', 'Pending', '/admin/ask-lennart', r.createdAt)) };
    },
    async codex() {
      const result = unpack(await aggregate(model('codex_turn'), [
        { $match: { status: { $in: ['queued', 'running'] } } },
        { $sort: { status: -1, queuedAt: 1, _id: 1 } },
        { $group: { _id: '$sessionId', status: { $first: '$status' }, at: { $first: { $ifNull: ['$startedAt', '$queuedAt'] } } } },
        { $sort: { status: -1, at: 1, _id: 1 } }, facet({ status: 1, at: 1 }),
      ]));
      const sessions = result.rows.length ? await data.read('codex_session', { _id: { $in: result.rows.map(r => r._id) } }, 'title', { _id: 1 }, PREVIEW_LIMIT) : [];
      return { ...result, rows: result.rows.map(r => row(sessions.find(s => String(s._id) === String(r._id))?.title || 'Codex session',
        r.status === 'running' ? 'Running' : 'Queued', `/codex/sessions/${encodeURIComponent(String(r._id))}`, r.at)) };
    },
    async chats(policy, instant) {
      const result = await summary(model('conversation5'), { members: policy.user.name,
        updatedAt: { $gte: new Date(instant.getTime() - 6 * HOUR), $lte: instant },
      }, { title: 1, updatedAt: 1 }, { updatedAt: -1, _id: -1 });
      return { ...result, rows: result.rows.map(c => row(c.title || 'Untitled chat', '', `/chat5/chat/${encodeURIComponent(String(c._id))}`, c.updatedAt)) };
    },
    async news(_policy, instant) {
      const result = await summary(model('news_item'), { publishedAt: lastFiveDays(instant) },
        { title: 1, section: 1, publishedAt: 1 }, { publishedAt: -1, _id: -1 });
      return { ...result, rows: result.rows.map(article => row(article.title, article.section,
        `/news/${encodeURIComponent(article._id)}`, article.publishedAt)) };
    },
    async hardware(_policy, instant) {
      const { Alert, Digest } = model('hardware_watch');
      const range = lastFiveDays(instant);
      const [alerts, digests] = await Promise.all([
        summary(Alert, { createdAt: range }, { name: 1, stage: 1, createdAt: 1 }, { createdAt: -1, _id: 1 }),
        summary(Digest, { end: range }, { end: 1, productCount: 1 }, { end: -1, _id: -1 }),
      ]);
      // A digest has no publication timestamp. It becomes due when its UTC week ends.
      const rows = [
        ...alerts.rows.map(a => row(a.name, `Alert · ${a.stage}`, '/hardware-watch/alerts', a.createdAt)),
        ...digests.rows.map(d => row('Weekly digest', `${d.productCount} ${d.productCount === 1 ? 'model' : 'models'}`,
          `/hardware-watch/digests#week-${encodeURIComponent(d._id)}`, d.end)),
      ];
      rows.sort((a, b) => b.at.localeCompare(a.at));
      return { rows: rows.slice(0, PREVIEW_LIMIT), count: alerts.count + digests.count };
    },
  };

  async function load(policy) {
    if (!policy.user || !policy.capabilities.includes('dashboard.account.read')) {
      const error = new Error('Overview unavailable'); error.status = 403; throw error;
    }
    const instant = now();
    const sections = overviewSections(policy);
    const groups = [];
    // Keep source work bounded, preserving the fixed presentation order.
    for (let offset = 0; offset < sections.length; offset += 4) {
      const batch = sections.slice(offset, offset + 4);
      const results = await Promise.allSettled(batch.map(section => sources[section.id](policy, instant)));
      results.forEach((result, index) => {
        const id = batch[index].id;
        if (result.status === 'fulfilled') {
          groups.push({ id, ...result.value, state: result.value.count ? 'ready' : 'empty' });
        } else {
          logger.warning('Account overview source unavailable', { category: 'account_dashboard', metadata: { section: id } });
          groups.push({ id, state: 'unavailable', rows: [], count: null });
        }
      });
    }
    return { groups, fetchedAt: instant.toISOString() };
  }
  return { load };
}

module.exports = { createAccountOverviewData, overviewSections, OVERVIEW_SECTIONS, PREVIEW_LIMIT };
