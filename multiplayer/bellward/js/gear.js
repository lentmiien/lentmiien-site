import { el, text, node, choice, names, signed, describe } from './menu.js';
import { statusLine } from './status.js';
import { glyph, artInfo } from './actions.js';

export function gearMenu(catalog, rules, command) {
  const { jobs, equipment, portraits, recipes, slots, capacity, medicines } = catalog;
  const label = (id) => equipment[id]?.name ?? id;
  const info = (id) => {
    const item = equipment[id];
    if (!item) return medicines[id.toLowerCase()].effect;
    return [
      item.category,
      item.reach && item.reach + ' m',
      item.twoHands && 'Two hands',
      item.requires && 'For ' + item.requires,
      item.job && item.job + ' only',
      describe(item.stats)
    ]
      .filter(Boolean)
      .join(' · ');
  };
  const choose = (action) => {
    el('kit').close();
    command(action);
  };
  let slot = 'weapon';

  function gear(p) {
    const { job, level, kit } = p;
    const { outfit } = kit;
    text('equipment', job + ' · Level ' + level);
    const base = rules.breakdown(job, level, kit).total;
    const buttons = Object.entries(slots).map(([id, name]) => {
      const button = choice(
        'slot-' + id,
        true,
        () => {
          slot = id;
          gear(p);
          el('gear-slots').querySelector('[aria-pressed=true]').focus({ preventScroll: true });
        },
        node('small', '', name),
        node('strong', '', label(outfit[id]) || 'Empty')
      );
      button.setAttribute('aria-pressed', String(slot === id));
      return button;
    });
    el('gear-slots').replaceChildren(...buttons);
    text(
      'gear-title',
      slots[slot] + ' · ' + base.power + ' attack · ' + base.defense + ' defense · ' + base.hp + ' HP'
    );
    const options = Object.keys(equipment).filter((id) => {
      const item = equipment[id];
      return item.slot === slot && rules.owns(p, id) && (!item.issued || !item.job || item.job === job);
    });
    const list = options.map((id) => {
      const active = id === outfit[slot];
      const reason = rules.restriction(job, outfit, id);
      const origin = equipment[id].issued ? 'Issued' : equipment[id].quest ? 'Keepsake' : 'Pack';
      const select = choice(
        'equip-' + id,
        !active && !reason && !p.fighting,
        () => command('equip', { slot, item: id }),
        node('strong', '', label(id)),
        node('span', 'item-origin', active ? 'Equipped' : origin),
        node('small', '', info(id))
      );
      if (reason) select.append(node('small', 'negative', reason));
      else if (!active) {
        const next = rules.change(job, outfit, slot, id);
        const after = rules.breakdown(job, level, { ...kit, outfit: next }).total;
        const delta = Object.keys(names)
          .filter((stat) => base[stat] !== after[stat])
          .map((stat) => {
            const difference = after[stat] - base[stat];
            return node('span', difference > 0 ? 'positive' : 'negative', names[stat] + ' ' + signed(difference));
          });
        if (delta.length) select.append(node('span', 'changes', ...delta));
        if (outfit.offhand && !next.offhand)
          select.append(node('small', 'negative', 'Puts away ' + label(outfit.offhand)));
      }
      if (active) select.className = 'selected';
      return select;
    });
    if (slot !== 'weapon' && outfit[slot]) {
      list.push(
        choice(
          'remove-' + slot,
          !p.fighting,
          () => command('equip', { slot, item: '' }),
          'Remove ' + label(outfit[slot])
        )
      );
    }
    el('gear-options').replaceChildren(...list);
    text(
      'gear-hint',
      p.fighting
        ? 'Leave combat to change gear.'
        : !list.length
          ? 'No matching items in your pack. See Craft for recipes.'
          : 'Changes compare each choice with your current outfit. Each job remembers its own gear.'
    );
    text('pack-total', 'Pack · ' + rules.count(p.bag) + ' / ' + rules.packLimit(p));
    const items = Object.entries(p.bag)
      .filter(([, count]) => count > 0)
      .map(([id, count]) => {
        const key = id.toLowerCase();
        const stack = count + ' × ' + label(id);
        if (!Object.hasOwn(medicines, key)) return node('span', '', stack);
        const wait = key === 'tonic' && p.tonicWait;
        const drink = choice(
          'drink-' + id,
          !wait,
          () => command(key),
          stack + (wait ? ' · ' + wait + 's' : ' · Drink')
        );
        drink.title = medicines[key].effect;
        return drink;
      });
    el('items').replaceChildren(...(items.length ? items : ['Empty']));
    const upgrades = [
      !p.survey?.returned && 'Toll in Larkspire',
      p.thread !== 'done' && 'Pell in the Downs'
    ].filter(Boolean);
    text(
      'pack-upgrades',
      upgrades.length
        ? 'Pack upgrades (+' + capacity.upgrade + ' each) · ' + upgrades.join(' · ')
        : 'All pack upgrades earned.'
    );
    const inTown = catalog.zones[p.zone].settlement;
    text('portrait', portraits[p.look] + (inTown ? ' · Choose a different look.' : ' · Change in town.'));
    el('wardrobe').replaceChildren(
      ...(inTown
        ? Object.entries(portraits)
            .filter(([id]) => id !== p.look)
            .map(([id, name]) => choice(id, true, choose, name))
        : [])
    );
  }

  function stats(p) {
    const { base, gear: equipmentStats, traits, total } = rules.breakdown(p.job, p.level, p.kit);
    text(
      'stats-title',
      (p.alias ? p.alias + ' · ' : '') + p.job + ' · Level ' + p.level + ' · ' + label(p.kit.outfit.weapon)
    );
    const { earned, needed } = rules.progress(p.xp[p.job]);
    text(
      'stats-progress',
      p.xp[p.job] +
        ' EXP · ' +
        (needed ? needed - earned + ' to next level' : 'Level cap') +
        ' · ' +
        p.hp +
        ' / ' +
        p.maxHp +
        ' HP · ' +
        p.mp +
        ' / ' +
        p.maxMp +
        ' MP'
    );
    const { guard, haste } = p.effects;
    const active = {
      power: p.attackPower - total.power,
      defense: guard,
      resistance: p.resistance - total.resistance
    };
    el('stat-lines').replaceChildren(
      ...Object.entries(names).map(([stat, name]) => {
        const th = node('th', '', name + (stat === 'range' ? ' (m)' : ''));
        th.scope = 'row';
        return node(
          'tr',
          '',
          th,
          node('td', '', base[stat]),
          ...[equipmentStats, traits, active].map((source) =>
            node('td', source[stat] > 0 ? 'positive' : source[stat] < 0 ? 'negative' : '', signed(source[stat]))
          ),
          node('td', '', total[stat] + (active[stat] || 0))
        );
      })
    );
    const interval = haste ? 0.75 : 1.5;
    text(
      'combat-stats',
      'Normal attack · ' +
        p.attackPower +
        ' damage every ' +
        interval +
        's · ' +
        (p.attackPower / interval).toFixed(1) +
        ' per second. Incoming damage reduced by ' +
        (total.defense + guard) +
        ' (minimum 1).'
    );
    el('active-effects').replaceChildren(...p.statuses.map(statusLine));
    text(
      'resistance',
      'Status resistance · ' + p.resistance + '% · New ailments are weaker and shorter. Resistance caps at 60%.'
    );
  }

  function callings(p, site) {
    const allowed = !!site?.trainer;
    text(
      'trainer',
      allowed
        ? 'Choose a job. You keep each job’s levels, gear and actions.'
        : 'Stand near Orrin in Larkspire or Captain Ren in Rookfast to change jobs.'
    );
    el('callings').replaceChildren(
      ...Object.entries(jobs).map(([key, j]) => {
        const { level } = rules.progress(p.xp[key]);
        const active = p.job === key;
        const { mp } = rules.baseStats(key, level);
        const button = choice(
          key,
          allowed && !active,
          choose,
          node('span', 'job-name', glyph(key), key + ' · Lv. ' + level),
          node(
            'small',
            '',
            [j.weapon, j.range + ' m', mp + ' MP', p.xp[key] + ' EXP', active && 'Current']
              .filter(Boolean)
              .join(' · ')
          ),
          node('small', '', j.signature.name + ' · ' + artInfo(j.signature)),
          node('small', 'categories', j.categories.join(' · '))
        );
        if (active) button.className = 'selected';
        return button;
      })
    );
  }

  for (const [key, name] of Object.entries(slots)) el('recipe-slot').add(new Option(name, key));

  function craft(p, site) {
    const update = () => filterRecipes(p, site);
    for (const id of ['recipe-search', 'recipe-slot', 'recipe-ready']) el(id).oninput = update;
    update();
  }

  function filterRecipes(p, site) {
    const query = el('recipe-search').value.trim().toLowerCase();
    const category = el('recipe-slot').value;
    const allowed = !!site?.forge;
    text('forge-title', p.zone === 'rookfast' ? 'Senn’s forge' : 'Vey’s forge');
    text(
      'smith',
      allowed
        ? site.name + ' uses materials in your pack. Equip new items in Gear.'
        : 'Stand near Vey in Larkspire or Senn in Rookfast. Rooksteel recipes appear in Rookfast.'
    );
    const local = Object.keys(recipes).filter((key) => rules.recipeHere(p.zone, key));
    const ordered = local
      .filter((id) => {
        if (category && category !== (equipment[id]?.slot || 'supply')) return false;
        if (
          query &&
          ![label(id), info(id), ...Object.keys(recipes[id])].join(' ').toLowerCase().includes(query)
        )
          return false;
        if (!el('recipe-ready').checked) return true;
        return (
          (!equipment[id] || (!p.bag[id] && !p.storedGear?.includes(id))) &&
          Object.entries(recipes[id]).every(([key, amount]) => p.bag[key] >= amount)
        );
      })
      .sort((a, b) => {
        const rank = (id) =>
          !equipment[id]
            ? 0
            : equipment[id].model === jobs[p.job].weapon
              ? 1
              : rules.restriction(p.job, p.kit.outfit, id)
                ? 3
                : 2;
        return rank(a) - rank(b);
      });
    text(
      'recipe-count',
      ordered.length
        ? ordered.length + ' of ' + local.length + ' recipes'
        : 'No matches. Try a different search or filter.'
    );
    el('recipes').replaceChildren(
      ...ordered.map((key) => {
        const costs = Object.entries(recipes[key]);
        const enough = costs.every(([name, n]) => p.bag[name] >= n);
        const stored = p.storedGear?.includes(key);
        const own = equipment[key] && (stored || !!p.bag[key]);
        const restricted = equipment[key] && rules.restriction(p.job, p.kit.outfit, key);
        const button = choice(
          key,
          allowed && enough && !own,
          choose,
          node('strong', '', (stored ? 'In room · ' : own ? 'Owned · ' : 'Craft ') + label(key)),
          node('small', '', info(key)),
          node(
            'small',
            'cost',
            ...costs.map(([name, n]) =>
              node('span', p.bag[name] >= n ? 'positive' : '', name + ' ' + (p.bag[name] || 0) + '/' + n)
            )
          )
        );
        if (restricted)
          button.append(node('small', 'negative', restricted + (own ? '' : ' · Can craft for another outfit')));
        return button;
      })
    );
  }

  return { 'kit-page': gear, 'stats-page': stats, jobs: callings, craft };
}
