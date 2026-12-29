/* Both charts use the same edit-aware elevation sampler. No retained terrain chunks. */
(function (root, factory) {
  const api = factory(typeof module === 'object' ? require('./data.js') : root.EWData);
  if (typeof module === 'object') module.exports = api; else root.EWChart = api;
})(typeof window !== 'undefined' ? window : globalThis, function (D) {
  'use strict';
  function color(world, x, z, level = 21) {
    const col = world.mapColumn(x, z, level), land = col.h >= D.C.sea;
    const hex = land ? col.color || col.island?.color || '#d0c09a' : col.h > 8 ? '#438b91' : '#203f50';
    const shade = land ? Math.min(1.15, .75 + col.h / 100) : 1;
    return [1, 3, 5].map(i => Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * shade)));
  }
  function raster(world, size = 512, span = world.limits.extent * 2, centerX = 0, centerZ = 0, level = 21) {
    const data = new Uint8ClampedArray(size * size * 4), step = span / size;
    const left = Math.floor(centerX - span / 2), top = Math.floor(centerZ - span / 2);
    const draw = (px, pz, rgb) => { const k = (pz * size + px) * 4; data[k] = rgb[0]; data[k + 1] = rgb[1]; data[k + 2] = rgb[2]; data[k + 3] = 255; };
    for (let z = 0; z < size; z++) for (let x = 0; x < size; x++) draw(x, z, color(world, left + x * step, top + z * step, level));
    // Downsample all columns in edited cells: even an off-grid, one-block ocean build appears.
    if (step > 1) {
      const dirty = new Set();
      for (const k of world.editedColumns) {
        const [x, z] = k.split(',').map(Number), px = Math.floor((x - left) / step), pz = Math.floor((z - top) / step);
        if (px >= 0 && px < size && pz >= 0 && pz < size) dirty.add(pz * size + px);
      }
      for (const index of dirty) {
        const px = index % size, pz = Math.floor(index / size), land = [], sea = [];
        for (let z = Math.ceil(top + pz * step); z < top + (pz + 1) * step; z++) for (let x = Math.ceil(left + px * step); x < left + (px + 1) * step; x++) {
          (world.mapColumn(x, z).h >= D.C.sea ? land : sea).push(color(world, x, z));
        }
        const pixels = land.length ? land : sea;
        if (pixels.length) draw(px, pz, [0, 1, 2].map(c => pixels.reduce((sum, rgb) => sum + rgb[c], 0) / pixels.length));
      }
    }
    return { data, width: size, height: size };
  }
  // Retain just the visible local map. Adjacent views share all but the
  // newly exposed rows and columns, and overlays never touch these pixels.
  class LocalChart {
    constructor(world, size = 128) {
      this.world = world;
      this.size = size;
      this.edited = new Set();
      this.data = null;
    }
    invalidate(x, z) {
      if (this.data && x >= this.left && x < this.left + this.size && z >= this.top && z < this.top + this.size)
        this.edited.add((z - this.top) * this.size + x - this.left);
    }
    raster(centerX, centerZ, level = 21) {
      if (this.world.realm === 'hollow' && this.level !== level) {
        this.level = level;
        this.data = null;
        this.edited.clear();
      }
      const size = this.size;
      const left = Math.floor(centerX - size / 2), top = Math.floor(centerZ - size / 2);
      const dx = left - this.left, dz = top - this.top;
      // Apply edits in the previous view's coordinates before copying overlap.
      for (const pixel of this.edited) {
        this.data.set(color(this.world, this.left + pixel % size, this.top + Math.floor(pixel / size), level), pixel * 4);
      }
      this.edited.clear();
      if (!this.data || Math.abs(dx) >= size || Math.abs(dz) >= size) {
        this.data = raster(this.world, size, size, centerX, centerZ, level).data;
      } else if (dx || dz) {
        const next = new Uint8ClampedArray(this.data.length);
        const from = Math.max(0, -dx), to = Math.min(size, size - dx);
        for (let z = 0; z < size; z++) {
          const oldZ = z + dz;
          const overlap = oldZ >= 0 && oldZ < size;
          if (overlap) {
            const start = (oldZ * size + from + dx) * 4;
            next.set(this.data.subarray(start, start + (to - from) * 4), (z * size + from) * 4);
          }
          for (let x = 0; x < size; x++) {
            if (overlap && x >= from && x < to) continue;
            const offset = (z * size + x) * 4;
            next.set(color(this.world, left + x, top + z, level), offset);
            next[offset + 3] = 255;
          }
        }
        this.data = next;
      }
      this.left = left;
      this.top = top;
      return { data: this.data, width: size, height: size };
    }
  }
  // Zoom onto the court during a counter. Keep north up just like the
  // local chart. The fields already include this sailor's difficulty margin.
  function drawCourt(ctx, court, player, peers, boss, fields, time, orbit) {
    const tau = Math.PI * 2, scale = 58 / court.radius;
    const x = p => (p.x - court.x - .5) * scale;
    const z = p => (p.z - court.z - .5) * scale;
    const ink = '#111418', gold = '#ffc247';
    ctx.save();
    ctx.fillStyle = ink;
    ctx.fillRect(0, 0, 128, 128);
    ctx.translate(64, 64);
    function circle(r) {
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, tau);
    }
    circle(58);
    ctx.fillStyle = '#222830';
    ctx.fill();
    ctx.strokeStyle = '#626a75';
    ctx.stroke();
    for (let r = 10; r < court.radius - 3; r += 10) {
      circle(r * scale);
      ctx.strokeStyle = '#3b434e';
      ctx.stroke();
    }
    if (boss.mark) {
      const { start, impactAt } = boss.cast;
      const left = Math.max(0, Math.min(1, (impactAt - time) / (impactAt - start)));
      ctx.beginPath();
      ctx.arc(0, 0, 61, -tau / 4, tau * (left - .25));
      ctx.strokeStyle = gold;
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    ctx.lineWidth = 1;
    for (const field of fields) {
      ctx.save();
      ctx.translate(x(field), z(field));
      if (field.kind === 'disc') {
        const color = !field.safe ? '#ff493e' : field.leap ? '#ffd86c' : '#63fff2';
        circle(field.radius * scale);
        if (field.inner) {
          ctx.moveTo(field.inner * scale, 0);
          ctx.arc(0, 0, field.inner * scale, 0, tau);
        }
        ctx.strokeStyle = color;
        ctx.fillStyle = color + '9c';
        ctx.fill('evenodd');
        ctx.stroke();
      } else {
        // Faults are measured along the bearing clockwise from positive Z.
        ctx.rotate(-field.angle);
        const w = field.width * scale, h = field.length * scale;
        ctx.fillStyle = '#e63342db';
        ctx.fillRect(-w / 2, -h / 2, w, h);
        ctx.strokeStyle = '#ff8086';
        ctx.strokeRect(-w / 2, -h / 2, w, h);
      }
      ctx.restore();
    }
    if (orbit) {
      circle(D.descent.track * scale);
      ctx.strokeStyle = '#579894';
      ctx.stroke();
      ctx.save();
      ctx.translate(orbit.gate.x * scale, orbit.gate.z * scale);
      circle(orbit.radius * scale);
      ctx.fillStyle = '#377258';
      ctx.fill();
      ctx.strokeStyle = '#9bfacc';
      ctx.stroke();
      ctx.restore();
      for (const actor of orbit.actors) {
        if (actor.species.guardian) continue;
        const r = actor.species.sentinel ? 3.5 : 2;
        ctx.fillStyle = actor.species.sentinel ? '#65ffeb' : '#ff7d58';
        ctx.fillRect(x(actor) - r, z(actor) - r, r * 2, r * 2);
      }
    }
    for (const other of peers) {
      if (Math.hypot(x(other), z(other)) > 58) continue;
      ctx.fillStyle = other.color;
      ctx.fillRect(x(other) - 2, z(other) - 2, 4, 4);
    }
    ctx.save();
    ctx.translate(x(boss), z(boss));
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = boss.exposed ? '#ff6a1f' : gold;
    ctx.fillRect(-3, -3, 6, 6);
    ctx.strokeStyle = ink;
    ctx.strokeRect(-3, -3, 6, 6);
    ctx.restore();
    ctx.fillStyle = '#ffffff';
    ctx.translate(x(player), z(player));
    ctx.rotate(-player.yaw);
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(4, 4);
    ctx.lineTo(0, 2);
    ctx.lineTo(-4, 4);
    ctx.closePath();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fill();
    ctx.restore();
  }
  function drawSeams(ctx, state, mapX, mapZ, radius) {
    ctx.save();
    ctx.setLineDash([]);
    const { x, z } = D.descent.assay;
    ctx.fillStyle = '#ff8b38';
    ctx.fillRect(mapX(x) - radius, mapZ(z) - radius, 2 * radius, 2 * radius);
    for (const [x, z] of D.descent.seams) {
      const ready = !(state.expedition.seams[[x, 21, z].join(',')] > state.time);
      ctx.fillStyle = ready ? '#ffc247' : '#818594';
      ctx.strokeStyle = '#111418';
      ctx.beginPath();
      ctx.arc(mapX(x), mapZ(z), radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }
  return { color, raster, LocalChart, drawCourt, drawSeams };
});
