(function (root, factory) {
  if (typeof module === 'object') module.exports = factory(require('./data.js'));
  else root.EWHomestead = factory(root.EWData);
})(typeof window !== 'undefined' ? window : globalThis, function (D) {
  'use strict';

  const houseBonus = 60, hour = 3600000, capacity = 24, maxBeds = 4, minWater = 4;
  const residents = {
    builder: { name: 'Kit the builder', level: 1, icon: 'bench', help: 'Find new ways to raise comfort.' },
    gardener: { name: 'Tansy the gardener', level: 2, icon: 'farmland',
      help: 'One crop per hour per Garden bed, up to four beds.', pool: Object.keys(D.provisions.crops) },
    gatherer: { name: 'Flint the gatherer', level: 3, icon: 'axe',
      help: 'Two building supplies per hour.', pool: ['log', 'stone', 'fiber', 'resin', 'sand'] },
    fisher: { name: 'Cove the fisher', level: 4, icon: 'rod',
      help: 'One fish per hour with four open water squares.', pool: ['fish', 'lagoonDarter', 'bluewaterBonito'] },
    cook: { name: 'Nell the cook', level: 5, icon: 'galley', help: 'A daily request for the galley.',
      orders: [
        { title: 'Breakfast on the pier', cost: { grain: 3, berry: 4 }, reward: { maizeCakes: 2 } },
        { title: 'A pot for the night watch', cost: { carrot: 3, fish: 1 }, reward: { harvestPot: 2 } },
        { title: 'Picnic at low tide', cost: { bread: 2, berry: 3 }, reward: { stuffedSquash: 2, mintTea: 1 } }
      ] },
    shipwright: { name: 'Orin the shipwright', level: 7, icon: 'cutter', help: 'A daily order for the shipyard.',
      orders: [
        { title: 'Patch the mainsail', cost: { cloth: 3, rope: 2 }, reward: { pearl: 4 } },
        { title: 'Caulk the hull', cost: { plank: 8, resin: 4 }, reward: { copper: 4, coal: 4 } },
        { title: 'Rig a spare mast', cost: { log: 6, rope: 3 }, reward: { crystal: 3 } }
      ] },
    prospector: { name: 'Mica the prospector', level: 34, icon: 'foxFire',
      help: 'One rare find every four hours. Look for the glowing miner’s helmet.',
      pool: ['fireRuby', 'starQuartz', 'stormBrass', 'irisOpal', 'foxFire', 'cinnabar', 'galeBronze', 'irisGlass'] }
  };
  const workers = Object.keys(residents).filter(id => residents[id].pool);
  const traders = Object.keys(residents).filter(id => residents[id].orders);
  function order(id, day) {
    const choices = residents[id].orders;
    return choices[day % choices.length];
  }
  function fresh() {
    return { since: null, credit: Object.fromEntries(workers.map(id => [id, 0])),
      orders: {}, catches: {}, stones: {}, concert: -1 };
  }

  // First copies always add their quality. Use the scorer’s actual in-range
  // set, including designs placed before the pennant or outside this session.
  function advice(rating, inventory) {
    const designs = D.blocks.filter(b => b.category && b.quality > 0 && !rating.designs.includes(b.id) &&
      (inventory[b.key] || D.recipes.some(r => r.out === b.key))).map(b => b.key);
    designs.sort((a, b) => Number(!!inventory[b]) - Number(!!inventory[a]));
    const building = [];
    if (!rating.house) building.push('Finish a roofed room with a 3 × 3 floor and a framed door for +' + houseBonus + '. See Camp for the plan.');
    const blocks = n => n + (n === 1 ? ' plank block' : ' plank blocks');
    if (rating.nextBuild) building.push('Add ' + blocks(rating.nextBuild) + ' for +1.');
    if (rating.nextHigh) building.push('Place ' + blocks(rating.nextHigh) + ' at least three levels above the landing for +1.');
    return { designs, building };
  }

  const weighmaster = 'Maris the weighmaster';
  const recordReward = { pearl: 3, crystal: 1 };
  const notes = ['C', 'E', 'G', 'A'], melodyLength = 5, concertReward = { pearl: 2, honeyTea: 1 };
  return { houseBonus, residents, workers, traders, order, fresh, advice, hour, capacity, maxBeds, minWater,
    notes, melodyLength, concertReward, weighmaster, recordReward };
});
