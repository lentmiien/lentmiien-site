import { el, text, node, choice, describe } from './menu.js';

const price = (value) => value + (value === 1 ? ' mark' : ' marks');
const supplies = {
  ivory: 'The White Bough in Thornhush',
  reed: 'Gather in the Downs',
  hide: 'Tuft and Mooncrest hares, copperbacks',
  ore: 'Outcrops, copperbacks and armoured boars',
  silk: 'Hush, Lantern, Rime and Shroud moths',
  antler: 'Hollow Hart, Briar hinds and the White Bough',
  down: 'Salt hens on Salt Stair',
  quill: 'Mill kites on Salt Stair, Lantern moth in Glassmere',
  wax: 'Wax eels, Lantern and Shroud moths',
  shell: 'Sedge crabs in Rushbank or Cinderbacks in Thornhush',
  plume: 'Giltwings around Crownmead',
  fleece: 'Tor rams, Old Bellwether and Briar hinds',
  curl: 'Old Bellwether on Brasswind Scar'
};

export function marketMenu({ zones, merchants, salePrices, equipment, medicines }, rules, command) {
  const label = (key) => equipment[key]?.name || key[0].toUpperCase() + key.slice(1);
  const stalls = Object.entries(merchants).map(([name, { role, location, stock, zone }]) =>
    node(
      'div',
      'offer',
      node(
        'div',
        '',
        node('strong', '', name + ' · ' + role),
        node('small', '', zones[zone || 'city'].name + ' · ' + location)
      ),
      node('span', '', Object.keys(stock).map(label).join(' · '))
    )
  );
  el('market-stalls').replaceChildren(...stalls);
  let selling = false;
  return function market(p) {
    const { trade, marks, bag } = p;
    const space = rules.packLimit(p) - rules.count(bag);
    text('market-pack', space + ' free in pack');
    el('market-counter').hidden = !trade;
    el('market-stalls').hidden = !!trade;
    if (!trade) {
      text('market-title', 'Markets · Larkspire and Rookfast');
      text(
        'market-guide',
        'Walk up to a merchant and press E to trade. Earn marks from local requests, or sell your loot and crafted goods.'
      );
      return;
    }
    const { merchant, ticket, worn } = trade;
    const { role, stock } = merchants[merchant];
    text('market-title', merchant + ' · ' + role);
    text('market-guide', 'Choose an item to review the quantity and total before trading.');
    let selected;
    function list(item) {
      selected = item;
      el('buy-mode').setAttribute('aria-pressed', String(!selling));
      el('sell-mode').setAttribute('aria-pressed', String(selling));
      text('market-hint', selling ? 'You receive per item' : 'You pay per item');
      const items = selling ? Object.keys(salePrices).filter((key) => bag[key]) : Object.keys(stock);
      const rows = items.map(row);
      el('offers').replaceChildren(...(rows.length ? rows : [node('p', '', 'Your pack has no goods to sell.')]));
    }
    function row(item) {
      const carried = bag[item] || 0;
      const cost = selling ? salePrices[item] : stock[item];
      const gear = equipment[item];
      const reason = selling
        ? worn[item]
          ? 'Equipped by ' + worn[item].join(', ')
          : ''
        : gear && (carried || p.storedGear?.includes(item))
          ? 'Already owned'
          : !space
            ? 'Pack full'
            : marks < cost
              ? 'Short by ' + price(cost - marks)
              : '';
      const max = selling ? carried : Math.min(space, Math.floor(marks / cost), gear ? 1 : Infinity);
      const hint = gear
        ? [gear.category, describe(gear.stats), !selling && rules.restriction(p.job, p.kit.outfit, item)]
            .filter(Boolean)
            .join(' · ')
        : supplies[item] || medicines[item.toLowerCase()]?.effect;
      const key = (selling ? 'sell-' : 'buy-') + item;
      const button = choice(
        key,
        !reason,
        () => {
          list(selected === item ? undefined : item);
          el('offers')
            .querySelector('[data-choice="' + key + '"]')
            .focus({ preventScroll: true });
        },
        node('div', '', node('strong', '', label(item)), node('small', '', hint)),
        node('span', '', carried + ' in pack'),
        node('strong', '', price(cost))
      );
      button.setAttribute('aria-expanded', String(selected === item));
      if (reason) button.append(node('small', 'negative', reason));
      const group = node('div', 'offer', button);
      if (selected !== item) return group;
      let amount = 1;
      const total = node('span', '');
      const less = choice('less', false, () => adjust(-1), '−');
      const more = choice('more', true, () => adjust(1), '+');
      less.setAttribute('aria-label', 'Decrease quantity');
      more.setAttribute('aria-label', 'Increase quantity');
      const confirm = choice('confirm-trade', true, () => {
        command(selling ? 'sell' : 'buy', { merchant, item, ticket, amount });
        list();
      });
      function adjust(delta) {
        amount += delta;
        less.disabled = amount <= 1;
        more.disabled = amount >= max;
        total.textContent = amount + ' × ' + label(item);
        confirm.textContent = (selling ? 'Sell for ' : 'Buy for ') + price(cost * amount);
      }
      adjust(0);
      group.append(
        node(
          'div',
          'order',
          less,
          total,
          more,
          confirm,
          choice('cancel-trade', true, () => list(), 'Cancel')
        )
      );
      return group;
    }
    el('buy-mode').onclick = () => {
      selling = false;
      list();
    };
    el('sell-mode').onclick = () => {
      selling = true;
      list();
    };
    list();
  };
}
