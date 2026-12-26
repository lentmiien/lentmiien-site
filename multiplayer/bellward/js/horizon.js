import * as T from '../vendor/three.module.min.js';
import { Parts, randomSequence, sheet, patches } from './geometry.js';
import './field.js';
import { rampart } from './rampart.js';

const { project, arches } = globalThis.BellwardField;

const circle = Math.PI * 2;

export function heavens(texture) {
  const sky = new T.Mesh(
    new T.SphereGeometry(1100, 48, 24),
    new T.ShaderMaterial({
      uniforms: { panorama: { value: texture } },
      side: T.BackSide,
      depthWrite: false,
      vertexShader: `
      varying vec3 ray;
      void main(){
        ray=position;
        gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+position,1.);
      }`,
      fragmentShader: `
      uniform sampler2D panorama;
      varying vec3 ray;
      void main(){
        vec3 d=normalize(ray);
        float u=atan(d.x,-d.z)*0.159154943+0.177;
        float v=asin(max(0.,d.y))*0.636619772;
        v = 1. - pow(1.-v,1.34);
        vec3 sky=texture2D(panorama,vec2(u,v)).rgb;
        sky=mix(sky,sky*vec3(0.99,0.97,0.93),0.72);
        sky=mix(vec3(0.75,0.79,0.84),sky,smoothstep(-0.022,0.122,d.y));
        gl_FragColor=vec4(sky,1.);
        #include <colorspace_fragment>
      }`
    })
  );
  sky.frustumCulled = false;
  sky.renderOrder = 2;
  return sky;
}

