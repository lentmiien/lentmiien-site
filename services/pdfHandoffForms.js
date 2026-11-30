const { randomUUID } = require('node:crypto');
const Role = require('../models/role');
const { hasCapabilities, hasPermission } = require('../utils/authorization');
const { canTestModels } = require('../utils/ocrAuthorization');
const { DEFAULT_MODEL, DEFAULT_PROMPT, MAX_FILES_PER_JOB, getCatalog } = require('./ocrModelService');
const { BUNDLES, READ, INTAKE, validId } = require('./documentVault/policy');
const repository = require('./documentVault/repository');
const logger = require('../utils/logger');

async function ocrForm(user) {
  if (!await hasPermission(user, 'ocr', { roleModel: Role })) return null;
  const [catalog, alternatives] = await Promise.all([getCatalog(), canTestModels(user)]);
  const models = Object.entries(catalog.models)
    .filter(([id]) => id === DEFAULT_MODEL || alternatives)
    .map(([id, model]) => {
      const tokenKey = model.parameters.max_new_tokens ? 'max_new_tokens' : 'max_length';
      const tokens = model.parameters[tokenKey];
      return { id, label: model.label, warning: model.warning, tokenKey: tokens ? tokenKey : null,
        min: tokens?.minimum, max: tokens?.maximum, promptLimit: model.parameters.prompt?.max_length,
      };
    });
  return { models, warning: catalog.warning, defaultModel: DEFAULT_MODEL, prompt: DEFAULT_PROMPT, maxPages: MAX_FILES_PER_JOB };
}

async function vaultForm(user) {
  if (!validId(String(user?._id)) || !await hasCapabilities(user, [READ, INTAKE], { roleModel: Role, roleCapabilityBundles: BUNDLES })) return null;
  return { accounts: await repository.directory(), userId: String(user._id), uploadKey: randomUUID() };
}

async function loadForm(loader, user) {
  try {
    return await loader(user);
  } catch (error) {
    logger.warning('Unable to load PDF handoff form', { category: 'pdf', metadata: { form: loader.name, errorName: error.name } });
    return null;
  }
}

module.exports = async function pdfHandoffForms(user) {
  const [ocr, vault] = await Promise.all([loadForm(ocrForm, user), loadForm(vaultForm, user)]);
  return { ocr, vault };
};
