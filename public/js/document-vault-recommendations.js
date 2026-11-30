'use strict';

const vaultRecommendations = (() => {
  function normalize(text) {
    // OCR can insert spaces or line breaks inside words such as 領収書.
    return (text || '').normalize('NFKC').toLowerCase().trim().replace(/\s+/gu, ' ')
      .replace(/(?<=\p{Script=Han}) (?=\p{Script=Han})/gu, '');
  }

  function match(keywords, normalizedText) {
    return keywords.find(keyword => normalizedText.includes(normalize(keyword)));
  }

  function message(checked, ocrMatch, transcriptMatch) {
    if (ocrMatch || transcriptMatch) {
      if (checked) return '';
      return ocrMatch ? 'Recommended · OCR contains “' + ocrMatch + '”.'
        : 'Recommended · English transcript contains “' + transcriptMatch + '”.';
    }
    return checked ? 'Not recommended · No keyword matched the OCR or English transcript.' : '';
  }

  return { normalize, match, message };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = vaultRecommendations;