// A small, static height texture estimates which part of the opposite bank is reflected.
// This keeps the sky, shoreline and wind in one water pass without redrawing the scene.
function waterPlane(relief, maps) {
  const height = relief.water;
  const n = 224,
    range = 448;
  const data = new Uint8Array(n * n);
  for (let v = 0; v < n; v++)
    for (let u = 0; u < n; u++) {
      const h = relief.surface(((u + 0.5) * range) / n - range / 2, ((v + 0.5) * range) / n - range / 2);
      data[v * n + u] = Math.max(0, Math.min(255, (h - height + 12) * 4));
    }
  const bank = new T.DataTexture(data, n, n, T.RedFormat);
  bank.magFilter = bank.minFilter = T.LinearFilter;
  bank.needsUpdate = true;
  const uniform = { value: 0 };
  const beacons = relief.zone.solids.filter((s) => s.kind === 'beacon');
  const lights = beacons.map(({ x, z }) => new T.Vector3(x, z, 0));
  const surface = new T.Mesh(
    new T.PlaneGeometry(1000, 1000),
    new T.ShaderMaterial({
      defines: beacons.length ? { SHORE_LIGHTS: beacons.length } : {},
      uniforms: {
        seconds: uniform,
        lights: { value: lights },
        bank: { value: bank },
        ripples: { value: maps.rock },
        sky: { value: maps.sky },
        mist: { value: relief.wood ? 0.000125 : 0.0000074 },
        air: { value: new T.Color(relief.wood ? 0x97afb2 : 0xb1c4db) }
      },
      vertexShader: `
      varying vec3 point;
      void main(){
        point=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
      }`,
      fragmentShader: `
      uniform float seconds;
      uniform sampler2D bank;
      uniform sampler2D ripples;
      uniform sampler2D sky;
      uniform float mist;
      uniform vec3 air;
      varying vec3 point;
      #ifdef SHORE_LIGHTS
      uniform vec3 lights[SHORE_LIGHTS];
      // The current carries broken amber reflections back towards each post.
      float upstream(vec2 p, vec3 lamp, float chop) {
        vec2 delta = p - lamp.xy;
        vec2 axis = normalize(lamp.xy);
        float along = dot(delta, axis);
        float across = dot(delta, vec2(-axis.y, axis.x)) + 0.19 * chop;
        float spread = 0.46 + max(0., along) * 0.13;
        float reach = smoothstep(0., 3., along) * (1. - smoothstep(8., 24., along));
        float streak = sin(along * 4.7 + seconds * 3.6 + chop * 1.5);
        return lamp.z * reach * (1. - smoothstep(0., spread, abs(across)))
          * (0.24 + 0.85 * smoothstep(0.4, 1., streak));
      }
      #endif
      float bankHeight(vec2 point){
        return texture2D(bank,point/448.+0.5).r*63.75-12.;
      }
      void main(){
        vec3 view=cameraPosition-point;
        vec2 p=point.xz;
        vec2 waves=texture2D(ripples,p*vec2(0.077,0.351)+vec2(0.041,-0.023)*seconds).rg;
        waves+=texture2D(ripples,p.yx*vec2(0.042,0.127)+vec2(0.008,0.017)*seconds).br;
        float chop=sin(p.x*0.61+p.y*2.31+1.39*seconds+1.73*waves.x);
        chop+=sin(p.x*1.43-p.y*0.84+1.92*seconds+1.65*waves.y);
        float scale=1.-smoothstep(0.33,2.,length(fwidth(p)));
        waves=clamp((waves-0.31)*1.59,-0.52,0.7);
        waves+=vec2(chop*0.069,chop*0.13)*scale;
        float shore=smoothstep(-2.3,0.,bankHeight(p));
        vec3 ray=reflect(-normalize(view),normalize(vec3(waves.x*0.131,1.,waves.y*0.106)));
        float a=atan(ray.x,-ray.z)*0.159154943+0.177;
        vec3 clouds=texture2D(sky,vec2(a,clamp(ray.y*1.3,0.032,0.96))).rgb;
        float ground=0., range=0.;
        for(int i=1; i<=8; i++){
          float t=float(i)*float(i)*1.61;
          float h=bankHeight(p+t*ray.xz)-t*max(0.002,ray.y);
          float hit=(1.-ground)*smoothstep(-1.2,3.1,h);
          range+=hit*t;
          ground+=hit;
        }
        vec2 side=p+range*ray.xz;
        vec2 slope=vec2(bankHeight(side+vec2(3.,0.))-bankHeight(side-vec2(3.,0.)),
          bankHeight(side+vec2(0.,3.))-bankHeight(side-vec2(0.,3.)));
        vec3 hill=mix(vec3(0.09,0.145,0.08),vec3(0.09,0.106,0.137),smoothstep(0.7,6.,length(slope)));
        hill*=0.88+0.52*dot(normalize(vec3(-slope.x,5.,-slope.y)),vec3(0.6,0.68,0.35));
        hill*=0.74+texture2D(ripples,vec2(side.x+side.y*0.72,range*ray.y)*0.029).g*1.79;
        vec3 reflected=mix(clouds*vec3(0.55,0.67,0.77),hill,ground);
        float edge=pow(1.-abs(normalize(view).y),4.);
        vec3 colour=mix(vec3(0.027,0.097,0.107),reflected,0.34+edge*0.52);
        float glint=pow(max(0.,dot(ray,normalize(vec3(27.,32.,15.)))),68.);
        colour+=waves.x*0.033+glint*0.48+scale*0.046*max(chop+waves.y-1.17,0.);
        colour=mix(colour,vec3(0.083,0.165,0.132),shore*0.54);
        #ifdef SHORE_LIGHTS
        for (int i = 0; i < SHORE_LIGHTS; i++)
          colour += vec3(1.15, 0.55, 0.09) * upstream(p, lights[i], chop);
        #endif
        colour=mix(colour,air,1.-exp(-mist*dot(view,view)));
        gl_FragColor=vec4(colour,1.);
        #include <colorspace_fragment>
      }`
    })
  );
  surface.rotation.x = -Math.PI / 2;
  surface.position.y = height;
  surface.renderOrder = 1;
  surface.material.addEventListener('dispose', () => bank.dispose());
  return {
    surface,
    update(time, me) {
      uniform.value = time;
      for (const [i, beacon] of beacons.entries()) {
        lights[i].z = globalThis.BellwardField.restored(me, beacon.id) ? 1 : 0;
      }
    }
  };
}

