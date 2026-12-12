const DEFAULT_REASONING_EFFORTS = [
  {
    value: 'low',
    eligibleModels: ['*'],
    label: 'Low',
    description: 'Fast responses with lighter reasoning.',
  },
  {
    value: 'medium',
    eligibleModels: ['*'],
    label: 'Medium',
    description: 'Balances speed and reasoning depth for everyday tasks.',
  },
  {
    value: 'high',
    eligibleModels: ['*'],
    label: 'High',
    description: 'Greater reasoning depth for complex problems.',
  },
  {
    value: 'xhigh',
    eligibleModels: ['*'],
    label: 'Extra high',
    description: 'Extra high reasoning depth for complex problems.',
  },
  {
    value: 'max',
    eligibleModels: ['*'],
    label: 'Max',
    description: 'Maximum reasoning depth for the hardest problems.',
  },
  {
    value: 'ultra',
    eligibleModels: ['*'],
    label: 'Ultra',
    description: 'Maximum reasoning with automatic task delegation.',
  },
  {
    value: 'persistent',
    eligibleModels: ['gpt-6.3-astra'],
    label: 'Persistent',
    description: 'Work toward a goal over multiple attempts. May use more tokens.',
  },
];

const EFFORT_PATTERN = /^[a-z][a-z0-9_-]{0,31}$/;
const MODEL_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9._:/-]{0,119}$/;

function validEligibleModels(models) {
  if (!Array.isArray(models) || !models.length) return false;
  if (models.length === 1 && models[0] === '*') return true;
  return models.every(model => typeof model === 'string' && MODEL_PATTERN.test(model));
}

function parseReasoningEfforts(raw) {
  const entries = JSON.parse(raw);
  if (!Array.isArray(entries) || !entries.length || entries.length > 32) {
    throw new Error('Expected 1 to 32 reasoning levels.');
  }
  const seen = new Set();
  return entries.map(({ value, label, description = '', eligibleModels }) => {
    if (typeof value !== 'string' || !EFFORT_PATTERN.test(value) || seen.has(value)
      || typeof label !== 'string' || !label.trim() || label.length > 60
      || typeof description !== 'string' || description.length > 240
      || !validEligibleModels(eligibleModels)) {
      throw new Error('Invalid reasoning level.');
    }
    seen.add(value);
    return { value, label, description, eligibleModels };
  });
}

module.exports = { DEFAULT_REASONING_EFFORTS, EFFORT_PATTERN, parseReasoningEfforts };
