// An independent synthetic visitor for exercising the loopback fixture through HTTP.
const assert = require('node:assert/strict');

async function visitor(url) {
  const page = await fetch(url);
  assert.equal(page.status, 200);
  const cookie = page.headers.get('set-cookie').split(';')[0];
  const token = (await page.text()).match(/name="csrf-token" content="([^"]+)"/)[1];
  return async (input = {}, expected = 200) => {
    const response = await fetch(url + 'play', {
      method: 'POST',
      body: JSON.stringify({ x: 0, z: 0, action: '', ...input }),
      headers: { 'content-type': 'application/json', cookie, 'x-csrf-token': token },
      signal: AbortSignal.timeout(4000)
    });
    assert.equal(response.status, expected);
    if (response.ok) return response.json();
    await response.text();
  };
}

module.exports = { visitor };
