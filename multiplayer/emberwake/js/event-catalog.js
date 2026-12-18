/* Permanent keepsakes, followed by a reusable bank of event-only quest items. */
(function (root, factory) {
  if (typeof module === 'object') module.exports = factory();
  else root.EWEventCatalog = factory();
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  const firstBlock = 301, firstTemporary = 305, temporaryCount = 200;
  // Keep these rows forever. The next permanent pack starts at 505.
  const blocks = [
    ['starcake', 'Winter starcake', '#ffce78', { inventoryOnly: true, food: 85, healing: 60, buff: 300 }],
    ['hollyLantern', 'Holly lantern', '#ffcf59', {
      shape: 'hollyLantern', grain: 'candle', category: 'light', quality: 20, lightColor: '#ffcb6e'
    }],
    ['winterCharm', 'Wintertide charm', '#82eced', {
      inventoryOnly: true, accessory: 'wintertide', effect: '+25% swimming speed and half the usual food loss'
    }],
    ['snowGlobe', 'Starfall snow globe', '#77cbf5', {
      shape: 'snowGlobe', grain: 'snowfall', category: 'art', quality: 26
    }]
  ];
  // Replace just this list and its illustrations for the next event. Stable
  // slot keys let a returning crew discard expired items before slot reuse.
  const tokens = [
    ['Sugar star', '#ffd76d'],
    ['Holly sprig', '#419d72'],
    ['Silver ribbon', '#d0eaff'],
    ['Sun chime', '#ffad53'],
    ['Ice chime', '#69d7ff'],
    ['Midnight bell', '#9978ef']
  ];
  if (firstBlock + blocks.length !== firstTemporary || tokens.length > temporaryCount)
    throw new Error('Event block range exceeded');
  for (const [index, [name, color]] of tokens.entries()) {
    blocks.push(['eventToken' + index, name, color, { temporary: true, inventoryOnly: true }]);
  }
  // Reserve unused slots without registering items or legal voxel IDs.
  const nextBlock = firstTemporary + temporaryCount;
  blocks.length = nextBlock - firstBlock;
  return { firstBlock, firstTemporary, temporaryCount, nextBlock, blocks, items: [], recipes: [] };
});
