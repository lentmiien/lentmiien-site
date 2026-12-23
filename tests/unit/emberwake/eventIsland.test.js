const { beforeAfterglow } = require('./legacy');
const D = require('../../../multiplayer/emberwake/js/data');
const W = require('../../../multiplayer/emberwake/js/world');
const G = require('../../../multiplayer/emberwake/js/game');
const Chart = require('../../../multiplayer/emberwake/js/cartography');
const State = require('../../../services/emberwake/state');
const { Simulation } = require('../../../services/emberwake/simulation');

const sailor = 'a'.repeat(24);
const { eventSite, validEventSite, eventRadius } = W.realms;

test.each([1, 741092, 2147483647])('Starfall Shoal is clear across chunk seams and charted at sea level (seed %i)', seed => {
  const w = new W.World(seed);
  const { x, y, z } = w.eventIsland;
  expect([x, y, z]).toEqual([-104, D.C.sea + 1, -656]);
  const chart = Chart.raster(w, 96, 96, x, z);
  expect(w.chunks.size).toBe(0);
  expect(chart.data.slice((48 * 96 + 48) * 4, (48 * 96 + 48) * 4 + 3))
    .toEqual(new Uint8ClampedArray(Chart.color(w, x, z)));
  const structures = [];
  for (let dx = -eventRadius; dx <= eventRadius; dx++) {
    for (let dz = -eventRadius; dz <= eventRadius; dz++) {
      const px = x + dx, pz = z + dz;
      if (Math.hypot(dx, dz) <= 26 && w.get(px, y - 1, pz) !== D.ids.sand)
        throw Error('Gap in event clearing');
      if (w.get(px, y, pz)) structures.push([px, y, pz, w.get(px, y, pz)]);
    }
  }
  expect(structures).toEqual([[x, y, z + 7, D.ids.portal]]);
  expect(w.waterAt(x, y - 2, z)).toBe(false);
  expect(w.waterAt(x + eventRadius, y - 2, z)).toBe(true);
  w.unload(0, 0);
  expect(w.get(x, y, z + 7)).toBe(D.ids.portal);
  expect(w.get(x, y + 1, z + 7)).toBe(0);
  expect(w.serialize()).toEqual({});
});

test('old builds, moorings, claims and relocated survey sites move the entire island and portal together', () => {
  const [x, z] = eventSite();
  const layout = W.realms.homeLayout();
  const edits = { '-7,-41': [[20 * 256 + 8, D.ids.chair]] };
  const base = { x: x + .5, z: z + .5 };
  const position = { x: x - 96, z };
  const shifted = eventSite(edits, [base], [position], layout);
  expect(validEventSite(shifted, layout)).toBe(true);
  expect(Math.hypot(shifted[0] - x, shifted[1] - z)).toBeGreaterThan(eventRadius + 65);
  expect(Math.hypot(shifted[0] - position.x, shifted[1] - position.z)).toBeGreaterThan(eventRadius);
  for (const site of [eventSite(edits), eventSite({}, [], [base])])
    expect(Math.hypot(site[0] - x, site[1] - z)).toBeGreaterThan(eventRadius);
  layout[0] = [144, -816];
  expect(W.realms.validHomeLayout(layout)).toBe(true);
  expect(validEventSite([x, z], layout)).toBe(false);
  expect(validEventSite(eventSite({}, [], [], layout), layout)).toBe(true);
  expect(validEventSite([0, 0], layout)).toBe(false);
  const world = new W.World(5, edits, undefined, 'home', layout, shifted);
  expect(world.get(x, 20, z)).toBe(D.ids.chair);
  expect(world.get(x, D.C.sea, z)).toBe(0);
  expect(world.get(...W.decodeKey(world.eventPortal))).toBe(D.ids.portal);
  expect(world.mapColumn(...shifted).island).toBe(world.eventIsland);
});

