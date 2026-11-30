'use strict';

// Shared by the review template and the live form so their defaults agree.
function suggestVaultStorage(selectedRules, documentDate, ownerFolder) {
  const date = documentDate || '';
  const parts = {
    YYYY: date.slice(0, 4), MM: date.slice(5, 7), DD: date.slice(8, 10),
    Q: String(Math.ceil(Number(date.slice(5, 7)) / 3)),
  };
  const values = { yearLabel: parts.YYYY, folderId: ownerFolder, groupLabel: 'Other' };
  for (const key of Object.keys(values)) {
    const template = selectedRules.find(rule => rule?.[key])?.[key];
    if (template) {
      values[key] = !date && template.includes('{') ? '' : template.replace(/\{(YYYY|MM|DD|Q)\}/g, (_, token) => parts[token]);
    }
  }
  return values;
}

if (typeof module !== 'undefined' && module.exports) module.exports = suggestVaultStorage;
