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

  function baseExp(enemyLevel, highest) {
    const gap = enemyLevel - highest;
    const base = gap >= 0 ? Math.min(500, 100 + 50 * gap) : 100 * 2 ** gap;
    return base < 10 ? 0 : base;
  }

  // Keep fractional EXP through the group calculation. Round once per share.
  function share(enemyLevel, highest, count) {
    if (!count) return 0;
    return Math.round((baseExp(enemyLevel, highest) * (100 + 20 * (count - 1))) / (100 * count));
  }

  function peaceful(foe, level) {
    return foe.sense === 'passive' || !baseExp(foe.level, level);
  }

  // Each eligible courier receives their own evidence once. Appraisal
  // previews the same rule the server checks again at defeat.
  function questDrop(p, foe) {
    const drop = foe.questDrop;
    if (!drop || p.zone !== drop.zone) return;
    if (drop.id === 'oil' && p.mere && !p.mere.oil) return drop;
    if (drop.id === 'float' && p.net === 'hunting') return drop;
  }

  function matchup(foe) {
    const wheel = catalog.elements;
    return {
      weak: Object.keys(wheel).find((element) => wheel[element] === foe.element),
      resists: wheel[foe.element]
    };
  }

  function modifier(element, foe) {
    if (!element || !foe?.affinity) return 0;
    const { weak, resists } = matchup(foe);
    return element === weak ? foe.affinity : element === resists ? -foe.affinity : 0;
  }

  function damage(amount, element, foe) {
    const percent = modifier(element, foe);
    return percent ? Math.max(1, Math.round((amount * (100 + percent)) / 100)) : amount;
  }

  // A field alias is visible to friends. Keep the number for unambiguous
  // references even when two couriers pick the same name.
  function characterName(value) {
    if (typeof value !== 'string' || value.length > 48) return '';
    const name = value.normalize('NFC');
    if (Array.from(name).length > 16 || /\p{Default_Ignorable_Code_Point}/u.test(name)) return '';
    return /^\p{L}[\p{L}\p{M}\p{Nd}]*(?:[ '’・-][\p{L}\p{Nd}][\p{L}\p{M}\p{Nd}]*)*$/u.test(name) ? name : '';
  }

  function tree(job, first) {
    return jobs[job].branches.map((path, i) => ({
      ...path,
      passiveAt: i === first ? 2 : 4,
      activeAt: i === first ? 3 : 5
    }));
  }

  function passives(job, first) {
    return [
      ...tree(job, first).map(({ trait, passiveAt, stats }) => ({ name: trait, at: passiveAt, stats })),
      ...jobs[job].mastery.filter((skill) => skill.stats)
    ];
  }

  function abilities(job, first) {
    return [
      { ...jobs[job].signature, at: 1 },
      ...tree(job, first).map(({ ability, activeAt }) => ({ ...ability, at: activeAt })),
      ...catalog.techniques,
      ...jobs[job].mastery.filter((skill) => skill.id)
    ];
  }

  function freshSet(job, index) {
    const base = [
      ['skill', 'tonic', 'target', 'lock', 'assess', 'loot', 'map', 'journal', 'ether', ''],
      ['skill', 'tonic', 'attack', 'lock', 'target', 'assess', '', '', 'ether', 'loot'],
      ['map', 'journal', 'gear', 'stats', 'loot', 'use', 'tonic', 'skill', 'ether', '']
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

  function baseStats(job, level) {
    const calling = jobs[job];
    return {
      hp: calling.hp + 8 * (level - 1),
      mp: calling.mp + 4 * (level - 1),
      power: calling.power + level - 1,
      defense: 0,
      range: calling.range,
      healing: 0,
      potency: 0,
      resistance: 0,
      regen: 2
    };
  }

  function breakdown(job, level, { outfit, first }) {
    const base = baseStats(job, level);
    const gear = sum(
      Object.keys(slots)
        .filter((slot) => outfit[slot])
        .map((slot) => equipment[outfit[slot]].stats)
    );
    gear.range = (gear.range || 0) + equipment[outfit.weapon].reach - base.range;
    const traits = sum(
      passives(job, first)
        .filter((skill) => skill.at <= level)
        .map((skill) => skill.stats)
    );
    return { base, gear, traits, total: sum([base, gear, traits]) };
  }

  const count = (bag) => Object.values(bag).reduce((n, amount) => n + amount, 0);
  const packLimit = (p) =>
    capacity.pack + capacity.upgrade * (Number(p.thread === 'done') + Number(!!p.survey?.returned));
  const owns = (p, id) => equipment[id].issued || (equipment[id].quest ? !!p.pin : !!p.bag[id]);

  return {
    progress,
    baseExp,
    share,
    peaceful,
    questDrop,
    matchup,
    modifier,
    damage,
    characterName,
    tree,
    passives,
    abilities,
    freshSet,
    training,
    bindingAllowed,
    recipeHere: (zone, key) => !equipment[key]?.forge || equipment[key].forge === zone,
    restriction,
    change,
    baseStats,
    breakdown,
    count,
    packLimit,
    owns
  };
});
