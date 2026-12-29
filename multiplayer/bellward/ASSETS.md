# Bellward asset register

[Direction and budgets](../../documentation/bellward/design/art.md) · [Developer guide](../../documentation/bellward/expansion-development.md)

The shipped study is self-contained. The play route serves these assets locally after the same access checks as the world. No browser requests go to the source sites. Source archives, fit meshes, private reference images, personal output and build caches stay outside the game and public directories. These instructions describe an **optional offline rebuild**. Playing and testing need only the checked-in outputs.

## Courier and resident rigs

[Quaternius](https://quaternius.com/) released these Standard packs under [CC0](https://creativecommons.org/publicdomain/zero/1.0/).

| Pack | Inputs used |
| --- | --- |
| [Universal Base Characters](https://quaternius.com/packs/universalbasecharacters.html) | Cropped head and neck, eyebrows, eyes, skin and hair maps. Simple Parted, Buzzed, Beard, Buns and Long hairstyles |
| [Modular Character Outfits, Fantasy](https://quaternius.itch.io/modular-character-outfits-fantasy) | Peasant and Ranger sets, including gloves, bracers, hood and textures |
| [Universal Animation Library](https://quaternius.com/packs/universalanimationlibrary.html) | Locomotion, idle, sword, conversation, picking up an object, spell and hit motions |
| [Universal Animation Library 2](https://quaternius.itch.io/universal-animation-library-2) | Harvest, drink, folded arms, block, light slash and recovery |

The outputs are [courier.glb](assets/courier.glb) and [traveller.glb](assets/traveller.glb). Each has a 65-joint skin, two grip sockets, embedded JPEG maps and 24 clips. The converter selects the visible surfaces, trims covered anatomy, adjusts the hairline, simplifies topology and regenerates tangent frames. Joint rotations and hip translations follow the clothed skeleton. The [offline poses](scripts/build-poses.cjs) author Carry, On_Guard, Bow_Ready, Loose, Haft, Thrust and Sip over the source weight shifts. The attack timing and grip sockets belong to this build. Retain the sockets or update all held items and projectile contacts together.

In play one garment set, an appropriate face and a hair set are visible. The browser splits the lower and upper tracks and blends their motion independently. The selected weapon controls the handheld and stowed model and the attack motion. [Equipment](js/equipment.js) builds the blade, bow, chime, wand, spear, sheath, mantle, pack, tonic, buckler, quiver, grip, focus, book, charms and leg details locally. The [room](js/room.js) builds the furniture, chest, woven rug, candles, shutters and outside view with local materials and generated geometry. Town colours, appearances and job choices have no dependency on source file paths.

### Lynx pilot

[Ember](../../documentation/bellward/EmberLynx.webp) uses the cropped hair on the courier rig. [Dusk](../../documentation/bellward/DuskLynx.webp) uses the long hair on the traveller. Choose either one under **I → Gear → Appearance** in Larkspire or Rookfast. The four original choices remain available. The normal starting rotation now includes both lynxes. A saved appearance stays with the courier across jobs.

The server accepts two additional preset IDs. [Couriers](js/couriers.js) selects the compatible rig and hair. [Catfolk](js/catfolk.js) builds the visible changes locally. It compresses the human ear area on a copy of the face and conceals it beneath temple locks. The original faces and weights are intact. It shades the cheek stripes and slit pupils on the existing maps. One mesh on `Head` carries the ears, locks and earring. A second on `pelvis` blends three tail poses with an individual phase for each courier. Speed changes the extension and combat quickens the sway. The tail is cosmetic. It has no collision body. The [mantle](js/equipment.js) uses a higher shoulder fold over leather.

The extra geometry costs **1,504 triangles and two meshes per courier**. The ears and details use 1,072 triangles and the tail uses 432. With a drawn tempered sabre, brigandine, Felt gaiters and Ivory diadem, Ember totals 18,528 visible triangles and Dusk 19,992. With a swift surcoat they total 17,412 and 18,351. These are geometry counts before shadow passes. The GLB files and their embedded texture maps have not grown.

These shapes fit the two current bind poses and the eye shader expects the current UV layout. Review side profiles, the diadem, quiver, pack, folded mantle and all weapon grips after changing an input body. A different body, hairline or eye atlas needs a fresh fit check. The two GLBs alone still show the original meshes in another viewer. The [workshop proposal](../../documentation/bellward/design/art.md#first-workshop-project) describes how to package the additions later.

### Matching input versions

The conversion was tested with the following unmodified Standard exports mirrored in [atelier-packs](https://github.com/WaviestSun/atelier-packs). Use a scratch directory outside the repository. The checksums identify exactly which exports were used.

| Download | SHA-256 |
| --- | --- |
| [Base Characters ZIP](https://github.com/WaviestSun/atelier-packs/releases/download/packs-2/Universal-Base-Characters-Standard.zip) | `fdbf1804c90dfc1ea03e992bff7da2dfd1a79318e13270a660180f9308455f40` |
| [Animation Library 1 GLB](https://github.com/WaviestSun/atelier-packs/releases/download/characters-1/UAL1_Standard.glb) | `69591853d817488edaa8fd9bf8fc1d821eaeaf789f8627b3cd23b41c4ed67997` |
| [Animation Library 2 ZIP](https://github.com/WaviestSun/atelier-packs/releases/download/packs-2/Universal-Animation-Library-2-Standard.zip) | `4008ea208a604773a2b2177d965f0f5d3195498b5bf838c3f5785d68e95f2a68` |

Place the following files side by side in that directory. For every text glTF include its matching binary buffer with the same stem.

1. From `Base Characters/Godot - UE/`, take `Superhero_Male_FullBody.gltf`, `Superhero_Female_FullBody.gltf` and the PNGs `T_Superhero_Male_Dark`, `T_Superhero_Female_Dark_BaseColor`, `T_Eye_Brown`, `T_Hair_1_BaseColor` and `T_Hair_2_BaseColor`.
2. From `Hairstyles/Rigged to Head Bone/glTF (Godot -Unreal)/`, take `Hair_{SimpleParted,Beard,Buzzed,Buns,Long}.gltf` and buffers.
3. For outfits use [the Mesh2Motion CC0 pack mirror at revision 5f5b234](https://github.com/Mesh2Motion/mesh2motion-assets/tree/5f5b23426cca0de00093cd6ac81797cf95644278/CC0-packs/Quaternius). Within `Modular Character Outfits - Fantasy[Standard]/Exports/glTF (Godot-Unreal)/Outfits/`, take `{Male,Female}_{Peasant,Ranger}.gltf`, the four buffers and `T_{Peasant,Ranger}_{BaseColor,Normal}.png`.
4. Save the first animation file as `motion.glb`. Use `Unreal-Godot/UAL2_Standard.glb` from the second library.

From the repository root with the pinned Node and installed dependencies, run the following. It overwrites just the two GLBs.

```sh
node multiplayer/bellward/scripts/build-couriers.cjs /path/to/unpacked/characters
```

The writer accepts these specific little-endian, tightly packed inputs. It checks joint order and uses the Meshoptimizer simplifier shipped with the repository's Three.js development dependency. Do not expose this converter as an upload endpoint. Validate both outputs with the [Khronos glTF Validator](https://github.com/KhronosGroup/glTF-Validator), run the asset tests and review grips in a moving scene.

## Environment

[Poly Haven releases the assets below under CC0](https://polyhaven.com/license). Use the **1K JPEG diffuse** version of each surface and rename it to its source ID plus `.jpg`. For the sky use the **4K Radiance HDR** version, named with the source ID plus `.hdr`.

| Source ID | Local file | Use |
| --- | --- | --- |
| [leafy_grass](https://polyhaven.com/a/leafy_grass) | grass.webp | Pasture surface |
| [forrest_ground_01](https://polyhaven.com/a/forrest_ground_01) | forest.webp | Woodland floor |
| [gravelly_sand](https://polyhaven.com/a/gravelly_sand) | trail.webp | Worn footpaths |
| [mossy_cobblestone](https://polyhaven.com/a/mossy_cobblestone) | stone.webp | Market paving and masonry |
| [roof_tiles_14](https://polyhaven.com/a/roof_tiles_14) | roof.webp | Roofs |
| [rocky_terrain_02](https://polyhaven.com/a/rocky_terrain_02) | moss.webp | Ground variation |
| [bark_willow_02](https://polyhaven.com/a/bark_willow_02) | bark.webp | Trunks and noise in the forge flame |
| [cliff_side](https://polyhaven.com/a/cliff_side) | rock.webp | Cliffs, rock, plaster, ripples and far relief |
| [wood_table_001](https://polyhaven.com/a/wood_table_001) | wood.webp | Weathered wood |
| [kloofendal_48d_partly_cloudy_puresky](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky) | sky.webp | Filmic exposure of the upper half of the panorama |

```sh
node multiplayer/bellward/scripts/build-landscape.cjs /path/to/landscape
```

The [converter](scripts/build-landscape.cjs) uses Sharp and the offline HDR reader. It writes the ten WebPs above. The sky rotates with the view. The lake, castle, belfry, arches, trees and distant mountains are geometry with depth. They are absent from the panorama. Grass, twigs, leaf clusters, forest impostors, contact maps and animal markings are created by the game.

## Runtime code and other models

Bellward uses the existing [Three.js 0.185.1 vendor files](../emberwake/vendor/README.md) and [MIT licence](../emberwake/vendor/THREE-LICENSE.txt). The licence and runtime are served at the same protected vendor path. [three-addons.min.js](js/lib/three-addons.min.js) contains a tree-shaken build of the matching GLTFLoader, SkeletonUtils.clone and BufferGeometryUtils.mergeGeometries, with the core import rewritten to that shared runtime. Preserve the licence header. The installed build-time three package can be newer than the served runtime. Never mix its add-ons into the browser bundle.

To reproduce the bundle in an empty scratch directory, extract the npm archive for `three@0.185.1` there as `package/`. The SHA-256 of the tarball used here is `a2143f5bf978bd3470a51024b2b6bdd581913ba8f36ff1538d433f3a95adf2df`. Use the following entry as `extras.js`.

```js
export { GLTFLoader } from './package/examples/jsm/loaders/GLTFLoader.js';
export { clone } from './package/examples/jsm/utils/SkeletonUtils.js';
export { mergeGeometries } from './package/examples/jsm/utils/BufferGeometryUtils.js';
```

```sh
npm exec --yes --package=esbuild@0.25.12 -- esbuild extras.js --bundle --minify --format=esm --external:three --outfile=three-addons.min.js
```

Change the generated import specifier from `three` to `../../vendor/three.module.min.js`, prepend the existing MIT notice and compare with the local module. No npm install or network access occurs at runtime.

The field sounds and five-note theme are synthesized at runtime by [sound.js](js/sound.js). No sample downloads or recorded performances are required.

The [lower pans, landing and lamps](js/frontier.js) use the existing timber and terrain textures. The [Salt hen, Mill kite and Wax eel](js/wildlife.js) are jointed meshes built in the client. The field screenshots in the guide are local playtest captures. This expansion adds no art packs.

The [north road](js/north-road.js), [south gate](js/rampart.js), [Seven Arches](js/horizon.js), Sedge crab, Tor ram, Giltwing and Old Bellwether use original procedural geometry and the shared materials above. Guard Aven, Hal, Bess, Jori and Nessa reuse the local rigs. Bell, net, warning and wind effects use the existing Web Audio synthesis. No additional media downloads are required.

[Rookfast, its audience chamber and the Thornhush boughs](js/rookfast.js) are built from local geometry and materials. The ivory diadem, watch armour and rooksteel finish reuse the courier rigs and equipment builders. The city and court residents use the same local actors. The western moths, boars, hinds and White Bough extend the original wildlife rigs with local meshes, colours and movement. Review images in the design book are captures of the loopback scene.

The [Sea of Hours](assets/sea-of-hours.svg) is a local vector illustration derived from the [authored coasts and settlements](scripts/atlas-data.cjs), [field reservations](../../documentation/bellward/design/future-fields.csv) and public field geometry. Run `node multiplayer/bellward/scripts/map-world.cjs` for the whole chart and regional detail, and `node multiplayer/bellward/scripts/map-march.cjs` for the four field sheets. All icons, contours and coastlines are drawn in the repository. Only opening the world atlas requests the illustration.

The wildlife, joint animations for animals, equipment, props, sky birds, kite, town, forests, bridges, terrain, water, field maps, effects and all story and quest material were authored for Bellward. No assets, names, characters, maps, scripts or audio from the inspiration game are used. All review images are captures of the local study.
