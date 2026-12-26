const { randomUUID } = require('node:crypto');
const {
  jobs,
  recipes,
  zones,
  creatures,
  story,
  portraits,
  rewardRadius,
  medicines,
  equipment,
  capacity
} = require('./catalog');
const { createEnemy, updateEnemy, residents, TICK_MS } = require('./actors');
const overflow = require('./overflow');
const { LootBox } = require('./loot');
const { offer, trade } = require('./market');
const { restored, distance, stride, clearLine, interaction } = require('../../multiplayer/bellward/js/field');
const { isVote, arts, validInput } = require('./commands');
const {
  rules,
  build,
  level,
  stats,
  maxHp,
  gainExperience,
  award,
  craft,
  equip,
  transfer,
  selectPath,
  customize
} = require('./inventory');
const { alive, sameField, effects, cooldowns, engage, applyHit } = require('./combat');

const MAX_CHARACTERS = 64;
const DEFAULT_HOME = 'city';

function character(id) {
  const lane = (id - 1) % 8;
  return {
    id,
    job: 'Bulwark',
    xp: Object.fromEntries(Object.keys(jobs).map((job) => [job, 0])),
    zone: DEFAULT_HOME,
    home: DEFAULT_HOME,
    x: [0, -1.2, 1.2, -2.4, 0.6, -0.6, 1.8, -1.8][lane],
    z: lane < 4 ? 4.6 : 5.8,
    hp: jobs.Bulwark.hp,
    mp: jobs.Bulwark.mp,
    bag: { Tonic: 1 },
    marks: 0,
    training: {},
    storage: {},
    stage: 0,
    hares: 0,
    look: Object.keys(portraits)[lane % Object.keys(portraits).length],
    restyle: 0,
    message: 'Find Sela by the north road.',
    cooldowns: {},
    recast: 0,
    swing: 0,
    guards: {},
    haste: 0,
    loudUntil: 0,
    safeUntil: 0,
    last: -Infinity,
    harvest: {},
    target: null,
    results: []
  };
}

function arrive(p, zone, x, z, now) {
  Object.assign(p, { zone, x, z, target: null, loudUntil: 0, safeUntil: now + 2000 });
  return zones[zone].name;
}

function cross(p, site, now, offset) {
  if (!site.to) return site.notice;
  const side = Math.max(-site.halfWidth, Math.min(site.halfWidth, offset ?? lateral(site, p.x, p.z)));
  return arrive(p, site.to, site.arrivalX - site.nz * side, site.arrivalZ + site.nx * side, now);
}

function lateral(site, x, z) {
  return (z - site.z) * site.nx - (x - site.x) * site.nz;
}

function travel(p, input, seconds, now, enemies) {
  const zone = zones[p.zone];
  const length = Math.hypot(input.x, input.z);
  if (!length || !seconds) return false;
  const step = ((input.walk ? 1.65 : 6) * seconds) / Math.max(1, length);
  const dx = input.x * step,
    dz = input.z * step;
  for (const site of zone.sites) {
    if (!site.to) continue;
    const outward = dx * site.nx + dz * site.nz;
    const remaining = (site.x - p.x) * site.nx + (site.z - p.z) * site.nz;
    if (outward <= 0 || remaining < 0 || remaining > outward) continue;
    // Measure the intersection, even on a diagonal step near the shoulder.
    const t = remaining / outward;
    const offset = lateral(site, p.x + dx * t, p.z + dz * t);
    if (Math.abs(offset) > site.halfWidth) continue;
    p.message = cross(p, site, now, offset);
    return true;
  }
  const before = { x: p.x, z: p.z };
  stride(zone, p, dx, dz, p, enemies, creatures);
  if (!input.walk && distance(p, before) > 0.01) p.loudUntil = now + 375;
  else if (input.walk) p.loudUntil = 0;
  return false;
}

// Each settlement supplies one inn site. Keep only its field key so an
// updated settlement can move its door without stranding returning guests.
function inn(field) {
  return zones[field]?.sites?.find((site) => site.kind === 'inn');
}

