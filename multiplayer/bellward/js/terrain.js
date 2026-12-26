import * as T from '../vendor/three.module.min.js';
import './field.js';
import { sheet, patches } from './geometry.js';

const {
  clamp,
  ground,
  trackDistance,
  edge,
  perimeter,
  woodland,
  origins,
  landmarks,
  arches,
  banks,
  project,
  seesKeep,
  northRoad,
  mile
} = globalThis.BellwardField;
// GLSL equivalent of woodland(z) for the two ground layers.
export const woodlandBlend = 'smoothstep(-58.,58.,-p.y)';
const textures = ['sky', 'grass', 'forest', 'moss', 'rock', 'trail', 'roof', 'stone', 'bark', 'wood'];

export async function loadSurfaces(renderer) {
  const loader = new T.TextureLoader();
  const filter = Math.min(2, renderer.capabilities.getMaxAnisotropy());
  const entries = await Promise.all(
    textures.map(async (name) => {
      const tex = await loader.loadAsync('assets/' + name + '.webp');
      tex.colorSpace = T.SRGBColorSpace;
      tex.wrapS = T.RepeatWrapping;
      if (name !== 'sky') {
        tex.wrapT = T.RepeatWrapping;
        tex.anisotropy = filter;
      }
      return [name, tex];
    })
  );
  return Object.fromEntries(entries);
}

const mix = (a, b, t) => a + (b - a) * t;
function smooth(a, b, x) {
  const q = clamp((x - a) / (b - a), 0, 1);
  return q * q * (3 - 2 * q);
}

// Continue the adjacent portion of each overland road. Live actors stay local.
function approaches(id, zones) {
  return zones[id].sites
    .filter((s) => s.to && (s.to === 'rise' || id === 'rise' || northRoad(id) || northRoad(s.to)))
    .map(({ to, z, nz }) => {
      // From the open Downs keep the first pines behind the fold in view.
      // The other approaches are already partly screened by trees.
      const high = northRoad(id) || northRoad(to);
      const depth = high ? 85 : id === 'downs' ? 92 : 62;
      const next = zones[to];
      const offset = origins[id][1] - origins[to][1];
      const along = (v) => (v - z) * nz;
      return {
        to,
        offset,
        next,
        along,
        depth,
        includes: (x, v) => Math.abs(x) <= (high ? 48 : 28) && along(v) >= 0 && along(v) <= depth
      };
    });
}

