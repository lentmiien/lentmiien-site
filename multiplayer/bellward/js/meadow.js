import * as T from '../vendor/three.module.min.js';
import { Cards, randomSequence } from './geometry.js';
import { foliageMaterial } from './foliage.js';
import { woodlandBlend } from './terrain.js';
import './field.js';

const { clamp, northRoad } = globalThis.BellwardField;

// Four different tufts share an atlas. Individual curved blades run from a dark base to a sunlit tip.
export function grassAtlas() {
  const image = document.createElement('canvas');
  image.width = 1024;
  image.height = 256;
  const c = image.getContext('2d');
  const random = randomSequence(2821);
  for (let row = 0; row < 4; row++) {
    const start = row * 256;
    c.save();
    c.beginPath();
    c.rect(start + 4, 0, 248, 256);
    c.clip();
    for (let i = 0; i < 93; i++) {
      const x = start + 128 + (random() - 0.5) * 181;
      const h = (0.28 + random() ** 1.6 * 0.66) * 252;
      const w = 1.6 + random() * 3.62;
      const shift = (random() - 0.5) * 132 - (x - start - 128) * 0.08 + 10;
      const top = x + shift;
      const bend = x + shift * 0.34;
      const shade = 0.61 + random() * 0.38;
      const paint = c.createLinearGradient(x, 256, top, 256 - h);
      paint.addColorStop(0, '#899378');
      paint.addColorStop(0.59, 'rgb(' + [shade * 198, shade * 209, shade * 171].join(',') + ')');
      paint.addColorStop(1, 'rgb(' + [shade * 245, shade * 250, shade * 202].join(',') + ')');
      c.beginPath();
      c.moveTo(x - w / 2, 256);
      c.quadraticCurveTo(bend - w * 0.6, 256 - h * 0.81, top, 256 - h);
      c.quadraticCurveTo(bend + w * 0.47, 256 - h * 0.85, x + w / 2, 256);
      c.fillStyle = paint;
      c.fill();
    }
    if (row > 1)
      for (let j = 0; j < (row === 2 ? 4 : 9); j++) {
        const x = start + 35 + random() * 170;
        const y = 29 + random() * 87;
        c.beginPath();
        c.moveTo(x - 12, 256);
        c.quadraticCurveTo(x - 18, 145, x, y);
        c.strokeStyle = '#bbc391';
        c.lineWidth = 2.1;
        c.stroke();
        if (row === 2) {
          c.fillStyle = '#f2ce91';
          for (let t = 0; t < 9; t++) {
            c.beginPath();
            c.ellipse(
              x + (t % 2 ? 1 : -1) * 1.5 - t * 0.73,
              y + 4 * t,
              1.4,
              4.8,
              t % 2 ? 0.54 : -0.59,
              0,
              Math.PI * 2
            );
            c.fill();
          }
        } else {
          c.fillStyle = '#fffcf6';
          for (let i = 0; i < 6; i++) {
            const a = (i / 3) * Math.PI;
            c.beginPath();
            c.ellipse(x + Math.cos(a) * 5, y + Math.sin(a) * 4, 5, 2.65, a, 0, Math.PI * 2);
            c.fill();
          }
          c.fillStyle = '#ffc453';
          c.beginPath();
          c.arc(x, y, 3.2, 0, Math.PI * 2);
          c.fill();
        }
      }
    c.restore();
  }
  const map = new T.CanvasTexture(image);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}

