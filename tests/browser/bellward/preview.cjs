// Local synthetic principals only. Never mount this fixture in the application.
const express = require('express');
const session = require('express-session');
const { randomBytes } = require('node:crypto');
const path = require('node:path');
const { createBellwardRouter } = require('../../../routes/bellward');
const { listing } = require('../../../services/bellward/policy');
const { Company } = require('../../../services/bellward/company');
const { MemoryRepository } = require('../../helpers/bellwardRepository');
const company = new Company({ repository: new MemoryRepository(), log: { notice() {}, error: console.error } });
// Scripted trips assume common materials and no bonus rolls. A manually
// launched preview keeps the normal server dice.
if (require.main !== module) {
  const { World } = require('../../../services/bellward/world');
  company.world = new World({ roll: () => 25 });
}
const app = express();
app.set('views', path.resolve(__dirname, '../../../views'));
app.set('view engine', 'pug');
app.use((req, res, next) => {
  if (req.get('host') !== '127.0.0.1:' + req.socket.localPort) return res.sendStatus(403);
  next();
});
for (const asset of [
  '/css/color-theme.css',
  '/css/nav.css',
  '/js/nav.js',
  '/js/layout.js',
  '/css/games.css',
  '/css/style.css',
  '/css/brand.css'
]) {
  app.get(asset, (_, res) => res.sendFile(path.resolve(__dirname, '../../../public' + asset)));
}
app.use(
  session({
    secret: randomBytes(32).toString('hex'),
    name: 'bellward.preview',
    resave: false,
    saveUninitialized: false,
    cookie: { sameSite: 'strict', maxAge: 3600000 }
  })
);
app.use((req, res, next) => {
  req.session.player ||= randomBytes(12).toString('hex');
  req.user = { _id: req.session.player, name: 'Fixture', type_user: app.locals.playtestAdmin ? 'admin' : 'user' };
  req.isAuthenticated = () => true;
  next();
});
// Do not connect the synthetic game-listing visitor to site notifications.
app.get('/js/notifications.js', (_req, res) => res.type('js').send(''));
app.get('/games', async (req, res) => {
  const card = await listing(req, {}, company);
  res.render('games', { games: card ? [card] : [], loggedIn: true, pageTitle: 'Games' });
});
app.use('/bellward', createBellwardRouter({ roleModel: {}, company }));
if (require.main === module) {
  app.locals.playtestAdmin = process.argv.includes('--admin');
  const server = app.listen(0, '127.0.0.1', () => {
    process.stdout.write('http://127.0.0.1:' + server.address().port + '/bellward/\n');
  });
}
module.exports = app;
