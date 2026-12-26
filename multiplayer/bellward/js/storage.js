import { el, text, node, choice, clock } from './menu.js';

export function roomMenu(catalog, rules, command) {
  const { equipment, capacity } = catalog;
  const leave = () => command('leave');
  el('leave-room').onclick = el('exit-room').onclick = leave;
  const input = el('character-name');
  input.oninput = () => input.setCustomValidity('');
  el('name-form').onsubmit = (event) => {
    event.preventDefault();
    const name = rules.characterName(input.value.trim());
    if (!name) {
      input.setCustomValidity('Start with a letter. Use up to 16 characters and one separator between words.');
      input.reportValidity();
      return;
    }
    command('rename', { name });
  };

  function update(p) {
    const { extra } = p;
    el('leave-room').hidden = p.zone !== 'room';
    el('overflow-warning').hidden = !extra;
    text('storage-tab', extra ? 'Storage (' + extra.total + ')' : 'Storage');
    if (!extra) return;
    text('overflow-warning', 'Room extra space ×' + extra.total + ' · ' + clock(extra.seconds));
    for (const row of extra.rows || []) {
      const label = el('expire-' + row.item);
      if (label) label.textContent = 'Oldest expires in ' + clock(row.seconds);
    }
  }

  function storage(p) {
    const home = p.zone === 'room';
    const held = Object.values(p.kit.outfit);
    const used = rules.count(p.bag);
    const packLimit = rules.packLimit(p);
    const stored = home ? rules.count(p.storage) : 0;
    const town = catalog.zones[p.home || 'city'].name;
    el('exit-room').hidden = !home;
    text('exit-room', 'Return to ' + town);
    el('storage-side').hidden = !home;
    el('name-form').hidden = !home;
    if (!home || input.dataset.saved !== (p.alias || '')) {
      input.dataset.saved = input.value = home ? p.alias || '' : '';
      input.setCustomValidity('');
    }
    text('bag-header', 'Pack · ' + used + ' / ' + packLimit);
    text('room-header', 'Room · ' + stored + ' / ' + capacity.room);
    text(
      'storage-help',
      'After defeat you wake in your room in ' + town + '. ' +
        (home
          ? 'Only you can enter. Put away equipped gear before storing it.'
          : 'Enter any inn to set your return point, use storage or change your name. In Larkspire, look for the blue door south of Sela.')
    );
    text(
      'storage-note',
      'Each item takes one space. Storing gear removes it from other outfits. New items go to your room if your pack is full. If both fill, recover them from room extra space within 24 hours or lose them permanently.'
    );
    const label = (id) => equipment[id]?.name || id;
    const button = (item, action, name, amount = 1, can = true) => {
      const control = choice(
        action + '-' + amount + '-' + item,
        can,
        () => command(action, { item, amount }),
        name
      );
      control.setAttribute('aria-label', name + ' · ' + label(item));
      return control;
    };
    function stack(item, count, fromPack) {
      const equipped = fromPack && held.includes(item);
      const head = node('span', '', count + ' × ' + label(item));
      if (equipped) head.append(node('small', '', 'Equipped'));
      const row = node('div', 'stack', head);
      if (!home || equipped) return row;
      const room = fromPack ? capacity.room - stored : packLimit - used;
      const action = fromPack ? 'store' : 'withdraw';
      const many = Math.min(count, room);
      const buttons = node('div', 'transfer', button(item, action, fromPack ? 'Store 1' : 'Take 1', 1, room >= 1));
      if (many > 1) buttons.append(button(item, action, (fromPack ? 'Store ' : 'Take ') + many, many));
      if (fromPack && !equipment[item]) {
        const discard = choice(
          'discard-' + item,
          true,
          () => {
            if (discard.dataset.confirm) {
              discard.onblur();
              command('discard', { item });
            } else {
              discard.dataset.confirm = 'yes';
              discard.textContent = 'Discard 1 ' + item + '?';
            }
          },
          'Discard'
        );
        discard.className = 'discard';
        discard.onkeydown = (event) => {
          if (event.repeat && (event.key === 'Enter' || event.key === ' ')) event.preventDefault();
        };
        discard.onblur = () => {
          delete discard.dataset.confirm;
          discard.textContent = 'Discard';
        };
        buttons.append(discard);
      }
      row.append(buttons);
      return row;
    }
    function list(bag, fromPack) {
      const entries = Object.entries(bag).filter(([, n]) => n > 0);
      return entries.length ? entries.map(([id, n]) => stack(id, n, fromPack)) : [node('p', '', 'Empty')];
    }
    el('pack-list').replaceChildren(...list(p.bag, true));
    el('room-list').replaceChildren(...(home ? list(p.storage, false) : []));
    el('extra-space').hidden = !p.extra;
    el('expired-items').hidden = !p.expired;
    if (p.expired) text('expired-items', 'Items discarded after 24 hours in extra space · ' + p.expired);
    const pending = (p.extra?.rows || []).map(({ item, count, seconds }) => {
      const timer = node('small', '', 'Oldest expires in ' + clock(seconds));
      timer.id = 'expire-' + item;
      const row = node('div', 'stack', node('span', '', count + ' × ' + label(item), timer));
      const options = node('div', 'transfer');
      for (const [action, destination, free] of [
        ['recoverPack', 'pack', packLimit - used],
        ['recoverRoom', 'room', capacity.room - stored]
      ]) {
        const n = Math.max(1, Math.min(free, count));
        options.append(button(item, action, n + ' to ' + destination, n, free > 0));
      }
      row.append(options);
      return row;
    });
    el('extra-list').replaceChildren(...(home ? pending : [node('p', '', 'Return home to recover these items.')]));
  }
  return { update, storage };
}
