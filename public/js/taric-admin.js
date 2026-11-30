/* All untrusted values are rendered as text, never HTML. No local/session storage. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const token = document.querySelector('meta[name="csrf-token"]').content;
  let readiness = null; let recovery = null; let recoveryTimer = null; let recoveryPolls = 0; let mutationBusy = false;
  let previewSha = null; let cursor = null; let benchmarkCursor = null; let recoveryEpoch = null; let benchmarksMore = false; let inspectMore = false;
  const show = (id, value) => {
    $(id).textContent = JSON.stringify(value, null, 2);
    if (id === 'test-result') {
      const check = value.result?.approved_code || value.diagnostics?.approved_code;
      $('approval-alert').hidden = !check || check.status === 'approved';
      $('approval-alert').textContent = check?.status === 'unapproved' ? `Unapproved TARIC code: ${check.taric_code}. Review the approved-code registry before using this code.` : '';
    }
  };
  async function api(path, body, multipart = false, extraHeaders = {}) {
    const response = await fetch(`/admin/taric${path}`, { method: body === undefined ? 'GET' : 'POST',
      headers: { ...extraHeaders, Accept: 'application/json', 'X-CSRF-Token': token, ...(!multipart && body !== undefined ? { 'Content-Type': 'application/json' } : {}) },
      body: body === undefined ? undefined : multipart ? body : JSON.stringify(body) });
    let data;
    try { data = await response.json(); } catch (_) { throw new Error(response.status === 403 ? 'HTTP 403: permission or CSRF validation rejected this action. Reload the page and check management access.' : `HTTP ${response.status}: invalid response. Refresh status and check Site availability.`); }
    if (!response.ok) {
      const code = data.code || data.error || 'REQUEST_REJECTED';
      const message = data.message || (response.status === 403 ? 'Reload the page and check management permission and CSRF validation.' : response.status === 401 ? 'Sign in again before retrying.' : '');
      throw new Error(`${data.action || 'Request'} failed — HTTP ${response.status}, ${code}${data.stage ? `, stage ${data.stage}` : ''}${data.transport?.status ? `, Gateway HTTP ${data.transport.status}` : ''}. ${message}${data.requestId ? ` Reference: ${data.requestId}` : ''}`);
    }
    return data;
  }
  const on = (id, fn) => $(id).addEventListener('click', async () => {
    $(id).disabled = true; $('status').textContent = 'Working…';
    try { const result = await fn(); $('status').textContent = result?.pending ? 'Cleanup continues on the server. Status will refresh; closing this page does not cancel cleanup.' : `${$(id).textContent}: done.`; } catch (e) { $('status').textContent = `${$(id).textContent}: ${e.message}`; }
    finally { $(id).disabled = (id === 'import' && !previewSha) || (id === 'benchmarks-more' && !benchmarksMore) || (id === 'next' && !inspectMore); updateBenchmarkActions(); }
  });
  function adapterOptions(id, names, preferred, fallback, defaultName) {
    $(id).replaceChildren(...names.map(name => {
      const option = document.createElement('option'); option.value = name;
      option.textContent = name === defaultName ? `${name} (default test adapter)` : name;
      return option;
    }));
    $(id).value = names.includes(preferred) ? preferred : names.includes(fallback) ? fallback : names[0] || '';
  }
  function editedAdapterNames() { return $('test-adapters').value.split(/\r?\n/).map(name => name.trim()).filter(Boolean); }
  $('test-adapters').addEventListener('input', () => {
    adapterOptions('default-test-adapter', [...new Set(editedAdapterNames())], $('default-test-adapter').value);
  });
  function showExpiry(credential) {
    const expiry = Date.parse(credential?.expiresAt);
    $('credential-expiry').textContent = !credential?.active ? 'No active key.'
      : !Number.isFinite(expiry) ? 'Key expiry unavailable.'
      : `Key ${expiry <= Date.now() ? 'expired' : 'expires'} ${new Date(expiry).toUTCString()}.`;
  }
  async function refresh() {
    clearTimeout(recoveryTimer); clearSecret(); $('confirm-idle').checked = false;
    recovery = null; recoveryEpoch = null; show('recovery-status', {});
    const state = await api('/state'); readiness = state;
    showExpiry(state.credential);
    if (state.inference?.blocked === false) setRecovery({ control: state.inference, ownership: { action: 'recovery_not_needed' } });
    const adapters = state.settings?.testAdapters || { names: state.test?.adapter ? [state.test.adapter] : [], default: state.test?.adapter };
    $('test-adapters').value = adapters.names.join('\n');
    adapterOptions('default-test-adapter', adapters.names, adapters.default);
    adapterOptions('adapter', adapters.names, $('adapter').value, adapters.default, adapters.default);
    $('test-adapter-status').textContent = adapters.default ? `Saved default test adapter: ${adapters.default}. Manual confirmation is required.` : 'Configure a default test adapter before testing.';
    show('readiness', { gateway: state.gateway, normal: state.normal, test: state.test, inference: state.inference, benchmark: state.benchmark, credential: state.credential, template: state.template, codeFingerprint: state.codeFingerprint });
    $('enabled').checked = state.settings?.enabled === true; $('max-tokens').value = state.settings?.maxTokens || 256;
    $('catalog').value = JSON.stringify(state.settings?.catalog || null, null, 2);
    $('runtime').value = JSON.stringify(state.settings?.runtime || { adapters: [] }, null, 2);
    updateBenchmarkActions();
    await loadBenchmarks();
  }
  const clearSecret = () => { $('secret').textContent = ''; $('secret-panel').hidden = true; };
  let testId = null;
  on('test', async () => {
    const request = { item_code: $('test-code').value, descriptive_name: $('test-name').value, input_hs_code: $('test-hs').value, test: true };
    const data = await api('/test', request, false, { 'Idempotency-Key': crypto.randomUUID() });
    testId = data.id; show('test-result', data);
  });
  on('test-poll', async () => { if (!testId) throw new Error('Submit a test first.'); show('test-result', await api(`/test/${testId}`)); await readRecovery(); });
  on('test-feedback', async () => {
    if (!testId) throw new Error('Submit a test first.');
    show('test-feedback-result', await api(`/test/${testId}/feedback`, { selected_code: $('test-selected-code').value }, false, { 'Idempotency-Key': `feedback-${testId}` }));
  });
  async function readRecovery() {
    const status = await api('/inference/status'); show('recovery-status', status); setRecovery(status);
    return status;
  }
  function pollRecovery() {
    clearTimeout(recoveryTimer);
    if (++recoveryPolls > 60) return;
    recoveryTimer = setTimeout(async () => {
      try {
        const status = await readRecovery();
        if (status.ownership?.active) pollRecovery();
        else if (!status.control?.blocked) {
          await refresh(); await readRecovery();
          $('status').textContent = 'Owned cleanup verified. Inference hold cleared; normal release requirements still apply.';
        } else $('status').textContent = `Recovery remains held: ${status.control?.reason || 'CLEANUP_PENDING'}. ${$('recovery-help').textContent}`;
      } catch (error) { $('status').textContent = `Status refresh failed: ${error.message}. Read remote status to reconcile.`; }
    }, 2000);
  }
  async function recoveryMutation(path) {
    if (!$('confirm-idle').checked || recoveryEpoch === null) throw new Error('Read remote status and confirm the action first.');
    mutationBusy = true; updateBenchmarkActions();
    let result; let failure;
    try { result = await api(path, { confirm: true, epoch: recoveryEpoch }); }
    catch (error) { failure = error; }
    // Failed handoff may have advanced the durable epoch. Never reuse it blindly.
    recoveryEpoch = null; $('confirm-idle').checked = false;
    try {
      if (path.endsWith('/resume') && result?.ok) await refresh();
      await readRecovery();
    } catch (error) {
      recoveryEpoch = null;
      if (!failure) failure = error;
      else failure.message += ` Status refresh also failed: ${error.message}`;
    } finally { mutationBusy = false; updateBenchmarkActions(); }
    if (recovery?.ownership?.active || result?.pending) { recoveryPolls = 0; pollRecovery(); }
    if (failure) throw failure;
    return result;
  }
  on('remote-status', async () => { const status = await readRecovery(); if (status.ownership?.active) { recoveryPolls = 0; pollRecovery(); } });
  on('cancel-pending', () => recoveryMutation('/inference/cancel-pending'));
  on('resume', () => recoveryMutation('/inference/resume'));
  on('resume-run', async () => {
    if (!$('confirm-run').checked) throw new Error('Confirm a current authorized GPU window before resuming.');
    await api(`/runs/${encodeURIComponent($('run-id').value)}/resume`, { confirm: true });
    $('confirm-run').checked = false;
  });
  on('refresh', refresh);
  on('rotate', async () => {
    clearSecret(); const data = await api('/credential/rotate', {});
    showExpiry({ active: true, expiresAt: data.expires_at });
    $('secret').textContent = data.secret; $('secret-panel').hidden = false; setTimeout(clearSecret, 60000);
  });
  on('clear-secret', clearSecret); window.addEventListener('pagehide', clearSecret);
  on('revoke', async () => { clearSecret(); await api('/credential/revoke', {}); await refresh(); });
  on('save-config', async () => {
    const names = editedAdapterNames();
    if (!names.length || names.length > 20 || new Set(names).size !== names.length || names.some(name => name.length > 100 || !/^[A-Za-z0-9][A-Za-z0-9_.-]*$/.test(name))) {
      throw new Error('Enter 1–20 unique adapter names, each at most 100 characters, starting with a letter or digit and using only letters, digits, dots, underscores or hyphens.');
    }
    await api('/config', { enabled: $('enabled').checked, maxTokens: Number($('max-tokens').value), catalog: JSON.parse($('catalog').value), runtime: JSON.parse($('runtime').value),
      testAdapters: { names, default: $('default-test-adapter').value } }); await refresh();
  });
  async function upload(action) {
    const file = $('csv').files[0]; if (!file) throw new Error('Choose a private CSV file.');
    const form = new FormData(); form.append('file', file);
    form.append('metadata', JSON.stringify({ action, version: Number($('version').value), review: JSON.parse($('review').value), expectedSha: previewSha }));
    return api('/imports', form, true);
  }
  $('csv').addEventListener('change', () => { previewSha = null; $('import').disabled = true; });
  on('preview', async () => { const report = await upload('preview'); show('import-report', report); previewSha = report.sha256; $('import').disabled = false; });
  on('import', async () => { if (!previewSha) throw new Error('Preview the file first.'); const report = await upload('import'); show('import-report', report); await loadBenchmarks(false, report.id); previewSha = null; });
  function setRecovery(status) {
    recovery = status;
    recoveryEpoch = Number.isSafeInteger(status.control?.epoch) ? status.control.epoch : status.control && status.control.epoch === undefined ? 0 : null;
    if (readiness) {
      readiness.inference = status.control;
      if (status.remote) readiness.gateway = status.remote?.reason ? { ready: false, ...status.remote } : { ready: Boolean(status.remote?.capabilityProof) };
    }
    updateBenchmarkActions();
  }
  function updateBenchmarkActions() {
    const empty = !$('benchmark-id').value;
    const selected = $('benchmark-id').selectedOptions[0];
    const diagnostic = $('benchmark-mode').value === 'diagnostic';
    const releaseReady = selected?.dataset.releaseReady === 'true'
      && readiness?.settings?.catalog?.approved === true
      && readiness?.settings?.runtime?.adapters?.some(a => a.name === $('adapter').value && a.verified === true)
      && readiness?.normal?.identityCapability !== 'UNAVAILABLE';
    const available = readiness?.gateway?.ready === true && readiness?.inference?.blocked !== true;
    $('run').disabled = empty || !$('adapter').value || !available || readiness?.benchmark?.ready !== true || (!diagnostic && !releaseReady);
    $('run').textContent = diagnostic ? 'Queue diagnostic benchmark' : 'Queue release benchmark';
    $('benchmark-mode-help').textContent = diagnostic
      ? 'Uses this benchmark’s target-code allowlist. Drafts and training overlap are allowed. Scores cannot qualify a release; no publication or runtime attestation is needed.'
      : releaseReady ? 'Evaluates the current published release benchmark. A new release run supersedes earlier release scores for this adapter.'
        : 'Release evaluation is unavailable: select the current published independent benchmark with an approved catalog and verified runtime identity. Use Diagnostic mode to evaluate this dataset now.';
    $('test').disabled = !available || readiness?.test?.ready !== true;
    $('resume-run').disabled = !available || readiness?.benchmark?.ready !== true;
    $('publish').disabled = empty || selected?.dataset.publishable !== 'true';
    const reasons = [...new Set([...(readiness?.benchmark?.reasons || []), ...(readiness?.gateway?.reason ? [readiness.gateway.reason] : [])])];
    $('execution-help').textContent = reasons.length ? `Execution unavailable: ${reasons.join(', ')}. ${readiness?.gateway?.message || ''} ${!readiness?.settings?.enabled ? 'Enable the tool in Configuration after completing bootstrap.' : ''} ${readiness?.inference?.blocked ? 'Read remote status, cancel all pending local work, then recover the hold using exclusive admission.' : ''}`
      : readiness?.benchmark?.ready ? 'Diagnostic benchmarks are available and cannot qualify normal release.' : 'Refresh status to verify execution prerequisites.';
    if (readiness?.test?.ready === false) $('execution-help').textContent += ` Item tests unavailable: ${(readiness.test.reasons || []).join(', ')}.${!readiness?.settings?.testCatalog?.codes?.length ? ' Import v0 for item tests; diagnostic benchmarks use their own target codes.' : ''}`;
    if (available && readiness?.benchmark?.ready === true && !$('adapter').value) $('execution-help').textContent += ' Save and choose a test adapter before queuing a diagnostic benchmark.';
    const held = recovery?.control?.blocked === true;
    $('cancel-pending').disabled = mutationBusy || recovery?.ownership?.active || !held || recoveryEpoch === null;
    $('resume').textContent = recovery && !held ? 'Recovery not needed' : recovery?.ownership?.available ? 'Continue owned cleanup' : 'Acquire recovery admission';
    $('resume').disabled = mutationBusy || recovery?.ownership?.active || !held || recoveryEpoch === null || readiness?.gateway?.ready !== true
      || recovery.pending?.length > 0 || recovery.queuedBatches > 0 || recovery.queuedRequests > 0 || recovery.localBatches?.length > 0;
    $('recovery-help').textContent = !recovery ? 'Read remote status to load the current recovery epoch. Status and inspection are available while inference is held or disabled.'
      : !held ? 'No inference hold; recovery not needed. Site acquires its own Gateway session when an explicit job runs.'
      : recovery.ownership?.active ? 'Owned cleanup is running under the server lease. No inference is requested. Closing this page does not cancel it.'
        : recovery.ownership?.state === 'OWNERSHIP_LOST' ? 'OWNERSHIP_LOST: this process has no matching private capability. Use the owning Site instance or standard Gateway recovery/rebuild. Acquire recovery admission only after the old Gateway fence has safely cleared; never reset the Mongo hold.'
        : recovery.ownership?.available ? `Private owner capability is available on this instance. ${recovery.control?.reason || 'CLEANUP_PENDING'}: confirm to continue the same owned cleanup without inference.`
        : !held ? 'No inference hold to recover.' : readiness?.gateway?.ready !== true ? 'Rebuild the running Gateway image, then Refresh status and Read remote status. Pending local work can still be cancelled.'
        : recovery.pending?.length || recovery.queuedBatches || recovery.queuedRequests || recovery.localBatches?.length ? 'Cancel all pending local work before exclusive recovery. Existing results remain inspectable.'
          : 'Passive idle_unverified is expected and is not cleanup proof. Exclusive recovery is available. Confirm the action below; recovery requests no inference. After success, submit a fresh test or queue a fresh diagnostic benchmark.';
  }
  function benchmarkOption(row) {
    const option = document.createElement('option'); option.value = row._id;
    const independent = row.version > 0 && row.contaminated === false && row.review?.targetsReviewed === true
      && row.review?.independent === true && row.review?.trainingExcluded === true;
    option.dataset.publishable = String((independent || row.version === 0) && ['draft', 'published'].includes(row.state));
    option.dataset.releaseReady = String(independent && row.state === 'published' && row.releaseEligible === true
      && readiness?.settings?.currentBenchmark === row._id);
    option.textContent = `v${row.version} — ${row.manifest?.title || row.review?.provenance || 'Benchmark'} — ${row.manifest?.accepted ?? row.policy?.denominator ?? '?'} cases — ${row.contaminated ? 'training-derived / contaminated' : independent ? 'independent' : 'independence unconfirmed'} — ${row.state}`;
    return option;
  }
  async function loadBenchmarks(more = false, preferred = null) {
    const selected = preferred || $('benchmark-id').value;
    try {
      const rows = await api(`/inspect/benchmarks${more && benchmarkCursor ? `?before=${benchmarkCursor}` : ''}`);
      if (!Array.isArray(rows)) throw new Error('Invalid benchmark list');
      const options = rows.map(benchmarkOption);
      if (more) {
        const existing = new Set([...$('benchmark-id').options].map(o => o.value));
        $('benchmark-id').append(...options.filter(o => !existing.has(o.value)));
      } else {
        // Keep a previously loaded older selection while first-page refreshing;
        // verify it still exists through the authorized detail endpoint.
        if (selected && !rows.some(row => row._id === selected)) {
          const record = await api(`/inspect/benchmarks/${encodeURIComponent(selected)}`);
          if (record) options.push(benchmarkOption(record));
        }
        $('benchmark-id').replaceChildren(...options);
      }
      if ([...$('benchmark-id').options].some(o => o.value === selected)) $('benchmark-id').value = selected;
      benchmarkCursor = rows.at(-1)?._id || null;
      benchmarksMore = rows.length === 25; $('benchmarks-more').disabled = !benchmarksMore;
      $('benchmark-id').disabled = !$('benchmark-id').options.length;
      $('benchmark-help').textContent = rows.length || $('benchmark-id').options.length ? 'Newest first. Load more to view older versions.' : 'No benchmark versions. Import a reviewed CSV first.';
    } catch (e) {
      $('benchmark-help').textContent = `Could not load benchmark versions: ${e.message}. Refresh to retry.`;
      throw e;
    } finally { updateBenchmarkActions(); }
  }
  $('benchmark-id').addEventListener('change', updateBenchmarkActions);
  $('benchmark-mode').addEventListener('change', updateBenchmarkActions);
  $('adapter').addEventListener('change', updateBenchmarkActions);
  on('benchmarks-more', () => loadBenchmarks(true));
  on('run-progress', async () => {
    const run = await api(`/inspect/runs/${encodeURIComponent($('run-id').value)}`);
    if (!run) throw new Error('Run not found.');
    const errors = run.errorCount ?? run.invalid;
    show('run-progress-output', { mode: run.mode || 'legacy (mode inferred from benchmark version)',
      qualification: run.mode === 'diagnostic' ? 'Diagnostic only; passed refers to frozen scoring thresholds, never release qualification.' : 'Release eligibility requires all release checks.',
      state: run.state === 'complete' ? `Completed with ${errors} errors` : run.state, attempted: run.attemptedCount ?? run.actualCount,
      recorded: run.actualCount, successfulGenerations: run.successfulGenerations ?? null, validOutputs: run.actualCount - run.invalid,
      requested: run.requestedCount, errors, cancelled: run.state === 'cancelled' ? run.requestedCount - (run.attemptedCount ?? run.actualCount) : 0,
      sessionCount: run.sessionCount, sessionEndReasons: run.sessionEndReasons, deadline: run.deadline, sessionHardExpiresAt: run.sessionHardExpiresAt,
      catalogRejected: run.catalogRejected, exact: run.exact, codeExact: run.codeExact, codeAccuracy: run.codeExact === undefined ? null : run.codeExact / run.requestedCount, score: run.score, passed: run.passed,
      remaining: run.requestedCount - run.actualCount, reason: run.error, currentAttempt: run.currentAttempt });
    $('kind').value = 'runs'; $('detail-id').value = run._id;
    show('details', { results: run.results, attempts: run.attempts });
  });
  on('adapters', async () => { const rows = await api('/adapters'); show('records', rows); });
  on('run', async () => { const run = await api(`/benchmarks/${encodeURIComponent($('benchmark-id').value)}/runs`, { adapter: $('adapter').value, mode: $('benchmark-mode').value }); $('run-id').value = run.id; show('records', run); });
  on('publish', async () => { await api(`/benchmarks/${encodeURIComponent($('benchmark-id').value)}/publish`, {}); await refresh(); });
  on('cancel', async () => { await api(`/runs/${encodeURIComponent($('run-id').value)}/cancel`, {}); });
  async function inspect(next = false) {
    const rows = await api(`/inspect/${$('kind').value}${next && cursor ? `?before=${cursor}` : ''}`); show('records', rows);
    cursor = rows.at(-1)?._id; inspectMore = rows.length === 25; $('next').disabled = !inspectMore;
  }
  on('inspect', () => inspect()); on('next', () => inspect(true));
  on('detail', async () => show('details', await api(`/inspect/${$('kind').value}/${encodeURIComponent($('detail-id').value)}?offset=${Number($('offset').value)}`)));
  refresh().then(() => { $('status').textContent = 'Readiness loaded.'; }).catch(e => { $('status').textContent = e.message; });
})();