function enterRoom(p) {
  Object.assign(p, { zone: 'room', x: 0, z: 0.95, target: null, loudUntil: 0 });
}

function lodge(p, site) {
  if (site?.kind === 'inn') {
    p.home = p.zone;
    enterRoom(p);
    return 'Your room · You’ll return here in ' + zones[p.home].name + ' after defeat.';
  }
  if (p.zone !== 'room') return 'Visit a town or village inn to enter your room.';
  const { x, z } = inn(p.home);
  Object.assign(p, { zone: p.home, x, z });
  return zones[p.zone].name;
}

const vanes = Object.values(zones).flatMap((zone) => zone.sites.filter((s) => s.kind === 'vane'));

function receipt(item, destination) {
  if (destination === 'extra') return '+1 ' + item + ' in room extra space · 24h';
  return '+1 ' + item + (destination === 'room' ? ' sent to room' : '');
}

function pay(p, amount) {
  p.marks += amount;
  return ' · +' + amount + ' marks';
}

function survey(p, site, now) {
  if (site.kind === 'vane' && !p.survey)
    return site.name + ' · A tower seal on the brass. Ask Toll in Larkspire how to read it.';
  const record = (p.survey ??= { heard: [], returned: false });
  if (site.kind === 'vane') {
    if (!record.heard.includes(site.id)) record.heard.push(site.id);
    const count = record.heard.length;
    const hint = count === vanes.length ? (record.returned ? '' : ' · Return to Toll') : ' · Check your journal';
    return site.name + ' · ' + count + '/' + vanes.length + ' — ' + site.line + hint;
  }
  if (record.returned && p.stair === 'done' && p.mere?.done)
    return 'Toll — Air rising through stone, water running uphill… I’d give a month’s pay to see what’s under those seven arches.';
  if (record.returned) return 'Toll — It was early, then. I’ll keep a watch on the water.';
  if (record.heard.length === vanes.length) {
    record.returned = true;
    const reward = receipt('hide', award(p, 'hide', now));
    return (
      'Toll — An echo before the strike! Take my old dispatch case. Vey can use the leather. · ' +
      reward +
      ' · +' +
      capacity.upgrade +
      ' pack space' +
      pay(p, 32)
    );
  }
  return 'Toll — ' + site.line + ' Sound three brass vanes in the Downs and Stillwood. Check your map.';
}

