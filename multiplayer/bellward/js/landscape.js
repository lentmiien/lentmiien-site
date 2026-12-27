// Only the current field has actors. Build the next road's static scenery in
// small steps and keep at most one neighbour for the crossing or the trip back.
import * as T from '../vendor/three.module.min.js';
import './field.js';
import { makeRelief, land } from './terrain.js';
import { distanceScenery } from './horizon.js';
import { forest } from './foliage.js';
import { meadow } from './meadow.js';
import { crossings } from './crossings.js';
import { country } from './country.js';
import { larkspire, distantTown } from './larkspire.js';
import { pasture } from './pasture.js';
import { frontier } from './frontier.js';
import { northRoad } from './north-road.js';
import { surveyPosts } from './survey.js';
import { grove } from './grove.js';
import { sheepfold } from './fold.js';
import { audience, cityWalls, thornhush } from './rookfast.js';
import { makeRoom } from './room.js';
import { animalTemplate } from './wildlife.js';

class Landscape {
  root = new T.Group();

  constructor(id, zones, maps) {
    this.id = id;
    this.species = [...new Set(zones[id].spawns.flatMap((s) => s.rare ? [s.name, s.rare.name] : [s.name]))];
    this.steps = this.build(zones, maps);
  }

  *build(zones, maps) {
    const { id, root } = this;
    const zone = zones[id];
    if (zone.interior) {
      this.field = { id, zone, surface: () => 0, height: () => 0 };
      this.story = audience(root, maps, zone);
      return;
    }
    if (zone.private) {
      this.field = {
        id,
        zone,
        surface: (x, z) => (Math.abs(x) < 2.24 && Math.abs(z + 0.5) < 3.46 ? 0.018 : 0),
        height: () => 0
      };
      this.story = makeRoom(root, this.field, maps);
      return;
    }
    const field = (this.field = makeRelief(id, zones));
    yield;
    root.add(land(field, maps));
    yield;
    this.waves = distanceScenery(root, field, maps);
    yield;
    this.canopy = forest(root, field, maps);
    yield;
    country(root, field, maps);
    this.listen = surveyPosts(root, field);
    yield;
    crossings(root, field, maps);
    if (id === 'rookfast' || id === 'mead') cityWalls(root, field, maps, zones.rookfast);
    if (id === 'wood' || id === 'nest') thornhush(root, field, maps);
    if (field.city) this.story = yield* larkspire(root, field, maps);
    if (field.wood || id === 'rise') this.ferns = grove(root, field, maps);
    if (id === 'rise') sheepfold(root, field, maps);
    if (
      zone.solids.some((o) => o.id === 'landing' || o.kind === 'beacon' || o.kind === 'cradle') ||
      field.nearby.some((o) => o.kind === 'beacon')
    )
      this.works = frontier(root, field, maps);
    if (field.view && !field.city) this.road = northRoad(root, field, maps);
    if (id === 'downs') {
      distantTown(root, field, maps);
      this.story = pasture(root, field, maps);
    }
    yield;
    if (id !== 'rookfast') this.plants = meadow(root, field, maps);
  }

  advance() {
    if (this.steps.next().done) this.steps = null;
  }

  finish() {
    while (this.steps) this.advance();
    return this;
  }

  quality(low) {
    this.plants?.quality(low);
    this.canopy?.(low);
    this.ferns?.(low);
  }

  update(time, target, me) {
    this.waves?.(time, me);
    this.plants?.update(time, target);
    this.story?.(time, me);
    this.works?.(time, me);
    this.road?.(time, me);
    this.listen?.(time, me);
  }

  dispose() {
    this.root.removeFromParent();
    this.steps?.return();
    const geometries = new Set(),
      materials = new Set();
    this.root.traverse((item) => {
      if (!item.isMesh) return;
      geometries.add(item.geometry);
      materials.add(item.material);
      if (item.isInstancedMesh) item.dispose();
    });
    for (const g of geometries) g.dispose();
    for (const mat of materials) mat.dispose();
    this.plants?.dispose();
    this.field?.shade?.texture.dispose();
  }
}

export function landscapes(zones, maps, renderer, scene, camera) {
  let current,
    neighbour,
    nextWork = 0;
  const create = (id) => new Landscape(id, zones, maps);
  return {
    enter(id) {
      if (neighbour?.id !== id) {
        neighbour?.dispose();
        neighbour = create(id);
      }
      current?.root.removeFromParent();
      [current, neighbour] = [neighbour.finish(), current];
      scene.add(current.root);
      return current;
    },

    prepare(now, me) {
      if (now < nextWork) return;
      nextWork = now + 85;
      const road = current.field.zone.sites.find((s) => s.to && globalThis.BellwardField.distance(me, s) < 40);
      if (!road) return;
      if (neighbour?.id !== road.to) {
        neighbour?.dispose();
        neighbour = create(road.to);
      }
      if (neighbour.steps) {
        neighbour.advance();
      } else if (!neighbour.warm) {
        // Compile with the live scene's light count. Keep the neighbour detached
        // until the server accepts the crossing, even if the player turns back.
        renderer.compile(neighbour.root, camera, scene);
        renderer.initTexture(neighbour.field.shade.texture);
        neighbour.warm = true;
      } else if (neighbour.species.length) {
        // Build just one rig per pass. No live positions, patrols or rewards
        // come from preloading a neighbouring field.
        renderer.compile(animalTemplate(neighbour.species.pop()), camera, scene);
      }
    }
  };
}
