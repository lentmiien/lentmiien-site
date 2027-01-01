// Player orders. The council chooses ordinary legal actions. Only the
// existing engine spends movement, awards discoveries or completes builds.
(function (Civ) {
  const styles = {
    balanced: ['Balanced', 'Mix food, production, science and defense.'],
    growth: ['Expansion', 'Grow cities and keep a settler ready for new sites.'],
    knowledge: ['Discovery', 'Prioritize science and research buildings.'],
    trade: ['Prosperity', 'Develop trade, income and industry.'],
    defense: ['Defense', 'Strengthen garrisons and unlock better troops.'],
    manual: ['Manual', 'Wait for your orders after each project.'],
  };
  const notes = {
    balanced: ['Balance basic advances in science, food and defense.', 'Build up cities and maintain one soldier per city across the empire.'],
    growth: ['Unlock food bonuses and farms early.', 'Prioritize food and keep one settler available for expansion.'],
    knowledge: ['Follow the path to Philosophy, Mathematics and Printing.', 'Build science facilities while cities can benefit from them.'],
    trade: ['Pursue Currency, Commerce and Banking.', 'Prioritize income, then production.'],
    defense: ['Develop archers, metalworking and stronger fortifications.', 'Aim for two soldiers per city across the empire, then improve defenses.'],
    manual: ['Choose each new discovery yourself.', 'Choose each new project yourself.'],
  };
  // Milestones are goals. Unlearned prerequisites are expanded in order.
  const milestones = {
    balanced: 'writing pottery mining archery currency masonry philosophy law sailing machinery steam',
    growth: 'pottery irrigation husbandry rotation masonry agronomy medicine botany hydroponics genetics',
    knowledge: 'writing philosophy mathematics printing astronomy enlightenment electricity computers networks satellites',
    trade: 'currency commerce guilds banking economics accounting astrolabe radio networks',
    defense: 'archery bronze ironworking masonry law smithing gunpowder steel combustion flight robotics missiles',
  };
  const priorities = {
    balanced: ['prod', 'food', 'sci', 'gold', 'def'],
    growth: ['food', 'prod', 'sci', 'gold', 'def'],
    knowledge: ['sci', 'prod', 'food', 'gold', 'def'],
    trade: ['gold', 'prod', 'food', 'sci', 'def'],
    defense: ['def', 'prod', 'food', 'sci', 'gold'],
  };

  function route(p, mode = p.plan.research, goal = p.plan.goal) {
    const ordered = new Set();
    function add(id) {
      if (p.techs[id] || ordered.has(id)) return;
      Civ.TECH_BY_ID[id].req.forEach(add);
      ordered.add(id);
    }
    if (goal) add(goal);
    if (mode !== 'manual') {
      milestones[mode].split(' ').forEach(add);
      // After the main milestones, favor affordable advances with matching benefits.
      const weights = priorities[mode];
      function value(t) {
        const perks = [t.bonus, ...Object.values(Civ.BUILDINGS).filter(b => b.req === t.id)];
        const benefit = perks.reduce((sum, b) => sum + weights.reduce((n, k, i) =>
          n + (b?.[k] || 0) * (5 - i), 0), 0);
        return (10 + benefit + (mode === 'defense' && t.unlockU ? 18 : 0)) / t.cost;
      }
      Civ.TECHS.filter(t => !p.techs[t.id] && !ordered.has(t.id))
        .map(t => ({ id: t.id, value: value(t) }))
        .sort((a, b) => b.value - a.value).forEach(t => add(t.id));
    }
    return [...ordered];
  }

  function preview(p, mode = p.plan.research) {
    // A pinned destination has a finite path. Don't present later automatic
    // picks as prerequisites of that destination.
    if (p.plan.goal) return route(p, 'manual');
    if (mode === 'manual') return p.currentTech ? [p.currentTech] : [];
    return route(p, mode).slice(0, 4);
  }

  function research(p) {
    if (p.plan.goal && p.techs[p.plan.goal]) p.plan.goal = null;
    if (p.currentTech) return;
    p.currentTech = route(p)[0] || null;
  }

  function target(p, id) {
    if (id && (!Object.hasOwn(Civ.TECH_BY_ID, id) || p.techs[id])) return;
    p.plan.goal = id;
    p.currentTech = null;
    research(p);
  }

  function focus(c) { return c.focus || c.civ.plan.production; }

  function project(c) {
    const p = c.civ, style = focus(c);
    if (style === 'manual') return null;
    if (style === 'growth' && p.cities.length < Civ.MAX_CITIES &&
        !p.units.some(u => u.type === 'settler') &&
        !p.cities.some(other => other !== c && other.queue === 'unit:settler')) return 'unit:settler';

    // Limit recruitment, counting reinforcements already in production.
    if (style === 'defense' || style === 'balanced') {
      const troops = p.units.filter(u => Civ.UNIT_TYPES[u.type].atk).length +
        p.cities.filter(other => other !== c && other.queue?.startsWith('unit:') &&
          Civ.UNIT_TYPES[other.queue.slice(5)].atk).length;
      if (troops < p.cities.length * (style === 'defense' ? 2 : 1)) {
        const units = Civ.availableUnits(p).filter(id => {
          const t = Civ.UNIT_TYPES[id];
          return t.atk && !t.naval && !t.fly && id !== 'scout';
        });
        const strength = id => {
          const u = Civ.UNIT_TYPES[id];
          return (u.def * 2 + u.atk) / Math.sqrt(u.cost);
        };
        return 'unit:' + units.sort((a, b) => strength(b) - strength(a))[0];
      }
    }

    const weights = priorities[style];
    const science = Civ.cityYields(c).s - c.pop;
    function score(id) {
      const b = Civ.BUILDINGS[id];
      const benefit = weights.reduce((sum, key, i) => {
        const amount = key === 'sci' ? Math.min(b.sci || 0, Civ.SCI_BONUS_CAP - science) : b[key] || 0;
        return sum + amount * (i === 0 && style !== 'balanced' ? 12 : 5 - i);
      }, b.heal ? 5 : 0);
      return benefit / Math.sqrt(b.cost);
    }
    const best = Civ.availableBuildings(p).filter(id => !c.buildings[id] && !Civ.BUILDINGS[id].wonder && score(id) > 0)
      .sort((a, b) => score(b) - score(a))[0];
    return best ? 'building:' + best : null;
  }

  function assign(c) {
    if (c.queue || c.civ.isAI) return;
    c.queue = project(c);
    c.delegated = !!c.queue;
  }

  function setFocus(c, mode) {
    c.focus = mode;
    if (c.delegated && focus(c) !== 'manual') c.queue = null;
    c.delegated = false;
    assign(c);
  }

  function configure(p, study, production) {
    if (study !== p.plan.research) {
      p.plan.research = study;
      if (!p.plan.goal && study !== 'manual') p.currentTech = null;
      research(p);
    }
    if (production !== p.plan.production) {
      p.plan.production = production;
      for (const c of p.cities) if (!c.focus) setFocus(c, null);
    }
  }

  function fill(p) {
    if (Civ.state.winner) return;
    research(p);
    p.cities.forEach(assign);
  }

  // Recommend a landing only when the whole harvest area is already known.
  // Use the normal site rules and yields. Founding always needs confirmation.
  function settlement(u, reachable) {
    const p = u.civ, style = p.plan.production;
    if (u.type !== 'settler' || u.aboard || u.moved || style === 'manual' || !reachable?.size) return null;
    let best = null;
    for (const key of [u.x + ',' + u.y, ...reachable]) {
      const [x, y] = key.split(',').map(Number);
      let explored = true;
      for (let j = y - 1; j <= y + 1; j++) for (let i = x - 1; i <= x + 1; i++) {
        if (Civ.inB(i, j) && !p.explored[Civ.idx(i, j)]) explored = false;
      }
      if (!explored || Civ.foundingIssue({ ...u, x, y })) continue;
      const output = Civ.cityYields({ x, y, civ: p, buildings: {}, pop: 1 });
      const { f, p: shields, g } = output;
      const defense = Civ.TERRAIN[Civ.tileAt(x, y).terrain].defend;
      const bonus = { growth: f, knowledge: f / 2, trade: 3 * g, defense: 3 * defense + shields, balanced: 0 };
      const score = f + shields + g + bonus[style];
      if (!best || score > best.score) best = { x, y, score, output };
    }
    return best;
  }

  function canExplore(u) {
    return !u.aboard && !Civ.passengerOf(u) && !u.civ.isAI;
  }

  function visibilityGain(p, x, y) {
    let count = 0;
    for (let j = y - 2; j <= y + 2; j++) for (let i = x - 2; i <= x + 2; i++) {
      if (Civ.inB(i, j) && !p.explored[Civ.idx(i, j)]) count++;
    }
    return count;
  }

  // Prefer the biggest immediate reveal. If the frontier is farther away,
  // walk toward it across known ground. Each tile enters the search once.
  function explorationMove(u) {
    const p = u.civ;
    const { enemyHere, neighbors } = Civ.travel(u);
    const seen = new Set([Civ.idx(u.x, u.y)]);
    const queue = [];
    let best = null, gain = 0;
    for (const key of Civ.reachable(u)) {
      const [x, y] = key.split(',').map(Number);
      const index = Civ.idx(x, y);
      if (!p.explored[index] || enemyHere(x, y) || !Number.isFinite(Civ.moveCost(u, Civ.tileAt(x, y)))) continue;
      const count = visibilityGain(p, x, y);
      if (count > gain) { best = [x, y]; gain = count; }
      seen.add(index);
      queue.push({ x, y, step: [x, y] });
    }
    for (let i = 0; !best && i < queue.length; i++) {
      const { x, y, step } = queue[i];
      neighbors(x, y, (nx, ny) => {
        const index = Civ.idx(nx, ny);
        if (seen.has(index) || !p.explored[index]) return;
        seen.add(index);
        if (visibilityGain(p, nx, ny)) best = step;
        queue.push({ x: nx, y: ny, step });
      });
    }
    return best;
  }

  function explore(p) {
    for (const u of p.units) {
      if (u.order !== 'explore' || u.moved) continue;
      const best = canExplore(u) && explorationMove(u);
      if (!best || !Civ.moveUnit(u, ...best)) {
        u.order = null;
        Civ.log(Civ.UNIT_TYPES[u.type].name + ' stopped exploring and awaits orders.', true);
      }
    }
  }

  Civ.council = { styles, notes, route, preview, target, focus, project, assign, setFocus, configure, fill, settlement, canExplore, explore };
})(window.Civ);