// The lift and lamp oil are personal evidence. Neither consumes a contested lot.
function frontier(p, site, now, fighting) {
  switch (site.id) {
    case 'net':
      if (!p.net) return 'A red cord with a missing float. Ask Jori at the drying racks.';
      if (p.net === 'hunting') return 'Find the float by helping defeat a Sedge crab in Rushbank.';
      if (p.net === 'found') p.net = 'raised';
      return p.net === 'done' ? 'The drawnet holds.' : 'The float tugs north against the current. Tell Jori.';
    case 'rope':
      if (!p.signal) return 'A courier’s brass seal on the rope. Find Nessa on the south road.';
      if (p.signal === 'waiting') p.signal = 'rung';
      return p.signal === 'rung'
        ? 'The echo comes first. Then the clapper strikes. Carry the signal to Guard Aven in Crownmead.'
        : 'The answering note still hangs in the air.';
    case 'rigger':
      if (p.stair === 'done') return 'Iven — Heard it too? Something under the pans is drawing breath.';
      if (p.stair === 'secured')
        return 'Iven — Try the cradle in the northwest. Take the long way round the kites.';
      p.stair = 'started';
      return (
        'Iven — ' +
        site.line +
        ' Pin the counterweight by Fen in the south, then try the northwest lift. Mind the kites.'
      );
    case 'weight':
      if (!p.stair) return 'The pin is loose. Ask Iven near the east bridge before you touch it.';
      if (p.stair === 'done') return 'The line holds. The cradle runs back to Linnet Downs.';
      p.stair = 'secured';
      return 'The pin holds. Air rushes up through the salt, against the wind. Try the cradle lift in the northwest.';
    case 'landing':
      return p.stair === 'done'
        ? 'Only the empty cradle rides uphill. Take the bridge to Salt Stair.'
        : 'The hauling line hangs slack. Cross the bridge and ask Iven at Salt Stair.';
    case 'lift': {
      if (!p.stair) return 'The line hangs slack. Find Iven by the east bridge.';
      if (p.stair === 'started') return 'Pin the counterweight by Fen to the south first.';
      if (fighting) return 'Leave combat before boarding the cradle.';
      if (p.stair === 'secured') {
        p.stair = 'done';
        return 'The lift catches on a breath from below. Use it again to ride down to Linnet Downs.' + pay(p, 40);
      }
      const landing = zones.downs.sites.find((s) => s.id === 'landing');
      return arrive(p, 'downs', landing.x, landing.z, now) + ' · The cradle settles by the Salt vane.';
    }
    case 'keeper':
      if (!p.mere) p.mere = { oil: false, east: false, north: false, done: false };
      if (p.mere.done) return 'Una — Rill was right. The river moved. I’ll send word to the ferrymen.';
      if (!p.mere.oil)
        return (
          'Una — ' +
          site.line +
          ' Help defeat a Wax eel for oil. Light the east and north lamps. Walk quietly past eels.'
        );
      if (p.mere.east && p.mere.north) {
        p.mere.done = true;
        return 'Una — Both reflections point inland? The old aqueduct is drawing the river uphill.' + pay(p, 56);
      }
      return 'Una — You have oil for both lamps. Check the east bank and the far north point.';
    case 'north':
    case 'east':
      if (!p.mere) return 'The wick is dry. Speak with Una by the south road.';
      if (!p.mere.oil) return 'Help defeat a Wax eel in Glassmere for lamp oil. Stay within 12 m.';
      p.mere[site.id] = true;
      return (
        (site.id === 'east'
          ? 'East light · The flame bends inland.'
          : 'North light · The reflection runs upstream.') +
        (p.mere.east && p.mere.north && !p.mere.done ? ' Return to Una.' : '')
      );
  }
}

// A return visit settles the errand. Only another conversation can start
// the next one. Neither past kills nor reeds bought at the market count.
function errand(p, site) {
  const errands = (p.errands ??= {});
  if (site.name === 'Miri') {
    if (errands.reeds === undefined) {
      errands.reeds = 0;
      return (
        'Miri — ' + site.line + ' Gather two fresh reeds in Linnet Downs for my next letter. I can pay four marks.'
      );
    }
    if (errands.reeds < 2) return 'Miri — Cut two reeds in the Downs. Try the pond just past the gate.';
    if (!(p.bag.reed >= 2)) return 'Miri — Bring two reeds in your pack so I can press the paper.';
    p.bag.reed -= 2;
    delete errands.reeds;
    return (
      'Miri — The paper dries clear as glass. She’ll see our rooftops when she holds it up to the sun.' + pay(p, 4)
    );
  }
  if (!errands.moth) {
    errands.moth = 'hunting';
    return 'Anet — ' + site.line + ' Help bring down one Hush moth in Stillwood for three marks.';
  }
  if (errands.moth === 'hunting') return 'Anet — Listen for the wings by the brook to the northwest.';
  delete errands.moth;
  return 'Anet — The trail is quiet again. I can hear the little birds coming back.' + pay(p, 3);
}

