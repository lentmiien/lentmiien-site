import * as THREE from '../vendor/three.module.min.js';

import { buildPrismGT } from './prism-gt.mjs';

import { makeRamps, Effects } from './stunts.mjs';

export class IslandRenderer {
  constructor(canvas, world, terrain) {
    this.world = world;
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xb6d7d8);
    this.scene.fog = new THREE.FogExp2(0xb6d7d8, 0.00068);
    this.camera = new THREE.PerspectiveCamera(58, 1, 0.5, 3600);
    this.scene.add(new THREE.HemisphereLight(0xe7f3e6, 0x69785a, 1.6));
    const sun = new THREE.DirectionalLight(0xffe6b3, 2.0);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, {
      left: -75,
      right: 75,
      top: 75,
      bottom: -75,
      near: 1,
      far: 300,
    });
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.normalBias = 0.12;
    sun.shadow.bias = -0.00035;
    this.sun = sun;
    this.scene.add(sun, sun.target);
    this.parts = new Map();
    this.makeSky();
    this.materials = new Map();
    this.batches = new Map();
    this.geometries = {
      box: new THREE.BoxGeometry(1, 1, 1),
      cone: new THREE.ConeGeometry(1, 1, 7),
      cylinder: new THREE.CylinderGeometry(1, 1, 1, 8),
      rock: new THREE.IcosahedronGeometry(1, 0),
      sphere: new THREE.IcosahedronGeometry(1, 1),
    };
    this.makeTerrain(terrain);
    this.paintRoads();
    this.makeWater();
    makeRamps(this.scene, world);
    this.effects = new Effects(this.scene);
    for (const object of world.obstacles) {
      this.owner = object;
      this.makeObject(object);
    }
    this.flushBatches();
    this.makeClouds();
    this.makeMarkers();
    this.makeScenicStops();
    this.makeTyreTracks();
    this.car = null;
    this.wheels = [];
    this.cameraReady = false;
    this.look = new THREE.Vector3();
    this.labels = [];
    this.landmarkLabels();
    this.resize();
  }
  material(color) {
    if (!this.materials.has(color))
      this.materials.set(color, new THREE.MeshLambertMaterial({ color, flatShading: true }));
    return this.materials.get(color);
  }
  add(shape, color, x, y, z, sx, sy, sz, rotation = 0) {
    const key = `${shape}:${color}`;
    if (!this.batches.has(key)) this.batches.set(key, { shape, color, items: [] });
    this.batches.get(key).items.push({ owner: this.owner, x, y, z, sx, sy, sz, rotation });
  }
  flushBatches() {
    const dummy = new THREE.Object3D();
    for (const { shape, color, items } of this.batches.values()) {
      const mesh = new THREE.InstancedMesh(
        this.geometries[shape],
        this.material(color),
        items.length
      );
      items.forEach((p, i) => {
        dummy.position.set(p.x, p.y, p.z);
        dummy.scale.set(p.sx, p.sy, p.sz);
        dummy.rotation.set(0, p.rotation, 0);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        if (!['building', 'rock'].includes(p.owner.type) && !p.owner.name) {
          if (!this.parts.has(p.owner)) this.parts.set(p.owner, []);
          this.parts.get(p.owner).push({ mesh, i, matrix: dummy.matrix.clone() });
        }
      });
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.computeBoundingSphere();
      this.scene.add(mesh);
    }
    this.batches.clear();
  }
  setBroken(object, broken) {
    // Compress the wreckage into a permanent patch of debris inside its footprint.
    for (const { mesh, i, matrix } of this.parts.get(object)) {
      const m = matrix.clone();
      if (broken) {
        const compression = object.type === 'tree' ? 0.017 : object.type === 'lamp' ? 0.045 : 0.12;
        m.elements[5] *= compression;
        m.elements[13] = object.y + (m.elements[13] - object.y) * compression;
      }
      mesh.setMatrixAt(i, m);
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
  makeSky() {
    const sky = new THREE.SphereGeometry(2200, 48, 32);
    const colors = [];
    const direction = new THREE.Vector3(-4, 7, 2.5).normalize();
    for (let i = 0; i < sky.attributes.position.count; i++) {
      const v = new THREE.Vector3().fromBufferAttribute(sky.attributes.position, i).normalize();
      const color = new THREE.Color(0xdfe8db).lerp(
        new THREE.Color(0x4388c7),
        Math.min(1, Math.max(0, v.y) * 2.1)
      );
      color.lerp(new THREE.Color(0xfff3c5), Math.pow(Math.max(0, v.dot(direction)), 28));
      colors.push(color.r, color.g, color.b);
    }
    sky.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    this.sky = new THREE.Mesh(
      sky,
      new THREE.MeshBasicMaterial({
        side: THREE.BackSide,
        vertexColors: true,
        fog: false,
        depthWrite: false,
        toneMapped: false,
      })
    );
    this.sky.renderOrder = -1;
    this.scene.add(this.sky);
  }
  makeTerrain(image) {
    const { size, step } = this.world;
    const positions = [],
      uvs = [],
      colors = [],
      indices = [];
    const n = size / step;
    const color = new THREE.Color();
    for (let z = 0; z <= n; z++)
      for (let x = 0; x <= n; x++) {
        const wx = x * step - size / 2,
          wz = z * step - size / 2,
          h = this.world.height(wx, wz);
        positions.push(wx, h, wz);
        uvs.push(x / n, 1 - z / n);
        color.set(h < 5 ? 0xf5d9a4 : h < 10 ? 0xd8c99b : h > 100 ? 0xc7c8ae : 0xffffff);
        colors.push(color.r, color.g, color.b);
      }
    for (let z = 0; z < n; z++)
      for (let x = 0; x < n; x++) {
        const a = z * (n + 1) + x,
          b = a + 1,
          c = a + n + 1,
          d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const texture = new THREE.Texture(image);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    texture.needsUpdate = true;
    // Tiled fine grain over the island-scale painted surface, with mipmaps for distant hills.
    const grain = document.createElement('canvas');
    grain.width = grain.height = 256;
    const ctx = grain.getContext('2d');
    const rng = window.IslandWorld.random(731);
    for (let i = 0; i < 65536; i++) {
      const shade = 165 + Math.floor(rng() * 90);
      ctx.fillStyle = 'rgb(' + shade + ',' + shade + ',' + shade + ')';
      ctx.fillRect(i % 256, Math.floor(i / 256), 1, 1);
    }
    const detail = new THREE.CanvasTexture(grain);
    detail.wrapS = detail.wrapT = THREE.RepeatWrapping;
    detail.repeat.set(160, 160);
    const terrain = new THREE.Mesh(
      geo,
      new THREE.MeshLambertMaterial({
        map: texture,
        vertexColors: true,
        aoMap: detail,
        aoMapIntensity: 0.85,
      })
    );
    terrain.receiveShadow = true;
    this.scene.add(terrain);
  }
  paintRoads() {
    // Small terrain-following decals keep thin paint sharp at chase-camera distance.
    const points = [];
    for (const seg of this.world.segments) {
      const { a, b, width } = seg;
      const length = Math.hypot(b.x - a.x, b.z - a.z);
      const dx = (b.x - a.x) / length,
        dz = (b.z - a.z) / length;
      for (let t = 0; t < length; t += 1) {
        const x = a.x + t * dx,
          z = a.z + t * dz;
        if (
          this.world.segments.some(
            (other) =>
              other.roadId !== seg.roadId &&
              window.IslandWorld.project(x, z, other.a, other.b).distance < other.width / 2 + 3
          )
        )
          continue;
        for (const offset of [0, width / 2 - 0.65, 0.65 - width / 2]) {
          if (!offset && t % 13 >= 4) continue;
          const half = offset ? 0.085 : 0.14;
          const point = (u, v) => {
            const px = x + dx * u + dz * v,
              pz = z + dz * u - dx * v;
            return new THREE.Vector3(px, this.world.height(px, pz) + 0.034, pz);
          };
          const end = Math.min(1, length - t);
          const p = point(0, offset - half),
            q = point(0, offset + half);
          const r = point(end, offset + half),
            s = point(end, offset - half);
          points.push(p, q, r, p, r, s);
        }
      }
    }
    const geo = new THREE.BufferGeometry().setFromPoints(points);
    geo.computeVertexNormals();
    const paint = new THREE.Mesh(
      geo,
      new THREE.MeshLambertMaterial({ color: 0xe9e6cf, side: THREE.DoubleSide })
    );
    paint.receiveShadow = true;
    this.scene.add(paint);
  }
  makeWater() {
    const water = new THREE.Mesh(
      new THREE.PlaneGeometry(16000, 16000),
      new THREE.MeshPhongMaterial({
        color: 0x478a97,
        shininess: 75,
        specular: 0x96c8c1,
        transparent: true,
        opacity: 0.92,
      })
    );
    water.rotation.x = -Math.PI / 2;
    water.position.y = -0.1;
    this.scene.add(water);
    // Coastal foam follows the analytic shoreline, entirely outside the playable road network.
    const points = [];
    for (let i = 0; i <= 240; i++) {
      const a = (i / 240) * Math.PI * 2,
        r = 1060 + 65 * Math.sin(a * 3 + 0.6) + 35 * Math.cos(a * 5);
      points.push(new THREE.Vector3(Math.cos(a) * r, 0.13, (Math.sin(a) * r) / 1.05));
    }
    this.scene.add(
      new THREE.LineLoop(
        new THREE.BufferGeometry().setFromPoints(points),
        new THREE.LineBasicMaterial({ color: 0xd4e2c9, transparent: true, opacity: 0.8 })
      )
    );
  }
  makeObject(o) {
    const { x, y, z } = o;
    if (o.type === 'drum') {
      this.add('cylinder', 0xb04329, x, y + 0.82, z, 0.84, 1.9, 0.84);
      for (const dy of [0.46, 1.25]) this.add('cylinder', 0xeee1c4, x, y + dy, z, 0.87, 0.23, 0.87);
      this.add('cylinder', 0x3f4546, x, y + 1.78, z, 0.76, 0.04, 0.76);
    } else if (o.type === 'crate' || o.type === 'bale') {
      const straw = o.type === 'bale';
      this.add('box', straw ? 0xd3a14b : 0x986037, x, y + 0.82, z, 2.4, 2, 2.1, o.rotation);
      for (const dy of [0.27, 1.58])
        this.add('box', straw ? 0x724f27 : 0xcf965d, x, y + dy, z, 2.47, 0.18, 2.18, o.rotation);
      if (!straw)
        for (const side of [-1, 1])
          this.add(
            'box',
            0xcf965d,
            x + side * 0.9 * Math.cos(o.rotation),
            y + 0.9,
            z - side * 0.9 * Math.sin(o.rotation),
            0.2,
            1.87,
            2.2,
            o.rotation
          );
    } else if (o.type === 'tree') {
      const s = o.scale;
      this.add('cylinder', 0x766348, x, y + 3 * s, z, 0.65 * s, 6 * s, 0.65 * s);
      if (o.pine) {
        this.add('cone', 0x426f58, x, y + 8 * s, z, 4.1 * s, 12 * s, 4.1 * s);
        this.add('cone', 0x527c5e, x, y + 12 * s, z, 3 * s, 9 * s, 3 * s);
      } else {
        this.add('sphere', 0x6d915e, x, y + 9 * s, z, 4.3 * s, 6 * s, 4.3 * s);
        this.add('sphere', 0x879d62, x, y + 12 * s, z, 3.2 * s, 4 * s, 3.2 * s);
      }
    } else if (o.type === 'rock') {
      const s = Math.min(o.radius, o.scale);
      this.add('rock', 0x96998a, x, y + s * 0.3, z, s, s * 0.85, s, 0.8);
    } else if (o.type === 'lamp') {
      this.add('cylinder', 0x36464a, x, y + 3.5, z, 0.16, 7, 0.16);
      this.add('box', 0x36464a, x, y + 7, z, 1.8, 0.22, 1.2);
      this.add('box', 0xf7df98, x, y + 6.8, z, 1.3, 0.24, 0.8);
    } else if (o.type === 'lighthouse') {
      this.add('cylinder', 0xded9c1, x, y + 14, z, 5.3, 28, 5.3);
      this.add('cylinder', 0xc86b4c, x, y + 18, z, 5.4, 4, 5.4);
      this.add('cylinder', 0x40565b, x, y + 29, z, 7, 1, 7);
      this.add('cylinder', 0x9ababb, x, y + 32, z, 3.8, 5, 3.8);
      this.add('cone', 0xbd674c, x, y + 36, z, 6, 4, 6);
      this.add('cylinder', 0xc0b997, x, y + 0.5, z, 11, 1, 11);
    } else if (o.type === 'tower') {
      for (const dx of [-6, 6])
        for (const dz of [-6, 6]) this.add('box', 0x6c6454, x + dx, y + 13, z + dz, 0.7, 26, 0.7);
      this.add('box', 0xb5ad85, x, y + 24, z, 16, 1, 16);
      this.add('cone', 0x597170, x, y + 30, z, 11, 6, 11, Math.PI / 4);
      this.add('box', 0x8b8270, x, y + 12, z, 1, 24, 1);
    } else {
      const special = o.type !== 'building';
      const w = o.w || (o.type === 'barn' ? 24 : 18),
        d = o.depth || (o.type === 'barn' ? 20 : 16),
        h = o.h || (o.type === 'chapel' ? 15 : 9);
      const palette = [0xddd1ae, 0xc48e70, 0xc9c8ae, 0xd9b58d, 0xa9b9af];
      const wall = o.type === 'barn' ? 0xad604b : palette[o.tone || 0];
      // Foundation embeds into sloping terrain and remains within the same exclusion footprint.
      this.add('box', 0x9a9a87, x, y - 1, z, w + 0.8, 5, d + 0.8);
      this.add('box', wall, x, y + h / 2 + 1, z, w, h, d);
      this.add('box', 0xe4dec8, x, y + h + 0.9, z, w + 0.65, 0.5, d + 0.65);
      if (!special) {
        // Recessed window surrounds, lintels and striped shopfront shades.
        for (const side of [-1, 1]) {
          const glassZ = z + side * (d / 2 + 0.08);
          for (let ix = -1; ix <= 1; ix++) {
            for (let row = 0; row < Math.max(1, Math.floor(h / 5)); row++) {
              const cx = x + ix * w * 0.27,
                cy = y + 3 + row * 4.5;
              this.add('box', 0xe4dec8, cx, cy - 1, glassZ, 2.4, 0.18, 0.32);
              this.add('box', 0xe4dec8, cx, cy, glassZ, 0.09, 2, 0.08);
              this.add(
                'box',
                0xe4dec8,
                x + side * (w / 2 + 0.06),
                cy - 1,
                z + ix * d * 0.27,
                0.32,
                0.18,
                2.4
              );
            }
          }
          if (o.tone % 2 === 0) {
            const fabric = o.tone === 2 ? 0x286863 : 0xb45135;
            for (let j = -5; j <= 5; j++)
              this.add(
                'box',
                j % 2 ? fabric : 0xffeac2,
                x + (j * w) / 13,
                y + 4.55,
                z + side * (d / 2 + 0.46),
                w / 13,
                0.43,
                1
              );
          }
        }
      }
      if (o.roof !== false || special) {
        // Four-sided pyramidal roof, contained by the authored footprint radius.
        const roof = new THREE.ConeGeometry(1, 1, 4); // Unit roof shared for all buildings.
        if (!this.geometries.roof) this.geometries.roof = roof;
        else roof.dispose();
        this.add('roof', 0x976c56, x, y + h + 3, z, w * 0.75, 5, d * 0.75, Math.PI / 4);
      } else this.add('box', 0x667574, x, y + h + 1.4, z, w + 0.8, 0.8, d + 0.8);
      for (let ix = -1; ix <= 1; ix++) {
        for (let floor = 0; floor < Math.max(1, Math.floor(h / 5)); floor++) {
          this.add(
            'box',
            0x51696c,
            x + ix * w * 0.27,
            y + 3 + floor * 4.5,
            z + d / 2 + 0.02,
            2,
            2,
            0.08
          );
          this.add(
            'box',
            0x51696c,
            x + ix * w * 0.27,
            y + 3 + floor * 4.5,
            z - d / 2 - 0.02,
            2,
            2,
            0.08
          );
          for (const side of [-1, 1])
            this.add(
              'box',
              0x51696c,
              x + side * (w / 2 + 0.02),
              y + 3 + floor * 4.5,
              z + ix * d * 0.27,
              0.08,
              2,
              2
            );
        }
      }
      this.add('box', 0x547578, x, y + 2, z + d / 2 + 0.07, 2.1, 4, 0.12);
      if (o.type === 'chapel') {
        this.add('box', 0xcfcdb1, x, y + 18, z - 3, 5, 14, 5);
        this.add('cone', 0x607570, x, y + 27, z - 3, 4.5, 7, 4.5);
      }
      if (o.type === 'cafe') {
        this.add('box', 0xd58b57, x, y + 4.5, z + d / 2 + 1.2, w, 1, 2.4);
      }
    }
  }
  makeClouds() {
    const material = new THREE.MeshLambertMaterial({
      color: 0xf4ecda,
      transparent: true,
      opacity: 0.7,
    });
    for (let i = 0; i < 18; i++) {
      const mesh = new THREE.Mesh(this.geometries.sphere, material);
      mesh.position.set(Math.sin(i * 4.2) * 2400, 400 + (i % 4) * 60, Math.cos(i * 4.2) * 2400);
      mesh.scale.set(160 + (i % 3) * 50, 23, 65);
      this.scene.add(mesh);
    }
  }
  makeScenicStops() {
    const ring = new THREE.TorusGeometry(6.5, 0.21, 6, 40);
    const material = new THREE.MeshBasicMaterial({ color: 0x72fff1 });
    this.scenicStops = this.world.stops.map((stop) => {
      const group = new THREE.Group();
      const gate = new THREE.Mesh(ring, material);
      group.add(gate);
      const road = this.world.roadAt(stop.x, stop.z).segment;
      const angle = Math.atan2(road.b.x - road.a.x, road.b.z - road.a.z);
      group.position.set(stop.x, this.world.height(stop.x, stop.z) + 0.15, stop.z);
      group.rotation.y = angle;
      this.scene.add(group);
      return group;
    });
  }
  makeTyreTracks() {
    // Recycle a fixed number of short, terrain-following strips behind the rear wheels.
    const geometry = new THREE.BufferGeometry();
    this.trackPoints = new THREE.BufferAttribute(new Float32Array(100 * 12 * 3), 3);
    this.trackPoints.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('position', this.trackPoints);
    this.tracks = new THREE.Mesh(
      geometry,
      new THREE.MeshBasicMaterial({
        color: 0x19212a,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.48,
        depthWrite: false,
      })
    );
    this.tracks.frustumCulled = false;
    this.scene.add(this.tracks);
  }
  updateTracks(s) {
    const speed = Math.hypot(s.vx, s.vz);
    if (s.airborne || !s.onRoad || speed < 9 || (s.skid < 0.45 && !s.braking)) {
      this.lastTracks = null;
      return;
    }
    const sin = Math.sin(s.heading),
      cos = Math.cos(s.heading);
    const pair = [-1, 1].map((side) => {
      const offset = side * this.trackWidth;
      return [-0.105, 0.105].map((edge) => {
        const x = s.x - sin * 1.45 + cos * (offset + edge);
        const z = s.z - cos * 1.45 - sin * (offset + edge);
        return [x, this.world.height(x, z) + 0.045, z];
      });
    });
    if (this.lastTracks) {
      let i = this.trackIndex;
      for (let side = 0; side < 2; side++) {
        const [a, b] = this.lastTracks[side],
          [c, d] = pair[side];
        for (const point of [a, b, c, b, c, d]) this.trackPoints.setXYZ(i++, ...point);
      }
      this.tracks.geometry.setDrawRange(0, Math.max(i, this.tracks.geometry.drawRange.count));
      this.trackIndex = i % this.trackPoints.count;
      this.trackPoints.needsUpdate = true;
    }
    this.lastTracks = pair;
  }
  makeMarkers() {
    this.markers = [];
    for (let i = 0; i < 4; i++) {
      const group = new THREE.Group();
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(6, 0.32, 6, 36),
        new THREE.MeshBasicMaterial({ color: 0xffca61 })
      );
      ring.rotation.x = Math.PI / 2;
      group.add(ring);
      const gem = new THREE.Mesh(
        new THREE.OctahedronGeometry(2.3),
        new THREE.MeshLambertMaterial({ color: 0xffc247, emissive: 0x76501c })
      );
      gem.position.y = 10;
      group.add(gem);
      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.6, 0.6, 38, 6),
        new THREE.MeshBasicMaterial({
          color: 0xffd27a,
          transparent: true,
          opacity: 0.22,
          depthWrite: false,
        })
      );
      beam.position.y = 20;
      group.add(beam);
      this.scene.add(group);
      this.markers.push({ group, gem });
    }
  }
  landmarkLabels() {
    for (const landmark of this.world.landmarks) {
      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = 96;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#20242add';
      ctx.fillRect(0, 0, 512, 96);
      ctx.fillStyle = '#ffe0a0';
      ctx.font = 'bold 32px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(landmark.name, 256, 60);
      const map = new THREE.CanvasTexture(canvas);
      map.colorSpace = THREE.SRGBColorSpace;
      const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({ map, transparent: true, depthTest: true })
      );
      sprite.position.set(landmark.x, this.world.height(landmark.x, landmark.z) + 47, landmark.z);
      sprite.scale.set(46, 8.6, 1);
      this.scene.add(sprite);
      this.labels.push(sprite);
    }
  }
  setCar(spec) {
    if (this.car) {
      this.scene.remove(this.car);
      this.carEnvironment?.dispose();
      this.carEnvironment = null;
      this.car.traverse((o) => {
        if (o.isMesh) {
          o.geometry.dispose();
          if (![...this.materials.values()].includes(o.material)) o.material.dispose();
        }
      });
    }
    const car = new THREE.Group();
    this.car = car;
    this.wheels = [];
    if (spec.id === 'prism') {
      const model = buildPrismGT(car);
      this.wheels = model.wheels;
      this.carEnvironment = model.envMap;
      this.brakeLights = model.tail;
    } else {
      this.brakeLights = this.material(0xda4c3c);
      this.buildClassicCar(car, spec);
    }
    this.trackWidth = Math.abs(this.wheels[0].wheel.position.x);
    this.trackIndex = 0;
    this.lastTracks = null;
    this.tracks.geometry.setDrawRange(0, 0);
    car.traverse((o) => {
      if (o.isMesh) o.castShadow = true;
    });
    this.effects.pool.forEach((p) => (p.life = 0));
    this.effects.shake = 0;
    // A soft contact patch supplements the directional shadow near the tyres.
    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = 64;
    shadowCanvas.height = 64;
    const ctx = shadowCanvas.getContext('2d'),
      gradient = ctx.createRadialGradient(32, 32, 5, 32, 32, 32);
    gradient.addColorStop(0, '#111b1c99');
    gradient.addColorStop(1, '#111b1c00');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 64, 64);
    if (!this.shadowTexture) this.shadowTexture = new THREE.CanvasTexture(shadowCanvas);
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(4.6, 7),
      new THREE.MeshBasicMaterial({ map: this.shadowTexture, transparent: true, depthWrite: false })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.12;
    this.shadow = shadow;
    car.add(shadow);
    this.scene.add(car);
    this.cameraReady = false;
  }
  buildClassicCar(car, spec) {
    const part = (geometry, color, x, y, z) => {
      const mesh = new THREE.Mesh(geometry, this.material(color));
      mesh.position.set(x, y, z);
      car.add(mesh);
      return mesh;
    };
    const box = (color, x, y, z, w, h, d) => part(new THREE.BoxGeometry(w, h, d), color, x, y, z);
    const length = spec.id === 'tourer' ? 5.0 : 4.6;
    box(0x283a3c, 0, 0.7, 0, 2.1, 0.38, length);
    box(spec.color, 0, 1.12, 0, 2.18, 0.65, length);
    box(spec.color, 0, 1.52, -0.65, 2.08, 0.24, 2.2);
    // Sloped glass cabin: trapezoid in longitudinal section, tapered across the roof.
    const vertices = [
      -1, 1.45, -1.7, 1, 1.45, -1.7, -0.8, 2.12, -1.05, 0.8, 2.12, -1.05, -1, 1.45, 0.9, 1, 1.45,
      0.9, -0.8, 2.12, 0.3, 0.8, 2.12, 0.3,
    ];
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geo.setIndex([
      0, 2, 1, 1, 2, 3, 4, 5, 6, 5, 7, 6, 0, 4, 2, 4, 6, 2, 1, 3, 5, 5, 3, 7, 2, 6, 3, 3, 6, 7,
    ]);
    geo.computeVertexNormals();
    part(geo, 0x3d6672, 0, 0, 0);
    box(spec.color, 0, 2.15, -0.37, 1.65, 0.12, 1.5);
    box(spec.color, -1, 1.72, -0.45, 0.12, 0.55, 0.14);
    box(spec.color, 1, 1.72, -0.45, 0.12, 0.55, 0.14);
    for (const x of [-1.1, 1.1])
      for (const z of [-1.48, 1.45]) {
        const wheel = new THREE.Group();
        wheel.position.set(x, 0.62, z);
        const tire = new THREE.Mesh(
          new THREE.CylinderGeometry(0.57, 0.57, 0.34, 12),
          this.material(0x202a2d)
        );
        tire.rotation.z = Math.PI / 2;
        wheel.add(tire);
        const rim = new THREE.Mesh(
          new THREE.CylinderGeometry(0.31, 0.31, 0.36, 8),
          this.material(0xc6c8bc)
        );
        rim.rotation.z = Math.PI / 2;
        wheel.add(rim);
        car.add(wheel);
        this.wheels.push({ wheel, tire, rim, front: z > 0 });
      }
    for (const x of [-0.76, 0.76]) {
      box(0xffedbc, x, 1.2, length / 2 + 0.025, 0.5, 0.24, 0.06);
      box(0xda4c3c, x, 1.2, -length / 2 - 0.025, 0.52, 0.19, 0.06);
      box(spec.color, x * 1.55, 1.68, 0.2, 0.26, 0.18, 0.38);
    }
    box(0x263b40, 0, 0.94, length / 2 + 0.04, 0.7, 0.16, 0.07);
    box(0xf2e6ca, 0, 0.89, -length / 2 - 0.04, 0.65, 0.18, 0.08);
    if (spec.id === 'sport') {
      box(0x253d43, 0, 1.68, -2, 2.45, 0.12, 0.42);
      box(0x253d43, -0.75, 1.46, -2, 0.1, 0.4, 0.2);
      box(0x253d43, 0.75, 1.46, -2, 0.1, 0.4, 0.2);
    }
    if (spec.id === 'rover') {
      box(0x586461, -0.67, 2.3, -0.4, 0.09, 0.15, 1.6);
      box(0x586461, 0.67, 2.3, -0.4, 0.09, 0.15, 1.6);
    }
  }
  resize() {
    const width = innerWidth,
      height = innerHeight;
    this.renderer.setSize(width, height, false);
    // Leave room below the car for both thumb controls and instruments on a tall screen.
    if (height > width) {
      this.camera.setViewOffset(width, height, 0, Math.min(128, height * 0.15), width, height);
    } else {
      this.camera.aspect = width / height;
      this.camera.clearViewOffset();
    }
  }
  render(sim, dt, mode = 'drive', wide = false, destination = null) {
    const s = sim.state,
      terrain = this.world.height;
    if (this.broken !== sim.broken) {
      if (this.broken) for (const o of this.broken) this.setBroken(o, false);
      this.broken = sim.broken;
    }
    this.sun.position.set(s.x - 60, s.y + 105, s.z + 37.5);
    this.sun.target.position.set(s.x, s.y, s.z);
    this.shadow.visible = !s.airborne;
    this.scenicStops.forEach((group, i) => {
      const stop = this.world.stops[i];
      group.visible = mode === 'drive' && (!sim.visited.has(stop) || stop === destination);
    });
    if (mode === 'drive' && !s.ended && dt > 0) this.updateTracks(s);
    if (this.car) {
      this.brakeLights.emissive.setHex(s.braking ? 0xff2210 : 0x70050b);
      this.brakeLights.emissiveIntensity = s.braking ? 3 : 0.45;
      this.car.position.set(s.x, s.y + 0.12, s.z);
      this.car.rotation.set(0, s.heading, 0);
      const forward = new THREE.Vector3(Math.sin(s.heading), 0, Math.cos(s.heading));
      const front = terrain(s.x + forward.x * 2, s.z + forward.z * 2),
        back = terrain(s.x - forward.x * 2, s.z - forward.z * 2);
      const side =
        terrain(s.x + forward.z, s.z - forward.x) - terrain(s.x - forward.z, s.z + forward.x);
      const incline = s.ramp
        ? ((s.ramp.dx * forward.x + s.ramp.dz * forward.z) * s.ramp.rise) / s.ramp.length
        : 0;
      const pitch = s.airborne
        ? Math.atan2(s.vy, Math.max(12, Math.abs(s.speed)))
        : Math.atan((front - back) / 4 + incline);
      this.car.rotateX(-pitch);
      this.car.rotateZ(s.airborne ? 0 : Math.atan2(side, 2));
      for (const w of this.wheels) {
        w.wheel.rotation.y = w.front ? -s.steer * 0.4 : 0;
        if (w.spin) {
          w.spin.rotation.x += (s.speed * (s.ended ? 0 : dt)) / w.radius;
          continue;
        }
        w.tire.rotation.x += (s.speed * (s.ended ? 0 : dt)) / 0.57;
        w.rim.rotation.x = w.tire.rotation.x;
      }
    }
    for (const label of this.labels) {
      const distance = Math.hypot(label.position.x - s.x, label.position.z - s.z);
      label.visible = distance < 320;
      label.material.opacity = Math.min(1, Math.max(0, (320 - distance) / 100));
    }
    this.markers.forEach((m, i) => {
      const p = sim.checkpoints[i];
      m.group.position.set(p.x, terrain(p.x, p.z) + 0.7, p.z);
      m.gem.rotation.y = s.elapsed;
      m.gem.position.y = 10 + Math.sin(s.elapsed * 2 + i) * 0.6;
    });
    let target, look;
    if (mode === 'menu') {
      const a = performance.now() * 0.000025;
      target = new THREE.Vector3(-480 + Math.sin(a) * 100, 240, 660 + Math.cos(a) * 80);
      look = new THREE.Vector3(-280, 25, 160);
    } else {
      const distance = wide ? 20 : 12 + Math.min(6, Math.abs(s.speed) * 0.13);
      target = new THREE.Vector3(
        s.x - Math.sin(s.heading) * distance,
        s.y + (wide ? 10 : 6.2) + (s.airborne ? 3 : 0),
        s.z - Math.cos(s.heading) * distance
      );
      target.y = Math.max(target.y, terrain(target.x, target.z) + 3.8);
      // Keep the chase camera outside nearby solid footprints.
      for (const o of this.world.obstacles) {
        if (
          o.h !== 2 &&
          (target.x - o.x) ** 2 + (target.z - o.z) ** 2 < (o.radius + 2) ** 2 &&
          !sim.broken.has(o)
        )
          target.y = Math.max(
            target.y,
            o.y + (o.h || (o.type === 'lamp' ? 7 : o.type === 'rock' ? o.radius : 20)) + 6
          );
      }
      look = new THREE.Vector3(
        s.x + Math.sin(s.heading) * 9,
        s.y + 2 - (s.airborne ? 2 : 0),
        s.z + Math.cos(s.heading) * 9
      );
    }
    const smoothing = 1 - Math.exp(-Math.min(dt, 0.1) * 5);
    if (!this.cameraReady || this.camera.position.distanceTo(target) > 100) {
      this.camera.position.copy(target);
      this.look.copy(look);
      this.cameraReady = true;
    } else {
      this.camera.position.lerp(target, smoothing);
      this.look.lerp(look, smoothing);
    }
    this.camera.lookAt(this.look);
    this.sky.position.copy(this.camera.position);
    this.effects.update(s, dt, this.camera);
    this.renderer.render(this.scene, this.camera);
  }
}
