// Road endpoints coincide outside town. In town, split through-streets at each crossing.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./world.js'));
  else root.IslandNavigation = factory(root.IslandWorld);
})(globalThis, function (W) {
  'use strict';
  const distance = (a, b) => Math.hypot(b.x - a.x, b.z - a.z);

  function network(world) {
    const nodes = new Map();
    const links = new Map();
    function node(p) {
      const key = Math.round(p.x * 1000) + ',' + Math.round(p.z * 1000);
      if (!nodes.has(key)) nodes.set(key, { x: p.x, z: p.z, edges: [] });
      return nodes.get(key);
    }
    const stops = world.stops;
    const destinations = [...world.sites, ...stops];
    const streets = world.segments.filter((s) => world.roads[s.roadId].name === 'Harbour streets');
    for (const segment of world.segments) {
      const { a, b } = segment;
      const points = new Set([node(a), node(b)]);
      if (streets.includes(segment)) {
        for (const street of streets) {
          const crossing = a.x === b.x ? { x: a.x, z: street.a.z } : { x: street.a.x, z: a.z };
          if (
            W.project(crossing.x, crossing.z, a, b).distance < 0.001 &&
            W.project(crossing.x, crossing.z, street.a, street.b).distance < 0.001
          ) {
            points.add(node(crossing));
          }
        }
      }
      for (const p of destinations) {
        if (W.project(p.x, p.z, a, b).distance < 0.001) points.add(node(p));
      }
      const ordered = [...points].sort((p, q) => distance(p, a) - distance(q, a));
      links.set(segment, ordered);
      for (let i = 1; i < ordered.length; i++) {
        const from = ordered[i - 1],
          to = ordered[i];
        const length = distance(from, to);
        from.edges.push({ to, length });
        to.edges.push({ to: from, length });
      }
    }

    // Work backwards once per destination. A missed turn only changes the starting point.
    let target;
    const costs = new Map();
    function directions(car, destination) {
      if (target !== destination) {
        target = destination;
        costs.clear();
        const end = node(target);
        const pending = new Set([end]);
        costs.set(end, { length: 0, next: null });
        while (pending.size) {
          let closest;
          for (const p of pending) {
            if (!closest || costs.get(p).length < costs.get(closest).length) closest = p;
          }
          pending.delete(closest);
          for (const { to, length } of closest.edges) {
            const total = costs.get(closest).length + length;
            if (!costs.has(to) || costs.get(to).length > total) {
              costs.set(to, { length: total, next: closest });
              pending.add(to);
            }
          }
        }
      }
      const nearby = world.roadAt(car.x, car.z);
      const start = nearby.distance <= 50 ? nearby : world.roadAt(car.x, car.z, true);
      let next,
        length = Infinity;
      for (const p of links.get(start.segment)) {
        const total = distance(start, p) + costs.get(p).length;
        if (
          total < length - 1e-6 ||
          (Math.abs(total - length) < 1e-6 && distance(start, p) < distance(start, next))
        ) {
          length = total;
          next = p;
        }
      }
      const points = [start];
      while (next) {
        if (distance(points.at(-1), next) > 0.001) points.push(next);
        next = costs.get(next).next;
      }
      return { points, length: length + start.distance, ...instruction(car, points) };
    }
    return { directions };
  }

  function instruction(car, points) {
    const start = points[0];
    if (start.edge > 0) return { arrow: '↥', action: 'Rejoin road', metres: start.distance };
    const ahead = points.find((p) => distance(p, start) > 5) || points.at(-1);
    const heading = Math.atan2(ahead.x - start.x, ahead.z - start.z);
    if (ahead !== start && Math.cos(heading - car.heading) < -0.5) {
      return { arrow: '↶', action: 'Turn around', metres: 0 };
    }
    let metres = 0;
    for (let i = 1; i < points.length - 1; i++) {
      const a = points[i - 1],
        b = points[i],
        c = points[i + 1];
      metres += distance(a, b);
      if (b.edges.length < 3) continue;
      const angle = Math.atan2(c.x - b.x, c.z - b.z) - Math.atan2(b.x - a.x, b.z - a.z);
      if (Math.cos(angle) > 0.86) continue;
      return Math.sin(angle) > 0
        ? { arrow: '↰', action: 'Left', metres }
        : { arrow: '↱', action: 'Right', metres };
    }
    return { arrow: '↑', action: 'Follow road' };
  }
  return { network, distance };
});