function talk(p, site, now) {
  if (site.name === 'Jori') {
    if (p.net === 'done') return 'Jori — I’ve tied it fast this time. Keep an eye on those arches.';
    if (p.net === 'raised') {
      p.net = 'done';
      return (
        'Jori — That current could pull a boat clear up the hill. Take my last flask. · ' +
        receipt('Ether', award(p, 'Ether', now)) +
        pay(p, 42)
      );
    }
    if (p.net === 'found') return 'Jori — That’s my float. Fasten it to the drawnet on the east bank.';
    p.net = 'hunting';
    return 'Jori — ' + site.line + ' Help defeat a Sedge crab here, then set the east drawnet.';
  }
  if (site.name === 'Nessa') {
    if (p.signal === 'done') return 'Nessa — Aven heard us! I’ll keep the bell muffled until the water falls.';
    if (p.signal === 'rung') return 'Nessa — Tell Guard Aven at the north end of Crownmead. Hurry.';
    p.signal = 'waiting';
    return 'Nessa — ' + site.line + ' Ring the watch bell east of the road. Tell Aven what you hear.';
  }
  if (site.name === 'Guard Aven' && p.signal === 'rung') {
    p.signal = 'done';
    return 'Guard Aven — We heard it yesterday. That was you? ' + site.line + pay(p, 36);
  }
  if (site.name === 'Hal') {
    if (p.flock === 'done') return 'Hal — All eight home safe. No more bells in the rocks.';
    if (p.flock === 'return') {
      p.flock = 'done';
      return (
        'Hal — A bell under that curl of horn! No wonder the flock followed him. · ' +
        receipt('fleece', award(p, 'fleece', now)) +
        pay(p, 72)
      );
    }
    p.flock = 'hunting';
    return 'Hal — ' + site.line + ' Bring friends for Old Bellwether on the west ledge. Back away when he rears.';
  }
  if (site.name === 'Miri' || site.name === 'Anet') return errand(p, site);
  if (site.name === 'Toll') return survey(p, site, now);
  if (site.name === 'Pell') {
    if (!p.thread) {
      p.thread = 'active';
      return 'Pell — A wing tore my kite. Bring me one strand of silk from a Hush moth on Oakfold Rise or in Stillwood.';
    }
    if (p.thread === 'active' && p.bag.silk) {
      p.thread = 'done';
      p.bag.silk--;
      award(p, 'Tonic', now);
      award(p, 'Tonic', now);
      return (
        'Pell — See that red tail above the trees? You did that. Take two tonics. · +' +
        capacity.upgrade +
        ' pack space' +
        pay(p, 24)
      );
    }
  }
  if (site.name === 'Sela') {
    const line = story[p.stage][1];
    const payment = { 0: 12, 2: 24, 4: 60 }[p.stage];
    if (p.stage === 4) p.pin = true;
    if (payment) p.stage++;
    return 'Sela — ' + line + (payment ? pay(p, payment) : '');
  }
  return site.name + ' — ' + site.line;
}

class World {
  constructor({ draw } = {}) {
    this.characters = new Map();
    this.party = [];
    this.needsSave = false;
    this.loot = new LootBox(draw);
    this.events = [];
    this.sequence = 0;
    this.foes = {};
    this.people = {};
    this.sites = {};
    for (const [field, zone] of Object.entries(zones)) {
      this.foes[field] = zone.spawns.map((_, i) => createEnemy(field, i));
      this.people[field] = zone.sites
        .filter((s) => s.kind === 'npc')
        .map((s) => ({ ...s, home: s, next: 1, angle: 0, wait: 0 }));
      this.sites[field] = [...this.people[field], ...zone.sites.filter((s) => s.kind !== 'npc')];
    }
  }

  event(zone, source, action, now, target, amount, { skill, primary, element } = {}) {
    this.events.push({
      seq: ++this.sequence,
      zone,
      source,
      action,
      at: now,
      target,
      amount,
      skill,
      primary,
      element
    });
    if (this.events.length > 48) this.events.shift();
  }

  inCombat(p) {
    return p.target !== null || this.foes[p.zone].some((enemy) => alive(enemy) && enemy.focus === p.id);
  }

  active(now) {
    return [...this.characters.values()].filter((a) => now - a.last < 8000);
  }

