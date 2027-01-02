const { Types } = require('mongoose');
const { Settings } = require('../../models/hardware_watch');
const { WATCH, seeds, hash, defaultRules, nextMonday, MAX_SOURCES, KINDS, STAGES, TYPES } = require('./definitions');
const { publicUrl } = require('./feeds');

class FormError extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}
function initialSettings(now = new Date()) {
  return { sources: seeds.map(([name, url, kind]) => ({
    _id: new Types.ObjectId(hash(url).slice(0, 24)), name, url, kind, enabled: true, failures: 0,
  })), rules: defaultRules(), nextPollAt: now, nextDigestAt: nextMonday(now) };
}
async function initialize(now = new Date()) {
  await Settings.updateOne({ _id: WATCH }, { $setOnInsert: initialSettings(now) }, { upsert: true });
}
async function readSettings() {
  return await Settings.findById(WATCH).lean() || initialSettings();
}
function fields(body, allowed) {
  if (!body || Object.keys(body).some(key => ![...allowed, '_csrf'].includes(key))) throw new FormError('Unexpected form field.');
}
function checked(value) {
  if (value !== undefined && value !== 'on') throw new FormError('Invalid checkbox value.');
  return value === 'on';
}
function sourceInput(body) {
  fields(body, ['name', 'url', 'kind', 'enabled']);
  const name = typeof body.name === 'string' && body.name.trim();
  const url = publicUrl(body.url);
  if (!name || name.length > 80 || /[\x00-\x1f]/.test(name) || !KINDS.includes(body.kind)) throw new FormError('Enter a source name and a valid source type.');
  if (!url) throw new FormError('Enter a public HTTPS feed URL on the standard port, without credentials.');
  return { name, url, kind: body.kind, enabled: checked(body.enabled) };
}
function options(value, choices) {
  const values = Array.isArray(value) ? value : [value];
  if (!values.length || values.length > choices.length || values.some(entry => !choices.includes(entry))
    || new Set(values).size !== values.length) throw new FormError('Choose at least one valid option from each group.');
  return values;
}
function rulesInput(body) {
  fields(body, ['enabled', 'minScore', 'minMemoryGB', 'stages', 'types']);
  if (typeof body.minScore !== 'string' || !/^\d{1,3}$/.test(body.minScore) || Number(body.minScore) > 100) throw new FormError('Use a relevance threshold from 0 to 100.');
  let minMemoryGB = null;
  if (body.minMemoryGB !== '' && body.minMemoryGB !== undefined) {
    if (typeof body.minMemoryGB !== 'string' || !/^\d{1,7}(?:\.\d{1,2})?$/.test(body.minMemoryGB)
      || Number(body.minMemoryGB) <= 0) throw new FormError('Use a positive memory capacity in GB, or leave it blank.');
    minMemoryGB = Number(body.minMemoryGB);
  }
  return { enabled: checked(body.enabled), minScore: Number(body.minScore), minMemoryGB,
    stages: options(body.stages, STAGES), types: options(body.types, TYPES) };
}
function sourceId(id) {
  if (!/^[a-f0-9]{24}$/i.test(id)) throw new FormError('Source not found.', 404);
  return new Types.ObjectId(id);
}
async function saveModel(llmModel) {
  await initialize();
  await Settings.updateOne({ _id: WATCH }, { $set: { llmModel } });
}
async function saveRules(rules) {
  await initialize();
  await Settings.updateOne({ _id: WATCH }, { $set: { rules } });
}
async function addSource(source) {
  await initialize();
  const result = await Settings.updateOne({ _id: WATCH, 'sources.url': { $ne: source.url },
    ['sources.' + (MAX_SOURCES - 1)]: { $exists: false } }, { $push: { sources: { ...source, failures: 0 } } });
  if (!result.matchedCount) throw new FormError('That URL already exists or the source list is full.', 409);
}
async function editSource(id, source) {
  const _id = sourceId(id);
  await initialize();
  const settings = await readSettings();
  const previous = settings.sources.find(entry => entry._id.equals(_id));
  if (!previous) throw new FormError('Source not found.', 404);
  const changed = { ...source };
  if (source.url !== previous.url) Object.assign(changed, { validatorUrl: null, etag: null, modified: null, failures: 0,
    checkedAt: null, lastSuccessAt: null, nextTryAt: null, outcome: null });
  const updates = Object.fromEntries(Object.entries(changed).map(([key, value]) => ['sources.$.' + key, value]));
  const result = await Settings.updateOne({ _id: WATCH,
    $nor: [{ sources: { $elemMatch: { _id: { $ne: _id }, url: source.url } } }],
    sources: { $elemMatch: { _id, url: previous.url } } }, { $set: updates });
  if (!result.matchedCount) throw new FormError('The URL is in use or the source changed. Reload the source list.', 409);
}
async function removeSource(id) {
  const _id = sourceId(id);
  await initialize();
  const result = await Settings.updateOne({ _id: WATCH, 'sources._id': _id }, { $pull: { sources: { _id } } });
  if (!result.matchedCount) throw new FormError('Source not found.', 404);
}

module.exports = { FormError, initialize, readSettings, fields, sourceInput, rulesInput, sourceId, saveModel, saveRules, addSource, editSource, removeSource };
