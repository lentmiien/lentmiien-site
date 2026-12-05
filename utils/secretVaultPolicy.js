const READ = 'vault.notes.read';
const WRITE = 'vault.notes.write';
const capabilities = [READ, WRITE];
const BUNDLES = { admin: capabilities, family: capabilities, user: capabilities };

module.exports = { READ, WRITE, BUNDLES };