  use(p, input, now) {
    const { action } = input;
    if (action === 'rename') {
      if (p.zone !== 'room') return 'Visit your room at an inn to change your name.';
      p.alias = rules.characterName(input.name);
      return 'Courier #' + p.id + ' · ' + p.alias;
    }
    if (action === 'equip') {
      if (this.inCombat(p)) return 'Leave combat to change equipment.';
      return equip(p, input);
    }
    if (['store', 'withdraw', 'discard', 'recoverPack', 'recoverRoom'].includes(action)) return transfer(p, input);
    if (['bind', 'selectSet', 'resetSet'].includes(action)) return customize(p, input);
    if (action === 'leave') return lodge(p);
    if (Object.hasOwn(portraits, action)) {
      if (p.zone !== 'city') return 'Return to Larkspire to change appearance.';
      if (p.restyle > now) return 'Give the tailor a moment.';
      p.look = action;
      p.restyle = now + 1000;
      return 'Appearance · ' + portraits[action];
    }
    if (Object.hasOwn(medicines, action)) {
      const { item, stat, amount } = medicines[action];
      const current = stats(p);
      if (!p.bag[item]) return 'No ' + item + ' in your pack. Visit Nim or Vey in Larkspire.';
      if (p[stat] >= current[stat]) return stat.toUpperCase() + ' already full.';
      const gain = Math.min(current[stat] - p[stat], amount + (stat === 'hp' ? current.healing : 0));
      p.bag[item]--;
      p[stat] += gain;
      this.event(p.zone, p.id, 'drink', now, p.id, gain, { skill: action });
      return item + ' · restored ' + gain + ' ' + stat.toUpperCase();
    }
    const site = interaction(p, this.sites[p.zone]);
    if (action === 'buy' || action === 'sell') return trade(p, site, input);
    if (!site) return 'Move within 3m of a person, resource or trail.';
    if (action === 'branch') {
      if (site.name !== 'Orrin') return 'Visit Orrin in Larkspire to change your training path.';
      return selectPath(p, input);
    }
    if (Object.hasOwn(jobs, action)) {
      if (site.name !== 'Orrin') return 'Visit Orrin in Larkspire to change jobs.';
      p.job = action;
      this.event(p.zone, p.id, 'talk', now, site.name);
      p.guards = {};
      p.haste = 0;
      p.hp = maxHp(p);
      p.mp = Math.min(p.mp, stats(p).mp);
      return action + ' · ' + jobs[action].signature.name;
    }
    if (Object.hasOwn(recipes, action)) {
      if (site.name !== 'Vey') return 'Visit Vey in Larkspire to craft.';
      const prior = p.bag[action];
      const result = craft(p, action);
      if (p.bag[action] !== prior) this.event(p.zone, p.id, 'craft', now, site.name);
      return result;
    }
    if (site.kind === 'inn' || site.kind === 'exit') return lodge(p, site);
    if (site.kind === 'chest') return 'Storage chest · Move items between your pack and room.';
    if (site.kind === 'trail') return cross(p, site, now);
    if (site.kind === 'vane') {
      if (now >= (p.nextVane || 0)) {
        p.nextVane = now + 1800;
        this.event(p.zone, p.id, 'listen', now, site.id);
      }
      return survey(p, site, now);
    }
    if (site.kind === 'node') {
      const key = p.zone + '/' + site.id;
      if (p.harvest[key] > now) return 'Regrowing · wait a moment.';
      p.harvest[key] = now + 12000;
      this.event(p.zone, p.id, 'gather', now, site.id);
      if (p.zone === 'downs' && site.name === 'reed' && p.errands?.reeds < 2) p.errands.reeds++;
      return receipt(site.name, award(p, site.name, now));
    }
    if (site.kind === 'mechanism') {
      const wasRestored = restored(p, site.id);
      const message = frontier(p, site, now, this.inCombat(p));
      if (!wasRestored && restored(p, site.id)) this.event(p.zone, p.id, 'operate', now, site.id);
      return message;
    }
    this.event(p.zone, p.id, 'talk', now, site.name);
    if (site.id === 'rigger' || site.id === 'keeper') return frontier(p, site, now);
    return talk(p, site, now);
  }