// RG packs height in 1/512 metre steps. BA describe path clearance and patches.
function growthMap({ surface, id, trailDistance }) {
  const n = 320;
  const field = new Uint8Array(n * n * 4);
  const heights = new Float32Array((n + 1) ** 2);
  for (let v = 0; v <= n; v++)
    for (let u = 0; u <= n; u++) {
      heights[v * (n + 1) + u] = surface(((u - n / 2) * 192) / n, ((v - n / 2) * 192) / n);
    }
  for (let v = 0; v < n; v++)
    for (let u = 0; u < n; u++) {
      const x = ((u - n / 2) * 192) / n,
        z = ((v - n / 2) * 192) / n;
      const k = v * (n + 1) + u,
        h = heights[k];
      const elevation = Math.round((h + 40) * 512);
      const distance = trailDistance(x, z);
      const border = (id === 'mead' ? 1.8 : 0.92) + 0.19 * Math.cos(z * 0.35) + 0.23 * Math.sin(z * 0.54);
      const slope = Math.max(Math.abs(heights[k + 1] - h), Math.abs(heights[k + n + 1] - h));
      const growth = clamp((distance - border + 0.21) * 1.3, 0, 1) * clamp(2.5 - slope * 5, 0, 1);
      const growthFactor =
        0.58 +
        0.13 * Math.sin(x * 0.68 + z) +
        0.15 * Math.cos(x * 0.81 - z * 0.63) +
        0.14 * Math.sin(z * 1.58 + x * 0.75);
      const a = (v * n + u) * 4;
      field[a] = elevation >> 8;
      field[a + 1] = elevation & 255;
      const density =
        id === 'stair'
          ? clamp((growthFactor - 0.58) * 2.7, 0, 0.76)
          : id === 'mere' || id === 'rush'
            ? clamp((h - 0.05) * 3, 0, 1)
            : 1;
      field[a + 2] = growth * density * 255;
      field[a + 3] = growthFactor * 255;
    }
  const map = new T.DataTexture(field, n, n);
  map.magFilter = map.minFilter = T.LinearFilter;
  map.needsUpdate = true;
  return map;
}

// In town the pasture is visible only along the last few metres of road.
// A small fixed patch shares the atlas without a field-sized growth map.
function verge(group, relief, map) {
  const random = randomSequence(7584);
  const tufts = new Cards();
  for (let i = 0; i < 1740; i++) {
    const z = -34 - random() * 32;
    const x = (i % 2 ? 1 : -1) * (1.7 + random() * 12) + 3.1 * Math.sin((-z - 34) * 0.101);
    const y = relief.surface(x, z) - 0.072;
    const length = 0.29 + random() * 0.36;
    const h = 0.23 + random() * 0.34;
    const index = i % 21 === 0 ? 3 : i % 13 === 0 ? 2 : i % 2;
    const a = random() * Math.PI;
    const tint = new T.Color(index === 3 ? 0xf3efdf : 0xe2db89).multiplyScalar(0.71 + random() * 0.56);
    tufts.append(
      [x, y, z],
      [x + 0.03, y + h, z],
      [length * Math.sin(a), 0, length * Math.cos(a)],
      0x4e4928,
      tint,
      [0, 1, 0]
    );
    for (let j = tufts.uv.length - 8; j < tufts.uv.length; j += 2) tufts.uv[j] = (tufts.uv[j] + index) * 0.25;
  }
  const edge = new T.Mesh(tufts.build(), foliageMaterial(map));
  edge.receiveShadow = true;
  group.add(edge);
}

