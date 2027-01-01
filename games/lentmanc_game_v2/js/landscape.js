import * as T from 'three';
import { Batch, mesh, tau } from './geometry.js';

const { terrain, random, pathX, hasRiver } = AdventureField;
const palettes = {
  wood: [0xc1d5de, 0xffffff, 0xf6deaa, 0xb9cb7e],
  willow: [0xd4a38b, 0xeab198, 0xffa069, 0x887566],
  ash: [0xacb8c1, 0xbab2ae, 0xe6c39e, 0x968567],
  green: [0xa4d7dc, 0xd6ffff, 0xffe0a6, 0xa4ce8c],
  cinder: [0xaf6351, 0xba6a53, 0xff9f63, 0x674f52],
  city: [0xb4cddc, 0xffefe5, 0xffdfab, 0xd6c9be],
  frost: [0x666e9d, 0x645587, 0xd1c9ff, 0xecfaff],
  veyra: [0xc6b8e4, 0xffd5ff, 0xbdfafa, 0x8dd5c8],
};
export function sky(scene, maps, field) {
  const { zone } = field;
  const [fog, tint, sunlight] = palettes[zone];
  scene.fog = new T.FogExp2(fog, zone === 'wood' ? 0.014 : 0.017);
  scene.background = new T.Color(fog);
  const dome = mesh(
    scene,
    new T.SphereGeometry(150, 48, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: {
        panorama: { value: maps.sky },
        tint: { value: new T.Color(tint) },
        haze: { value: new T.Color(fog) },
      },
      vertexShader: `
      varying vec3 direction;
      void main(){
        direction=position;
        gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
      }`,
      fragmentShader: `
      varying vec3 direction;
      uniform sampler2D panorama;
      uniform vec3 tint, haze;
      void main(){
        vec3 d=normalize(direction);
        vec2 uv=vec2(atan(d.x,-d.z)/6.283185+0.19,asin(max(d.y,0.))*0.63662);
        vec3 colour=texture2D(panorama,uv).rgb*tint;
        gl_FragColor=vec4(mix(haze,colour,smoothstep(-0.03,0.18,d.y)),1.);
        #include <colorspace_fragment>
      }`,
    })
  );
  dome.frustumCulled = false;
  dome.renderOrder = 2;
  const sun = new T.DirectionalLight(sunlight, zone === 'frost' ? 1.65 : 2.65);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.bias = -0.00025;
  sun.shadow.normalBias = 0.026;
  Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 17, bottom: -17, near: 1, far: 90 });
  sun.shadow.camera.updateProjectionMatrix();
  scene.add(sun, sun.target, new T.HemisphereLight(zone === 'frost' ? 0xd2daff : 0xe2efff, 0xbba78c, 1.48));
  const rand = random(531);
  const distant = new Batch(maps);
  for (let i = 0; i < 75; i++) {
    const angle = (i * tau) / 75;
    const x = Math.cos(angle),
      z = Math.sin(angle),
      r = 58 + rand() * 41,
      h = 6 + rand() ** 2 * 20;
    distant.rock(0x8496a7, x * r, -4, z * r, 11 + rand() * 10, h, 16, [0, angle, rand() * 0.45], 'rock');
    if (h > 25 || zone === 'frost')
      distant.rock(0xe2e9f1, x * r, -4 + h * 0.57, z * r, 6.4, h * 0.45, 7, [0, angle, 0.2]);
    if (zone === 'wood' || zone === 'green' || zone === 'veyra') {
      for (let j = 0; j < 6; j++) {
        const a = angle + rand() * 0.1,
          d = 32 + rand() * 11;
        if (zone === 'wood' && Math.sin(a) < -0.9) continue;
        distant.pole(
          zone === 'veyra' ? 0x375864 : 0x254d40,
          Math.cos(a) * d,
          rand() * 2,
          Math.sin(a) * d,
          2.4,
          6 + rand() * 7,
          0
        );
      }
    }
  }
  distant.finish(scene, false);
  return sun;
}

function trailDistance(zone, x, z) {
  let dist = Math.abs(x - pathX(zone, z));
  if (zone === 'wood') dist = Math.min(dist, Math.abs(z + 0.28 * x - 1.8) + Math.max(0, Math.abs(x) - 10));
  if (zone === 'willow' && z < -8) dist = Math.min(dist, Math.abs(Math.abs(x) + z + 8) * 0.8);
  if (zone === 'frost') dist = Math.min(dist, Math.abs(z - 2));
  return dist;
}

