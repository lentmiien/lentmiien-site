import * as THREE from '../vendor/three.module.min.js';

// A maximum of four footprints per guardian. The same meshes are reused from
// the first aiming pulse through the last impact shard.
const flecksPerShape = 20;
const vertex = `
  varying vec2 cell;
  void main() {
    cell = uv * 2.0 - 1.0;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;
const fragment = `
  varying vec2 cell;
  uniform float disc, charge, impact, phase, hole, low;
  uniform vec3 ink, flare;
  float stroke(float distanceToLine, float width) {
    return 1.0 - smoothstep(width, width + max(fwidth(distanceToLine), .008), abs(distanceToLine));
  }
  void main() {
    float radius = length(cell);
    float edge = mix(max(abs(cell.x), abs(cell.y)), radius, disc);
    if (edge > 1.0 || edge < hole) discard;
    float boundary = stroke(edge - .975, .022);
    if (hole > 0.) boundary = max(boundary, stroke(edge - hole - .015, .015));
    float filigree;
    if (disc > .5) {
      float bearing = atan(cell.y, cell.x);
      float ticks = smoothstep(.72, .92, cos(12.0 * bearing - phase)) * step(.71, radius);
      float crown = .59 + .13 * cos(6.0 * bearing + phase);
      float band = (radius - hole) / (1.0 - hole);
      filigree = max(stroke(band - crown, .016), ticks);
    } else {
      float fissure = .10 * sin(cell.y * 21.0) + .12 * sin(cell.y * 36.0);
      float jag = stroke(cell.x - fissure, .04);
      float ribs = stroke(fract(cell.y * 5.0 - abs(cell.x) * .78 - phase * .3) - .5, .04);
      filigree = max(jag, ribs * .65);
    }
    // Finish the low wave's countdown just before impact, leaving time to jump.
    float progress = min(1.0, charge * (1.0 + low * .35));
    float wave = stroke(edge - mix(1.0, hole + .03, progress), .025);
    wave = max(wave, low * smoothstep(.68, .78, charge) * .53);
    float light = max(boundary, max(filigree * .84, wave));
    float fade = 1.0 - impact;
    gl_FragColor = vec4(mix(ink, flare, light), (.26 + .67 * light) * fade);
    #include <colorspace_fragment>
  }`;

const beamFragment = `
  varying vec2 cell;
  uniform vec3 flare;
  uniform float phase, brightness, bell;
  void main() {
    vec2 uv = cell * .5 + .5;
    float top = 1.0 - smoothstep(.42, 1.0, uv.y);
    float bend = .28 * sin(uv.y * 11.0 + phase) * bell;
    float spokes = pow(abs(cos(uv.x * 37.699 + bend + uv.y * 2.0 - phase)), 8.0);
    float bands = .5 + .5 * cos(uv.y * 14.0 + phase * 3.0);
    gl_FragColor = vec4(flare, top * brightness * (.08 + .80 * spokes + .12 * bands));
    #include <colorspace_fragment>
  }`;

export class GuardianEffects {
  constructor(scene, realm) {
    this.arena = realm === 'arena';
    this.group = new THREE.Group();
    scene.add(this.group);
    const bell = ['dark', 'loom', 'deep', 'frost', 'ink'].includes(realm);
    const ink = new THREE.Color(realm === 'frost' ? '#132368' : realm === 'ash' ? '#812819' : realm === 'deep' ? '#81205b' : realm === 'bloom' ? '#b72149' : bell ? '#321843' : '#744216');
    const flare = new THREE.Color(realm === 'frost' ? '#70ffff' : realm === 'ash' ? '#ffdb59' : realm === 'deep' ? '#ffbcec' : realm === 'bloom' ? '#ffed96' : bell ? '#ebbfff' : '#fff6b2');
    if (['spire', 'ink', 'cap', 'bone', 'delta'].includes(realm)) {
      ink.set('#007f83');
      flare.set('#63fff2');
    }
    const plane = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    const shaft = new THREE.CylinderGeometry(.42, .55, 1, realm === 'deep' ? 48 : bell ? 4 : 12, 1, true);
    this.fields = Array.from({ length: 4 }, () => {
      const floor = new THREE.Mesh(plane, new THREE.ShaderMaterial({
        vertexShader: vertex, fragmentShader: fragment, transparent: true, depthWrite: false,
        side: THREE.DoubleSide, uniforms: {
          ink: { value: ink.clone() }, flare: { value: flare.clone() }, disc: { value: 1 },
          charge: { value: 0 }, impact: { value: 0 }, phase: { value: 0 },
          hole: { value: 0 }, low: { value: 0 }
        }
      }));
      const beam = new THREE.Mesh(shaft, new THREE.ShaderMaterial({
        vertexShader: vertex, fragmentShader: beamFragment, transparent: true,
        depthWrite: false, side: THREE.DoubleSide,
        uniforms: { flare: { value: floor.material.uniforms.flare.value }, phase: { value: 0 }, brightness: { value: 1 }, bell: { value: Number(bell) } }
      }));
      this.group.add(floor, beam);
      return { floor, beam };
    });
    this.flecks = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1),
      new THREE.MeshBasicMaterial({ color: flare }), this.fields.length * flecksPerShape);
    this.flecks.frustumCulled = false;
    this.group.add(this.flecks);
    this.particle = new THREE.Object3D();
  }
  render(cast, time, eye) {
    this.group.visible = !!cast;
    if (!cast) return;
    // Animate between network snapshots without running ahead of the next tick.
    const frame = performance.now();
    if (time !== this.snapshotTime) {
      this.snapshotTime = time;
      this.snapshotFrame = frame;
    }
    time += Math.min(.1, (frame - this.snapshotFrame) / 1000);
    const shapes = window.EWActors.castShapes(cast);
    const age = Math.max(0, time - cast.start);
    const charge = Math.min(1, age / (cast.impactAt - cast.start));
    const impact = cast.landed ? Math.min(1, Math.max(0, time - cast.impactAt) / .75) : 0;
    let count = 0;
    for (let i = 0; i < this.fields.length; i++) {
      const { floor, beam } = this.fields[i];
      const s = shapes[i];
      floor.visible = beam.visible = !!s;
      if (!s) continue;
      const disc = s.kind === 'disc';
      const w = disc ? s.radius * 2 : s.width, l = disc ? w : s.length;
      const angle = s.angle || 0;
      floor.position.set(s.x, s.y + .14, s.z);
      floor.rotation.y = angle;
      floor.scale.set(w, 1, l);
      const u = floor.material.uniforms;
      if (cast.beat !== undefined || cast.form === 'devourer') {
        u.ink.value.set(s.safe ? '#007f83' : '#8a1031');
        u.flare.value.set(s.safe ? '#63fff2' : '#ff493e');
        floor.renderOrder = s.safe ? 0 : 1;
      } else if (this.arena) {
        floor.renderOrder = 0;
        u.ink.value.set(s.safe ? '#007f83' : '#744216');
        if (!s.safe) u.flare.value.set('#fff6b2');
      }
      if (s.safe) u.flare.value.set(s.leap || cast.primed && cast.beat === undefined ? '#ffd86c' : '#63fff2');
      u.disc.value = disc ? 1 : 0;
      u.hole.value = s.inner ? s.inner / s.radius : 0;
      u.low.value = s.leap || s.clearance ? 1 : 0;
      u.charge.value = charge;
      u.phase.value = age * (cast.bell ? -3 : 2.5);
      u.impact.value = impact;

      // A thin column descends into a sunfall. Ruptures rise from the fault.
      // On impact the whole field erupts, then its light dissipates.
      const height = s.clearance || (cast.landed ? (cast.bell ? 7 : 18) * (1 - impact) + .1 :
        s.safe && !s.inner ? 9 - 6 * charge : .8 + 3.2 * charge);
      const spread = s.inner || s.clearance ? .9 : cast.landed ? .5 + .48 * impact : .14 + .07 * charge;
      beam.position.set(s.x, s.y + height / 2, s.z);
      beam.rotation.y = angle;
      beam.scale.set(w * spread, height, l * (disc ? spread : .95));
      beam.material.uniforms.phase.value = age * 5;
      beam.material.uniforms.brightness.value = cast.landed ? (1 - impact) : .35 + .25 * charge;
      for (let j = 0; j < flecksPerShape; j++) {
        const seed = j / flecksPerShape;
        const theta = seed * Math.PI * 2 + (cast.bell ? -1 : 1) * age;
        let x, z;
        if (disc) {
          const rim = s.inner || 0;
          const r = rim + (s.radius - rim) * (cast.landed ? .38 + .78 * impact : .75 + .18 * Math.sin(theta * 3));
          x = Math.sin(theta) * r;
          z = Math.cos(theta) * r;
        } else {
          const along = (seed - .5) * l;
          const across = Math.sin(j * 7.3) * w * (cast.landed ? impact : .22);
          x = along * Math.sin(angle) + across * Math.cos(angle);
          z = along * Math.cos(angle) - across * Math.sin(angle);
        }
        const trail = (seed * 7.3 + age) % 1;
        const y = cast.landed ? .4 + (2 + 6 * trail) * Math.sin(Math.PI * impact) : .24 + (cast.bell ? trail : 1 - trail) * (1 + charge * 2);
        this.particle.position.set(s.x + x, s.y + y, s.z + z);
        // Shrink nearby sparks so a jump inside a beacon never obscures
        // the player's sight line to the next mark.
        const fade = eye && cast.beat !== undefined
          ? Math.min(1, Math.max(0, this.particle.position.distanceTo(eye) - .8) / 2) : 1;
        const size = fade * (cast.landed ? .19 * (1 - impact) : .08 + .04 * charge);
        this.particle.rotation.set(.25 * Math.sin(theta), theta, .2 * Math.cos(theta));
        this.particle.scale.set(size, size * (cast.bell ? 3 : 5), size);
        this.particle.updateMatrix();
        this.flecks.setColorAt(count, u.flare.value);
        this.flecks.setMatrixAt(count++, this.particle.matrix);
      }
    }
    this.flecks.material.color.set('#ffffff');
    if (count) this.flecks.instanceColor.needsUpdate = true;
    this.flecks.count = count;
    this.flecks.instanceMatrix.needsUpdate = true;
  }
}
