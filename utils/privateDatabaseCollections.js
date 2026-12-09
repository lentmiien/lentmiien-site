// Feature-owned private records must never be exposed by the generic admin viewer.
const PRIVATE_DATABASE_COLLECTIONS = new Set([
  'secretvaults', 'jsonvaultfields', 'jsonvaultpresets', 'jsonvaultrecords',
  'commonsdiaries', 'documentvaulttagcatalogs', 'documentvaultgroups', 'documentvaultscans', 'documentvaultqueues', 'documentvaultduplicatefeedback', 'insuranceclaims', 'insuranceplans', 'insurancebatches',
]);
module.exports = { PRIVATE_DATABASE_COLLECTIONS };
