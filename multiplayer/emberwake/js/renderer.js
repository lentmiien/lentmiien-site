import { UnderworldGate } from './underworld-gate.js';
import { DescentEffects, devourerShield } from './descent-effects.js';
import { OrreryLights } from './orrery-lights.js';
import { orreryFigure, orreryAnimal } from './orrery-figures.js';
import * as THREE from '../vendor/three.module.min.js';
import { CircuitEffects, KeyboardBridge } from './circuit-effects.js';
import { GuardianEffects } from './guardian-effects.js';
import { HighwaterEffects } from './highwater-effects.js';
import { CrewAvatars } from './crew-avatars.js';
import { AmbientWildlife } from './ambient-wildlife.js';
import { Residents } from './residents.js';
import { WinterFestival } from './winter-festival.js';
const D = window.EWData,
  W = window.EWWorld,
  M = window.EWMesh;
const skies = {
  ...Object.fromEntries(Object.entries(D.orrery.routes).map(([id, route]) => [id, route.skies])),
  home: { day: '#87b8bc', dusk: '#d09d88', night: '#283951', water: '#338f99', storm: '#263d4f' },
  reach: { day: '#a6b3bc', dusk: '#c88e78', night: '#302f49', water: '#509498', storm: '#71493e' },
  light: { day: '#cce3dc', dusk: '#f4b877', night: '#405674', water: '#70bdb3', storm: '#92745a' },
  dark: { day: '#9b98b9', dusk: '#b58aa3', night: '#332c4c', water: '#657baa', storm: '#5a475f' },
  glass: { day: '#e5d8b6', dusk: '#eda475', night: '#424b58', water: '#69beb4', storm: '#a08c6e' },
  loom: { day: '#a3b6c8', dusk: '#aa89af', night: '#303651', water: '#687b9c', storm: '#514e70' },
  bloom: { day: '#abe2ce', dusk: '#ff9678', night: '#56405c', water: '#4ab396', storm: '#a45164' },
  ash: { day: '#ffc794', dusk: '#dd5944', night: '#4a2e40', water: '#547b81', storm: '#ad4328' },
  frost: { day: '#c9e8ff', dusk: '#afa6ef', night: '#182948', water: '#447da3', storm: '#7365a8' },
  spire: { day: '#a4e0eb', dusk: '#e59861', night: '#14334b', water: '#398f9d', storm: '#c05a35' },
  arena: { day: '#ffc890', dusk: '#ff6842', night: '#3f2752', water: '#602942', storm: '#a73531' },
  hub: { day: '#48366d', dusk: '#712e5a', night: '#130d2e', water: '#26134b', storm: '#a22b54' },
  ruin: { day: '#421c46', dusk: '#871c47', night: '#170d2a', water: '#26134b', storm: '#a22b54' },
  treasury: { day: '#ffa651', dusk: '#cd5473', night: '#493351', water: '#26134b', storm: '#a22b54' },
  hollow: { day: '#151529', dusk: '#151529', night: '#151529', water: '#151529', storm: '#151529' },
  delta: { day: '#ffc1b9', dusk: '#d24c85', night: '#29204f', water: '#167e8e', storm: '#682c67' },
  cap: { day: '#71b7a5', dusk: '#d16697', night: '#161338', water: '#167972', storm: '#872862' },
  bone: { day: '#ffe0ae', dusk: '#ee824e', night: '#28295f', water: '#297fba', storm: '#b54228' },
  ink: { day: '#9b99dd', dusk: '#b666a4', night: '#201a40', water: '#343678', storm: '#873f7b' },
  deep: { day: '#266675', dusk: '#744072', night: '#1e1c3d', water: '#246184', storm: '#9f426e' }
};
export class Renderer {
  constructor(canvas, game, audio) {
    this.game = game;
    this.underground = game.world.realm === 'hollow';
    this.reach = game.world.realm === 'reach';
    this.continent = game.world.realm !== 'home';
    const palette = skies[game.world.realm];
    this.palette = Object.fromEntries(Object.entries(palette).map(([k, color]) => [k, new THREE.Color(color)]));
    this.canvas = canvas;
    this.meshes = new Map();
    this.boats = new Map();
    this.lamps = [];
    this.queue = [];
    this.frames = [];
    this.intervals = [];
    this.lastRender = 0;
    this.lastChunk = '';
    this.cropRevision = '';
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance'
    });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
    this.renderer.setSize(innerWidth, innerHeight);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.3;
    this.renderer.autoClear = false;
    this.renderer.info.autoReset = false;
    this.scene = new THREE.Scene();
    if (game.world.realm === 'home') this.underworld = new UnderworldGate(this.scene, game.world);
    if (D.descent.maps.includes(game.world.realm)) this.descent = new DescentEffects(this.scene, game.world);
    if (['arena', 'hub'].includes(game.world.realm)) this.circuit = new CircuitEffects(this.scene, game.world);
    this.crew = new CrewAvatars(this.scene);
    if (game.world.realm === 'delta') this.keyboard = new KeyboardBridge(this.scene, game.world, audio);
    if (D.orrery.routes[game.world.realm]) this.orrery = new OrreryLights(this.scene, game.world);
    if (!W.realms.immutable(game.world.realm) && !this.underground) this.wildlife = new AmbientWildlife(this.scene, game.world, D.C.sea);
    this.far = new THREE.Scene();
    this.far.background = new THREE.Color('#87b8bc');
    this.scene.fog = new THREE.Fog('#87b8bc', 46, 86);
    this.far.fog = new THREE.Fog('#87b8bc', 125, 600);
    this.camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, .06, D.C.extent * 2);
    this.camera.rotation.order = 'YXZ';
    this.ambient = new THREE.HemisphereLight('#fff1cf', '#829da2', 2);
    this.scene.add(this.ambient);
    this.sun = new THREE.DirectionalLight('#fff0d1', 2);
    this.sun.position.set(-80, 150, 40);
    this.scene.add(this.sun);
    this.headlight = new THREE.PointLight('#ffe4b2', 16, 16, 1.1);
    this.scene.add(this.headlight);
    if (game.world.exhibits.length || W.realms.understory[game.world.realm]) this.highwater = new HighwaterEffects(this.scene, game);
    this.waterRevision = -1;
    this.refinedWater = new Set();
    this.changedColumns = new Map();
    this.waterNext = 0;
    const oceanGeometry = new THREE.BufferGeometry();
    this.ocean = new THREE.Mesh(oceanGeometry, new THREE.MeshPhongMaterial({
      color: this.palette.water,
      transparent: true,
      opacity: .86,
      shininess: 85,
      forceSinglePass: true,
      side: THREE.DoubleSide,
      specular: '#d9efdf'
    }));
    this.ocean.position.y = D.C.sea - .1;
    this.scene.add(this.ocean);
    const horizonGeometry = new THREE.PlaneGeometry(D.C.extent * 2 + 512, D.C.extent * 2 + 512);
    horizonGeometry.rotateX(-Math.PI / 2);
    const farOcean = new THREE.Mesh(horizonGeometry, new THREE.MeshBasicMaterial({
      color: '#559ba5'
    }));
    this.horizonWater = farOcean.material;
    farOcean.position.y = D.C.sea - .2;
    this.far.add(farOcean);
    farOcean.visible = !this.underground;
    this.material = new THREE.MeshLambertMaterial({
      vertexColors: true
    });
    this.ready = new Promise((resolve, reject) => new THREE.TextureLoader().load('assets/atlas.png', texture => {
      texture.magFilter = THREE.NearestFilter;
      texture.minFilter = THREE.NearestFilter;
      texture.colorSpace = THREE.SRGBColorSpace;
      this.material.map = texture;
      this.material.needsUpdate = true;
      resolve();
    }, undefined, reject));
    this.target = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.015, 1.015, 1.015)), new THREE.LineBasicMaterial({
      color: '#ffdc83',
      depthTest: true
    }));
    this.scene.add(this.target);
    this.makeNightSky();
    this.distant = [];
    if (!this.continent) this.makeDistant();
    else if (!this.underground) this.makeContinentalHorizon();
    this.horizonMaterials = new Set(this.distant.map(({ mesh }) => mesh.material));
    this.skyTiles = new Map();
    this.skyScene = new THREE.Scene();
    this.skyScene.fog = this.far.fog;
    this.skyAmbient = this.ambient.clone();
    this.skySun = this.sun.clone();
    this.skyScene.add(this.skyAmbient, this.skySun);
    for (const site of game.world.sky.sites) {
      for (let cx = Math.floor((site.x - site.rx) / 16); cx <= Math.floor((site.x + site.rx) / 16); cx++) {
        for (let cz = Math.floor((site.z - site.rz) / 16); cz <= Math.floor((site.z + site.rz) / 16); cz++) {
          this.skyTiles.set(cx + ',' + cz, { cx, cz, dirty: true });
        }
      }
    }
    // Stream only the airborne layer beyond normal walking distance. This small
    // independent cache never generates seabed, caves or simulation chunks.
    const empty = D.createChunk();
    this.skyWorld = {
      seed: game.world.seed,
      column: (x, z) => game.world.column(x, z),
      turnsAt: (x, y, z) => game.world.turnsAt(x, y, z),
      chunks: new Map(),
      generate: (cx, cz) => {
        const key = cx + ',' + cz;
        if (!this.skyTiles.has(key)) return empty;
        const cells = D.createChunk();
        game.world.sky.writeChunk(cx, cz, cells);
        for (const [index, id] of game.world.edits.get(key) || []) if (index >= 24 * 256) cells[index] = id;
        this.skyWorld.chunks.set(key, cells);
        return cells;
      }
    };
    this.makeClouds();
    this.makeBuoys();
    for (let n = 0; n < 6; n++) {
      const lamp = new THREE.PointLight('#ffd293', 8, 10, 1.1);
      this.lamps.push(lamp);
      this.scene.add(lamp);
    }
    this.cropGroup = new THREE.Group();
    this.scene.add(this.cropGroup);
    this.boatGeometries = [];
    this.resize = () => {
      this.camera.aspect = innerWidth / innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(innerWidth, innerHeight);
    };
    addEventListener('resize', this.resize);
  }
  makeNightSky() {
    this.skyBodies = new THREE.Group();
    const orb = (radius, color) => new THREE.Mesh(new THREE.SphereGeometry(radius, 12, 8),
      new THREE.MeshBasicMaterial({ color, fog: false }));
    this.sunDisc = orb(13, '#ffedba');
    this.moonDisc = orb(9, '#cddded');
    const positions = [];
    for (let i = 0; i < 230; i++) {
      const azimuth = W.rand(i, 1, 53) * Math.PI * 2;
      const y = .05 + .95 * W.rand(i, 2, 53);
      const radius = Math.sqrt(1 - y * y);
      positions.push(Math.cos(azimuth) * radius * 550, y * 550, Math.sin(azimuth) * radius * 550);
    }
    const stars = new THREE.BufferGeometry();
    stars.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    this.stars = new THREE.Points(stars, new THREE.PointsMaterial({
      color: '#dae6ff', size: 1.6, sizeAttenuation: false, fog: false, transparent: true, depthWrite: false
    }));
    this.skyBodies.add(this.stars, this.sunDisc, this.moonDisc);
    this.far.add(this.skyBodies);
  }
  updateDaylight(time, player) {
    // All sailors see the same twenty-minute orbit from the saved simulation clock.
    const angle = (time / 1200 + .12) * 2 * Math.PI;
    const elevation = Math.sin(angle);
    const day = THREE.MathUtils.smoothstep(elevation, -.23, .42);
    const twilight = 1 - THREE.MathUtils.smoothstep(Math.abs(elevation), 0, .35);
    const limits = this.game.world.limits;
    const ash = this.continent ? W.clamp((Math.hypot(player.x, player.z) - limits.warning) / (limits.border - limits.warning), 0, 1) : 0;
    const { night, day: noon, dusk, water, storm } = this.palette;
    const sky = this.far.background.copy(night).lerp(noon, day).lerp(dusk, twilight * .75).lerp(storm, ash);
    this.highwater?.light(time, sky, this.ambient);
    this.far.fog.color.copy(sky);
    this.scene.fog.color.copy(sky);
    this.skyBodies.visible = !this.underground;
    this.skyBodies.position.set(player.x, player.y, player.z);
    this.sunDisc.position.set(-Math.cos(angle) * 490, elevation * 440, -170);
    this.moonDisc.position.copy(this.sunDisc.position).multiplyScalar(-1);
    this.sunDisc.visible = elevation > -.03;
    this.moonDisc.visible = elevation < .03;
    const orrery = ['hub', 'ruin'].includes(this.game.world.realm);
    this.stars.material.opacity = orrery ? .95 : (1 - day) * .92;
    this.stars.visible = orrery || day < .99;
    this.sun.position.copy(elevation >= 0 ? this.sunDisc.position : this.moonDisc.position);
    this.sun.intensity = .48 + 1.52 * day;
    this.sun.color.setRGB(.58 + .42 * day, .71 + .18 * day, 1 - .24 * day);
    this.ambient.intensity = this.underground ? 1.65 : .85 + 1.15 * day;
    if (this.underground) {
      this.sun.intensity = .7;
      this.sun.position.set(10, 50, 20);
      this.sun.color.set('#bcbcff');
    }
    this.skySun.position.copy(this.sun.position);
    this.skySun.color.copy(this.sun.color);
    this.skySun.intensity = this.sun.intensity;
    this.skyAmbient.intensity = this.ambient.intensity;
    this.horizonWater.color.copy(water).lerp(sky, .28).multiplyScalar(.45 + day * .55);
    this.cloudMaterial.opacity = .12 + day * .48;
    for (const material of this.horizonMaterials) material.color.setScalar(.4 + day * .6);
    return elevation;
  }
  invalidateColumn(x, z) {
    this.changedColumns.set(x + ',' + z, [x, z]);
  }
  updateHorizonColumn(x, z) {
    for (const tile of this.distant) {
      const col = (x - tile.x) / tile.stride, row = (z - tile.z) / tile.stride;
      if (!Number.isInteger(col) || !Number.isInteger(row) ||
          col < 0 || row < 0 || col >= tile.width || row >= tile.height) continue;
      const geometry = tile.mesh.geometry;
      const positions = geometry.attributes.position;
      const index = row * tile.width + col;
      const h = this.game.world.mapColumn(x, z).h;
      positions.setY(index, this.continent ? h + .2 : Math.max(11.7, h + .1));
      positions.needsUpdate = true;
      geometry.boundingSphere = null;
    }
  }
  updateWater() {
    if (this.underground) return;
    const world = this.game.world, p = this.game.state.player;
    const region = `${Math.floor(p.x / 32)},${Math.floor(p.z / 32)}`;
    if (this.waterRevision === world.revision && this.waterRegion === region || performance.now() < this.waterNext) return;
    const first = this.waterRevision < 0, moved = this.waterRegion !== region;
    this.waterRegion = region;
    this.waterRevision = world.revision;
    this.waterNext = performance.now() + 400;
    const fine = new Set(), coarse = new Set();
    // Only nearby edits refine the water surface. Query their chunk buckets
    // directly so a large settlement on another island costs nothing here.
    for (let cz = Math.floor((p.z - 112) / 16); cz <= Math.floor((p.z + 112) / 16); cz++) {
      for (let cx = Math.floor((p.x - 112) / 16); cx <= Math.floor((p.x + 112) / 16); cx++) {
        const edits = world.edits.get(cx + ',' + cz);
        if (!edits) continue;
        for (const index of edits.keys()) {
          const x = cx * 16 + index % 16, z = cz * 16 + Math.floor(index / 16) % 16;
          if (Math.abs(x - p.x) > 112 || Math.abs(z - p.z) > 112) continue;
          fine.add(`${Math.floor(x / 8)},${Math.floor(z / 8)}`);
          coarse.add(`${Math.floor(x / 32)},${Math.floor(z / 32)}`);
        }
      }
    }
    let rebuild = first || (this.continent && moved) || fine.size !== this.refinedWater.size;
    for (const key of fine) if (!this.refinedWater.has(key)) rebuild = true;
    for (const [x, z] of this.changedColumns.values()) {
      this.updateHorizonColumn(x, z);
      if (fine.has(`${Math.floor(x / 8)},${Math.floor(z / 8)}`)) rebuild = true;
    }
    this.changedColumns.clear();
    this.refinedWater = fine;
    if (!rebuild) return;
    const water = [], indices = [];
    const quad = (x, z, step) => {
      const i = water.length / 3;
      water.push(x, 0, z + step, x + step, 0, z + step, x + step, 0, z, x, 0, z);
      indices.push(i, i + 1, i + 2, i, i + 2, i + 3);
    };
    const span = this.continent ? 160 : D.C.extent + 128;
    const cx = this.continent ? Math.floor(p.x / 32) * 32 : 0;
    const cz = this.continent ? Math.floor(p.z / 32) * 32 : 0;
    for (let z = cz - span; z < cz + span; z += 32) for (let x = cx - span; x < cx + span; x += 32) {
      const coast = this.continent || this.coasts.some(i => Math.abs(x + 16 - i.x) < i.rx + 28 && Math.abs(z + 16 - i.z) < i.rz + 28) || D.islets.some(i => Math.hypot(x + 16 - i.x, z + 16 - i.z) < i.r + 32);
      const step = coast || coarse.has(`${x / 32},${z / 32}`) ? 8 : 32;
      for (let zz = z; zz < z + 32; zz += step) for (let xx = x; xx < x + 32; xx += step) {
        if (fine.has(`${Math.floor(xx / 8)},${Math.floor(zz / 8)}`)) {
          for (let fz = zz; fz < zz + step; fz++) for (let fx = xx; fx < xx + step; fx++) if (world.waterAt(fx, D.C.sea - .1, fz)) quad(fx, fz, 1);
        } else if (world.realm === 'bloom' || !coast || ![[xx, zz], [xx + step, zz], [xx, zz + step], [xx + step, zz + step]].every(([px, pz]) => world.surfaceHeight(px, pz) >= D.C.sea)) quad(xx, zz, step);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(water, 3));
    geometry.setIndex(indices);
    const normals = new Float32Array(water.length);
    for (let i = 1; i < normals.length; i += 3) normals[i] = 1;
    geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    this.ocean.geometry.dispose();
    this.ocean.geometry = geometry;
  }
  updateActors() {
    if (!this.actorMeshes) {
      this.actorMeshes = new Map();
      this.actorGeometry = new THREE.BoxGeometry(1, 1, 1);
      this.actorMaterials = new Map();
      const realm = this.game.world.realm;
      const frontier = W.realms.wardRoutes[realm];
      if (realm === 'ruin' || this.underground || W.realms.surveys[realm] || frontier || this.highwater || W.realms.courts[realm]) {
        this.gateRings = this.game.world.gates.filter(g => g.id !== 'vault').map(gate => {
          const radius = W.realms.sacredRadius;
          const ring = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, 1.1, 64, 1, true),
            new THREE.MeshBasicMaterial({ transparent: true, opacity: .28, depthWrite: false, side: THREE.DoubleSide }));
          ring.position.set(gate.x + .5, gate.y + .45, gate.z + .5);
          this.scene.add(ring);
          return { ring, gate };
        });
        this.guardianEffects = new GuardianEffects(this.scene, realm);
        if (frontier) {
          const { x, z, radius } = frontier.arena;
          this.wardRing = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, 6, 96, 1, true),
            new THREE.MeshBasicMaterial({ color: D.items[frontier.key].color,
              transparent: true, depthWrite: false, side: THREE.DoubleSide }));
          this.wardRing.position.set(x + .5, this.game.world.surfaceHeight(x, z) + 4, z + .5);
          this.scene.add(this.wardRing);
        }
      }
    }
    for (const { ring, gate } of this.gateRings || []) {
      ring.material.color.set(this.game.lockedGateAt(gate.x, gate.z) ? '#ff7956' : '#7fe7c6');
    }
    if (this.wardRing) {
      this.wardRing.visible = !this.game.wardOpen();
      this.wardRing.material.opacity = .2 + .06 * Math.sin(this.game.state.time * 1.5);
    }
    let cast = null;
    for (const mesh of this.actorMeshes.values()) mesh.visible = false;
    for (const actor of this.game.encounters.actors) {
      let group = this.actorMeshes.get(actor.id);
      if (!group) {
        group = new THREE.Group();
        if (!this.actorMaterials.has(actor.island)) {
          const trim = window.EWActors.tactics[actor.species.form] ? ['#1d152c', '#fff0c5', '#593447'] :
            actor.species.form === 'lion' ? ['#250f21', '#fff2c8', '#661027', '#ff963b'] :
            actor.species.form === 'serpent' ? ['#150e29', '#ffebda', '#38cfcc', '#482047'] : ['#263942'];
          this.actorMaterials.set(actor.island, [...actor.species.colors, ...trim].map(color => new THREE.MeshLambertMaterial({ color })));
        }
        const materials = this.actorMaterials.get(actor.island);
        const box = (x, y, z, sx, sy, sz, material) => {
          const mesh = new THREE.Mesh(this.actorGeometry, materials[material]);
          mesh.position.set(x, y, z); mesh.scale.set(sx, sy, sz); group.add(mesh);
          return mesh;
        };
        if (actor.species.guardian) {
          this.shapeGuardian(actor.species.form, box, group);
          if (actor.species.final) devourerShield(group);
        } else if (actor.species.sentinel) {
          box(0, .48, 0, .69, .69, .69, 0).rotation.z = Math.PI / 4;
          for (const side of [-1, 1]) {
            box(0, .48, side * .36, .38, .38, .06, 1).rotation.z = Math.PI / 4;
            for (let i = 0; i < 4; i++) {
              const feather = box(side * (.49 + .08 * i), .67 - .1 * i, .13 + .16 * i, .34, .1, .5, 1);
              feather.rotation.y = side * .45;
            }
          }
        } else if (actor.species.form === 'skimmer') this.shapeSkimmer(box, group);
        else if (actor.species.roamer) this.shapeComet(box, group);
        else if (this.orrery || this.descent) orreryAnimal(actor.species.form, box, group);
        else {
          box(0, .43, 0, .9, .6, .8, 0);
          box(0, .78, 0, .65, .25, .6, 1);
          for (const sign of [-1, 1]) {
            switch (actor.species.form) {
              case 'ears': box(sign * .2, .94, .08, .14, .48, .2, 1); break;
              case 'claws': box(sign * .49, .45, -.43, .27, .33, .38, 1); break;
              case 'leaf': box(sign * .22, .78, .14, .38, .28, .9, 1); break;
              case 'wings': box(sign * .48, .69, 0, .22, .62, .82, 1); break;
            }
            box(sign * .22, .62, -.42, .12, .16, .08, 2);
            box(sign * .49, .16, -.22, .24, .18, .18, 1);
            box(sign * .49, .16, .22, .24, .18, .18, 1);
          }
        }
        // The Reach field guide uses five silhouettes. Keep their bodies inside
        // the one-block hit target, with crests and horns as visual detail.
        if (this.reach) {
          for (const side of [-1, 1]) {
            if (actor.island === 'reachCrown') {
              box(side * .41, .7, -.06, .27, .38, .54, 0);
              box(side * .29, .91, -.17, .12, .34, .14, 1);
            } else if (actor.island === 'reachFen') {
              box(side * .41, .43, -.54, .12, .16, .28, 0);
            } else if (actor.island === 'reachGlass') {
              box(side * .39, .82, .24, .32, .15, .55, 1);
            }
          }
          if (actor.island === 'reachCopper')
            for (let i = 0; i < 3; i++) box(0, .88 - i * .07, i * .22, .12, .25, .16, 1);
          if (actor.island === 'reachPines') box(0, .46, .45, .24, .21, .48, 1);
        }
        this.actorMeshes.set(actor.id, group); this.scene.add(group);
      }
      group.visible = actor.alive;
      if (actor.species.guardian) {
        group.scale.setScalar(2.5);
        const materials = this.actorMaterials.get(actor.island), trim = materials[1];
        // The server stops the chase well short of the camera. A sailor can
        // still choose to run through a model while dodging a locked cast.
        const p = this.game.state.player;
        const distance = Math.hypot(p.x - actor.x, p.z - actor.z);
        const opacity = Math.abs(p.y - actor.y) < 2.6 ? W.clamp((distance - 1.65) / 1.25, 0, 1) : 1;
        if (!opacity) group.visible = false;
        for (const mat of materials) {
          if (mat.transparent !== (opacity < 1)) {
            mat.transparent = opacity < 1;
            mat.needsUpdate = true;
          }
          mat.opacity = opacity;
        }
        const charged = actor.cast && !actor.cast.landed;
        trim.emissive.set(actor.exposed ? '#ee9360' : this.highwater || W.realms.solstice[this.game.world.realm] ? actor.species.colors[1] : actor.species.form === 'bell' ? '#b387ed' : '#ffc863');
        trim.emissiveIntensity = charged ? .7 + .3 * Math.sin(this.game.state.time * 16) : actor.exposed ? .7 : .13;
        if (group.userData.animate) group.userData.animate(this.game.state.time, charged);
        if (actor.species.final) {
          const health = this.game.state.expedition.creatures[actor.id].health;
          const stage = window.EWActors.finalStage(health, actor.species.health);
          group.userData.shield(this.game.state.time, actor.exposed, stage, opacity);
        }
        cast = actor.cast;
      }
      if (!actor.species.guardian && (this.orrery || this.descent)) group.userData.animate?.(this.game.state.time, actor.home.x);
      if (actor.species.sentinel) {
        group.scale.setScalar(actor.species.scale);
        const trim = this.actorMaterials.get(actor.island)[1];
        trim.emissive.set(actor.species.colors[1]);
        trim.emissiveIntensity = .8 + .2 * Math.sin(this.game.state.time * 6);
        group.rotation.y = Math.atan2(actor.z - .5, .5 - actor.x);
      } else if (actor.species.roamer) {
        group.scale.setScalar(actor.species.scale);
        const flare = this.actorMaterials.get(actor.island)[1];
        flare.emissive.set(actor.winding ? '#ff482d' : actor.species.form === 'skimmer' ? actor.species.colors[1] : '#ffa321');
        flare.emissiveIntensity = actor.winding ? 1 + .5 * Math.sin(this.game.state.time * 24) : .4;
        group.userData.animate(this.game.state.time, actor.winding);
        const { x, z } = group.position;
        if (x !== actor.x || z !== actor.z) group.rotation.y = Math.atan2(x - actor.x, z - actor.z);
      } else {
        const p = this.game.state.player;
        if (actor.species.final || !this.game.isSanctuary(p.x, p.z)) {
          // Orro banks around the centre. Keep the flukes and vent visible
          // from the ring while leaving the body over its actual hit box.
          const bank = actor.species.form === 'whale' ? .85 + .27 * Math.sin(this.game.state.time * 1.9) : 0;
          group.rotation.y = Math.atan2(p.x - actor.x, p.z - actor.z) + Math.PI + bank;
        }
      }
      group.rotation.x += ((actor.winding ? -.28 : 0) - group.rotation.x) * .3;
      group.position.set(actor.x, actor.y + Math.sin(this.game.state.time * 5 + actor.home.x) * .035, actor.z);
    }
    this.guardianEffects?.render(cast, this.game.state.time, cast ? this.game.eye() : null);
  }
  shapeSkimmer(box, group) {
    const wings = [], tail = new THREE.Group();
    box(0, .56, -.06, .32, .34, .52, 0);
    box(0, .63, -.39, .37, .26, .26, 2);
    for (const side of [-1, 1]) {
      box(.17 * side, .67, -.44, .15, .18, .18, 1).rotation.z = side * .3;
      for (const pair of [-1, 1]) {
        const wing = new THREE.Group();
        wing.position.set(.1 * side, .66, pair * .15);
        wing.rotation.y = -pair * side * .26;
        wing.add(box(side * .38, 0, 0, .74, .036, .14, 1),
          box(side * .7, .01, 0, .23, .043, .18, 0),
          box(side * .84, .02, 0, .06, .048, .1, 1));
        group.add(wing);
        wings.push({ wing, side, pair });
        box(.17 * side, .36, pair * .18, .035, .21, .04, 2).rotation.z = side * .52;
      }
    }
    tail.position.set(0, .56, .15);
    for (let i = 0; i < 6; i++) {
      const width = .14 - i * .012;
      tail.add(box(0, 0, .145 * i, width, width, .15, i % 2));
    }
    group.add(tail);
    group.userData.animate = (t, winding) => {
      tail.rotation.x = (winding ? -.75 : .16) + .12 * Math.sin(t * 6);
      for (const { wing, side, pair } of wings)
        wing.rotation.z = side * (.23 + .61 * Math.sin(t * (winding ? 42 : 25) + .65 * pair));
    };
  }
  shapeComet(box, group) {
    box(0, .43, .04, .45, .38, .65, 0);
    box(0, .5, -.23, .55, .48, .25, 1);
    box(0, .71, -.31, .52, .39, .37, 0);
    box(0, .64, -.54, .26, .16, .22, 1);
    box(0, .69, -.66, .11, .08, .06, 2);
    const paws = [], tails = [];
    for (const side of [-1, 1]) {
      box(side * .19, .95, -.25, .15, .33, .12, 2).rotation.z = -.27 * side;
      box(side * .19, .94, -.32, .08, .18, .04, 1).rotation.z = -.27 * side;
      box(side * .16, .77, -.5, .12, .07, .04, 2).rotation.z = .27 * side;
      box(side * .16, .77, -.53, .05, .06, .02, 1);
      for (const end of [-1, 1]) {
        const paw = box(side * .15, .2, end * .26, .14, .3, .16, 2);
        paws.push({ paw, end, side });
      }
      // Twin plumes fan out just before the fox dives.
      const tail = new THREE.Group();
      tail.position.set(0, .39, .27);
      tail.add(box(0, 0, .25, .18, .18, .5, 0), box(0, 0, .56, .26, .26, .37, 0),
        box(0, 0, .82, .21, .21, .25, 1), box(0, 0, 1.05, .12, .12, .25, 1));
      tails.push({ tail, side });
      group.add(tail);
    }
    group.userData.animate = (time, winding) => {
      for (const { paw, end, side } of paws) {
        const stride = end * Math.sin(time * 15 + side * .5);
        paw.rotation.x = stride * .8;
        paw.position.z = end * .26 - stride * .12;
      }
      for (const { tail, side } of tails) {
        tail.rotation.x = (winding ? -.65 : -.21) + .13 * Math.sin(time * 8 + side);
        tail.rotation.y = side * (winding ? .85 : .35) + .12 * Math.sin(time * 6);
      }
    };
  }
  shapeGuardian(form, box, group) {
    if (orreryFigure(form, box, group)) return;
    if (form === 'lion') {
      const rays = [];
      box(0, .49, .08, .58, .48, .77, 0);
      // Layers of bronze, gold and garnet. Fan the back rays apart on the
      // wind-up, keeping the eyes and muzzle in front of the entire mane.
      for (let i = 0; i < 16; i++) {
        const a = i * Math.PI / 8;
        const ray = box(.44 * Math.sin(a), .77 + .44 * Math.cos(a), -.24, .125, .34, .16, i % 2 ? 1 : 0);
        ray.rotation.z = -a;
        rays.push(ray);
        if (!(i % 2)) box(.35 * Math.sin(a), .77 + .35 * Math.cos(a), -.37,
          .29, .25, .18, 4).rotation.z = -a;
      }
      box(0, .78, -.4, .52, .48, .31, 5);
      box(0, .94, -.56, .1, .1, .05, 1).rotation.z = Math.PI / 4;
      box(0, .55, -.56, .29, .16, .19, 2);
      box(0, .688, -.707, .145, .093, .055, 2);
      for (const side of [-1, 1]) {
        box(.23 * side, 1.02, -.42, .15, .16, .13, 5).rotation.z = side * -.36;
        box(.23 * side, 1.02, -.5, .087, .09, .06, 4);
        box(.15 * side, .82, -.571, .2, .1, .05, 2).rotation.z = .33 * side;
        box(.15 * side, .81, -.603, .108, .04, .03, 1).rotation.z = .21 * side;
        box(.092 * side, .63, -.63, .178, .135, .15, 3);
        box(.128 * side, .51, -.665, .043, .14, .06, 3).rotation.z = side * -.1;
        for (const z of [-.24, .33]) {
          box(.22 * side, .23, z, .21, .41, .23, 0);
          box(.22 * side, .18, z, .235, .09, .25, 1);
          box(.22 * side, .082, z - .055, .24, .14, .33, 5);
        }
      }
      const tail = box(0, .76, .45, .08, .57, .08, 1);
      group.userData.animate = (t, charged) => {
        tail.rotation.z = .52 * Math.sin(4 * t);
        rays.forEach((ray, i) => {
          ray.scale.y = (charged ? .56 : .28) + (i % 2 ? .12 : 0) + .05 * Math.sin(t * 7 + i);
        });
      };
    } else if (form === 'serpent') {
      const coils = [], pipes = [];
      for (let i = 0; i < 24; i++) {
        const width = .13 + i * .008;
        coils.push(box(0, .115 + .033 * i, 0, width, .19, width, i % 6 ? 0 : 4));
      }
      box(0, .99, -.21, .49, .29, .47, 0);
      box(0, .84, -.45, .4, .16, .24, 5);
      box(0, .894, -.5, .42, .1, .23, 4);
      box(0, 1.09, -.46, .11, .11, .05, 1).rotation.z = Math.PI / 4;
      for (const side of [-1, 1]) {
        for (let k = 0; k < 6; k++) {
          const height = 1.03 - k * .092;
          const pipe = new THREE.Group();
          pipe.add(box(0, 0, 0, .086, height, .1, k % 2 ? 5 : 0),
            box(0, height * .5, 0, .094, .06, .115, k % 2 ? 4 : 1),
            box(0, height * .5 - .11, 0, .086, .035, .11, 1));
          pipe.position.set(side * (.22 + k * .065), .8 - k * .052, -.05);
          group.add(pipe);
          pipes.push({ pipe, side, k });
        }
        box(side * .145, 1.005, -.464, .183, .102, .04, 2).rotation.z = side * .28;
        box(side * .145, 1, -.49, .103, .05, .025, 1).rotation.z = side * .28;
        box(side * .135, .79, -.58, .045, .19, .06, 3).rotation.x = -.17;
      }
      group.userData.animate = (t, charged) => {
        coils.forEach((part, i) => {
          const angle = i * .42 + t * (charged ? 2.7 : 1.6), r = .52 * (1 - i / coils.length);
          part.position.x = r * Math.sin(angle);
          part.position.z = r * Math.cos(angle) + .16 - .015 * i;
        });
        for (const { pipe, side, k } of pipes)
          pipe.rotation.z = -side * (.065 + k * (charged ? .175 : .135) + .048 * Math.sin(t * 6 - k));
      };
    } else if (form === 'moth') {
      const wings = [];
      box(0, .61, 0, .32, .75, .34, 0);
      box(0, .85, -.03, .47, .26, .46, 1);
      box(0, 1, -.04, .38, .3, .36, 0);
      for (const side of [-1, 1]) {
        box(.13 * side, 1, -.23, .095, .15, .08, 1);
        box(.18 * side, 1.23, -.04, .045, .35, .045, 1).rotation.z = -side * .55;
        const wing = new THREE.Group();
        wing.position.set(side * .15, .7, 0);
        for (const lobe of [-1, 1]) {
          const span = lobe === 1 ? .88 : .63;
          wing.add(box(side * span / 2, lobe * .22, 0, span, .43, .1, 0),
            box(side * span * .7, lobe * .46, 0, span * .6, .16, .1, 1),
            box(side * span * .63, lobe * .22, -.06, .24, .24, .05, 1),
            box(side * span * .63, lobe * .22, -.1, .12, .12, .04, 2));
        }
        wing.add(box(side * .49, -.65, 0, .1, .25, .08, 0));
        wings.push({ wing, side });
        group.add(wing);
      }
      group.userData.animate = (t, charged) => {
        for (const { wing, side } of wings) wing.rotation.y = side * (.48 + .55 * Math.sin(t * (charged ? 14 : 6)));
      };
    } else if (form === 'whale') {
      const tail = new THREE.Group(), jaw = box(0, .38, -.4, .89, .16, .91, 1);
      box(0, .73, -.19, .96, .53, 1.22, 0);
      box(0, .99, -.29, .73, .18, .81, 0);
      box(0, .75, .55, .65, .42, .56, 0);
      box(0, 1.12, -.28, .26, .13, .27, 1);
      const plume = new THREE.Group();
      plume.position.set(0, 1.12, -.28);
      plume.add(box(0, .26, 0, .08, .55, .08, 1));
      tail.position.set(0, .79, .77);
      group.add(tail, plume);
      tail.add(box(0, 0, .22, .32, .32, .52, 0));
      for (const side of [-1, 1]) {
        box(side * .31, .76, -.82, .16, .15, .08, 1);
        box(side * .31, .76, -.87, .065, .09, .04, 2);
        box(side * .3, .88, -.82, .25, .05, .05, 1).rotation.z = side * .22;
        box(side * .48, .78, -.55, .08, .15, .14, 1);
        box(side * .53, .78, -.55, .04, .08, .08, 2);
        box(side * .65, .54, 0, .58, .14, .31, 1).rotation.z = -side * .42;
        plume.add(box(side * .12, .54, 0, .28, .09, .1, 1),
          box(side * .29, .46, 0, .09, .1, .09, 1));
        for (let i = 0; i < 4; i++) box(side * (.05 + i * .1), .44, -.78, .046, .18, .06, 2);
        tail.add(box(side * .33, 0, .48, .66, .14, .27, 1));
      }
      group.userData.animate = (t, charged) => {
        plume.visible = charged;
        plume.scale.y = .8 + .27 * Math.sin(t * 9);
        tail.rotation.x = (charged ? -.87 : -.25) + .42 * Math.sin(t * 4);
        jaw.rotation.x = charged ? -.32 : -.05;
      };
    } else if (form === 'roc') {
      box(0, .54, .02, .51, .55, .64, 0);
      box(0, .72, -.09, .61, .21, .56, 1);
      box(0, .89, -.22, .45, .36, .4, 0);
      box(0, .84, -.49, .18, .15, .23, 1).rotation.x = -.25;
      box(0, .75, -.57, .12, .15, .09, 1);
      const wings = [];
      for (const side of [-1, 1]) {
        box(.137 * side, .92, -.424, .1, .061, .04, 1).rotation.z = side * .35;
        box(.18 * side, 1.08, -.19, .075, .31, .095, 1).rotation.set(.56, 0, -side * .3);
        box(side * .13, .24, -.13, .09, .25, .09, 2);
        box(side * .13, .12, -.19, .13, .11, .24, 1).rotation.x = -.25;
        box(side * .15, .47, .4, .21, .1, .66, 1).rotation.y = side * .22;
        // Hinged brass vanes spread into a conducting fan during the cast.
        const wing = new THREE.Group();
        wing.position.set(.23 * side, .65, .02);
        wing.add(box(.38 * side, 0, 0, .8, .14, .21, 1));
        for (let i = 0; i < 5; i++) {
          const length = .37 + i * .065, x = (.11 + i * .15) * side;
          wing.add(box(x, -.05, length * .42, .14, .115, length, 0),
            box(x, -.05, length * .94, .12, .12, .12, 1));
        }
        wings.push({ wing, side });
        group.add(wing);
      }
      group.userData.animate = (t, raised) => {
        for (const { wing, side } of wings) {
          wing.rotation.z = side * ((raised ? .73 : -.05) + .26 * Math.sin(t * 7));
          wing.rotation.x = raised ? .6 : .25;
        }
      };
    } else if (form === 'kraken') {
      const arms = [];
      box(0, .64, .03, .75, .57, .65, 0);
      box(0, .98, .07, .53, .19, .47, 0);
      box(0, .78, -.325, .3, .3, .12, 1).rotation.z = Math.PI / 4;
      box(0, .78, -.395, .085, .27, .04, 2);
      for (let i = 0; i < 8; i++) {
        const pivot = new THREE.Group(), arm = new THREE.Group(), tip = new THREE.Group();
        pivot.rotation.y = (i + .5) * Math.PI / 4;
        arm.position.set(0, .38, .23);
        tip.position.set(0, 0, .4);
        arm.add(box(0, 0, .2, .17, .17, .43, 0), box(0, -.09, .29, .09, .04, .1, 1), tip);
        tip.add(box(0, 0, .16, .11, .12, .36, 0),
          box(0, 0, .38, .09, .09, .13, 1));
        pivot.add(arm);
        group.add(pivot);
        arms.push({ arm, tip });
      }
      group.userData.animate = (t, raised) => arms.forEach(({ arm, tip }, i) => {
        const wave = Math.sin(t * 4 + i * Math.PI / 2);
        arm.rotation.x = (raised ? -.52 : .49) + .22 * wave;
        tip.rotation.x = -.75 + .35 * Math.cos(t * 4 + i * Math.PI / 2);
        tip.rotation.y = .4 * wave;
      });
    } else if (form === 'ram') {
      box(0, .49, .06, .72, .55, .87, 0);
      box(0, .66, -.36, .52, .5, .4, 2);
      box(0, .52, -.57, .36, .22, .22, 0);
      for (const side of [-1, 1]) {
        box(.16 * side, .73, -.57, .13, .055, .04, 1).rotation.z = side * .25;
        for (const z of [-.22, .34]) {
          box(.25 * side, .2, z, .17, .4, .18, 2);
          box(.25 * side, .13, z, .2, .08, .21, 1);
        }
        for (let i = 0; i < 13; i++) {
          const a = i * .41, radius = .34 - .016 * i;
          box(side * (.27 + i * .019), .77 + radius * Math.cos(a), -.34 + radius * Math.sin(a),
            .16, .14, .16, i % 3 ? 1 : 0).rotation.x = a;
        }
      }
    } else if (form === 'owl') {
      box(0, .44, .05, .6, .68, .56, 0);
      box(0, .74, -.06, .83, .44, .55, 0);
      box(0, .59, -.39, .13, .18, .14, 1).rotation.x = .56;
      const wings = [];
      for (const side of [-1, 1]) {
        box(side * .18, .77, -.35, .25, .25, .08, 1).rotation.z = .78;
        box(side * .18, .77, -.4, .11, .15, .05, 2);
        box(side * .32, .96, -.18, .12, .24, .15, 1).rotation.z = -side * .6;
        box(side * .15, .1, -.07, .17, .11, .32, 1);
        const wing = new THREE.Group();
        wing.position.set(side * .31, .61, 0);
        for (let n = 0; n < 6; n++) {
          wing.add(box(side * (.1 + .12 * n), -.04 * n, 0, .15, .09, .65 - .07 * n, n % 2));
        }
        group.add(wing);
        wings.push(wing);
      }
      group.userData.animate = (t, raised) => wings.forEach((wing, i) => {
        wing.rotation.z = (2 * i - 1) * ((raised ? .88 : -.36) + .2 * Math.sin(t * 5));
      });
    } else if (form === 'phoenix') {
      // The train rises behind the bird as it draws breath for a cast.
      const train = [];
      for (let i = -5; i <= 5; i++) {
        const quill = new THREE.Group();
        quill.position.set(0, .32, .25);
        quill.add(box(0, .47, 0, .05, .78, .06, 0),
          box(0, .78, 0, .19, .34, .08, 0),
          box(0, .82, -.05, .14, .2, .05, 1),
          box(0, .83, -.08, .08, .11, .04, 2));
        train.push(quill);
        group.add(quill);
      }
      group.userData.animate = (t, raised) => {
        train.forEach((feather, i) => {
          feather.rotation.z = (i - 5) * (raised ? .31 : .25);
          feather.rotation.x = (raised ? .02 : .35) + .09 * Math.sin(t * 4 + i * .7);
        });
      };
      box(0, .4, -.04, .4, .36, .62, 2);
      box(0, .66, -.25, .18, .42, .2, 0);
      box(0, .9, -.27, .28, .24, .31, 0);
      box(0, .85, -.47, .16, .1, .17, 1).rotation.x = -.2;
      for (const side of [-1, 1]) {
        box(.12 * side, .12, 0, .07, .24, .09, 1);
        box(.12 * side, .035, -.07, .11, .07, .22, 2);
        box(.24 * side, .4, -.04, .16, .28, .53, 0).rotation.x = -.32;
        box(.26 * side, .5, -.09, .16, .08, .43, 1).rotation.x = -.32;
        box(.11 * side, .92, -.41, .06, .06, .05, 2);
        box(.055 * side, 1.07, -.25, .05, .17, .04, 1).rotation.z = -.38 * side;
      }
    } else if (form === 'nautilus') {
      // A glowing spiral of chambers, with a fringe of independently waving arms.
      box(0, .69, .08, .72, .7, .52, 2).rotation.z = Math.PI / 4;
      for (let i = 0; i < 21; i++) {
        const angle = i * .47, radius = .045 + i * .022;
        const x = Math.sin(angle) * radius, y = .71 + Math.cos(angle) * radius;
        box(x, y, -.16 + .006 * i, .05 + .46 * radius, .11 + .15 * radius, .39, i % 4 ? 0 : 1)
          .rotation.z = -angle;
      }
      box(0, .71, -.39, .13, .13, .12, 1).rotation.z = Math.PI / 4;
      box(0, .35, -.26, .53, .18, .34, 0);
      const arms = [];
      for (const side of [-1, 1]) {
        box(.17 * side, .38, -.44, .15, .1, .05, 1);
        box(.17 * side, .38, -.47, .04, .1, .02, 2);
        for (let i = 0; i < 4; i++) {
          const arm = new THREE.Group();
          arm.position.set(side * (.045 + i * .072), .32, -.38 + .06 * i);
          arm.add(box(0, -.1, 0, .065, .21, .07, 0),
            box(0, -.21, -.04, .06, .12, .07, 1));
          group.add(arm);
          arms.push({ arm, side, i });
        }
      }
      group.userData.animate = (t, raised) => {
        for (const { arm, side, i } of arms) {
          arm.rotation.z = side * (.24 * i + .18 * Math.sin(5 * t + i));
          arm.rotation.x = (raised ? 1.1 : .33) + .28 * Math.sin(t * 4 + i * .83);
        }
      };
    } else if (form === 'antlers') {
      box(0, .55, .10, .41, .40, .72, 0);
      box(0, .77, -.17, .26, .41, .28, 0).rotation.x = -.25;
      box(0, .93, -.30, .28, .25, .33, 0);
      box(0, .86, -.49, .19, .12, .16, 2);
      for (const side of [-1, 1]) {
        for (const z of [-.14, .34]) {
          box(side * .14, .25, z, .11, .42, .12, 0);
          box(side * .14, .065, z - .02, .12, .12, .15, 2);
        }
        box(side * .135, .95, -.42, .045, .05, .06, 1);
        box(side * .205, 1.00, -.22, .16, .09, .11, 0).rotation.z = side * .4;
        box(side * .17, 1.13, -.26, .065, .32, .07, 1).rotation.z = -side * .5;
        box(side * .34, 1.27, -.25, .30, .062, .07, 1).rotation.z = side * .35;
        for (const offset of [.24, .39, .48])
          box(side * offset, 1.36 + offset * .1, -.25, .055, offset * .4, .061, 1).rotation.z = -side * .14;
      }
    } else if (form === 'scarab') {
      box(0, .48, .04, .72, .36, .83, 2);
      for (const side of [-1, 1]) {
        box(side * .18, .69, .10, .34, .25, .68, 0).rotation.z = -side * .12;
        for (const z of [-.23, .04, .31]) {
          box(side * .39, .35, z, .24, .10, .11, 1).rotation.z = side * .36;
          box(side * .49, .21, z, .08, .28, .10, 0).rotation.z = -side * .17;
        }
        box(side * .20, .55, -.41, .11, .09, .10, 1);
        box(side * .15, .66, -.48, .08, .26, .11, 1).rotation.z = -side * .32;
      }
      box(0, .83, .10, .055, .065, .65, 1);
    } else if (form === 'manta') {
      box(0, .51, 0, .30, .24, .82, 0);
      for (const side of [-1, 1]) {
        for (let j = 0; j < 3; j++)
          box(side * (.22 + .12 * j), .52 + .06 * j, .06 * j, .15, .12, .63 - .16 * j, j === 2 ? 1 : 0)
            .rotation.z = side * .22;
        box(side * .11, .61, -.35, .065, .07, .07, 1);
        box(side * .12, .46, -.43, .06, .17, .18, 1);
      }
      box(0, .56, .44, .075, .09, .34, 1).rotation.x = -.22;
      box(0, .65, .59, .06, .22, .08, 2);
    } else {
      // An open, suspended bell: four lips leave a visible gap for the striker.
      box(0, .15, 0, .18, .22, .18, 1);
      box(0, .32, 0, .09, .34, .09, 2);
      for (const side of [-1, 1]) {
        box(0, .36, side * .36, .91, .105, .16, 1);
        box(side * .38, .36, 0, .15, .105, .63, 1);
        box(0, .49, side * .29, .74, .23, .13, 0);
        box(side * .31, .49, 0, .12, .23, .49, 0);
      }
      box(0, .68, 0, .59, .24, .54, 0);
      box(0, .82, 0, .50, .065, .48, 1);
      box(0, .89, 0, .34, .1, .32, 0);
      for (const side of [-1, 1]) box(side * .105, 1.015, 0, .065, .17, .10, 1);
      box(0, 1.105, 0, .26, .065, .10, 1);
    }
  }
  makeContinentalHorizon() {
    // Tile the continent so nearby chunks can replace the coarse skyline as the camera moves.
    const world = this.game.world;
    const stride = 12, tile = 96, radius = Math.ceil(world.limits.border / tile) * tile;
    const haze = this.palette.day;
    const material = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
    for (let z = -radius; z < radius; z += tile) for (let x = -radius; x < radius; x += tile) {
      const cx = x + tile / 2, cz = z + tile / 2;
      if (Math.hypot(cx, cz) > world.limits.border + tile) continue;
      const positions = [], colors = [], indices = [];
      const width = tile / stride + 1;
      for (let dz = 0; dz <= tile; dz += stride) for (let dx = 0; dx <= tile; dx += stride) {
        const col = world.mapColumn(x + dx, z + dz);
        const color = new THREE.Color(col.color || col.island?.color || '#a1947b').lerp(haze, .33);
        positions.push(x + dx, col.h + .2, z + dz);
        colors.push(color.r, color.g, color.b);
        if (dx < tile && dz < tile) {
          const i = positions.length / 3 - 1;
          indices.push(i, i + width, i + 1, i + 1, i + width, i + width + 1);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
      geo.setIndex(indices);
      const mesh = new THREE.Mesh(geo, material);
      this.far.add(mesh);
      this.distant.push({ island: { x: cx, z: cz }, mesh, x, z, stride, width, height: width });
    }
  }
  makeDistant() {
    this.coasts = [...D.islands, { ...this.game.world.eventIsland, rx: W.realms.eventRadius, rz: W.realms.eventRadius }];
    for (const island of this.coasts) {
      const positions = [], indices = [];
      const stride = 8, x = island.x - island.rx - 10, z = island.z - island.rz - 10;
      const width = Math.ceil((2 * island.rx + 20) / stride) + 1;
      const height = Math.ceil((2 * island.rz + 20) / stride) + 1;
      const color = new THREE.Color(island.color).lerp(new THREE.Color('#7dabad'), .55);
      const colors = [];
      for (let row = 0; row < height; row++) for (let col = 0; col < width; col++) {
        const px = x + col * stride, pz = z + row * stride;
        positions.push(px, Math.max(11.7, this.game.world.mapColumn(px, pz).h + .1), pz);
        colors.push(color.r, color.g, color.b);
        if (col < width - 1 && row < height - 1) {
          const i = row * width + col;
          indices.push(i, i + 1, i + width, i + 1, i + width + 1, i + width);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
      geo.setIndex(indices);
      const mat = new THREE.MeshBasicMaterial({
        vertexColors: true,
        side: THREE.DoubleSide,
        transparent: true
      });
      const mesh = new THREE.Mesh(geo, mat);
      this.far.add(mesh);
      this.distant.push({ island, mesh, x, z, stride, width, height });
    }
  }
  updateSkyHorizon() {
    const p = this.game.state.player;
    let budget = 2;
    for (const [key, tile] of this.skyTiles) {
      const distance = Math.hypot(p.x - tile.cx * 16 - 8, p.z - tile.cz * 16 - 8);
      if (distance > 590) {
        this.skyWorld.chunks.delete(key);
        if (tile.mesh) {
          this.skyScene.remove(tile.mesh);
          tile.mesh.geometry.dispose();
          tile.mesh = null;
        }
        tile.dirty = true;
        continue;
      }
      const visible = distance < 560 && !this.meshes.has(key);
      if (visible && tile.dirty && budget) {
        const data = M.mesh(this.skyWorld, tile.cx, tile.cz, 24);
        if (tile.mesh) {
          this.skyScene.remove(tile.mesh);
          tile.mesh.geometry.dispose();
          tile.mesh = null;
        }
        if (data.indices.length) {
          tile.mesh = new THREE.Mesh(this.geometry(data), this.material);
          this.skyScene.add(tile.mesh);
        }
        tile.dirty = false;
        budget--;
      }
      if (tile.mesh) tile.mesh.visible = visible;
    }
  }
  makeBuoys() {
    // Navigational markers only; no invisible force pushes the player outward.
    const sections = this.continent
      ? [[1.9, 4, 2, '#67535a'], [1.2, 1.8, 4.7, '#b18765'], [.7, .9, 6, '#ecbc77']]
      : [[1.4, .45, 12.1, '#50666d'], [.18, 1.6, 13, '#dfc99d'], [.55, .5, 13.9, '#ffc247']];
    for (const [width, height, elevation, color] of sections) {
      const buoys = new THREE.InstancedMesh(new THREE.BoxGeometry(width, height, width), new THREE.MeshBasicMaterial({ color }), 128);
      const matrix = new THREE.Matrix4();
      for (let n = 0; n < 128; n++) {
        const angle = n / 128 * Math.PI * 2;
        const x = Math.sin(angle) * this.game.world.limits.danger, z = Math.cos(angle) * this.game.world.limits.danger;
        const y = this.continent ? Math.max(D.C.sea, this.game.world.surfaceHeight(x, z) + 1) + elevation : elevation;
        matrix.makeTranslation(x, y, z);
        buoys.setMatrixAt(n, matrix);
      }
      this.scene.add(buoys);
    }
  }
  makeClouds() {
    const g = new THREE.Group();
    g.visible = !this.underground && !['hub', 'ruin'].includes(this.game.world.realm);
    const mat = new THREE.MeshBasicMaterial({
      color: '#f5ebd9',
      transparent: true,
      opacity: .6
    });
    for (let j = 0; j < 24; j++) {
      const cloud = new THREE.Mesh(new THREE.BoxGeometry(28 + j % 3 * 13, 3, 12 + j % 4 * 7), mat);
      cloud.position.set((W.rand(j, 4, 8) - .5) * 1200, 105 + j % 5 * 9, (W.rand(j, 8, 12) - .5) * 1200);
      g.add(cloud);
    }
    this.cloudMaterial = mat;
    this.clouds = g;
    this.far.add(g);
  }
  geometry(data) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(data.positions, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(data.normals, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(data.uvs, 2));
    g.setAttribute('color', new THREE.BufferAttribute(data.colors, 3));
    g.setIndex(new THREE.BufferAttribute(data.indices, 1));
    g.computeBoundingSphere();
    return g;
  }
  updateChunks() {
    const p = this.game.state.player,
      cx = Math.floor(p.x / 16),
      cz = Math.floor(p.z / 16),
      r = this.game.state.settings.view,
      world = this.game.world;
    const ck = `${cx},${cz},${r}`;
    if (ck !== this.lastChunk) {
      this.lastChunk = ck;
      this.queue = [];
      for (let z = cz - r; z <= cz + r; z++) for (let x = cx - r; x <= cx + r; x++) if (!this.meshes.has(`${x},${z}`)) this.queue.push([x, z]);
      this.queue.sort((a, b) => Math.hypot(a[0] - cx, a[1] - cz) - Math.hypot(b[0] - cx, b[1] - cz));
      for (const [k, mesh] of this.meshes) {
        const [x, z] = k.split(',').map(Number);
        if (Math.abs(x - cx) > r || Math.abs(z - cz) > r) {
          mesh.geometry.dispose();
          this.scene.remove(mesh);
          this.meshes.delete(k);
        }
      }
      world.unload(p.x, p.z, r + 1);
    }
    let builds = 0;
    const started = performance.now();
    // Invalidate neighboring horizon samples before the per-frame rebuild budget.
    for (const k of world.dirty) if (this.skyTiles.has(k)) {
      this.skyTiles.get(k).dirty = true;
      this.skyWorld.chunks.delete(k);
    }
    for (const k of world.dirty) {
      if (this.meshes.has(k)) {
        const [x, z] = k.split(',').map(Number);
        const mesh = this.meshes.get(k);
        mesh.geometry.dispose();
        mesh.geometry = this.geometry(M.mesh(world, x, z));
        builds++;
      }
      world.dirty.delete(k);
      if (builds >= 2) break;
    }
    while (this.queue.length && builds < 2 && performance.now() - started < 10) {
      const [x, z] = this.queue.shift(),
        k = `${x},${z}`;
      if (!this.meshes.has(k)) {
        const mesh = new THREE.Mesh(this.geometry(M.mesh(world, x, z)), this.material);
        this.meshes.set(k, mesh);
        this.scene.add(mesh);
        builds++;
      }
    }
    // Physics can create chunks outside the renderer. Cull the data cache even while stationary.
    if (this.queue.length === 0) world.unload(p.x, p.z, r + 1);
  }
  makeBoat(type) {
    const g = new THREE.Group(),
      wood = new THREE.MeshLambertMaterial({
        color: '#b7895b'
      }),
      cloth = new THREE.MeshLambertMaterial({
        color: '#f3dfb4',
        side: THREE.DoubleSide
      });
    const add = (w, h, d, x, y, z, mat) => {
      const geometry = new THREE.BoxGeometry(w, h, d);
      this.boatGeometries.push(geometry);
      const mesh = new THREE.Mesh(geometry, mat);
      mesh.position.set(x, y, z);
      g.add(mesh);
    };
    add(2.3, .28, 4.6, 0, 0, 0, wood);
    for (let j = -1; j <= 1; j++) add(.38, .32, 4.9, j, .0, 0, wood);
    add(.13, 3.2, .13, -.8, 1.6, .9, wood);
    add(1.8, 2, .055, .05, 2.3, .9, cloth);
    add(2.4, .08, .12, 0, 1.35, .9, wood);
    if (type === 'cutter') {
      add(.4, .4, 4, -1.9, 0, 0, wood);
      add(4, .1, .15, 0, .25, 1, wood);
      add(4, .1, .15, 0, .25, -1, wood);
    }
    return g;
  }
  updateBoats() {
    const { time, player, boats } = this.game.state;
    for (const boat of boats) {
      let mesh = this.boats.get(boat.id);
      if (!mesh) {
        mesh = this.makeBoat(boat.type);
        this.boats.set(boat.id, mesh);
        this.scene.add(mesh);
      }
      if (boat.id === player.boat) {
        // The helm is .25 above sea level and the hull origin is .08 above it.
        // Use the same interpolated position and immediate yaw as the pilot's camera.
        mesh.position.set(player.x, player.y - .17, player.z);
        mesh.rotation.set(0, player.yaw, 0);
      } else {
        mesh.position.set(boat.x, D.C.sea + .08 + Math.sin(time * 1.8) * .045, boat.z);
        mesh.rotation.set(0, boat.yaw, Math.sin(time * 1.4) * .012);
      }
    }
  }
  updateCrops() {
    const s = this.game.state, beds = Object.entries(s.crops);
    const growth = c => s.time >= c.ready ? 1 : s.time >= c.ready - 55 ? .65 : .3;
    const signature = beds.map(([k, c]) => `${k}:${c.type}:${growth(c)}`).join('|');
    if (signature === this.cropRevision) return;
    this.cropRevision = signature;
    for (const child of [...this.cropGroup.children]) {
      child.dispose();
      child.geometry.dispose();
      child.material.dispose();
      this.cropGroup.remove(child);
    }
    if (!beds.length) return;
    // One colored instance batch for all beds, including the four plants in each.
    const parts = beds.map(([, c]) => D.provisions.plantParts(c.type, s.time >= c.ready));
    const count = parts.reduce((sum, list) => sum + list.length * 4, 0);
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshLambertMaterial(), count);
    const matrix = new THREE.Matrix4(), color = new THREE.Color();
    let index = 0;
    for (const [i, [k, c]] of beds.entries()) {
      const [x, y, z] = W.decodeKey(k), scale = growth(c);
      for (let j = 0; j < 4; j++) {
        const cx = x + .25 + j % 2 * .5, cz = z + .25 + Math.floor(j / 2) * .5;
        for (const [dx, dy, dz, width, height, depth, tint] of parts[i]) {
          matrix.makeScale(width * scale, height * scale, depth * scale)
            .setPosition(cx + dx * scale, y + .22 + dy * scale, cz + dz * scale);
          mesh.setMatrixAt(index, matrix);
          mesh.setColorAt(index++, color.set(tint));
        }
      }
    }
    this.cropGroup.add(mesh);
  }
  updateLights(p) {
    const cx = Math.floor(p.x / 16), cz = Math.floor(p.z / 16);
    // Cache the candidates for every viewpoint in this chunk. Only the
    // nearest six can illuminate the scene; their ordering still follows the player.
    if (this.lightChunkX !== cx || this.lightChunkZ !== cz || this.lightRevision !== this.game.world.revision) {
      this.lightChunkX = cx;
      this.lightChunkZ = cz;
      this.lightRevision = this.game.world.revision;
      const fixed = this.underworld?.lights || this.game.world.survey.lights || [];
      this.nearbyLights = fixed.map(lamp => ({ ...lamp }));
      for (const [key, id] of Object.entries(this.game.state.placed)) {
        if (D.blocks[id].category !== 'light') continue;
        const [x, y, z] = W.decodeKey(key);
        if (x >= cx * 16 - 20 && x < cx * 16 + 36 && z >= cz * 16 - 20 && z < cz * 16 + 36)
          this.nearbyLights.push({ x, y, z, id, dist: 0 });
      }
    } else if (this.lightX === p.x && this.lightZ === p.z) return;
    this.lightX = p.x;
    this.lightZ = p.z;
    const lights = [];
    for (const light of this.nearbyLights) {
      light.dist = (light.x - p.x) ** 2 + (light.z - p.z) ** 2;
      if (light.dist < 400) lights.push(light);
    }
    lights.sort((a, b) => a.dist - b.dist);
    this.lamps.forEach((l, n) => {
      l.visible = !!lights[n];
      if (lights[n]) {
        const a = lights[n];
        l.position.set(a.x + .5, a.y + 1.2, a.z + .5);
        l.color.set(D.blocks[a.id].lightColor || (a.id === D.ids.prismLamp ? '#83e8e3' : '#ffd293'));
      }
    });
  }
  // Rising pennant sparks. One shared mesh for the eight possible sailors.
  updateFlares({ signals = [], time }) {
    if (this.flares) this.flares.visible = !!signals.length;
    if (!signals.length) return;
    const steps = 24;
    if (!this.flares) {
      this.flares = new THREE.InstancedMesh(new THREE.BoxGeometry(),
        new THREE.MeshBasicMaterial({ transparent: true, opacity: .85, depthWrite: false }), 8 * steps);
      this.flares.frustumCulled = false;
      this.scene.add(this.flares);
    }
    const matrix = new THREE.Matrix4(), color = new THREE.Color();
    let n = 0;
    for (const point of signals) {
      for (let j = 0; j < steps; j++) {
        const t = (j / steps + time * .36) % 1;
        const angle = t * Math.PI * 4 + (j % 2) * Math.PI;
        const r = .15 + t * .7, size = .09 + .18 * Math.sin(t * Math.PI);
        matrix.makeScale(size, size * 1.6, size).setPosition(
          point.x + .5 + Math.cos(angle) * r, point.y + 2.5 + t * 13, point.z + .5 + Math.sin(angle) * r);
        this.flares.setMatrixAt(n, matrix);
        this.flares.setColorAt(n++, color.set(j % 4 ? point.color : '#fff2a8'));
      }
    }
    this.flares.count = n;
    this.flares.instanceMatrix.needsUpdate = this.flares.instanceColor.needsUpdate = true;
  }
  // One line batch for the entire local plan. These edges never enter
  // the collision, sight or placement queries.
  updateOutline() {
    const { outline, outlineRevision } = this.game;
    if (this.trace) this.trace.visible = !!outline;
    if (!outline || !outlineRevision || this.traceRevision === outlineRevision) return;
    this.traceRevision = outlineRevision;
    if (!this.trace) {
      const geometry = new THREE.BufferGeometry();
      const size = Math.max(...D.statues.map(plan => plan.cells.length)) * 24 * 3;
      for (const id of ['position', 'color'])
        geometry.setAttribute(id, new THREE.BufferAttribute(new Float32Array(size), 3));
      this.trace = new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({
        vertexColors: true, transparent: true, opacity: .85, depthWrite: false
      }));
      this.trace.frustumCulled = false;
      this.scene.add(this.trace);
    }
    const { position, color } = this.trace.geometry.attributes;
    const tint = new THREE.Color();
    let n = 0;
    for (const cell of outline) {
      if (cell.done) continue;
      tint.set(cell.blocked ? '#ff493b' : cell.highlight ? '#ffd45b' : '#80fff6');
      const half = cell.blocked ? .508 : .46;
      for (const axis of [0, 1, 2]) for (const a of [-half, half]) for (const b of [-half, half]) {
        for (const end of [-half, half]) {
          const point = [cell.x + .5, cell.y + .5, cell.z + .5];
          point[axis] += end;
          point[(axis + 1) % 3] += a;
          point[(axis + 2) % 3] += b;
          position.setXYZ(n, ...point);
          color.setXYZ(n++, tint.r, tint.g, tint.b);
        }
      }
    }
    position.needsUpdate = color.needsUpdate = true;
    this.trace.geometry.setDrawRange(0, n);
  }
  render(dt = 0, eyeOffset = 0) {
    this.crew.update(this.game.peers || [],dt);
    if (this.game.residents?.length && !this.residents) this.residents = new Residents(this.scene);
    const started = performance.now();
    if (this.lastRender && dt) {
      this.intervals.push(started - this.lastRender);
      if (this.intervals.length > 180) this.intervals.shift();
    }
    this.lastRender = started;
    const s = this.game.state,
      p = s.player,
      eye = this.game.eye();
    // A short drop can carry the smoothed eye under a low ceiling.
    if (eyeOffset > 0 && this.game.world.solid(eye.x, eye.y + eyeOffset + 0.1, eye.z)) {
      eyeOffset = Math.max(0, Math.floor(eye.y + eyeOffset + 0.1) - eye.y - 0.1);
    }
    eye.y += eyeOffset;
    this.updateChunks();
    this.updateSkyHorizon();
    this.updateBoats();
    this.updateCrops();
    this.updateWater();
    this.updateOutline();
    this.updateFlares(s);
    this.updateActors();
    this.circuit?.render(s);
    this.keyboard?.render(s, this.game.peers);
    this.orrery?.render(s, this.game.peers);
    this.underworld?.render(s);
    this.descent?.render(s);
    const elevation = this.updateDaylight(s.time, p);
    const site = this.game.world.eventIsland;
    const winter = site && s.eventId === D.events.winter26.id;
    if (winter && !this.festival && Math.hypot(p.x - site.x, p.z - site.z) < s.settings.view * 16 + 24) {
      this.festival = new WinterFestival(this.scene, site, D.events.winter26);
    }
    if (this.festival) {
      if (winter) this.festival.render(s, elevation, dt);
      else this.festival.group.visible = false;
    }
    this.camera.position.set(eye.x, eye.y, eye.z);
    this.camera.rotation.set(p.pitch, p.yaw, 0);
    this.highwater?.render(s, this.camera);
    this.headlight.position.copy(this.camera.position);
    this.headlight.intensity = this.underground ? 26 : this.game.world.get(p.x, Math.min(79, p.y + 5), p.z) ? 30 : 8;
    const submerged = this.game.world.waterAt(eye.x,eye.y,eye.z);
    this.headlight.color.set(submerged ? '#9bdacf' : '#ffe4b2');
    const storm = s.status === 'disaster' || s.status === 'dead';
    this.residents?.update(this.game.residents, p, storm);
    if (!storm) {
      this.scene.fog.far = s.settings.view * 16 - 2;
      this.scene.fog.near = this.scene.fog.far * .58;
      const distance = Math.min(...this.game.world.sky.sites.map(site => Math.hypot(p.x - site.x, p.z - site.z)));
      const sky = W.clamp((240 - distance) / 100, 0, 1);
      this.scene.fog.near += 45 * sky;
      this.scene.fog.far += 135 * sky;
    }
    if (submerged && !storm) {
      this.far.background.set('#276579');
      this.far.fog.color.copy(this.far.background);
      this.scene.fog.color.copy(this.far.background);
      this.scene.fog.near = 2.5;
      this.scene.fog.far = 22;
    }
    if (storm) {
      const amount = Math.min(1, s.disaster / 5);
      this.camera.rotation.z = Math.sin(s.disaster * 1.2) * amount * .18;
      this.far.background.copy(this.palette.storm);
      this.scene.fog.color.copy(this.far.background);
      this.scene.fog.near = 8;
      this.scene.fog.far = 75;
      if (!this.continent) this.ocean.position.y = D.C.sea + amount * 4 + Math.sin(s.disaster) * .4;
    }
    if (this.wildlife) {
      for (const mesh of this.wildlife.batches) mesh.visible = !storm;
      if (!storm) this.wildlife.update(dt, p, this.camera, submerged);
    }
    const hit = this.game.target(), actor = this.game.encounters.target();
    const host = winter && D.events.hostAt(this.game, hit);
    const resident = W.realms.heraldAt(this.game, hit) || D.events.figureAt(this.game, hit, this.game.residents);
    // Do not leave the targeting box around the camera as a guardian fades.
    const fading = actor?.species.guardian && this.actorMaterials.get(actor.island)[0].transparent;
    this.target.visible = !!(hit || actor || host || resident) && !storm && !fading;
    this.target.material.color.set(actor ? '#ffd18a' : '#ffdc83');
    const targetScale = actor?.species.guardian ? 2.5 : actor?.species.scale || 1;
    this.target.scale.setScalar(targetScale);
    if (resident) {
      this.target.scale.set(1, 2, 1);
      this.target.position.set(resident.x + .5, resident.y + 1, resident.z + .5);
    } else if (host) {
      const height = host === D.events.winter26.gift ? 1 : 2;
      this.target.scale.set(1, height, 1);
      this.target.position.set(site.x + host.dx + .5, site.y + height / 2, site.z + host.dz + .5);
    } else if (actor) this.target.position.set(actor.x, actor.y + targetScale / 2, actor.z);
    else if (hit) this.target.position.set(hit.x + .5, hit.y + .5, hit.z + .5);
    for (const {
      island,
      mesh
    } of this.distant) {
      const d = Math.hypot(p.x - island.x, p.z - island.z);
      if (this.continent) mesh.visible = d > s.settings.view * 16 && d < 590;
      else {
        mesh.visible = d > 145;
        mesh.material.opacity = Math.min(1, Math.max(0, (d - 145) / 40));
      }
    }
    this.updateLights(p);
    this.clouds.position.x = Math.sin(s.time / 180) * 12;
    this.renderer.info.reset();
    this.renderer.clear();
    this.renderer.render(this.far, this.camera);
    this.renderer.clearDepth();
    // Keep sky depth for the water pass: the distant sea must remain behind
    // the island when looking down through the lyre or across its summit.
    if (!storm && this.skyScene.children.length > 2) this.renderer.render(this.skyScene, this.camera);
    this.renderer.render(this.scene, this.camera);
    this.frames.push(performance.now() - started);
    if (this.frames.length > 180) this.frames.shift();
  }
  stats() {
    return {
      chunks: this.meshes.size,
      cached: this.game.world.chunks.size,
      queued: this.queue.length,
      skyCached: this.skyWorld.chunks.size,
      skyMeshes: this.skyScene.children.length - 2,
      drawCalls: this.renderer.info.render.calls,
      triangles: this.renderer.info.render.triangles,
      geometries: this.renderer.info.memory.geometries,
      medianFrameMs: [...this.intervals].sort((a, b) => a - b)[Math.floor(this.intervals.length * .5)] || 0,
      p95FrameMs: [...this.intervals].sort((a, b) => a - b)[Math.floor(this.intervals.length * .95)] || 0,
      meanRenderMs: this.frames.reduce((a, b) => a + b, 0) / Math.max(1, this.frames.length)
    };
  }
  dispose() {
    this.crew.dispose();
    this.residents?.dispose();
    this.festival?.dispose();
    this.circuit?.dispose();
    this.highwater?.motes.dispose();
    this.flares?.dispose();
    for (const mesh of this.cropGroup.children) mesh.dispose();
    this.keyboard?.tiles.dispose();
    this.orrery?.lights.dispose();
    this.underworld?.dispose();
    for (const mesh of this.wildlife?.batches || []) mesh.dispose();
    removeEventListener('resize', this.resize);
    for (const scene of [this.scene, this.far, this.skyScene]) scene.traverse(o => {
      o.geometry?.dispose();
      if (o.material) {
        const materials = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of materials) {
          m.map?.dispose();
          m.dispose();
        }
      }
    });
    this.renderer.dispose();
  }
}