export function makeRelief(id, zones) {
  const zone = zones[id];
  const lanes = approaches(id, zones);
  const continuation = (z) => lanes.find((road) => road.along(z) > 0 && road.along(z) < road.depth + 20);
  function trailDistance(x, z) {
    const road = lanes.length && continuation(z);
    return road ? trackDistance(road.to, x, z + road.offset) : trackDistance(id, x, z);
  }
  const city = !!zone.settlement,
    wood = id === 'wood' || id === 'nest';
  const rim = perimeter(zone);
  const view = seesKeep(id, zone.outline);
  const water =
    id === 'rookfast' || id === 'mere' || northRoad(id)
      ? 0
      : id === 'stair'
        ? -3
        : city
          ? -1.9
          : wood
            ? -5.45
            : -8.6;
  const keep = project(id, landmarks.keep);
  const gate = project(id, landmarks.gate);
  const pier = project(id, arches.end);
  const [ox, oz] = origins[id];
  // Reserve the actual footprint. Scattered scenery must not grow through
  // the city, block a neighbouring gate, or colonise the bridge deck.
  const reserved = (x, z) =>
    view &&
    ((z < gate[1] + 6 && z > keep[1] - 30 && x > -48 && x < 47) ||
      (Math.abs(z - pier[1]) < 6 && x >= keep[0] + 19 && x < pier[0] + 9) ||
      (z < -493 - oz && z > gate[1] && Math.abs(x) < 28));
  const outside = (x, z) => edge(zone.outline, x, z);
  const nearby = lanes.flatMap((road) =>
    road.next.solids.map((o) => ({ ...o, z: o.z - road.offset })).filter((o) => road.includes(o.x, o.z))
  );
  const bridge = zone.sites.find((s) => s.deckLength);
  const lip = bridge && ground(id, bridge.x, bridge.z);
  function height(x, z, d = outside(x, z)) {
    const y = bankHeight(x, z, d);
    if (d && lanes.length && Math.abs(x) < (view ? 52 : 40)) {
      const road = continuation(z);
      if (road) {
        const along = road.along(z);
        if (view) {
          const local = z + road.offset;
          const margin = edge(road.next.outline, x, local);
          const weight = (1 - smooth(0, 10, margin)) * (1 - smooth(road.depth, road.depth + 20, along));
          return mix(y, ground(road.to, x, local), weight);
        }
        const blend =
          (1 - smooth(24, 40, Math.abs(x))) *
          (1 - smooth(road.depth, road.depth + 20, along)) *
          (1 - smooth(7, 18, Math.abs(x)) * (1 - smooth(0, 11, along)));
        return mix(y, ground(road.to, x, z + road.offset), blend);
      }
    }
    if (!d || !bridge) return y;
    // Leave the deck clear across the cut. Grade the far abutment and a
    // stretch of the next field's lane before returning to the skyline.
    const { nx, nz, deckLength, halfWidth } = bridge;
    const along = (x - bridge.x) * nx + (z - bridge.z) * nz;
    if (along < 0 || along > deckLength + 33) return y;
    const side = Math.abs((x - bridge.x) * nz - (z - bridge.z) * nx);
    const fade =
      (1 - smooth(halfWidth + 2, halfWidth + 13, side)) * (1 - smooth(deckLength + 9, deckLength + 33, along));
    const bed = mix(lip, water - 2, smooth(0, 7, along));
    const lane = lip + 0.08 + Math.max(0, along - deckLength) * 0.049;
    return mix(y, mix(bed, lane, smooth(deckLength - 14, deckLength - 2.5, along)), fade);
  }
  function bankHeight(x, z, d) {
    const y = ground(id, x, z);
    if (!d) return y;
    const u = x + ox,
      v = z + oz;
    const channel = banks(v);
    const basin = channel ? 1 - smooth(-5, 9, Math.max(channel[0] - u, u - channel[1])) : 0;
    const ridge =
      Math.sin(0.029 * u + v * 0.007) * 6 +
      Math.cos(v * 0.038 - u * 0.013) * 5 +
      Math.sin(v * 0.073 + u * 0.044) * 2.2 +
      Math.cos(v * 0.12 - u * 0.21);
    // The hills opposite the Weir share one centre, even after a crossing.
    const radius = view ? Math.hypot(u, (v - origins.scar[1]) * 0.56) : Math.hypot(x, z);
    const upland =
      3 +
      ridge +
      smooth(112, 315, radius) * 27 +
      smooth(54, 170, -x) * 9 +
      5 * Math.cos((view ? v : z) * 0.017 - u * 0.023) * smooth(67, 167, radius);
    let far = mix(upland, water - 7 + ridge * 0.52, basin);
    if (view) {
      // A broad, sloping far bank catches the light below the mountains.
      // A steep drop here makes the whole lakeshore read as one cliff.
      if (channel && u > channel[1] - 5) {
        const toe = u - channel[1];
        const headland = 5 + ridge * 0.55 + smooth(2, 91, toe) * (19 + ridge * 0.44);
        far = mix(water - 4, headland, smooth(-6, 23, toe));
      }
      // Follow the rising shelf all the way to the keep. Using the same
      // section here and underfoot prevents a local hill masking the spires.
      const along = mile(id, z);
      const width = 1 - smooth(29, 70, Math.abs(u + 3));
      if (along > 0 && z >= gate[1]) {
        const rise = ground('mead', x, v - origins.mead[1]);
        far = mix(far, rise, width * (1 - basin));
      }
      const curtain =
        smooth(-6, 1, gate[1] - z) * (1 - smooth(56, 95, gate[1] - z)) * (1 - smooth(36, 64, Math.abs(x)));
      far = mix(far, 13.5, curtain);
      const shoulder = Math.hypot((x - keep[0]) / 32, (z - keep[1]) / 25);
      far = mix(far, 19.9 + ridge * 0.12, 1 - smooth(0.68, 1.27, shoulder));
      const island = Math.hypot((x - pier[0]) / 17, (z - pier[1]) / 16);
      far = mix(far, 11 + ridge * 0.24, 1 - smooth(0.54, 1.59, island));
      if (northRoad(id)) {
        const shore = smooth(7, 29, x) * (1 - smooth(61, 102, along));
        const ledge = mix(far, water - 1.82 + ridge * 0.13, shore * (1 - smooth(13, 37, d)));
        return mix(y, ledge, smooth(0, mix(18, 5, shore), d));
      }
    }
    if (id === 'mere') {
      const open = Math.max(smooth(-20, 6, x), smooth(36, 60, -z));
      const ford = z > 50 ? 1 - smooth(4, 10, Math.abs(x)) : 0;
      const flats = mix(3 + ridge * 0.32, water - 2.7 + ridge * 0.18, open);
      return mix(y, mix(flats, far, smooth(17, 41, d)), smooth(0, 5 + 27 * ford, d));
    }
    if (id === 'stair') {
      const cut = smooth(46, 60, x) * (1 - smooth(6, 27, Math.abs(z)));
      const clay = y + 2 + ridge * 0.6 + smooth(0, 25, d) * 5;
      const cliffs = mix(clay, water - 4, cut * (1 - smooth(20, 37, d)));
      return mix(y, mix(cliffs, far, smooth(23, 65, d)), smooth(0, 9, d));
    }
    if (id === 'downs') {
      const cut = Math.abs(z + Math.sin(x * 0.28) * 1.8);
      far = mix(far, water - 4 + ridge * 0.5, (1 - smooth(5, 22, cut)) * (1 - smooth(6, 24, Math.abs(x + 84))));
      // Put the town on the same shelf as the approach from the pastures.
      const ridgeTop = Math.hypot(x / 57, (z - 128) / 28);
      far = mix(far, 13 + ridge * 0.32, 1 - smooth(0.68, 1.64, ridgeTop));
    }
    if (wood) {
      const marsh = 1 - smooth(0.62, 1.06, Math.hypot((x + 17 * Math.sin(z * 0.043)) / 42, (z + 86) / 57));
      far = mix(far, water - 1.43 + Math.sin(z * 0.37 + x * 0.12) * 1.05 + ridge * 0.21, marsh);
    }
    if (id === 'rookfast') return mix(y, far, smooth(2, 22, d));
    if (city && z < -30) {
      // The road climbs to Pell's pasture before the valley opens up.
      const shelf = (1 - smooth(7, 32, Math.abs(x))) * smooth(31, 54, -z) * (1 - smooth(83, 122, -z));
      far = mix(far, 5.6 + ridge * 0.24, shelf);
    }
    if (city && (z > 26 || x < -30)) {
      // Site the neighbouring workshops on a lower shelf. A single roof
      // should not sit on top of an empty grassy mound.
      const streets = Math.max(smooth(25, 41, z), smooth(29, 46, -x)) * (1 - smooth(53, 91, radius));
      far = mix(far, -0.71 + ridge * 0.13, streets);
    }
    if (city && x > 30 && x < 53) {
      // Cut down through the east bank just beyond the paved quay.
      far = mix(far, water - 2.7, (1 - smooth(6, 14, Math.abs(z))) * (1 - smooth(47, 53, x)));
    }
    if (city && x > 62) {
      const lowBank = mix(0.3 + ridge * 0.25, far, smooth(72, 123, x));
      far = mix(far, lowBank, smooth(61, 77, x));
    }
    // Taper the raised rim at travelled roads and drop sharply into water at closed crossings.
    const clear = smooth(4, 14, Math.abs(x));
    const bank =
      clear *
      (city ? 0.31 : 1) *
      (1 - Math.min(basin * 1.6, 1)) *
      smooth(0, city ? 5 : 9, d) *
      (1 - smooth(9, 30, d)) *
      (2 + Math.sin(x * 0.29 + z * 0.1) + Math.cos(z * 0.35 - x * 0.17));
    const flooded = 1 - smooth(water - 3, water + 1.6, far);
    const washedOut = x < -70 && id === 'downs' ? 1 - smooth(6, 18, Math.abs(z)) : 0;
    const width = mix(mix(city ? 33 : 46, city ? 4 : wood ? 10 : 19, flooded), 9, washedOut);
    return mix(y, far, smooth(flooded, width, d)) + bank * (1 - washedOut);
  }
  // The north road's smaller fields end at 44 m. Keep the same spacing
  // underfoot and at the seam, then spread out sooner beyond the road.
  const ticks = northRoad(id) ? coordinates(30, 38, 0.203) : coordinates();
  const margin = ticks.map((z) => ticks.map((x) => outside(x, z)));
  const grid = ticks.map((z, j) => ticks.map((x, i) => height(x, z, margin[j][i])));
  function lower(axis) {
    let l = 0,
      r = ticks.length - 1;
    while (r - l > 1) {
      const mid = (l + r) >> 1;
      if (axis >= ticks[mid]) l = mid;
      else r = mid;
    }
    return l;
  }
  // Use the actual long triangles on the distant slopes to keep roots anchored.
  function surface(x, z) {
    const ix = lower(x),
      iz = lower(z);
    const u = (x - ticks[ix]) / (ticks[ix + 1] - ticks[ix]);
    const v = (z - ticks[iz]) / (ticks[iz + 1] - ticks[iz]);
    const a = grid[iz][ix],
      b = grid[iz][ix + 1],
      c = grid[iz + 1][ix],
      d = grid[iz + 1][ix + 1];
    return u + v < 1 ? a + (b - a) * u + (c - a) * v : d + (b - d) * (1 - v) + (c - d) * (1 - u);
  }
  const shade = groundShade();
  return {
    id,
    zone,
    city,
    wood,
    water,
    keep,
    gate,
    reserved,
    nearby,
    rooftops: view && zones.rookfast.solids.filter((o) => ['house', 'forge', 'hall'].includes(o.kind)),
    view,
    mills:
      id === 'downs' || id === 'stair'
        ? zones.stair.solids
            .filter((o) => o.kind === 'mill')
            .map((o) => project(id, [origins.stair[0] + o.x, origins.stair[1] + o.z]))
        : [],
    height,
    outside,
    surface,
    shade,
    ticks,
    grid,
    margin,
    rim,
    bridge,
    lanes,
    continuation,
    trailDistance
  };
}

