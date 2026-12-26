'use strict';
const byId = id => document.getElementById(id);
const main = document.querySelector('main[data-revision]');
const maintenance = byId('maintenanceChange');
const file = byId('backupFile');
const backupStatus = byId('backupStatus');
const endpoint = '/emberwake-online/';
const csrf = document.querySelector('meta[name=csrf-token]').content;

function showTime(savedAt) {
  if (byId('savedAt')) {
    const date = new Date(savedAt);
    byId('savedAt').parentElement.hidden = false;
    byId('savedAt').dateTime = date.toISOString();
    byId('savedAt').textContent = date.toLocaleString();
  }
}
if (!byId('savedAt').parentElement.hidden) showTime(byId('savedAt').dateTime);

async function request(path, options) {
  const response = await fetch(endpoint + path, options);
  if (response.ok) return response;
  const result = await response.json().catch(() => null);
  throw Error(result?.error || 'Request failed. Refresh the harbor and try again.');
}
const post = (path, body) => request(path, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf },
  body: JSON.stringify(body)
});

// Avoid racing a difficulty save with a restore or reopening the harbor.
async function run(status, pending, operation) {
  const controls = main.querySelectorAll('button:enabled, select:enabled, input:enabled');
  for (const control of controls) control.disabled = true;
  status.textContent = pending;
  try {
    await operation();
  } catch (error) {
    status.textContent = error.message;
  } finally {
    for (const control of controls) control.disabled = false;
  }
}

maintenance.addEventListener('click', () => {
  const paused = maintenance.dataset.paused !== 'true';
  run(byId('harborStatus'), paused ? 'Saving the shared world…' : 'Reopening the harbor…', async () => {
    await post('maintenance', { paused });
    location.reload();
  });
});

for (const select of main.querySelectorAll('select[data-user]')) {
  let saved = select.value;
  select.addEventListener('change', () => {
    const status = byId('difficultyStatus');
    const callsign = select.closest('tr').querySelector('small').textContent;
    run(status, 'Saving difficulty…', async () => {
      try {
        const response = await post('harbormaster/difficulty', { user: select.dataset.user, difficulty: select.value });
        const result = await response.json();
        main.dataset.revision = result.revision;
        showTime(result.savedAt);
        saved = select.value;
        status.textContent = callsign + ' · ' + select.selectedOptions[0].text + ' saved';
      } finally {
        select.value = saved;
      }
    });
  });
}

byId('downloadBackup')?.addEventListener('click', () => {
  run(backupStatus, 'Preparing ZIP…', async () => {
    const response = await request('harbormaster/backup');
    const url = URL.createObjectURL(await response.blob());
    const link = document.createElement('a');
    link.href = url;
    link.download = 'emberwake-' + new Date().toISOString().replace(/[:.]/g, '-') + '.zip';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    backupStatus.textContent = 'Backup download started.';
  });
});
file?.addEventListener('change', () => {
  const zip = file.files[0];
  const valid = zip && /\.zip$/i.test(zip.name) && zip.size && zip.size <= Number(file.dataset.limit);
  byId('restoreBackup').disabled = !valid;
  backupStatus.textContent = zip && !valid ? 'Choose a valid Emberwake ZIP of up to 8 MiB plus headers.' : '';
});
byId('restoreForm')?.addEventListener('submit', event => {
  event.preventDefault();
  const zip = file.files[0];
  if (!zip || !confirm('Replace all saved charts and players with ' + zip.name + '? This cannot be undone.')) return;
  run(backupStatus, 'Checking and restoring the backup…', async () => {
    await request('harbormaster/restore', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/zip', 'X-CSRF-Token': csrf,
        'If-Match': '"' + main.dataset.revision + '"', Accept: 'application/json'
      },
      body: zip
    });
    alert('Backup restored. The harbor is still paused.');
    location.reload();
  });
});
