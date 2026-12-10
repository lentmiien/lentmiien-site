const { LocalChart, raster } = require('../../../multiplayer/emberwake/js/cartography');

test('the local chart samples only new ground and edited pixels as sailors move and turn', () => {
  const edits = new Map();
  const world = {
    mapColumn: jest.fn((x, z) => ({ h: edits.get(x + ',' + z) ?? (Math.abs(x * z) % 31) }))
  };
  const chart = new LocalChart(world, 8);
  const check = (x, z, samples) => {
    world.mapColumn.mockClear();
    const actual = chart.raster(x, z);
    expect(world.mapColumn).toHaveBeenCalledTimes(samples);
    expect(actual).toEqual(raster(world, 8, 8, x, z));
  };
  check(-3, -4, 64);
  check(-2.8, -3.9, 0);
  check(-2, -4, 8);
  edits.set('-1,-2', 50);
  chart.invalidate(-1, -2);
  chart.invalidate(-1, -2);
  chart.invalidate(200, 200);
  check(-3, -3, 16); // One edit and 15 newly visible cells.
  check(-1, -6, 34);
  check(200, 200, 64);
  edits.set('200,200', 1);
  chart.invalidate(200, 200);
  check(200, 200, 1);
});
