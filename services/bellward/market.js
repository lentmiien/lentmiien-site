const { randomUUID } = require('node:crypto');
const { merchants, salePrices, equipment } = require('./catalog');
const { rules } = require('./inventory');

function merchantAt(p, site) {
  return site?.kind === 'npc' &&
    Object.hasOwn(merchants, site.name) &&
    p.zone === (merchants[site.name].zone || 'city')
    ? site.name
    : null;
}

function wearing(p, item) {
  return Object.keys(p.training).filter((job) => Object.values(p.training[job].outfit).includes(item));
}

// Issue only at the counter. Two tabs may see the same offer, but only one
// can settle it. A tab that left the counter must obtain a fresh offer.
function offer(p, site) {
  const merchant = merchantAt(p, site);
  if (!merchant) {
    p.offer = null;
    return;
  }
  if (p.offer?.merchant !== merchant) p.offer = { merchant, ticket: randomUUID() };
  const worn = {};
  for (const item of Object.keys(p.bag)) {
    if (!equipment[item] || !p.bag[item]) continue;
    const jobs = wearing(p, item);
    if (jobs.length) worn[item] = jobs;
  }
  return { ...p.offer, worn };
}

function trade(p, site, { merchant, action, item, amount, ticket }) {
  if (merchantAt(p, site) !== merchant) return 'Move closer to ' + merchant + ' to trade.';
  if (p.offer?.merchant !== merchant || p.offer.ticket !== ticket)
    return 'Offer changed. Check your pack and balance.';
  const buying = action === 'buy';
  const price = buying ? merchants[merchant].stock[item] : salePrices[item];
  const gear = equipment[item];
  if (!price || gear?.issued || gear?.quest) return 'That item is unavailable here.';
  const total = price * amount;
  const owned = p.bag[item] || 0;
  if (buying) {
    if (gear && (amount !== 1 || owned || p.storage[item]))
      return 'Only one of each piece. Check your pack and room.';
    if (total > p.marks) return 'Not enough marks.';
    if (rules.count(p.bag) + amount > rules.packLimit(p)) return 'Make space in your pack before buying.';
  } else {
    if (owned < amount) return 'You can only sell items in your pack.';
    if (gear && wearing(p, item).length) return 'Unequip this item on every job before selling.';
    if (!Number.isSafeInteger(p.marks + total)) return 'Your purse is full.';
  }
  p.bag[item] = owned + (buying ? amount : -amount);
  p.marks += buying ? -total : total;
  p.offer = null;
  return (
    (buying ? 'Bought ' : 'Sold ') +
    amount +
    ' × ' +
    (gear?.name || item) +
    ' · ' +
    (buying ? '−' : '+') +
    total +
    (total === 1 ? ' mark' : ' marks')
  );
}

module.exports = { offer, trade };
