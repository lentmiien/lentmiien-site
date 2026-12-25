// The simulation and the field kit read the same catalog and use the same
// formulas. The server always works from its own character and inventory.
(function (root, factory) {
  if (typeof module === 'object') module.exports = factory;
  else root.BellwardTraining = factory;
})(globalThis, function (catalog) {
  'use strict';
  const { jobs, levels, equipment, slots, capacity, actionSets, shortcuts } = catalog;

  function progress(xp) {
    const level = levels.filter((start) => xp >= start).length;
    const start = levels[level - 1];
    return { level, earned: xp - start, needed: (levels[level] ?? start) - start };
  }

  function share(base, enemyLevel, highest, count) {
    const rate = [1, 0.65, 0.25][Math.max(0, highest - enemyLevel)] || 0;
    return count && rate ? Math.round((base * rate * (1 + 0.16 * (count - 1))) / count) : 0;
  }

  function tree(job, first) {
    return jobs[job].branches.map((path, i) => ({
      ...path,
      passiveAt: i === first ? 2 : 4,
      activeAt: i === first ? 3 : 5
    }));
  }

  function abilities(job, first) {
    return [
      { ...jobs[job].signature, at: 1 },
      ...tree(job, first).map(({ ability, activeAt }) => ({ ...ability, at: activeAt })),
      ...catalog.techniques
    ];
  }

  function freshSet(job, index) {
    const base = [
      ['skill', 'tonic', 'target', 'lock', 'assess', 'loot', 'map', 'journal', '', ''],
      ['skill', 'tonic', 'attack', 'lock', 'target', 'assess', '', '', '', 'loot'],
      ['map', 'journal', 'gear', 'stats', 'loot', 'use', 'tonic', 'skill', '', '']
    ];
    return base[index].map((key) => (key === 'skill' ? jobs[job].signature.id : key));
  }

  function training(job) {
    return {
      outfit: { weapon: 'Training' + jobs[job].weapon },
      first: 0,
      index: 0,
      sets: Array.from({ length: actionSets }, (_, i) => freshSet(job, i))
    };
  }

  function bindingAllowed(job, build, level, key) {
    return (
      key === '' ||
      Object.hasOwn(shortcuts, key) ||
      abilities(job, build.first).some((ability) => ability.id === key && ability.at <= level)
    );
  }

  function restriction(job, outfit, id) {
    const item = equipment[id];
    if (item.job && item.job !== job) return item.job + ' only';
    if (!jobs[job].categories.includes(item.category)) return job + ' cannot use ' + item.category.toLowerCase();
    if (item.slot === 'offhand') {
      const weapon = equipment[outfit.weapon];
      if (item.requires) return item.requires === weapon.model ? '' : 'Requires a ' + item.requires.toLowerCase();
      if (weapon.twoHands) return 'Requires a one-handed weapon';
    }
    return '';
  }

  // Changing weapon is a single action. An incompatible off hand is put
  // away, but the item stays in the pack and other jobs keep their outfits.
  function change(job, outfit, slot, item) {
    const next = { ...outfit };
    if (item) next[slot] = item;
    else if (slot === 'weapon') next.weapon = 'Training' + jobs[job].weapon;
    else delete next[slot];
    if (next.offhand && restriction(job, next, next.offhand)) delete next.offhand;
    return next;
  }

  function sum(items) {
    const total = {};
    for (const stats of items) {
      for (const [key, value] of Object.entries(stats)) total[key] = (total[key] || 0) + value;
    }
    return total;
  }

  function breakdown(job, level, { outfit, first }) {
    const calling = jobs[job];
    const base = {
      hp: calling.hp + 8 * (level - 1),
      power: calling.power + level - 1,
      defense: 0,
      range: calling.range,
      healing: 0,
      potency: 0,
      regen: 2
    };
    const gear = sum(
      Object.keys(slots)
        .filter((slot) => outfit[slot])
        .map((slot) => equipment[outfit[slot]].stats)
    );
    gear.range = (gear.range || 0) + equipment[outfit.weapon].reach - base.range;
    const traits = sum(
      tree(job, first)
        .filter((path) => path.passiveAt <= level)
        .map((path) => path.stats)
    );
    return { base, gear, traits, total: sum([base, gear, traits]) };
  }

  const count = (bag) => Object.values(bag).reduce((n, amount) => n + amount, 0);
  const packLimit = (p) =>
    capacity.pack + capacity.upgrade * (Number(p.thread === 'done') + Number(!!p.survey?.returned));
  const owns = (p, id) => equipment[id].issued || (equipment[id].quest ? !!p.pin : !!p.bag[id]);

  return {
    progress,
    share,
    tree,
    abilities,
    freshSet,
    training,
    bindingAllowed,
    restriction,
    change,
    breakdown,
    count,
    packLimit,
    owns
  };
});