// A single precomputed contact map supplements moving, close-range shadows.
function groundShade() {
  const image = document.createElement('canvas');
  const size = 1536;
  image.width = image.height = size;
  const ctx = image.getContext('2d');
  ctx.fillStyle = 'white';
  ctx.fillRect(0, 0, size, size);
  ctx.translate(size / 2, size / 2);
  ctx.scale(size / 512, size / 512);
  const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  gradient.addColorStop(0, '#000');
  gradient.addColorStop(0.55, 'rgba(0,0,0,0.48)');
  gradient.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = gradient;
  const texture = new T.CanvasTexture(image);
  texture.flipY = false;
  function blot(x, z, w, d, density, angle = 0) {
    ctx.save();
    ctx.translate(x, z);
    ctx.rotate(angle);
    ctx.scale(w, d);
    ctx.globalAlpha = density;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }
  return { texture, blot };
}

// Non-uniform grid. Spend most of the vertices underfoot and reach the highlands without a terrain seam.
function coordinates(inner = 42, outer = 41, rise = 0.158) {
  const half = [];
  const end = inner * 1.875;
  for (let i = 0; i <= inner; i++) half.push(i * 1.875);
  for (let i = 1; i <= outer; i++) half.push(end + i * 1.85 + rise * i * i);
  return [
    ...half
      .slice(1)
      .reverse()
      .map((n) => -n),
    ...half
  ];
}

