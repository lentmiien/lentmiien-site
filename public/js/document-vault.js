'use strict';

(() => {
  const form = document.querySelector('#vault-upload');
  if (form) {
    const input = form.querySelector('#scans');
    const status = form.querySelector('#upload-status');
    const order = form.querySelector('#page-order');
    const submit = form.querySelector('button[type=submit]');
    let files = [];
    const isPdf = file => file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
    function showOrder() {
      order.replaceChildren();
      files.forEach((file, index) => {
        const li = document.createElement('li');
        li.append(document.createTextNode(file.name));
        for (const [label, delta] of [['Up', -1], ['Down', 1]]) {
          const adjacent = index + delta;
          if (adjacent < 0 || adjacent >= files.length) continue;
          const button = document.createElement('button');
          button.type = 'button';
          button.className = 'secondary';
          button.textContent = label;
          button.setAttribute('aria-label', 'Move ' + file.name + ' ' + label.toLowerCase());
          button.addEventListener('click', () => {
            [files[index], files[adjacent]] = [files[adjacent], files[index]];
            showOrder();
          });
          li.append(button);
        }
        order.append(li);
      });
    }
    input.addEventListener('change', () => {
      files = Array.from(input.files);
      const invalid = files.length > 12 || files.some(f => f.size > 8 * 1024 * 1024)
        || files.reduce((sum, f) => sum + f.size, 0) > 32 * 1024 * 1024;
      const mixed = files.length > 1 && files.some(isPdf);
      input.setCustomValidity(mixed ? 'Choose a single PDF or a batch of image scans.'
        : invalid ? 'Choose up to 12 pages, 8 MiB per file and 32 MiB in total.' : '');
      input.reportValidity();
      showOrder();
    });
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (submit.disabled) return;
      submit.disabled = true;
      status.textContent = files.some(isPdf) ? 'Uploading PDF and converting pages…' : 'Uploading pages…';
      try {
        const data = new FormData(form);
        data.delete('scans');
        for (const file of files) data.append('scans', file);
        const res = await fetch(form.action, { method: 'POST', body: data, headers: { 'X-CSRF-Token': form.dataset.csrf, Accept: 'application/json' } });
        const result = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(result.error || 'Upload failed. Check your session and try again.');
        window.location.assign(result.location);
      } catch (error) {
        status.textContent = error.message;
        submit.disabled = false;
      }
    });
  }

  const switches = Array.from(document.querySelectorAll('[name="specialTags"]'));
  function updateRequirements() {
    const required = new Set(switches.filter(input => input.checked).flatMap(input => input.dataset.requires.split(' ')));
    for (const input of document.querySelectorAll('[data-tag-field]')) {
      input.required = Boolean(input.dataset.retainedRequired) || required.has(input.dataset.tagField);
      input.placeholder = input.required ? 'Required' : 'Optional';
    }
  }
  switches.forEach(input => input.addEventListener('change', updateRequirements));
  updateRequirements();

  const transcript = document.querySelector('#transcript');
  if (transcript) {
    const rules = switches.filter(input => input.dataset.keywords).map(input => ({
      input, keywords: JSON.parse(input.dataset.keywords), hint: document.getElementById('recommendation-' + input.value),
    }));
    let normalizedText = vaultRecommendations.normalize(transcript.value);
    function updateHint({ input, keywords, hint }) {
      const ocrMatch = input.dataset.ocrMatch;
      const match = !ocrMatch && vaultRecommendations.match(keywords, normalizedText);
      const message = vaultRecommendations.message(input.checked, ocrMatch, match);
      if (hint.textContent !== message) hint.textContent = message;
      hint.hidden = !message;
      if (message) input.setAttribute('aria-describedby', hint.id);
      else input.removeAttribute('aria-describedby');
    }
    for (const rule of rules) {
      rule.input.addEventListener('change', () => updateHint(rule));
      updateHint(rule);
    }
    transcript.addEventListener('input', () => {
      normalizedText = vaultRecommendations.normalize(transcript.value);
      rules.forEach(updateHint);
    });
  }

  const decision = document.querySelector('#decision');
  if (decision) {
    const location = document.querySelector('#storage-location');
    const date = document.querySelector('#date');
    const edited = new Set(location.dataset.saved.split(' '));
    const rules = switches.map(input => ({ input, storage: JSON.parse(input.dataset.storage) }));
    const inputs = Array.from(location.querySelectorAll('input'));
    function suggestLocation() {
      const selected = rules.filter(rule => rule.input.checked).map(rule => rule.storage);
      const values = suggestVaultStorage(selected, date.value, location.dataset.ownerFolder);
      for (const input of inputs) {
        if (!edited.has(input.name)) input.value = values[input.name];
      }
    }
    for (const input of inputs) input.addEventListener('input', () => edited.add(input.name));
    switches.forEach(input => input.addEventListener('change', suggestLocation));
    date.addEventListener('input', suggestLocation);
    document.querySelector('#group-other').addEventListener('click', () => {
      edited.add('groupLabel');
      location.querySelector('#groupLabel').value = 'Other';
    });
    function displayLocation() {
      const keep = decision.value === 'keep';
      location.hidden = !keep;
      for (const input of location.querySelectorAll('input')) {
        input.disabled = !keep;
        input.required = keep;
      }
    }
    decision.addEventListener('change', displayLocation);
    displayLocation();
  }
  // Only idle list views refresh. Never interrupt filing, selecting scans,
  // following a link or confirming a queue resume.
  if (document.querySelector('[data-live-list]')) {
    setInterval(async () => {
      if (document.hidden || document.activeElement !== document.body || window.getSelection()?.toString()) return;
      const current = document.querySelector('[data-live-list]');
      if (!current || current.dataset.loading || current.querySelector('input:checked')) return;
      current.dataset.loading = 'true';
      try {
        const response = await fetch(window.location.href, { cache: 'no-store' });
        if (!response.ok) return;
        const replacement = new DOMParser().parseFromString(await response.text(), 'text/html').querySelector('[data-live-list]');
        if (replacement && document.activeElement === document.body && !current.querySelector('input:checked')) current.replaceWith(replacement);
      } catch { /* The Refresh link remains available when disconnected. */ }
      finally { delete current.dataset.loading; }
    }, 10000);
  }
})();
