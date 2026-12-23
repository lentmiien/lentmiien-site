const el = (id) => document.getElementById(id);
function set(node, text) {
  if (node.textContent !== text) node.textContent = text;
}

function resultLine(result, me) {
  const { item, source, winner, score } = result;
  const name = winner === me ? 'You' : '#' + winner;
  const outcome = winner ? name + ' won' + (score ? ' with ' + score : ' by draw') : 'All passed';
  const note =
    result.delivery === 'room'
      ? ' · Sent to room'
      : result.delivery === 'extra'
        ? ' · Sent to room extra space'
        : '';
  return 'Lot ' + result.lot + ' · ' + item + ' · ' + source + ' · ' + outcome + note;
}

// Preserve focus and the association between a button and its particular
// drop while the world updates and older entries disappear.
export function lootBox(command, notify, pendingVote) {
  const rows = new Map();
  let previous;

  // Start beside the earliest unanswered item. Do not focus a live button
  // automatically, including when a timer expires under the keyboard cursor.
  function review() {
    const first = el('drops').querySelector('button:enabled')?.closest('li');
    if (first) {
      first.focus({ preventScroll: true });
      first.scrollIntoView({ block: 'nearest' });
    } else {
      el('close').focus({ preventScroll: true });
    }
  }

  function insert(entry) {
    const node = el('drop-row').content.firstElementChild.cloneNode(true);
    const get = (key) => node.querySelector('.' + key);
    const row = { node, roll: get('roll'), pass: get('pass'), choices: get('choices'), clock: get('countdown') };
    row.meter = get('time-left');
    const label = 'Lot ' + entry.lot;
    set(get('lot'), label);
    set(get('item'), entry.item + ' · ' + entry.source);
    row.roll.setAttribute('aria-label', 'Roll for ' + entry.item + ' in ' + label);
    row.pass.setAttribute('aria-label', 'Pass on ' + entry.item + ' in ' + label);
    row.roll.onclick = () => command('roll', { drop: entry.id });
    row.pass.onclick = () => command('pass', { drop: entry.id });
    el('drops').append(node);
    rows.set(entry.id, row);
    return row;
  }

  function update({ me, loot: { open, results } }) {
    const count = open.length;
    el('loot-jump').hidden = !count;
    el('no-loot').hidden = !!count;
    if (count) set(el('lot-count'), 'Loot ×' + count + ' · ' + Math.min(...open.map((e) => e.seconds)) + 's');
    set(el('loot-tab'), count ? 'Loot (' + count + ')' : 'Loot');
    let lostFocus = false;
    const current = new Set(open.map((e) => e.id));
    for (const [id, row] of rows) {
      if (!current.has(id)) {
        if (row.node.contains(document.activeElement)) lostFocus = true;
        row.node.remove();
        rows.delete(id);
      }
    }
    for (const entry of open) {
      const row = rows.get(entry.id) || insert(entry);
      set(row.clock, entry.seconds + 's left');
      if (row.meter.value !== entry.seconds) row.meter.value = entry.seconds;
      const mine = entry.choices.find((c) => c.id === me.id).roll;
      const pending = mine === null && pendingVote(entry.id);
      const locked = mine !== null || !!pending;
      if (locked && (document.activeElement === row.roll || document.activeElement === row.pass)) {
        row.node.focus({ preventScroll: true });
      }
      row.roll.disabled = row.pass.disabled = locked;
      if (mine !== null) {
        const chosen = mine ? row.roll : row.pass;
        set(chosen, mine ? '✓ Rolled ' + mine : '✓ Passed');
        chosen.classList.add('chosen');
        chosen.removeAttribute('aria-label');
      }
      set(
        row.choices,
        entry.choices
          .map(({ id, roll }) => {
            if (id === me.id && pending) {
              return pending === 'busy' ? 'Wait for the previous actions' : 'Sending ' + pending + '…';
            }
            const name = id === me.id ? 'You' : '#' + id;
            return name + ' ' + (roll === null ? 'waiting' : roll === 0 ? 'passed' : 'rolled ' + roll);
          })
          .join(' · ')
      );
    }
    if (lostFocus) review();
    const latest = results[0]?.id ?? null;
    if (latest === previous) return;
    el('results-title').hidden = !results.length;
    el('results').replaceChildren(
      ...results.map((result) => {
        const li = document.createElement('li');
        li.textContent = resultLine(result, me.id);
        return li;
      })
    );
    if (previous !== undefined) {
      const firstOld = results.findIndex((r) => r.id === previous);
      for (const result of results.slice(0, firstOld < 0 ? results.length : firstOld).reverse())
        notify(resultLine(result, me.id));
    }
    previous = latest;
  }
  return { update, review };
}