export function ground(scene, maps, field) {
  const { zone } = field;
  const groundColor = palettes[zone][3];
  const hard = zone === 'city' || zone === 'cinder' || zone === 'frost';
  const rand = random(341);
  const geo = new T.PlaneGeometry(88, 88, 176, 176).rotateX(-Math.PI / 2);
  const positions = geo.attributes.position;
  const colors = [],
    blends = [];
  const tone = new T.Color();
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i),
      z = positions.getZ(i);
    const distance = Math.hypot(x, z);
    const outside = Math.max(0, distance - 25);
    let y = terrain(zone, x, z);
    y +=
      outside *
      (zone === 'wood' && z < -18
        ? -0.38
        : zone === 'frost'
          ? -1.7
          : 0.27 + 0.28 * Math.sin(z * 0.48 + x * 0.29) + 0.14 * rand());
    if (hasRiver(zone)) y -= Math.max(0, Math.min(1, 2.45 - Math.abs(z - 2))) * 2.3;
    positions.setY(i, y);
    const path = trailDistance(zone, x, z);
    const variation = 0.94 + 0.11 * Math.sin(x * 0.73 + z * 0.6) + 0.087 * Math.sin(x * 0.2 - z * 0.3) + 0.1 * rand();
    const blend =
      zone === 'city' ? 0 : T.MathUtils.smoothstep(path + 0.56 * rand() + 0.22 * Math.sin(z * 1.3), 1.2, 2.44);
    blends.push(blend);
    tone.setHex(groundColor).multiplyScalar(variation * (hard ? 1.38 : 1.5));
    colors.push(tone.r, tone.g, tone.b);
  }
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geo.setAttribute('wild', new T.Float32BufferAttribute(blends, 1));
  geo.computeVertexNormals();
  const material = new T.MeshLambertMaterial({ vertexColors: true, map: zone === 'city' ? maps.stone : maps.trail });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.wildMap = { value: hard ? maps.rock : maps.grass };
    shader.vertexShader =
      'attribute float wild; varying float cover; varying vec2 land;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ncover=wild;land=position.xz;');
    shader.fragmentShader =
      'uniform sampler2D wildMap; varying float cover; varying vec2 land;\n' +
      shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
        vec3 meadow=texture2D(wildMap,land/5.).rgb;
        vec3 path=texture2D(map,land/4.).rgb;
        float shade=texture2D(wildMap,land/16.).g;
        float f=smoothstep(.02,.98,cover+(shade-.15)*.5);
        diffuseColor.rgb=mix(path,meadow,f);
        ${zone === 'frost' ? 'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.71,.8,.86),.69);' : ''}
      `
        )
        .replace(
          '#include <color_fragment>',
          `
        diffuseColor.rgb*=mix(${hard ? 'vColor.rgb' : 'vec3(1.07,.96,.81)'},vColor.rgb,f);
      `
        );
  };
  material.customProgramCacheKey = () => zone;
  const floor = mesh(scene, geo, material);
  floor.receiveShadow = true;
  if (!hard) meadow(scene, field, rand, maps);
  return floor;
}

function meadow(scene, field, rand, maps) {
  const { zone } = field;
  const blades = new Batch(maps);
  const color = new T.Color();
  const flower = new Batch({});
  for (let i = 0; i < 24000; i++) {
    const x = rand() * 60 - 30,
      z = rand() * 60 - 30;
    if (trailDistance(zone, x, z) < 1.22 + rand() * 0.81 || (hasRiver(zone) && Math.abs(z - 2) < 2.5)) continue;
    if (zone === 'ash' && Math.abs(x + 10) < 1.4 && z > -5 && z < -2) continue;
    const y = terrain(zone, x, z) - 0.037;
    const cluster = 0.76 + 0.24 * Math.sin(x * 0.9 + z) * Math.cos(z * 0.5);
    const h = (rand() * 0.26 + 0.15) * cluster;
    color
      .setHex(
        zone === 'veyra'
          ? 0x499e9d
          : zone === 'willow' || zone === 'ash'
            ? 0x937341
            : rand() < 0.32
              ? 0xc6ca78
              : 0x9aa953
      )
      .multiplyScalar(0.64 + rand() * 0.75);
    for (let j = 0; j < 2; j++) {
      const angle = rand() * Math.PI;
      blades.put('sprig', color, x, y, z, h * 2.68, h, 1, [0.15, angle, 0, 'YXZ'], 'tufts');
    }
    if (i % 40 === 0 && h > 0.1) {
      const tint = rand() < 0.4 ? 0xf1af27 : zone === 'veyra' ? 0x95f9fc : 0xe7e7ca;
      for (let j = 0; j < 4; j++)
        flower.put('gem', tint, x + rand() * 0.18, y + h + rand() * 0.09, z + rand() * 0.22, 0.043, 0.03, 0.045);
    }
  }
  blades.finish(scene, false);
  flower.finish(scene, false);
}
