(function (root, factory) {
  const api = factory(typeof module === 'object' ? require('./data.js') : root.EWData);
  if (typeof module === 'object') module.exports = api;else root.EWMesh = api;
})(typeof window !== 'undefined' ? window : globalThis, function (D) {
  'use strict';

  // Box silhouettes are merged into chunk geometry, including every furnishing.
  const shapes = {
    // Optional seventh entry selects an atlas tile for that piece's material.
    range: [[.03,0,.05,.97,.8,.95],[0,.8,0,1,.87,1,'ironOre'],[.08,.13,.015,.92,.49,.05,'basalt'],
      [.15,.56,.015,.85,.6,.05,'ironOre'],[.1,.87,.12,.43,.91,.44,'basalt'],[.56,.87,.54,.9,.91,.85,'basalt']],
    sink: [[.04,0,.08,.96,.58,.94,'plank'],[0,.58,.05,1,.66,.96],
      [0,.66,.05,.12,.78,.96],[.88,.66,.05,1,.78,.96],[.12,.66,.05,.88,.78,.17],
      [.12,.66,.8,.88,.78,.96],[.12,.655,.17,.88,.67,.8,'glass'],
      [.46,.78,.8,.54,1,.9,'copperTile'],[.46,.92,.57,.54,1,.9,'copperTile']],
    counter: [[.05,0,.09,.95,.67,.94],[0,.67,.03,1,.78,.98,'darkwood'],
      [.12,.12,.06,.47,.61,.09],[.53,.12,.06,.88,.61,.09],[.38,.48,.03,.43,.58,.06,'copperTile'],[.57,.48,.03,.62,.58,.06,'copperTile']],
    hutch: [[.02,0,.1,.98,.42,.96],[.02,.42,.82,.98,1,.96],[.02,.42,.33,.11,.94,.85],
      [.89,.42,.33,.98,.94,.85],[.03,.61,.35,.97,.67,.85],[.02,.94,.3,.98,1,.96],
      [.17,.67,.31,.34,.86,.39,'marble'],[.4,.67,.31,.58,.9,.39,'marble'],[.65,.67,.31,.82,.86,.39,'marble']],
    mirror: [[.2,0,.38,.8,.08,.78,'darkwood'],[.45,.08,.55,.55,.27,.65,'darkwood'],
      [.13,.24,.5,.87,.98,.64,'darkwood'],[.18,.29,.46,.82,.93,.5,'prismTile']],
    rocker: [[.07,.03,.03,.21,.12,.98],[.79,.03,.03,.93,.12,.98],
      [.13,.12,.2,.22,.42,.33],[.78,.12,.2,.87,.42,.33],[.13,.12,.7,.22,.42,.83],[.78,.12,.7,.87,.42,.83],
      [.1,.4,.17,.9,.53,.84,'rug'],[.1,.53,.74,.9,.93,.87],[.05,.59,.23,.16,.67,.86],[.84,.59,.23,.95,.67,.86]],
    floorLamp: [[.2,0,.2,.8,.09,.8,'copperTile'],[.46,.09,.46,.54,.65,.54,'copperTile'],
      [.18,.62,.18,.82,.72,.82],[.24,.72,.24,.76,.86,.76],[.31,.86,.31,.69,.97,.69]],
    shutters: [[0,0,.4,.1,1,.6],[.9,0,.4,1,1,.6],[.1,0,.4,.9,.1,.6],[.1,.9,.4,.9,1,.6],
      [.46,.1,.42,.54,.9,.58,'plank'],[.1,.25,.35,.46,.34,.57],[.54,.25,.35,.9,.34,.57],
      [.1,.47,.35,.46,.56,.57],[.54,.47,.35,.9,.56,.57],[.1,.69,.35,.46,.78,.57],[.54,.69,.35,.9,.78,.57]],
    nightstand: [[.1,.08,.17,.9,.48,.87],[.06,.48,.13,.94,.56,.91,'darkwood'],[.13,.19,.14,.87,.43,.17],
      [.43,.28,.09,.57,.36,.14,'copperTile'],[.13,0,.2,.22,.08,.84],[.78,0,.2,.87,.08,.84]],
    hooks: [[.02,.65,.82,.98,.86,.94],[.16,.51,.63,.23,.76,.83,'copperTile'],[.46,.51,.63,.53,.76,.83,'copperTile'],
      [.76,.51,.63,.83,.76,.83,'copperTile'],[.41,.19,.59,.58,.63,.7,'rug'],[.37,.12,.57,.62,.25,.72,'rug']],
    chartCase: [[.03,0,.12,.16,.51,.25,'darkwood'],[.84,0,.12,.97,.51,.25,'darkwood'],
      [.03,0,.77,.16,.51,.9,'darkwood'],[.84,0,.77,.97,.51,.9,'darkwood'],[0,.51,.06,1,.64,.97],
      [.04,.64,.09,.96,.65,.94,'quillPaver'],[.07,.65,.72,.93,.8,.87,'quillChalk'],[.44,.65,.27,.57,.7,.41,'copperTile']],
    pennant: [[.12,0,.2,.25,1,.34],[.22,.57,.24,.87,.92,.31],[.1,0,.12,.39,.12,.43]],
    bamboo: [[.32, 0, .32, .68, 1, .68], [.27, .7, .27, .73, .82, .73]],
    organ: [[0, 0, 0, 1, .2, 1], [.1, .2, .4, .25, .65, .6], [.4, .2, .4, .55, 1, .6], [.7, .2, .4, .85, .8, .6]],
    glass: [[0, 0, .45, .1, 1, .55], [.9, 0, .45, 1, 1, .55], [0, .9, .45, 1, 1, .55], [0, 0, .45, 1, .1, .55], [.45, 0, .47, .55, 1, .53]],
    slab: [[0, 0, 0, 1, .5, 1]],
    stair: [[0, 0, 0, 1, .5, 1], [0, .5, .5, 1, 1, 1]],
    fence: [[.4, 0, .4, .6, 1, .6], [0, .3, .42, 1, .45, .58], [0, .75, .42, 1, .9, .58]],
    bush: [[.12, 0, .12, .88, .7, .88]],
    cactus: [[.25, 0, .25, .75, 1, .75]],
    tablet: [[.1, 0, .3, .9, 1, .7]],
    torch: [[.43, 0, .43, .57, .7, .57], [.35, .65, .35, .65, .95, .65]],
    fire: [[.05, 0, .05, .95, .2, .95], [.25, .2, .25, .75, .55, .75]],
    lantern: [[.22, .15, .22, .78, .75, .78], [.13, .75, .13, .87, .88, .87], [.43, .88, .43, .57, 1, .57]],
    bench: [[0, .6, 0, 1, .85, 1], [.06, 0, .06, .23, .6, .23], [.77, 0, .77, .94, .6, .94], [.77, 0, .06, .94, .6, .23], [.06, 0, .77, .23, .6, .94]],
    table: [[0, .65, 0, 1, .8, 1], [.4, 0, .4, .6, .65, .6]],
    oven: [[0, 0, 0, 1, .8, 1], [.15, .8, .5, .85, 1, .95]],
    bed: [[0, .15, 0, 1, .45, 1], [0, .45, .05, 1, .65, .3]],
    chair: [[.1, .4, .1, .9, .55, .9], [.1, .55, .75, .9, 1, .9], [.1, 0, .1, .25, .4, .9], [.75, 0, .1, .9, .4, .9]],
    sofa: [[0, 0, 0, 1, .4, 1], [0, .4, .75, 1, 1, 1], [0, .4, 0, .17, .7, 1], [.83, .4, 0, 1, .7, 1]],
    canopy: [[0, .1, 0, 1, .4, 1], [0, 0, 0, .12, 1, .12], [.88, 0, .88, 1, 1, 1], [0, .88, 0, 1, 1, 1]],
    coffer: [[.07,.04,.12,.93,.63,.88],[.04,.58,.1,.96,.74,.9],[.4,.36,.07,.59,.66,.15]],
    fanlight: [[0,0,.42,.1,1,.58],[.9,0,.42,1,1,.58],[0,0,.42,1,.12,.58],[0,.88,.42,1,1,.58],[.44,0,.42,.56,.9,.58],[.2,.54,.43,.8,.62,.57]],
    awning: [[0,.74,0,1,.87,.38],[0,.64,.38,1,.78,.7],[0,.53,.7,1,.67,1],[0,0,0,.09,.78,.09],[.91,0,0,1,.78,.09]],
    sailLamp: [[.24,0,.22,.76,.14,.78],[.48,.14,.45,.58,1,.55],[.22,.22,.4,.8,.38,.6],[.3,.38,.4,.74,.58,.6],[.4,.58,.4,.66,.78,.6]],
    strings: [[0,0,.4,.12,1,.6],[.88,0,.4,1,1,.6],[0,.88,.4,1,1,.6],[0,0,.4,1,.12,.6],[.28,.12,.47,.33,.88,.53],[.49,.12,.47,.54,.88,.53],[.7,.12,.47,.75,.88,.53]],
    sunwheel: [[.2,0,.2,.8,.14,.8],[.44,.14,.44,.56,.55,.56],[.08,.55,.19,.92,.65,.81],[.47,.65,.33,.53,.88,.69]],
    carillon: [[.04,0,.36,.15,1,.62],[.85,0,.36,.96,1,.62],[.04,.9,.36,.96,1,.62],[.2,.2,.4,.31,.9,.56],[.36,.31,.4,.47,.9,.56],[.52,.43,.4,.63,.9,.56],[.68,.55,.4,.79,.9,.56]],
    starCage: [[.15,.1,.15,.85,.21,.85],[.15,.78,.15,.85,.88,.85],[.15,.2,.15,.21,.8,.21],[.79,.2,.79,.85,.8,.85],[.32,.37,.32,.68,.65,.68],[.47,.23,.47,.53,.77,.53]],
    portal: [[0, 0, 0, 1, .18, 1]],
    rug: [[0, .015, 0, 1, .06, 1]],
    chest: [[.08, 0, .08, .92, .75, .92], [.05, .75, .05, .95, .88, .95]],
    planter: [[.15, 0, .15, .85, .5, .85], [.28, .5, .28, .72, .95, .72]],
    vase: [[.25, 0, .25, .75, .55, .75], [.35, .55, .35, .65, .85, .65]],
    shelf: [[0, 0, .78, 1, 1, 1], [0, 0, 0, .12, 1, 1], [.88, 0, 0, 1, 1, 1], [0, .42, 0, 1, .52, 1], [0, .88, 0, 1, 1, 1], [.2, .1, .2, .35, .4, .7], [.45, .52, .3, .6, .88, .75]],
    armillary: [
      [.14,0,.14,.86,.13,.86,'prismBrick'], [.43,.13,.42,.57,.4,.58],
      [.17,.38,.43,.83,.47,.57], [.16,.47,.43,.25,.8,.57], [.75,.47,.43,.84,.8,.57],
      [.24,.79,.43,.76,.88,.57], [.44,.39,.17,.56,.48,.83], [.44,.47,.17,.56,.8,.26],
      [.44,.47,.74,.56,.8,.83], [.44,.79,.25,.56,.88,.75], [.39,.53,.39,.61,.73,.61,'lumenSeam']
    ],
    archiveOrgan: [
      [.03,0,.12,.97,.14,.9,'redwoodBoards'], [.06,.14,.46,.94,.63,.85,'nightstone'],
      [.12,.31,.13,.88,.39,.5,'chalkPearl'], [.08,.55,.51,.18,.93,.72],
      [.25,.55,.51,.35,.82,.72], [.42,.55,.51,.52,.76,.72],
      [.59,.55,.51,.69,.85,.72], [.76,.55,.51,.86,1,.72]
    ],
    globe: [[.2, 0, .2, .8, .12, .8], [.45, .1, .45, .55, .4, .55], [.2, .4, .2, .8, 1, .8]],
    telescope: [[.43, 0, .43, .57, .75, .57], [.1, .65, .3, .9, .9, .7]],
    fountain: [[0, 0, 0, 1, .3, 1], [.4, .3, .4, .6, 1, .6], [.1, .65, .1, .9, .75, .9]],
    bath: [[0, 0, 0, 1, .2, 1], [0, 0, 0, .13, .65, 1], [.87, 0, 0, 1, .65, 1], [0, 0, 0, 1, .65, .13], [0, 0, .87, 1, .65, 1], [.13, .3, .13, .87, .35, .87]],
    sculpture: [[.1, 0, .1, .9, .2, .9], [.3, .2, .3, .7, .6, .7], [.15, .6, .15, .85, .9, .85], [.4, .9, .4, .6, 1, .6]],
    beacon: [[.2, 0, .2, .8, .25, .8], [.4, .25, .4, .6, .8, .6], [.1, .8, .1, .9, 1, .9]],
    chime: [[.1, .9, .1, .9, 1, .9], [.2, .2, .2, .3, .9, .3], [.5, .4, .5, .6, .9, .6], [.7, .1, .7, .8, .9, .8]],
    music: [[.1, 0, .1, .9, .3, .9], [.4, .3, .4, .6, .7, .6], [.2, .7, .2, .8, 1, .8]],
    farm: [[0, 0, 0, 1, .22, 1]],
    trellis: [[.05, 0, .4, .15, 1, .6], [.85, 0, .4, .95, 1, .6], [.05, .45, .4, .95, .55, .6], [.05, .9, .4, .95, 1, .6]]
  };
  const cube = [[0, 0, 0, 1, 1, 1]];
  const orientations = {};
  for (const [shape, parts] of Object.entries(shapes)) {
    const turns = [parts.map(box => box.slice(0, 6))];
    for (let i = 1; i <= 3; i++) {
      turns.push(turns[i - 1].map(([x, y, z, X, Y, Z]) => [1 - Z, y, x, 1 - z, Y, X]));
    }
    orientations[shape] = turns;
  }
  // Each box has local [minX, minY, minZ, maxX, maxY, maxZ] bounds.
  // Clockwise turns use a pivot at the cell centre and preserve each box's material.
  function boxesFor(block, turns = 0) {
    if (typeof block === 'number') block = D.blocks[block];
    const poses = orientations[block.shape];
    return poses ? poses[block.rotatable && Number.isInteger(turns) ? turns & 3 : 0] : cube;
  }
  const faces = [{
    n: [1, 0, 0],
    v: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]],
    shade: .82
  }, {
    n: [-1, 0, 0],
    v: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]],
    shade: .68
  }, {
    n: [0, 1, 0],
    v: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]],
    shade: 1
  }, {
    n: [0, -1, 0],
    v: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]],
    shade: .5
  }, {
    n: [0, 0, 1],
    v: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]],
    shade: .88
  }, {
    n: [0, 0, -1],
    v: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]],
    shade: .73
  }];
  const opaqueCube = D.blocks.map(block => block.id && !shapes[block.shape]);
  const atlasUVs = D.blocks.map(({ id }) => {
    const x = id % 8 * 16, y = Math.floor(id / 8) * 16;
    const left = (x + .5) / D.atlas.width, right = (x + 15.5) / D.atlas.width;
    const top = 1 - (y + .5) / D.atlas.height, bottom = 1 - (y + 15.5) / D.atlas.height;
    return [left, bottom, right, bottom, right, top, left, top];
  });
  const white = [1, 1, 1], forest = [.58, .83, .7], tropic = [.9, 1, .73], other = [.85, .95, 1];
  function mesh(world, cx, cz, minY = 0) {
    const tints = [];
    function foliageTint(x, z) {
      const i = z * 16 + x;
      if (!tints[i]) {
        const biome = world.column(cx * 16 + x, cz * 16 + z).island?.id;
        tints[i] = biome === 'forest' ? forest : biome === 'tropic' ? tropic : other;
      }
      return tints[i];
    }
    const positions = [],
      normals = [],
      uvs = [],
      colors = [],
      indices = [];
    const data = world.chunks.get(`${cx},${cz}`) || world.generate(cx, cz);
    // Fixed neighbor arrays avoid millions of string lookups while meshing.
    const left = world.chunks.get(`${cx - 1},${cz}`) || world.generate(cx - 1, cz),
      right = world.chunks.get(`${cx + 1},${cz}`) || world.generate(cx + 1, cz),
      front = world.chunks.get(`${cx},${cz - 1}`) || world.generate(cx, cz - 1),
      back = world.chunks.get(`${cx},${cz + 1}`) || world.generate(cx, cz + 1);
    const at = (x, y, z) => y < 0 ? 1 : y >= D.C.height ? 0 : x < 0 ? left[y * 256 + z * 16 + 15] : x > 15 ? right[y * 256 + z * 16] : z < 0 ? front[y * 256 + 240 + x] : z > 15 ? back[y * 256 + x] : data[y * 256 + z * 16 + x];
    function box(x, y, z, id, shape, full, tile = id) {
      for (const face of faces) {
        if (full && opaqueCube[at(x + face.n[0], y + face.n[1], z + face.n[2])]) continue;
        const index = positions.length / 3;
        const tint = id === D.ids.grass || id === D.ids.leaves ? foliageTint(x, z) : white;
        const r = face.shade * tint[0], g = face.shade * tint[1], b = face.shade * tint[2];
        uvs.push(...atlasUVs[tile]);
        for (let k = 0; k < 4; k++) {
          const v = face.v[k];
          positions.push(cx * 16 + x + shape[0] + v[0] * (shape[3] - shape[0]), y + shape[1] + v[1] * (shape[4] - shape[1]), cz * 16 + z + shape[2] + v[2] * (shape[5] - shape[2]));
          normals.push(face.n[0], face.n[1], face.n[2]);
          colors.push(r, g, b);
        }
        indices.push(index, index + 1, index + 2, index, index + 2, index + 3);
      }
    }
    for (let y = minY; y < D.C.height; y++) for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
      const id = data[y * 256 + z * 16 + x];
      if (!id) continue;
      const block = D.blocks[id], parts = shapes[block.shape];
      if (!parts) {
        box(x, y, z, id, cube[0], true);
        continue;
      }
      const facing = block.rotatable ? world.turnsAt?.(cx * 16 + x, y, cz * 16 + z) : 0;
      const boxes = boxesFor(block, facing);
      for (let i = 0; i < boxes.length; i++) box(x, y, z, id, boxes[i], false, D.ids[parts[i][6]]);
    }
    return {
      positions: new Float32Array(positions),
      normals: new Float32Array(normals),
      uvs: new Float32Array(uvs),
      colors: new Float32Array(colors),
      indices: new Uint32Array(indices)
    };
  }
  return {
    mesh,
    boxesFor,
    shapes,
    faces
  };
});
