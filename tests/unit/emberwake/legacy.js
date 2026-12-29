const D = require('../../../multiplayer/emberwake/js/data');

function beforeCircuit(save) {
  for (const id of ['arena', 'hub', 'delta', ...Object.keys(D.orrery.routes)]) delete save[id];
  for (const { data } of save.crew) delete data.quest.circuit;
  save.version = 12;
  return save;
}
function beforeUnderstory(save) {
  beforeCircuit(save);
  delete save.cap;
  delete save.bone;
  delete save.statues;
  for (const { data } of save.crew) {
    delete data.homestead?.credit.prospector;
    for (const key of [...D.afterglowLegends, 'nextMiniature']) delete data.quest[key];
  }
  save.version = 11;
  return save;
}
function beforeAfterglow(save) {
  beforeUnderstory(save);
  delete save.spire;
  delete save.ink;
  for (const { data } of save.crew) {
    delete data.difficulty;
    delete data.reviveUntil;
    delete data.quest.godTide;
    delete data.quest.sunMantle;
    delete data.quest.eclipseRing;
  }
  save.version = 9;
  return save;
}
// Recreate the v5 shape before applying older historical fixture changes.
function beforeHighwater(save) {
  beforeAfterglow(save);
  delete save.derby;
  delete save.eventSite;
  delete save.ash;
  delete save.frost;
  delete save.bloom;
  delete save.deep;
  for (const { data } of save.crew) {
    delete data.homestead;
    delete data.eventProgress;
    delete data.accessories;
    for (const field of ['echoes', 'highwaterOpen', 'tuning', 'daily', 'wayfinder', 'legendary', 'starBreaker']) delete data.quest[field];
  }
  save.version = 5;
  return save;
}
module.exports = { beforeCircuit, beforeUnderstory, beforeHighwater, beforeAfterglow };
