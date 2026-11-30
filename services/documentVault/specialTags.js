const { Types } = require('mongoose');
const { z } = require('zod');
const { TagCatalog } = require('../../models/document_vault');
const { VaultError, validId } = require('./policy');

const MAX_PERIODS = 1024;
const requiredFieldLabels = { totalAmount: 'Receipt total' };
const invoicePreset = { label: 'invoice', start: '1900-01-01', end: '', keywords: ['invoice', '領収書', '領収証'], requiredFields: ['totalAmount'], storage: { groupLabel: 'Q{Q}' } };
const today = () => new Date().toISOString().slice(0, 10);
const includesDay = (entry, day) => entry.start <= day && (!entry.end || day <= entry.end);
const tagKey = label => label.trim().toLowerCase();
const date = z.iso.date();
const storageTemplate = max => z.string().trim().max(max).regex(/^(?:[^{}\p{Cc}]|\{(?:YYYY|MM|DD|Q)\})*$/u).default('');
const storageSchema = z.object({ yearLabel: storageTemplate(32), folderId: storageTemplate(80), groupLabel: storageTemplate(80) });
const periodFields = z.object({
  keywords: z.array(z.string().trim().min(1).max(60).regex(/^[^\p{Cc}]+$/u)).max(16),
  storage: storageSchema,
  end: z.union([date, z.literal('')]),
  requiredFields: z.array(z.enum(Object.keys(requiredFieldLabels))).max(Object.keys(requiredFieldLabels).length),
});
const createFields = periodFields.extend({
  label: z.string().trim().min(1).max(60).regex(/^[^,\p{Cc}]+$/u),
  start: date,
});

async function catalog() {
  const current = await TagCatalog.findById('vault').lean() || { revision: 0, entries: [] };
  // An explicitly empty list disables advice. Only legacy invoice periods inherit the old keywords.
  for (const entry of current.entries) {
    entry.keywords ??= tagKey(entry.label) === 'invoice' ? invoicePreset.keywords : [];
  }
  return current;
}

async function saveEntry(id, body, revision) {
  const current = await catalog();
  const conflict = () => new VaultError(409, 'Special tags have changed. Reload the form.');
  if (current.revision !== revision) throw conflict();
  const entry = id && current.entries.find(item => String(item._id) === id);
  if (id && !entry) throw new VaultError(404, 'Special tag period not found.');
  if (entry?.end && entry.end < today()) throw new VaultError(409, 'This special tag period has ended.');
  const requiredFields = [].concat(body.requiredFields ?? []);
  const keywords = body.keywords ?? entry?.keywords ?? [];
  const result = (id ? periodFields : createFields).safeParse({ ...body, keywords, requiredFields, storage: body.storage || {} });
  if (!result.success) throw new VaultError(422, 'Check the tag label, calendar dates, required fields, storage templates and keyword limits.');
  const updated = { ...(entry || { _id: new Types.ObjectId() }), ...result.data };
  if (updated.end && updated.end < updated.start) throw new VaultError(422, 'End date must be on or after the start date.');
  if (current.entries.some(other => other !== entry && tagKey(other.label) === tagKey(updated.label)
      && (!other.end || updated.start <= other.end) && (!updated.end || other.start <= updated.end))) {
    throw new VaultError(409, 'A period for this label already covers those dates.');
  }
  if (!id && current.entries.length >= MAX_PERIODS) throw new VaultError(422, 'The special tag catalog is full.');
  const entries = id ? current.entries.map(other => other === entry ? updated : other) : [...current.entries, updated];
  // One revision covers every period, including concurrent creations of the same label.
  try {
    const write = await TagCatalog.updateOne({ _id: 'vault', revision }, { $set: { entries }, $inc: { revision: 1 } }, { upsert: revision === 0 });
    if (!write.matchedCount && !write.upsertedCount) throw conflict();
  } catch (error) {
    if (error.code === 11000) throw conflict();
    throw error;
  }
}

function reviewPeriods(entries, uploaded, previousTags = [], day = today()) {
  const uploadDay = uploaded.toISOString().slice(0, 10);
  const eligible = entries.filter(entry => includesDay(entry, uploadDay));
  const expired = eligible.filter(entry => entry.end && entry.end < day);
  const retained = expired.filter(entry => previousTags.some(tag => tagKey(tag) === tagKey(entry.label)));
  return { active: eligible.filter(entry => includesDay(entry, day)), expired, retained };
}

async function filedPageMatch(definitionId, readerId) {
  if (!validId(String(readerId)) || !validId(String(definitionId))) throw new VaultError(404, 'Special tag period not found.');
  const { entries } = await catalog();
  const entry = entries.find(item => item._id.equals(definitionId));
  if (!entry) throw new VaultError(404, 'Special tag period not found.');
  const reader = new Types.ObjectId(String(readerId));
  const createdAt = { $gte: new Date(entry.start) };
  if (entry.end) createdAt.$lt = new Date(new Date(entry.end).getTime() + 86400000);
  return { state: 'ready', $or: [{ ownerId: reader }, { viewerIds: reader }], createdAt,
    'pages.state': 'stored', 'pages.tags': new RegExp('^' + RegExp.escape(entry.label) + '$', 'i') };
}

module.exports = { catalog, saveEntry, filedPageMatch, reviewPeriods, today, requiredFieldLabels, invoicePreset, tagKey };