  hit(p, enemy, damage, now, action, art, primary) {
    if (!alive(enemy) || enemy.phase === 'toll') return;
    const spec = creatures[enemy.name];
    const result = applyHit(enemy, damage);
    this.event(p.zone, p.id, action, now, enemy.key, result.damage, {
      skill: art?.id,
      element: art?.element,
      primary
    });
    if (enemy.hp > 0) {
      // The two notes belong to the encounter. Reaching a threshold freezes
      // the boss even if a second friend is ready to strike in this same tick.
      if (result.pulse) {
        enemy.phase = 'toll';
        enemy.tollEnd = now + spec.pulse.duration;
        enemy.chain = null;
        enemy.root = 0;
        this.event(p.zone, enemy.key, 'brace', now);
      }
      return;
    }
    this.needsSave = true;
    enemy.respawn = now + spec.respawnSeconds * 1000;
    const group = this.party.filter((a) => sameField(a, p) && distance(a, enemy) <= rewardRadius);
    for (const ally of this.party) if (ally.zone === p.zone && ally.target === enemy.id) ally.target = null;
    if (!group.length) return;
    const highest = Math.max(...group.map(level));
    const xp = rules.share(spec.level, highest, group.length);
    const drops = spec.loot.map((item) => receipt(item, this.loot.add(item, enemy.name, group, now)));
    const reward = group.length === 1 ? drops.join(' · ') : spec.loot.join(', ') + ' in loot box';
    for (const ally of group) {
      const prior = level(ally);
      const gained = gainExperience(ally, xp);
      // Loot and EXP follow the fight. Sela's evidence is tied to the
      // particular fields in her request, even if a species occurs elsewhere.
      if (ally.stage === 1 && ally.zone === 'downs' && enemy.name === 'Tuft hare') {
        ally.hares++;
        if (ally.hares === 2) ally.stage = 2;
      }
      if (ally.stage === 3 && ally.zone === 'wood' && enemy.name === 'Hollow Hart') ally.stage = 4;
      if (ally.errands?.moth === 'hunting' && ally.zone === 'wood' && enemy.name === 'Hush moth')
        ally.errands.moth = 'return';
      let note = '';
      if (ally.net === 'hunting' && ally.zone === 'rush' && enemy.name === 'Sedge crab') {
        ally.net = 'found';
        note = ' · Float found for Jori';
      }
      if (ally.flock === 'hunting' && ally.zone === 'scar' && enemy.name === 'Old Bellwether') {
        ally.flock = 'return';
        note = ' · Return to Hal in Crownmead';
      }
      const oil = ally.mere && !ally.mere.oil && ally.zone === 'mere' && enemy.name === 'Wax eel';
      if (oil) ally.mere.oil = true;
      const upgrade = level(ally) > prior ? ' · ' + ally.job + ' Lv. ' + level(ally) + ' · Check Skills' : '';
      ally.message =
        enemy.name +
        ' · +' +
        gained +
        ' EXP · ' +
        reward +
        upgrade +
        note +
        (oil ? ' · Lamp oil secured for Una' : '');
    }
  }

  engage(p, input, now) {
    engage(this, p, input, now);
  }

  strike(field, e, p, now, wave = false) {
    const spec = creatures[e.name];
    const damage = Math.max(1, (wave ? spec.pulse.power : spec.power) - effects(p, now).guard - stats(p).defense);
    this.event(field, e.key, wave ? 'wave' : 'attack', now, p.id, damage);
    p.hp -= damage;
    if (p.hp <= 0) {
      this.needsSave = true;
      enterRoom(p);
      Object.assign(p, {
        hp: maxHp(p),
        mp: stats(p).mp,
        guards: {},
        haste: 0,
        message: 'Defeated · Back in your room in ' + zones[p.home].name + '. No EXP lost.'
      });
    }
  }