// Three relief bands with a common north bearing. The Twin Needles stay on
// the skyline when travelling. Ridges nearer the eye move against them.
export function mountains(maps) {
  const peaks = new Parts();
  const columns = 830,
    rows = 6;
  for (let layer = 0; layer < 3; layer++) {
    // Keep even the lower slopes outside the terrain, including the
    // eastern shore behind the Seven Arches.
    const r = [595, 754, 937][layer];
    const near = new T.Color([0x657a83, 0x8396a7, 0x99a6b7][layer]);
    const air = new T.Color(0xced4dc);
    const random = randomSequence(372 + layer * 147);
    const ridge = [];
    for (let i = 0; i < 37; i++) ridge.push((0.63 + random() * 0.55) * [39, 63, 81][layer]);
    const summit = (a) => {
      const loc = (a / circle) * ridge.length,
        i = Math.floor(loc),
        k = loc - i;
      const ledge = ridge[i % ridge.length] * (1 - k) + ridge[(i + 1) % ridge.length] * k;
      const needle = (centre, width) => Math.max(0, 1 - (Math.abs(Math.sin((a - centre) * 0.5)) * 2) / width);
      const twin = layer === 2 ? needle(0.012, 0.089) * 27 + needle(0.091, 0.072) * 21 : 0;
      return (
        ledge +
        twin +
        Math.cos(32 * a + layer * 1.8) * 4 -
        Math.abs(Math.sin(39 * a)) * 3.5 +
        Math.sin(81 * a) * 1.7 +
        Math.sin(147 * a + 0.7) * 1.1 +
        Math.cos(266 * a + 0.7) * 0.79
      );
    };
    const mountain = sheet(columns, rows, (u, v) => {
      const t = u === 1 ? 0 : circle * u;
      const drift = (1 - v) * 0.053;
      const a = t + drift * Math.sin(9 * t + layer);
      const fold = Math.sin(t * 13 + v + layer) + Math.cos(t * 29 - v * 3) + 0.43 * Math.sin(t * 58 - v * 10);
      const gorge = Math.abs(Math.sin(t * 42 + Math.cos(t * 18) * 0.53 - v * 2));
      const crest = summit(t) + (u === 0 || u === 1 ? 0 : random() * 3 - 1.5);
      const radius = r * (0.86 + 0.14 * v) + fold * 12 + gorge * 9;
      const y = -29 + (29 + crest * 1.32) * v + fold * 2.72 - gorge * 5;
      const tint = near.clone().lerp(air, (1 - v) * 0.4);
      return [Math.sin(a) * radius, y, -Math.cos(a) * radius, tint];
    });
    peaks.add(mountain);
  }
  const material = new T.MeshBasicMaterial({ map: maps.rock, vertexColors: true, side: T.DoubleSide, fog: false });
  material.onBeforeCompile = (program) => {
    program.vertexShader =
      'varying vec3 ridge; varying vec3 facet;\n' +
      program.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      ridge=position;
      facet=normal*sign(dot(-position.xz,normal.xz));
    `
      );
    program.fragmentShader =
      'varying vec3 ridge; varying vec3 facet;\n' +
      program.fragmentShader.replace(
        '#include <map_fragment>',
        `
      vec3 n=normalize(facet);
      float light=dot(n,vec3(0.648,0.69,0.321));
      float mineral=texture2D(map,vec2(ridge.x-ridge.z*0.83,ridge.y)*vec2(0.037,0.019)).r;
      float shoulder=texture2D(map,(ridge.xz+ridge.y*0.33)*0.009).g;
      float mist=smoothstep(240.,720.,length(ridge-cameraPosition));
      float mineralB=texture2D(map,(ridge.xz-ridge.zx*0.84+ridge.y*0.14)*0.023).g;
      float weather=light*0.29+clamp((mineral+mineralB-0.26)*0.89,-0.22,0.26)+shoulder*0.32;
      diffuseColor.rgb*=(0.81+weather*(1.-mist*0.48));
      float ice=smoothstep(91.,119.,ridge.y+mineral*43.+n.y*11.-shoulder*17.);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.51,1.46,1.41)*(0.91+0.19*light),ice*0.65);
    `
      );
  };
  return patches(peaks.finish(material).geometry, material, columns, rows, 14, 1);
}

const limestone = 0xb1a993;
const sandstone = 0x897566;
const slate = 0x343b4a;

function spire(p, x, y, z, h, r, trim, roof = true) {
  p.beam(limestone, [x, y - 3, z], [x, y + h, z], r * 1.05, r, 10);
  p.beam(sandstone, [x, y + h - 1, z], [x, y + h, z], r, r * 1.21, 10);
  p.beam(limestone, [x, y + h, z], [x, y + h + 1, z], r * 1.21, r * 1.21, 10);
  if (roof) {
    p.beam(slate, [x, y + h + 1, z], [x, y + h + 1 + trim, z], r * 1.17, 0.038, 10);
    p.beam(0xbc9652, [x, y + h + trim, z], [x, y + h + trim + 2, z], 0.2, 0.045);
  }
  for (let i = 0; i < 6; i++) {
    const a = (i * circle) / 6;
    p.box(0x494046, x + Math.sin(a) * r, y + h - 2.7, z + Math.cos(a) * r, 0.43, 1.84, r * 0.24, [0, a, 0]);
    if (h > 12)
      p.box(0x473e41, x + Math.sin(a) * r * 1.03, y + h - 6.35, z + Math.cos(a) * r * 1.03, 0.42, 1.46, r * 0.18, [
        0,
        a,
        0
      ]);
    if (!roof) p.box(limestone, x + Math.sin(a) * r, y + h + 1.2, z + Math.cos(a) * r, 1.4, 1.25, 1, [0, a, 0]);
  }
}

export function keep(p, x, z) {
  for (const [u, v, w, h, d] of [
    [0, -4, 24, 11, 13],
    [-7, 5, 17, 8, 9],
    [7, -2, 10, 13, 20],
    [0, 0, 8, 15, 8]
  ]) {
    p.box(limestone, x + u, 20 + h / 2, z + v, w, h, d);
    p.add(
      new T.CylinderGeometry(0.13, 1, 4, 4).rotateY(Math.PI / 4).scale(w * 0.8, 1, d * 0.82),
      slate,
      x + u,
      22 + h,
      z + v
    );
  }
  for (const [dx, dz, height, radius, cone] of [
    [-20, 0, 8, 1.83, 5],
    [-14, -6, 12, 1.72, 8],
    [-7, 1, 24, 2.47, 12],
    [1, -7, 31, 2.91, 15],
    [11, 1, 22, 2.41, 11],
    [16, 1, 10, 1.83, 7],
    [14, -10, 11, 1.71, 6],
    [0, 6, 11, 1.65, 4]
  ]) {
    spire(p, x + dx, 21, z + dz, height, radius, cone);
  }
  const ring = [];
  for (let i = 0; i < 12; i++) {
    const a = (i * circle) / 12;
    ring.push([x + 24 * Math.sin(a), z + 16 * Math.cos(a)]);
  }
  for (let i = 0; i < 12; i++) {
    const [ax, az] = ring[i],
      [bx, bz] = ring[(i + 1) % 12];
    p.box(sandstone, (ax + bx) / 2, 20, (az + bz) / 2, Math.hypot(ax - bx, az - bz), 11, 1.7, [
      0,
      Math.atan2(az - bz, bx - ax),
      0
    ]);
    for (let j = 1; j < 5; j++)
      p.box(limestone, ax + ((bx - ax) * j) / 5, 25.53, az + ((bz - az) * j) / 5, 1.05, 1.2, 1.54);
    spire(p, ax, 17, az, 8 + Math.sin(i * 4.1), 1.48, 4.5, i % 3 === 0);
  }
}

function bridge(p, id) {
  const [x, z] = project(id, arches.start);
  const [end] = project(id, arches.end);
  const { span, count } = arches;
  p.box(sandstone, x + (span * count) / 2, 17.5, z, span * count, 1.65, 4.8);
  p.box(limestone, x + (span * count) / 2, 18.5, z, span * count, 0.76, 5.2);
  for (let i = 0; i <= count; i++) {
    const u = x + span * i;
    p.box(sandstone, u, 1, z, 2.4, 33, 4);
    p.box(limestone, u, 12, z, 3.1, 0.9, 4.6);
    p.box(limestone, u, 19.2, z, 1, 1.1, 4.7);
    if (i === count) break;
    for (const side of [-1, 1]) {
      // The outside of each segment is the deck, the lower edge is a semicircle.
      p.add(
        sheet(10, 1, (t, v) => [
          u + 6 - 4.86 * Math.cos(Math.PI * t),
          v ? 17 : 12.1 + 4.86 * Math.sin(Math.PI * t),
          z + side * 2,
          limestone
        ])
      );
    }
    for (let j = 0; j < 10; j++) {
      const a = ((j + 0.5) * Math.PI) / 10;
      p.box(sandstone, u + 6 - 5.03 * Math.cos(a), 12.1 + 5.03 * Math.sin(a), z, 0.67, 1.74, 4.13, [0, 0, -a]);
    }
  }
  spire(p, end, 2, z, 20, 2.51, 8);
  spire(p, end + 5, 6, z - 4, 12, 1.43, 5);
  p.box(sandstone, end + 2, 12, z - 1, 8, 10, 6);
}

function stonework(group, relief, maps) {
  const {
    id,
    keep: [x, z],
    surface,
    view
  } = relief;
  if (view) {
    const city = new Parts();
    keep(city, x, z);
    if (id === 'rookfast' || id === 'mead') {
      // Close the gap below the curtain, normally hidden by the distant hill.
      city.add(new T.CylinderGeometry(1, 1, 8, 12).scale(24, 1, 16), sandstone, x, 17, z);
    }
    bridge(city, id);
    const mesh = city.finish(weatheredStone(maps));
    mesh.name = 'Rookfast · Seven Arches';
    mesh.castShadow = mesh.receiveShadow = false;
    group.add(mesh);
    rampart(group, relief, maps, weatheredStone(maps));
  }
  // A handful of broken watch posts along the old roads. Do not repeat
  // the same four ruins around every playable field.
  const stone = new Parts();
  for (const [east, south, h] of [
    [-124, -210, 9],
    [-210, 61, 12],
    [211, -117, 8],
    [-180, -518, 10],
    [-205, -819, 9],
    [356, -605, 13]
  ]) {
    const [u, v] = project(id, [east, south]);
    if (Math.hypot(u, v) > 284 || relief.outside(u, v) < 40) continue;
    const y = surface(u, v);
    if (y < relief.water + 1) continue;
    spire(stone, u, y, v, h, 3, 8, false);
    stone.box(sandstone, u + 4, y + 2, v + 3, 10, 8, 6);
  }
  if (stone.geometries.length) {
    const mesh = stone.finish(weatheredStone(maps));
    mesh.castShadow = mesh.receiveShadow = false;
    group.add(mesh);
  }
}

export function weatheredStone(maps) {
  const masonry = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, map: maps.stone });
  masonry.onBeforeCompile = (program) => {
    program.vertexShader =
      'varying vec3 location;\n' +
      program.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      location=position;
    `
      );
    program.fragmentShader =
      'varying vec3 location;\n' +
      program.fragmentShader.replace(
        '#include <map_fragment>',
        `
      vec2 p=vec2(location.x+location.z*0.83,location.y);
      vec3 mortar=texture2D(map,p*0.175).rgb;
      float weather=texture2D(map,p*0.046+0.43).r;
      diffuseColor.rgb*=vec3(0.24,0.25,0.26)+mortar*1.21+weather*0.52;
    `
      );
  };
  return masonry;
}

export function distanceScenery(group, relief, maps) {
  const lake = waterPlane(relief, maps);
  group.add(lake.surface);
  stonework(group, relief, maps);
  return lake.update;
}