test('v7 migration pins a clear site and rejects later forged island edits or locations', () => {
  const old = State.initial(123);
  beforeAfterglow(old);
  old.version = 7;
  delete old.derby;
  delete old.eventSite;
  old.edits = { '-7,-41': [[20 * 256 + 8, D.ids.chair]] };
  old.placed = { '-104,20,-656': D.ids.chair };
  const migrated = State.decode(JSON.stringify(old));
  expect(migrated.eventSite).not.toEqual(eventSite());
  const sea = new Simulation(migrated);
  const client = new G.Game(sea.joined(sea.connect(sailor)).state);
  expect(client.world.eventPortal).toBe(sea.world.eventPortal);
  expect(client.world.get(-104, 20, -656)).toBe(D.ids.chair);
  expect(State.decode(sea.checkpoint()).eventSite).toEqual(migrated.eventSite);
  for (const site of [eventSite(), [0, 0], [100], null]) {
    expect(() => State.decode(JSON.stringify({ ...migrated, eventSite: site }))).toThrow('Invalid Emberwake checkpoint');
  }
});

test('the reserve blocks edits at every height, mining, building and nearby pennants', () => {
  const sea = new Simulation(State.initial(123));
  const g = sea.connect(sailor);
  const { x, y, z } = sea.world.eventIsland;
  for (const h of [1, y, 79]) expect(sea.world.set(x + eventRadius, h, z, D.ids.stone)).toBe(false);
  expect(sea.world.set(x, y, z + 7, 0)).toBe(false);
  function faceGround(px, py) {
    Object.assign(g.state.player, { x: px + .5, y: py + .01, z: z + 2.5, yaw: 0, pitch: -.8 });
    expect(g.target().prev).toEqual([px, py, z]);
  }
  faceGround(x, y);
  g.state.inventory.plank = 1;
  g.state.selected = 1;
  expect(g.mine(5)).toBe(false);
  expect(sea.action(g, { op: 'place' }).ok).toBe(false);
  expect(g.state.inventory.plank).toBe(1);
  expect(sea.world.serialize()).toEqual({});
  const edge = x + eventRadius + 64;
  expect(sea.world.set(edge, y, z, D.ids.plank)).toBe(true);
  faceGround(edge, y + 1);
  g.state.selected = 7;
  expect(sea.action(g, { op: 'place' }).ok).toBe(false);
  expect(g.message).toMatch(/Starfall Shoal/);
  expect(g.state.base).toBeNull();
});

test('the generated pad works both ways without using a placed slot and never follows players into other realms', () => {
  const sea = new Simulation(State.initial(123));
  const g = sea.connect(sailor);
  const { eventPortal } = sea.world;
  const stop = '100,61,0';
  expect(sea.world.set(...W.decodeKey(stop), D.ids.portal)).toBe(true);
  g.state.placed[stop] = D.ids.portal;
  const travel = exit => sea.action(g, { op: 'travel', exit }).ok;
  expect(travel(eventPortal)).toBe(false);
  Object.assign(g.state.player, { x: 100.5, y: 61.18, z: .5 });
  expect(g.portalStops()).toEqual([stop, eventPortal]);
  expect(travel(eventPortal)).toBe(true);
  expect(g.standingPortal()).toBe(eventPortal);
  expect(travel(eventPortal)).toBe(false);
  g.step({}, .05);
  expect(g.state.discoveries).toContain('starfall');
  expect(travel(stop)).toBe(true);
  expect(g.standingPortal()).toBe(stop);
  const reach = new G.Game({ ...G.fresh(123), realm: 'reach' });
  expect(reach.world.eventIsland).toBeNull();
  expect(reach.isPortal(eventPortal)).toBe(false);
  const saved = State.decode(sea.checkpoint());
  expect(saved.placed).toEqual({ [stop]: D.ids.portal });
  expect(new Simulation(saved).world.eventPortal).toBe(eventPortal);
});
