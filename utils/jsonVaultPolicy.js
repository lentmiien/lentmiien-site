const path = require('node:path');
const READ = 'jsonvault.records.read';
const WRITE = 'jsonvault.records.write';
const caps = [READ, WRITE];
module.exports = { READ, WRITE, BUNDLES: { admin: caps, family: caps, user: caps },
  root: path.resolve(__dirname, '../private_data/secret-json-vault') };