  tick(now) {
    for (const p of this.party) {
      const enemy = this.foes[p.zone][p.target];
      const attacking = alive(enemy) && stats(p);
      if (!attacking || distance(p, enemy) > attacking.range || !clearLine(zones[p.zone], p, enemy))
        p.target = null;
      else if (enemy.phase !== 'toll' && now >= p.swing) {
        p.swing = now + (p.haste > now ? 750 : 1500);
        this.hit(p, enemy, attacking.power, now, 'attack');
      }
      if (now >= (p.regen || 0) && !this.inCombat(p)) {
        // A killing swing may just have raised the job level and HP cap.
        const current = stats(p);
        p.regen = now + 2000;
        const resting = p.zone === 'city' || p.zone === 'room';
        p.hp = Math.min(current.hp, p.hp + (resting ? 12 : current.regen));
        p.mp = Math.min(current.mp, p.mp + (resting ? 8 : 2));
      }
    }
    for (const [field, enemies] of Object.entries(this.foes)) {
      const local = this.party.filter((a) => a.zone === field);
      const zone = zones[field];
      if (local.length) residents(zone, this.people[field], local, now);
      for (const e of enemies) {
        if (e.hp <= 0) {
          if (e.respawn <= now) enemies[e.id] = createEnemy(field, e.id, e.life + 1, now);
          continue;
        }
        if (!local.length && e.phase === 'roam') continue;
        const charging = e.phase === 'toll';
        updateEnemy(
          zone,
          e,
          local.filter((p) => p.zone === field),
          now,
          (p, wave) => this.strike(field, e, p, now, wave)
        );
        if (charging && e.phase === 'pursue') this.event(field, e.key, 'toll', now);
      }
    }
  }

  snapshot(p, now) {
    const party = this.party.map((a) => {
      const { id, job, zone, hp, x, z } = a;
      const member = { id, job, zone, hp, level: level(a) };
      if (a.alias) member.alias = a.alias;
      if (sameField(a, p)) {
        const current = stats(a);
        Object.assign(member, { x, z, mp: a.mp, maxHp: current.hp, maxMp: current.mp });
      }
      return member;
    });
    const looks = this.party
      .filter((a) => sameField(a, p))
      .map((a) => {
        const { outfit } = build(a);
        const weapon = equipment[outfit.weapon];
        return {
          id: a.id,
          look: a.look,
          body: outfit.body,
          feet: outfit.feet,
          charm: outfit.charm,
          offhand: outfit.offhand,
          weapon: weapon.model,
          tempered: !!weapon.tempered,
          target: a.target
        };
      });
    const enemies = this.foes[p.zone]
      .filter((e) => e.hp > 0)
      .map(({ id, key, name, x, z, hp, phase, angle, focus, watch, tollEnd, chain }) => {
        const enemy = { id, key, name, x, z, hp, phase, angle, focus, watch };
        if (chain?.until > now && chain.id !== p.id) enemy.opening = Math.ceil((chain.until - now) / 1000);
        if (phase === 'toll') {
          const { radius, duration } = creatures[name].pulse;
          enemy.pulse = { radius, duration, ms: Math.max(0, tollEnd - now) };
        }
        return enemy;
      });
    const people = this.people[p.zone].map(({ name, x, z, angle }) => ({ name, x, z, angle }));
    const events = this.events.filter(
      (e) => e.at > now - 1250 && e.zone === p.zone && (!zones[p.zone].private || e.source === p.id)
    );
    const { id, job, look, xp, zone, x, z, hp, bag, pin, stage, hares, thread, message, target } = p;
    // The owner's recipe book can flag a unique piece without opening the
    // chest or downloading storage quantities in every field.
    const storedGear = Object.keys(p.storage).filter((key) => p.storage[key] && equipment[key]);
    const current = stats(p);
    const me = {
      id,
      alias: p.alias,
      home: p.home,
      job,
      look,
      xp,
      zone,
      x,
      z,
      hp,
      mp: p.mp,
      bag,
      marks: p.marks,
      trade: offer(p, interaction(p, this.sites[zone])),
      kit: build(p),
      storedGear: storedGear.length ? storedGear : undefined,
      storage: p.zone === 'room' ? p.storage : undefined,
      extra: overflow.summary(p, now),
      expired: p.expired,
      pin,
      stage,
      hares,
      thread,
      message,
      target,
      survey: p.survey,
      stair: p.stair,
      mere: p.mere,
      net: p.net,
      signal: p.signal,
      flock: p.flock,
      errands: p.errands,
      level: level(p),
      maxHp: current.hp,
      maxMp: current.mp,
      reach: current.range,
      fighting: this.inCombat(p),
      effects: effects(p, now),
      cooldowns: cooldowns(p, now)
    };
    return { me, party, looks, enemies, people, events, loot: this.loot.snapshot(p, now) };
  }

