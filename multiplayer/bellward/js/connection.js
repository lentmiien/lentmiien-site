import { el, text } from './menu.js';

// Only transport and body decoding errors belong in the retry loop. A broken
// renderer or an incompatible snapshot needs a different diagnosis.
export async function request(path, options) {
  const cancel = new AbortController();
  const timer = setTimeout(() => cancel.abort(), path === 'play' ? 4000 : 10000);
  let response;
  try {
    response = await fetch(path, { ...options, signal: cancel.signal });
    const { status, headers } = response;
    if (response.redirected) return { fatal: 'Sign in again and reconnect to Bellward.' };
    if (status === 401 || status === 403)
      return { fatal: 'Session or access lost (' + status + '). Sign in again and reconnect.' };
    if (headers.has('X-Bellward-Maintenance')) return { fatal: 'Bellward paused for maintenance. Reload after it reopens.' };
    if (status === 409) return { fatal: 'The world is full. Try again after a friend leaves.' };
    if (status === 408 || status === 429 || status >= 500) {
      const value = headers.get('Retry-After');
      const delay = Number.isFinite(Number(value)) ? Number(value) * 1000 : Date.parse(value) - Date.now();
      return { status, retry: 'HTTP ' + status, delay: Math.min(60000, Math.max(0, delay || 0)) };
    }
    if (!response.ok) return { status, fatal: 'Request rejected (' + status + '). Reload to reconnect.' };
    const data = await response.json();
    if (!(path === 'play' ? data?.me : data?.zones))
      return { fatal: 'Unexpected game data. Reload to reconnect.' };
    return { data };
  } catch {
    const retry = cancel.signal.aborted
      ? 'Timed out'
      : response
        ? 'Incomplete response'
        : navigator.onLine
          ? 'Network error'
          : 'Offline';
    return { retry };
  } finally {
    clearTimeout(timer);
  }
}

export function connection() {
  let attempts = 0,
    recoveries = 0,
    last = '',
    nextReport = 0;
  function banner(message) {
    const loading = !el('loading').hidden;
    for (const id of ['connection', 'kit-connection']) {
      el(id).hidden = loading || !message;
      text(id, message);
    }
    if (loading) text('load-status', message || 'Loading Larkspire…');
  }
  return {
    get retrying() {
      return attempts > 0;
    },
    retry({ retry, delay }) {
      last = retry + ' at ' + new Date().toLocaleTimeString();
      attempts++;
      banner(retry + ' · Reconnecting… (' + attempts + ')');
      text('connection-info', 'Waiting for the server · ' + last);
      // Spread retries across the company, leaving enough time for a first
      // retry before the eight-second active seat expires.
      return Math.max(delay || 0, Math.min(5000, 250 * 2 ** Math.min(5, attempts - 1)) + Math.random() * 150);
    },
    success(trip) {
      if (attempts) {
        banner('');
        attempts = 0;
        recoveries++;
        nextReport = 0;
      }
      if (trip !== undefined && performance.now() >= nextReport) {
        nextReport = performance.now() + 1000;
        text(
          'connection-info',
          'Last round trip · ' +
            Math.round(trip) +
            ' ms · Recovered ' +
            recoveries +
            (last ? ' · Last issue · ' + last : ' · No interruptions')
        );
      }
    }
  };
}
