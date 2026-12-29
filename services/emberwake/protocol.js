'use strict';
const { integer, finite, plain, carry, EXPEDITIONS } = require('./state');
const D = require('../../multiplayer/emberwake/js/data');

const { realms } = require('../../multiplayer/emberwake/js/world');
const H = require('../../multiplayer/emberwake/js/homestead');

function shape(value, keys) {
  return (
    plain(value) && Object.keys(value).length === keys.length && keys.every(k => Object.hasOwn(value, k))
  );
}
function validInput(p) {
  return (
    shape(p, ['seq', 'keys', 'yaw', 'pitch']) &&
    integer(p.seq, 1, Number.MAX_SAFE_INTEGER) &&
    integer(p.keys, 0, 255) &&
    finite(p.yaw, -Math.PI, Math.PI) &&
    finite(p.pitch, -1.49, 1.49)
  );
}
const bits = ['forward', 'back', 'left', 'right', 'jump', 'sprint', 'down', 'mine'];
function controls(mask) {
  return Object.fromEntries(bits.map((key, n) => [key, !!(mask & (1 << n))]));
}
function validAction(a) {
  if (!plain(a) || typeof a.op !== 'string') return false;
  switch (a.op) {
    case 'summon':
      return shape(a, ['op', 'boss', 'replace']) && !!realms.opponent(a.boss) &&
        (a.replace === null || !!realms.opponent(a.replace));
    case 'deliverOrder':
      return shape(a, ['op', 'role', 'day']) && H.traders.includes(a.role) && integer(a.day, 0, 100000000);
    case 'playMelody':
      return shape(a, ['op', 'notes']) && Array.isArray(a.notes) && a.notes.length === H.melodyLength &&
        Array.from(a.notes).every(n => integer(n, 0, H.notes.length - 1));
    case 'place':
      return shape(a, ['op']) || (shape(a, ['op', 'facing']) && integer(a.facing, 0, 3));
    case 'accessory':
      return shape(a, ['op', 'slot', 'item']) && integer(a.slot, 0, 1) && (a.item === null ||
        (typeof a.item === 'string' && carry(a.item) && !!D.items[a.item].accessory));
    case 'shortcut':
      return shape(a, ['op', 'realm']) && EXPEDITIONS.includes(a.realm) &&
        !D.descent.maps.includes(a.realm);
    case 'claimMiniature':
    case 'signal':
    case 'claimLegend':
    case 'installCompass':
    case 'use':
    case 'rotate':
    case 'eat':
    case 'home':
    case 'closeChest':
      return shape(a, ['op']);
    case 'select':
      return shape(a, ['op', 'slot']) && integer(a.slot, 0, 7);
    case 'equip':
      return shape(a, ['op', 'item']) && (a.item === null ||
        (typeof a.item === 'string' && carry(a.item) && !!D.items[a.item].armor));
    case 'assign':
      return (
        shape(a, ['op', 'slot', 'item']) &&
        integer(a.slot, 0, 7) &&
        typeof a.item === 'string' &&
        carry(a.item) && !D.items[a.item].temporary
      );
    case 'craft':
      return (
        shape(a, ['op', 'item', 'count']) && D.recipes.some(r => r.id === a.item) && integer(a.count, 1, 20)
      );
    case 'interpretSurvey':
      return shape(a, ['op', 'settings']) && Array.isArray(a.settings) && a.settings.length === 3 &&
        [0, 1, 2].every(i => integer(a.settings[i], 0, 3));
    case 'restoreSite':
      return shape(a, ['op', 'site', 'stage']) && typeof a.site === 'string' &&
        a.site.length <= 32 && integer(a.stage, 0, 1);
    case 'travel':
      return (
        shape(a, ['op', 'exit']) && typeof a.exit === 'string' && /^-?\d{1,4},\d{1,2},-?\d{1,4}$/.test(a.exit)
      );
    case 'transfer':
      return (
        shape(a, ['op', 'item', 'count', 'deposit']) &&
        typeof a.item === 'string' &&
        carry(a.item) && !D.items[a.item].temporary &&
        (a.count === 'all' || integer(a.count, 1, D.C.stack)) &&
        typeof a.deposit === 'boolean'
      );
    case 'settings':
      return (
        shape(a, ['op', 'sound', 'sensitivity', 'view']) &&
        typeof a.sound === 'boolean' &&
        finite(a.sensitivity, 0.25, 3) &&
        integer(a.view, 3, 5)
      );
    default:
      return false;
  }
}
module.exports = { validInput, validAction, controls };
