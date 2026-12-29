// Only the catalog chooses effects. Clients request an action by its ID.
const common = ['Knives', 'Guides', 'Cloth', 'Footwear', 'Charms'];

function art(id, name, effect, seconds, rules) {
  return { id, name, effect, seconds, ...rules };
}
function branch(name, trait, stats, ability) {
  return { name, trait, stats, ability };
}
function trait(at, name, stats) {
  return { at, name, stats };
}
function calling(weapon, hp, mp, power, range, training, signature, left, right, mastery) {
  return {
    weapon,
    hp,
    mp,
    power,
    range,
    categories: [...common, ...training],
    signature,
    branches: [left, right],
    mastery
  };
}

const jobs = {
  Bulwark: calling(
    'Sabre',
    78,
    30,
    7,
    3,
    ['Sabres', 'Shields', 'Leather'],
    art('skill', 'Hold Fast', 'Draw the foe for 4s and block 6 damage per hit for 6s.', 9, {
      mp: 6,
      cue: 'guard',
      damage: 18,
      taunt: true,
      guard: 6,
      duration: 6
    }),
    branch(
      'Bastion',
      'Iron skin',
      { defense: 1, resistance: 10 },
      art('shelter', 'Shelter', 'Guard nearby allies against 4 damage per hit for 8s.', 22, {
        mp: 10,
        cue: 'guard',
        support: true,
        radius: 9,
        guard: 4,
        duration: 8
      })
    ),
    branch(
      'Vanguard',
      'Stalwart',
      { hp: 12 },
      art('bellRush', 'Bell Rush', 'Draw the foe for 4s and stop its movement for 3s.', 15, {
        mp: 7,
        element: 'Lightning',
        cue: 'strike',
        damage: 23,
        taunt: true,
        root: 3
      })
    ),
    [
      trait(8, 'Tempered hide', { defense: 1 }),
      trait(9, 'Watchman’s breath', { mp: 5 }),
      art(
        'citadel',
        'Citadel',
        'Draw the foe for 4s and guard allies within 7 m against 5 damage per hit for 5s.',
        26,
        {
          at: 10,
          mp: 13,
          cue: 'guard',
          element: 'Earth',
          damage: 29,
          taunt: true,
          guard: 5,
          duration: 5,
          radius: 7
        }
      )
    ]
  ),
  Cantor: calling(
    'Chime',
    54,
    42,
    6,
    7,
    ['Chimes', 'Focuses'],
    art('skill', 'Refrain', 'Heal allies within 9 m for 24 HP. Strike only an engaged foe.', 9, {
      mp: 10,
      cue: 'cast',
      damage: 18,
      heal: 24,
      radius: 9,
      refrain: true
    }),
    branch(
      'Chorus',
      'Clear voice',
      { healing: 6 },
      art('daybreak', 'Daybreak', 'Restore 38 HP to allies within 9 m.', 24, {
        mp: 14,
        cue: 'cast',
        support: true,
        heal: 38,
        radius: 9
      })
    ),
    branch(
      'Echo',
      'Long note',
      { range: 1 },
      art('undertone', 'Undertone', 'Hurt one foe and guard allies within 9 m for 5s.', 16, {
        mp: 8,
        element: 'Water',
        cue: 'cast',
        damage: 16,
        guard: 3,
        duration: 5,
        radius: 9
      })
    ),
    [
      trait(8, 'Perfect pitch', { healing: 3 }),
      trait(9, 'Deep lungs', { mp: 6 }),
      art('highChorus', 'High Chorus', 'Strike a foe and heal allies within 9 m for 28 HP.', 26, {
        at: 10,
        mp: 16,
        cue: 'cast',
        element: 'Water',
        damage: 28,
        heal: 28,
        radius: 9
      })
    ]
  ),
  Kestrel: calling(
    'Bow',
    56,
    32,
    8,
    10,
    ['Bows', 'Quivers', 'Leather'],
    art('skill', 'Pinion', 'Pin a foe in place for 4s.', 9, { mp: 6, cue: 'cast', damage: 22, root: 4 }),
    branch(
      'Horizon',
      'Far sight',
      { range: 1.5 },
      art('fellingShot', 'Felling Shot', 'A heavy blow that pins the foe for 2s.', 16, {
        mp: 8,
        element: 'Lightning',
        cue: 'strike',
        damage: 27,
        root: 2
      })
    ),
    branch(
      'Falcon',
      'Windreader',
      { power: 1 },
      art('tailwind', 'Tailwind', 'Double attack speed and add 2 attack for 5s without drawing a foe.', 19, {
        status: { id: 'attackUp', magnitude: 2, seconds: 5 },
        mp: 4,
        cue: 'cast',
        support: true,
        haste: true,
        duration: 5
      })
    ),
    [
      trait(8, 'Steady draw', { power: 1 }),
      trait(9, 'Hawkeye', { range: 0.5 }),
      art('galeArrow', 'Gale Arrow', 'Pin a foe for 3s and leave a 6s opening for Resonance.', 24, {
        at: 10,
        mp: 12,
        cue: 'strike',
        element: 'Wind',
        damage: 32,
        root: 3,
        chainSeconds: 6
      })
    ]
  ),
  Cinder: calling(
    'Wand',
    48,
    40,
    9,
    8,
    ['Wands', 'Focuses'],
    art('skill', 'Flashfire', 'Scorch other foes within 5 m for 14 damage.', 9, {
      mp: 8,
      element: 'Fire',
      cue: 'cast',
      damage: 18,
      splash: 14
    }),
    branch(
      'Kiln',
      'Firebrand',
      { potency: 3 },
      art('whiteCoal', 'White Coal', 'A hot, concentrated blast against one foe.', 15, {
        mp: 7,
        element: 'Fire',
        cue: 'cast',
        damage: 29
      })
    ),
    branch(
      'Ash',
      'Cinder heart',
      { hp: 10, resistance: 10 },
      art('coldAsh', 'Cold Ash', 'Stop a foe for 5s and drain up to 12 HP.', 18, {
        mp: 8,
        element: 'Ice',
        cue: 'cast',
        damage: 16,
        root: 5,
        drain: 12
      })
    ),
    [
      trait(8, 'Banked coals', { mp: 5 }),
      trait(9, 'White heat', { potency: 2 }),
      art('starfall', 'Starfall', 'Scorch other foes within 5 m for 16 damage.', 26, {
        at: 10,
        mp: 15,
        cue: 'cast',
        element: 'Fire',
        damage: 35,
        splash: 16
      })
    ]
  ),
  Dancer: calling(
    'Dirk',
    60,
    30,
    8,
    3,
    ['Sabres', 'Leather'],
    art('skill', 'Quickstep', 'Double your attack speed for 6s.', 9, {
      mp: 6,
      cue: 'strike',
      damage: 18,
      haste: true,
      duration: 6
    }),
    branch(
      'Measure',
      'Footwork',
      { power: 1 },
      art('crossStep', 'Cross Step', 'Cut and guard yourself against 5 damage per hit for 5s.', 14, {
        mp: 7,
        cue: 'cut',
        damage: 21,
        guard: 5,
        duration: 5
      })
    ),
    branch(
      'Reel',
      'Second wind',
      { regen: 2 },
      art('ringDance', 'Ring Dance', 'Double allies’ attack speed and add 2 attack within 7 m for 4s.', 24, {
        status: { id: 'attackUp', magnitude: 2, seconds: 4 },
        mp: 12,
        cue: 'cast',
        support: true,
        haste: true,
        radius: 7,
        duration: 4
      })
    ),
    [
      trait(8, 'Light feet', { defense: 1 }),
      trait(9, 'Keen edge', { power: 1 }),
      art('bladeReel', 'Blade Reel', 'Cut a foe and double attack speed for allies within 7 m for 5s.', 28, {
        at: 10,
        mp: 14,
        cue: 'cut',
        damage: 29,
        haste: true,
        duration: 5,
        radius: 7
      })
    ]
  ),
  Gleaner: calling(
    'Spear',
    65,
    34,
    7,
    4,
    ['Spears', 'Grips', 'Leather', 'Shields'],
    art('skill', 'Red Harvest', 'Drain up to 18 HP from a foe.', 9, {
      mp: 7,
      cue: 'cut',
      damage: 18,
      drain: 18
    }),
    branch(
      'Furrow',
      'Long haft',
      { range: 0.75 },
      art('thresh', 'Thresh', 'Strike hard and sweep nearby foes for 9 damage.', 16, {
        mp: 8,
        element: 'Earth',
        cue: 'cut',
        damage: 21,
        splash: 9
      })
    ),
    branch(
      'Seed',
      'Good soil',
      { healing: 4, resistance: 15 },
      art('greenRain', 'Green Rain', 'Hurt one foe and heal allies within 7 m for 15 HP.', 18, {
        mp: 10,
        element: 'Water',
        cue: 'cast',
        damage: 17,
        heal: 15,
        radius: 7
      })
    ),
    [
      trait(8, 'Field rest', { regen: 1 }),
      trait(9, 'Rich soil', { potency: 2 }),
      art('deepFurrow', 'Deep Furrow', 'Root a foe for 3s and drain up to 22 HP.', 24, {
        at: 10,
        mp: 12,
        cue: 'cut',
        element: 'Earth',
        damage: 30,
        root: 3,
        drain: 22
      })
    ]
  )
};

module.exports = jobs;