// An eight-point maker's mark set into the paving in front of the bell.
const foundryMark = `
  vec2 offset=p-vec2(0.,2.65);
  float r=length(offset);
  float spokes=cos(8.*atan(offset.x,offset.y));
  float sun=smoothstep(0.81,1.,spokes-0.39*r+0.36);
  float arc=1.-smoothstep(0.027,0.042,abs(r-2.58));
  float band=1.-smoothstep(0.071,0.095,abs(r-2.38));
  float inset=1.-smoothstep(0.113,0.131,abs(r-1.13));
  float ring=1.-smoothstep(0.022,0.04,abs(r-0.95));
  float star=sun*(1.-smoothstep(1.12,2.,r));
  vec3 tarnish=vec3(0.41,0.233,0.069)*(0.45+2.6*loam.g+fleck*1.91);
  field=mix(field,field*vec3(0.58,0.64,0.89),max(band,inset));
  field=mix(field,tarnish,max(max(arc,ring),star)*0.86);
`;

export function land(relief, maps) {
  const { id, city, wood, water, margin } = relief;
  const rise = id === 'rise';
  const pineFloor = new T.Color(0xd0cac3);
  const { ticks, grid, shade } = relief;
  const lookup = ticks.length - 1;
  const mask = new Float32Array(3 * ticks.length ** 2);
  const colour = new T.Color(wood ? 0xd0cac3 : city ? 0xf4ede3 : 0xf6fcf4);
  const tone = new T.Color();
  const geo = sheet(lookup, lookup, (u, v, i, j) => {
    const x = ticks[i],
      z = ticks[lookup - j];
    const y = grid[lookup - j][i],
      d = margin[lookup - j][i];
    const patch =
      0.96 +
      0.14 * Math.sin(x * 0.33 + z * 0.18) +
      0.08 * Math.sin(z * 0.54 - x * 0.34) +
      0.08 * Math.cos(z * 0.124 - x * 0.23);
    const cover = rise ? woodland(z) : wood ? 1 : 0;
    tone.copy(colour).lerp(pineFloor, cover).multiplyScalar(patch);
    const road = d && relief.lanes.length && relief.continuation(z);
    const fade = road ? 1 - smooth(road.depth - 9, road.depth + 9, road.along(z)) : 1 - smooth(4, 20, d);
    const width = city ? 2.5 : northRoad(id) ? 1.2 + 0.94 * smooth(155, 260, mile(id, z)) : mix(1.25, 1.04, cover);
    const roadWidth = width * (0.93 + 0.15 * Math.sin(0.54 * z) + 0.17 * Math.cos(z * 0.35));
    const trackFade = id === 'stair' ? smooth(-51, -48, x) : 1;
    const path = city
      ? 1 - smooth(0, 3, d)
      : fade * trackFade * (1 - smooth(0.3, roadWidth + 0.96, relief.trailDistance(x, z)));
    const shore = 1 - smooth(water, water + 2.5, y);
    const k = (j * ticks.length + i) * 3;
    mask[k] = path;
    if (relief.bridge && d > 0) {
      const b = relief.bridge;
      const bank = (x - b.x) * b.nx + (z - b.z) * b.nz - b.deckLength;
      const lane = (x - b.x) * b.nz - (z - b.z) * b.nx + 1.8 * Math.sin(0.14 * Math.max(0, bank));
      const stripe = smooth(-7, -2, bank) * (1 - smooth(15, 34, bank));
      mask[k] = Math.max(path, stripe * (1 - smooth(0.6, 2.9, Math.abs(lane))));
    }
    mask[k + 1] = fade;
    mask[k + 2] = shore;
    return [x, y, z, tone];
  });
  geo.setAttribute('blend', new T.BufferAttribute(mask, 3));
  // Topology and mask only have to agree during construction.
  relief.margin = null;
  // Lambert lighting and the shared directional shadow, with continuous world-space ground layers.
  const material = new T.MeshLambertMaterial({ vertexColors: true, map: wood ? maps.forest : maps.grass });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.road = { value: city ? maps.stone : maps.trail };
    if (id === 'mead' || id === 'scar') shader.uniforms.paving = { value: maps.stone };
    if (city) shader.uniforms.trail = { value: maps.trail };
    if (rise) shader.uniforms.pineFloor = { value: maps.forest };
    shader.uniforms.moss = { value: maps.moss };
    shader.uniforms.cliff = { value: maps.rock };
    shader.uniforms.shadowing = { value: shade.texture };
    shader.vertexShader =
      'attribute vec3 blend; varying vec3 vBlend; varying vec3 vGround; varying float vCliff;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      vBlend = blend;
      vGround = position.xyz;
      vCliff = smoothstep(0.083,0.26,1.0-normal.y);`
      );
    shader.fragmentShader =
      `
    varying vec3 vBlend;
    varying vec3 vGround;
    varying float vCliff;
    uniform sampler2D road;
    ${city ? 'uniform sampler2D trail;' : ''}
    ${rise ? 'uniform sampler2D pineFloor;' : ''}
    ${id === 'mead' || id === 'scar' ? 'uniform sampler2D paving;' : ''}
    uniform sampler2D moss;
    uniform sampler2D cliff;
    uniform sampler2D shadowing;
    ` +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
      vec2 p = vGround.xz;
      vec2 uvField = p ${relief.view ? '+vec2(0.,' + origins[id][1].toFixed(1) + ')' : ''};
      vec3 turf = texture2D(map,uvField*0.182).rgb;
      ${rise ? `float wood = ${woodlandBlend}; turf = mix(turf, texture2D(pineFloor,p*0.182).rgb,wood);` : ''}
      vec3 shade = texture2D(moss,uvField*0.043).rgb;
      vec3 loam = texture2D(road,uvField*${city ? '0.293' : '0.241'}).rgb;
      vec3 rock = texture2D(cliff,vec2((p.x+p.y*0.48)*0.097,-vGround.y*0.124)).rgb;
      vec3 grainB = texture2D(cliff,vec2(p.y*0.132-p.x*0.04,vGround.y*0.094+p.x*0.017)).rgb;
      rock=mix(rock,grainB,0.46);
      float grain = dot(turf,vec3(0.3,0.6,0.1));
      float fleck = dot(shade,vec3(0.27,0.6,0.13));
      float path = smoothstep(0.18,0.75,vBlend.x+(grain-0.2)*0.94+(fleck-0.07)*1.09);
      vec3 grass = turf * mix(vec3(0.778,1.14,0.84),vec3(0.75,0.73,0.68),${rise ? 'wood' : wood ? '1.' : '0.'});
      grass = mix(grass,shade*vec3(1.66,1.945,1.74),0.32+0.2*fleck);
      grass *= 0.80 + smoothstep(0.026,0.24,fleck)*0.45;
      vec3 field = mix(grass,loam*${city ? 'vec3(1.13,1.06,1.0)' : 'vec3(1.29,1.53,1.87)'},path);
      float cliffLight = dot(rock,vec3(0.33,0.57,0.10));
      vec3 stone = cliffLight*vec3(1.38,1.29,1.22)*(0.73+fleck*2.17);
      float ledge = smoothstep(0.26,0.75,vCliff+0.085+fleck*0.92-grain*0.86);
      field = mix(field,stone,max(ledge,vBlend.z*0.76));
      field *= mix(vec3(1.),vec3(0.99,0.95,1.14),1.0-vBlend.y);
      ${
        id === 'rookfast'
          ? `
        vec2 lanes=abs(p-vec2(8.,-2.5))-vec2(35.,23.5);
        float plaza=min(abs(max(lanes.x,lanes.y)),length(vec2(p.x,min(0.,p.y-21.))));
        float edge=abs(plaza-2.35);
        field=mix(field,field*vec3(1.18,0.72,0.60),1.-smoothstep(0.07,0.15,edge));
        field=mix(field,grass, smoothstep(29.,31.,-p.y)*(1.-smoothstep(36.,38.,-p.y)));
      `
          : id === 'city'
            ? foundryMark +
              `
        // A short stretch of the Downs is visible from the last flagstones.
        float beyond=smoothstep(32.,36.,-p.y)*(1.-smoothstep(65.,90.,-p.y));
        float lane=abs(p.x-3.1*sin((-p.y-34.)*0.101));
        float track=1.-smoothstep(1.12,2.43,lane-0.68*grain-0.83*fleck);
        field=mix(field,texture2D(trail,p*0.231).rgb*vec3(1.29,1.53,1.87),beyond*track);
      `
            : ''
      }
      ${
        id === 'stair' || id === 'downs'
          ? `
        float salt = smoothstep(0.35,0.55,grain + fleck + 0.10*sin(vGround.y*3.3));
        vec3 clay = (loam*0.8 + rock*0.46) * vec3(1.39,0.89,0.72);
        vec3 steppe = mix(mix(clay, vec3(0.84,0.77,0.67), salt*0.86), loam*vec3(1.57,1.56,1.44),path);
        steppe = mix(steppe,stone*vec3(1.42,0.78,0.56),ledge);
        float saltCountry = ${id === 'stair' ? '1.-smoothstep(79.,98.,p.x)' : 'smoothstep(91.,116.,-p.x)'};
        field = mix(field,steppe,saltCountry);
      `
          : id === 'mead' || id === 'scar'
            ? `
        float pave = smoothstep(135.,232.,${mile(id, 0).toFixed(1)}-p.y+9.*(loam.r-0.36));
        vec3 blocks=texture2D(paving,uvField*0.262).rgb*vec3(1.33,1.18,1.06);
        field=mix(field,blocks,path*pave);
        field*=mix(vec3(1.),vec3(1.12,1.,0.91),pave);
      `
            : id === 'mere' || id === 'rush'
              ? `
        float dry = ${id === 'rush' ? 'smoothstep(0.,74.,44.-p.y)' : '0.'};
        field = mix(field * mix(vec3(0.76,0.89,1.09),vec3(1.),dry), rock*vec3(0.41,0.65,0.78),
          (1.-smoothstep(0.0,0.46,vGround.y))*(1.-path));
      `
              : ''
      }
      float contact = texture2D(shadowing,p/512.+0.5).r;
      diffuseColor.rgb *= field * max(0.27,contact);
    `
      );
  };
  material.customProgramCacheKey = () => id;
  const surface = patches(geo, material, lookup, lookup, 6, 6);
  for (const part of surface.children) {
    part.receiveShadow = true;
    // Opaque characters and architecture can reject costly terrain fragments.
    part.renderOrder = 0.5;
  }
  return surface;
}
