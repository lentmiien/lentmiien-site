import { el, node, text, choice, describe } from './menu.js';
import { actionsFor, glyph } from './actions.js';

const digit = (slot) => (slot + 1) % 10;

export function trainingMenu(catalog, rules, command, open) {
  let slot = 0;
  let confirmReset = false;
  let preferred;

  function enter(selected) {
    slot = typeof selected === 'number' ? selected : 0;
    preferred = typeof selected === 'string' ? selected : '';
    confirmReset = false;
  }

  function skills(p, site) {
    const passive = (at, name, stats) => {
      const learned = p.level >= at;
      return node(
        'div',
        'tree-node ' + (learned ? 'learned' : 'unlearned'),
        node('small', 'tier', 'Lv. ' + at + ' · Passive · ' + (learned ? 'Learned' : 'Locked')),
        node('strong', '', name),
        node('span', '', describe(stats))
      );
    };
    const { first } = p.kit;
    const paths = rules.tree(p.job, first);
    const mastered = paths.every((branch) => p.level >= branch.activeAt);
    const choices = actionsFor(catalog, rules, p);
    text('tree-heading', p.job + ' · Level ' + p.level);
    text('tree-hint', 'Passives take effect as you level up. Select a learned action to put it on your bar.');
    const instructor = !!site?.trainer;
    const art = (id) => {
      const a = choices[id];
      const button = choice(
        'art-' + id,
        !a.locked,
        () => open('actions-page', id),
        glyph(a.icon),
        node('small', 'tier', 'Lv. ' + a.at + ' · Active · ' + (a.locked ? 'Locked' : 'Learned')),
        node('strong', '', a.name),
        node('span', '', a.help)
      );
      button.className = 'tree-node';
      return button;
    };
    el('signature').replaceChildren(art('skill'));
    el('techniques').replaceChildren(...catalog.techniques.map(({ id }) => art(id)));
    text('mastery-heading', p.job + ' mastery');
    el('mastery').replaceChildren(
      ...catalog.jobs[p.job].mastery.map(({ at, name, stats, id }) =>
        stats ? passive(at, name, stats) : art(id)
      )
    );
    el('paths').replaceChildren(
      ...paths.map((branch, i) => {
        const firstPath = i === first;
        const path = node(
          'div',
          'path' + (firstPath ? ' chosen-path' : ''),
          node('h4', '', branch.name),
          passive(branch.passiveAt, branch.trait, branch.stats),
          art(branch.ability.id)
        );
        if (!mastered) {
          path.append(
            choice(
              'branch-' + i,
              !firstPath && instructor,
              () => command('branch', { first: i }),
              firstPath ? 'Training first' : 'Train first'
            )
          );
        }
        return path;
      })
    );
    text(
      'tree-rules',
      mastered
        ? 'Both paths mastered.'
        : (instructor
            ? site.name + ' can switch the first path for free.'
            : 'Visit Orrin or Captain Ren to change your first path.') +
            ' The first unlocks at levels 2 and 3, the second at 4 and 5. Switching clears shortcuts to skills that become locked.'
    );
  }

  function actions(p) {
    const { sets, index } = p.kit;
    const bar = sets[index];
    const choices = actionsFor(catalog, rules, p);
    const key = bar[slot];
    text('binding-title', p.job + ' · Quick actions');
    const rerender = (id) => {
      actions(p);
      el('actions-page')
        .querySelector('[data-choice="' + id + '"]')
        ?.focus({ preventScroll: true });
    };
    el('sets').replaceChildren(
      ...sets.map((_, i) => {
        const button = choice(
          'set-' + i,
          true,
          () => {
            confirmReset = false;
            command('selectSet', { set: i });
          },
          'Set ' + (i + 1)
        );
        button.setAttribute('aria-pressed', String(index === i));
        return button;
      })
    );
    el('binding-slots').replaceChildren(
      ...bar.map((id, i) => {
        const selection = choices[id];
        const button = choice(
          'key-' + i,
          true,
          (name) => {
            confirmReset = false;
            slot = i;
            rerender(name);
          },
          node('kbd', '', String(digit(i))),
          glyph(selection?.icon),
          node('small', '', selection?.name || 'Empty')
        );
        button.setAttribute('aria-pressed', String(slot === i));
        return button;
      })
    );
    const bind = (id) => {
      preferred = '';
      confirmReset = false;
      command('bind', { set: index, slot, key: id });
    };
    const selected = choices[preferred];
    text(
      'binding-hint',
      selected
        ? 'Choose a key above, then select ' + selected.name + ' below.'
        : 'Choose an action for key ' + digit(slot)
    );
    el('unbind').disabled = !key;
    el('unbind').onclick = () => bind('');
    const list = Object.entries(choices).map(([id, action]) => {
      const button = choice(
        'bind-' + id,
        !action.locked,
        () => bind(id),
        glyph(action.icon),
        node(
          'span',
          '',
          node('strong', '', action.name),
          ...(action.at
            ? [node('small', '', action.locked ? 'Unlocks at level ' + action.at : action.help)]
            : [])
        )
      );
      if (key === id) button.classList.add('selected');
      if (id === preferred) button.classList.add('preferred');
      return button;
    });
    el('binding-choices').replaceChildren(...list);
    text('reset-set', confirmReset ? 'Confirm reset of set ' + (index + 1) : 'Restore defaults');
    el('reset-set').onclick = () => {
      if (confirmReset) {
        confirmReset = false;
        command('resetSet', { set: index });
      } else confirmReset = true;
      actions(p);
    };
  }

  return { enter, 'skills-page': skills, 'actions-page': actions };
}