  restart(p) {
    for (const [key, entry] of this.loot.open) {
      entry.members.delete(p);
      if (!entry.members.size) this.loot.open.delete(key);
    }
    for (const enemies of Object.values(this.foes)) {
      for (const enemy of enemies) {
        if (enemy.focus === p.id) enemy.focus = null;
        if (enemy.watch === p.id) enemy.watch = null;
        if (enemy.chain?.id === p.id) enemy.chain = null;
      }
    }
    // Keep the same account binding and seat, including the original timeout.
    const fresh = character(p.id);
    fresh.last = p.last;
    fresh.attempt = p.attempt;
    for (const key of Object.keys(p)) delete p[key];
    Object.assign(p, fresh, { visit: randomUUID(), restarted: true });
    this.events = this.events.filter((e) => e.source !== p.id && e.target !== p.id);
  }

  settle(now) {
    const pending = this.loot.open.size;
    this.loot.settle(now);
    if (pending !== this.loot.open.size) this.needsSave = true;
    // Late awards use the original lot deadline even for offline owners.
    for (const member of this.characters.values()) overflow.expire(member, now);
  }

  play(owner, input, now = Date.now()) {
    if (!validInput(input)) return { status: 400 };
    let p = this.characters.get(owner);
    if (!p && isVote(input.action)) return { status: 404 };
    if (p && now - p.attempt < 100) return { status: 429 };
    this.settle(now);
    this.party = this.active(now);
    const joining = !this.party.includes(p);
    if (joining && this.party.length >= 8) return { status: 409 };
    if (!p) {
      if (this.characters.size >= MAX_CHARACTERS) return { status: 409 };
      p = character(this.characters.size + 1);
      this.characters.set(owner, p);
      this.needsSave = true;
    }
    // Rejected choices still count towards pacing but never move a character
    // or bring them back online. Only the server's original group may decide.
    p.attempt = now;
    if (isVote(input.action) && !this.loot.choose(p, input.drop, input.action, now)) return { status: 404 };
    // One writer and a bounded catch-up when a suspended tab wakes up.
    const priorZone = p.zone;
    this.clock = Math.max(this.clock ?? now, now - 1000);
    while (this.clock + TICK_MS <= now) {
      this.clock += TICK_MS;
      this.tick(this.clock);
    }
    // An intent sent before a lethal tick must not move or use the room door.
    if (p.zone !== priorZone) {
      p.last = now;
      return { status: 200, state: this.snapshot(p, now) };
    }
    if (joining) {
      p.visit = randomUUID();
      p.target = null;
      p.safeUntil = now + 2000;
      this.party.push(p);
    }
    // The next request may already have been in flight when the desk
    // restarted this courier. Synchronize before accepting new actions.
    if (p.restarted) {
      delete p.restarted;
      if (!joining) {
        p.last = now;
        const state = this.snapshot(p, now);
        state.me.restarted = true;
        return { status: 200, state };
      }
    }
    const crossed = travel(p, input, joining ? 0 : Math.min(0.25, (now - p.last) / 1000), now, this.foes[p.zone]);
    p.last = now;
    if (crossed || input.action) this.needsSave = true;
    if (!crossed && input.action && !isVote(input.action)) {
      if (input.action === 'attack' || arts.has(input.action)) this.engage(p, input, now);
      else p.message = this.use(p, input, now);
    }
    return { status: 200, state: this.snapshot(p, now) };
  }
}
module.exports = { World, character, inn, enterRoom, DEFAULT_HOME, MAX_CHARACTERS };
