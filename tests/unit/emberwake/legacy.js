// Recreate the v5 shape before applying older historical fixture changes.
function beforeHighwater(save) {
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
module.exports = { beforeHighwater };
