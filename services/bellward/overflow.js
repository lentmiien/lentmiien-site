// Resolve on the world's clock, even if the first poll arrives days later.
// Only the oldest deadline and the stack count need to cross the network.
// An append-only queue per item keeps ordinary checks independent of quantity.
const DAY = 24 * 60 * 60 * 1000;

function hold(p, item, awardedAt) {
  const extra = (p.extra ??= {});
  const stack = (extra[item] ??= { times: [], head: 0 });
  const expires = awardedAt + DAY;
  // A catch-up tick may precede a lot already settled by the same request.
  let pos = stack.times.length;
  while (pos > stack.head && stack.times[pos - 1] > expires) pos--;
  stack.times.splice(pos, 0, expires);
}

function remove(p, item, amount) {
  const stack = p.extra[item];
  stack.head += amount;
  if (stack.head === stack.times.length) {
    delete p.extra[item];
    if (!Object.keys(p.extra).length) delete p.extra;
  } else if (stack.head >= 64 && stack.head * 2 >= stack.times.length) {
    stack.times = stack.times.slice(stack.head);
    stack.head = 0;
  }
}

function expire(p, now) {
  if (!p.extra) return;
  for (const [item, { times, head }] of Object.entries(p.extra)) {
    let i = head;
    while (times[i] <= now) i++;
    if (i !== head) {
      remove(p, item, i - head);
      p.expired = (p.expired || 0) + i - head;
    }
  }
}

function summary(p, now) {
  if (!p.extra) return;
  let total = 0;
  let seconds = Infinity;
  const rows = [];
  for (const [item, { times, head }] of Object.entries(p.extra)) {
    const count = times.length - head;
    const left = Math.ceil((times[head] - now) / 1000);
    seconds = Math.min(seconds, left);
    total += count;
    if (p.zone === 'room') rows.push({ item, count, seconds: left });
  }
  if (!total) return;
  return { total, seconds, rows: rows.length ? rows.sort((a, b) => a.seconds - b.seconds) : undefined };
}

function recover(p, item, amount, bag) {
  const stack = p.extra?.[item];
  if (!stack || stack.times.length - stack.head < amount) return false;
  remove(p, item, amount);
  bag[item] = (bag[item] || 0) + amount;
  return true;
}

module.exports = { hold, expire, summary, recover };