export function meadow(group, relief, maps) {
  if (relief.city) {
    verge(group, relief, maps.blades);
    return null;
  }
  const growth = growthMap(relief);
  const random = randomSequence(987);
  const cards = new Cards();
  for (const [x, z] of [
    [0.53, 0],
    [0, 0.53]
  ]) {
    cards.append([0, 0, 0], [0, 1, 0], [x, 0, z], 0x9a9d88, 0xffffff, [0, 1, 0]);
  }
  const tuft = new T.InstancedBufferGeometry().copy(cards.build());
  // Shorten the patch on the salt crust, shallows and smaller north-road
  // fields. Keep the same number of seeds per square metre underfoot.
  const span = relief.id === 'stair' ? 27 : northRoad(relief.id) ? 30 : relief.id === 'mere' ? 32 : 36;
  const count = Math.round(12300 * (span / 36) ** 2);
  const seeds = [];
  for (let i = 0; i < count; i++) seeds.push(random(), random(), random(), random() * (i % 3 ? -1 : 1));
  tuft.setAttribute('seed', new T.InstancedBufferAttribute(new Float32Array(seeds), 4));
  tuft.instanceCount = count;
  const mat = foliageMaterial(maps.blades, 0.313);
  const wind = { value: 0 },
    focus = { value: new T.Vector2(1000, 1000) },
    extent = { value: span };
  const light = mat.onBeforeCompile;
  mat.onBeforeCompile = (program) => {
    light(program);
    Object.assign(program.uniforms, {
      growth: { value: growth },
      contact: { value: relief.shade.texture },
      wind,
      focus,
      extent
    });
    // Wrap a stable square of tufts around the camera. Fade at its edge before recycling a row.
    program.vertexShader =
      `
      attribute vec4 seed;
      uniform sampler2D growth;
      uniform sampler2D contact;
      uniform vec2 focus;
      uniform float wind;
      uniform float extent;
    ` +
      program.vertexShader.replace(
        '#include <begin_vertex>',
        `
      bool farTuft=seed.w>0.;
      float area=farTuft?extent*2.6:extent;
      vec2 p=seed.xy*area;
      vec2 delta=mod(p-cameraPosition.xz,area)-0.5*area;
      p=cameraPosition.xz+delta;
      float fade = 1.-smoothstep(area*0.22,area*0.49,length(delta));
      if(farTuft)fade*=smoothstep(area*0.07,area*0.135,length(delta));
      vec4 sampleField=texture2D(growth,p/192.+vec2(0.5015625));
      float growthFactor=sampleField.a;
      float density=sampleField.b*fade*smoothstep(0.30,1.22,length(focus-p));
      float height=(0.16+0.299*seed.z+0.237*growthFactor)*density;
      float width=(0.58+0.44*abs(seed.w))*density*(farTuft?1.68:1.);
      float a=seed.z*19.+seed.y*12.,c=cos(a),s=sin(a);
      vec2 foot=mat2(c,s,-s,c)*position.xz*width;
      // Ground both corners on the slope. A wide tuft pivoting around its middle shows a dark rectangle.
      vec2 encoded=texture2D(growth,(p+foot)/192.+vec2(0.5015625)).rg;
      float y=dot(encoded,vec2(65280.,255.))/512.-40.;
      float bend=0.047*sin(wind*1.9+p.x*1.2+p.y*0.8)+0.036*sin(2.7*p.x+1.8*wind);
      vec3 transformed=vec3(p.x+foot.x+position.y*bend,y-0.048+position.y*height,p.y+foot.y);
      float variety=abs(seed.w)>0.967&&growthFactor>0.58?3.:abs(seed.w)>0.921?2.:floor(abs(seed.w)*2.);
      vMapUv.x=(variety+uv.x)*0.25;
      float wood=${relief.id === 'rise' ? woodlandBlend : relief.wood ? '1.' : '0.'};
      vec3 golden=mix(vec3(0.89,0.651,0.205),vec3(0.54,0.35,0.11),wood);
      vec3 green=mix(vec3(0.376,0.506,0.159),vec3(0.21,0.4,0.14),wood);
      vec3 tint=mix(golden,green,min(1.,growthFactor*0.82+seed.z*0.29));
      float variation=(0.48+growthFactor*0.36+seed.z*0.41)*max(0.31,texture2D(contact,p/512.+0.5).r);
      vColor.rgb *= mix(tint,vec3(1.),variety==3.?0.56:0.)*variation;
    `
      );
    if (relief.id === 'stair')
      program.vertexShader = program.vertexShader.replace('0.376,0.506,0.159', '0.66,0.39,0.12');
    if (relief.id === 'rush')
      program.vertexShader = program.vertexShader.replace(
        'vec3(0.376,0.506,0.159)',
        'mix(vec3(0.18,0.36,0.32),vec3(0.376,0.506,0.159),smoothstep(-36.,41.,-p.y))'
      );
    if (relief.id === 'mere')
      program.vertexShader = program.vertexShader.replace('0.376,0.506,0.159', '0.18,0.36,0.32');
  };
  mat.customProgramCacheKey = () => relief.id + '-grass';
  const mesh = new T.Mesh(tuft, mat);
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  group.add(mesh);
  return {
    update(time, target) {
      wind.value = time;
      focus.value.set(target?.x ?? 1000, target?.z ?? 1000);
    },
    quality(reduced) {
      tuft.instanceCount = reduced ? 5100 : count;
      extent.value = reduced ? 24 : span;
    },
    dispose() {
      growth.dispose();
    }
  };
}
