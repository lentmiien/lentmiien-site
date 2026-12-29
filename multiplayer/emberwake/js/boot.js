import { activityPages } from './activities.js';
import { Renderer } from './renderer.js';
import { PlayerMotion } from './player-motion.mjs';
import { onPress, touchControls } from './touch-controls.mjs';
import { Audio } from './audio.js';
const D = window.EWData,
  W = window.EWWorld,
  G = window.EWGame;
const $ = id => document.getElementById(id),
  audio = new Audio(),
  motion = new PlayerMotion(),
  canvas = $('world'),
  panel = $('panel'),
  content = $('panelContent');
let game,
  viewingLegend,
  residentRole,
  tune,
  renderer,
  socket,
  resetMotion = false,
  myNumber,
  checkpoint = 0,
  sender;
let touchMode = matchMedia('(pointer: coarse)').matches;
let started = false,
  ended = false,
  tab = 'Journal',
  keys = {},
  mining = false;
let last = 0,
  lastHud = 0,
  noticeTime = 0,
  noticeSerial = -1,
  hotSignature = '';
const waypoints = new Map();
let trackedRecipe, packSearch = '', packGroup = 'All';
let category = 'All',
  query = '',
  batch = 1,
  chestBatch = 1,
  jumpQueued = false,
  seq = 0,
  lastInput = '',
  sentAt = 0;
let peers = [],
  bases = [],
  portalLatch = null,
  refreshCraft,
  uiSignature = '';

function el(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}
function button(text, fn, className) {
  const b = el('button', text, className);
  b.type = 'button';
  b.addEventListener('click', fn);
  return b;
}
function icon(id) {
  const img = el('img');
  img.src = `assets/icons/${id}.svg`;
  img.alt = '';
  img.loading = 'lazy';
  img.decoding = 'async';
  img.className = 'icon';
  return img;
}
// Field notes and shared simulation notices also refer to keyboard bindings.
// Keep compass letters and the names of items intact.
function controlHint(text) {
  if (!touchMode || typeof text !== 'string') return text;
  return text.replaceAll(' · E to use', ' · Tap Use').replaceAll(' · R to rotate', ' · Tap Rotate')
    .replace(/\bPress E\b/g, 'Tap Use').replace(/\bpress E\b/g, 'tap Use').replace(/\bwith E\b/g, 'with Use')
    .replace(/\bE (?=to |for |again|with a|at maturity)/g, 'Use ')
    .replaceAll('left click', 'Mine').replaceAll('right click', 'tap Place').replace(/\bwith R\b/g, 'with Rotate')
    .replaceAll('Space', 'Jump').replaceAll('Hold Shift', 'Push Move to the rim')
    .replaceAll('C to descend', 'Dive to descend').replaceAll('with C and', 'with Dive and')
    .replace(/\bpress F\b/g, 'tap Eat').replaceAll('Press V again', 'Tap Reset')
    .replaceAll('J →', 'Field notes →');
}
function paragraph(text, parent = content, className) {
  const p = el('p', controlHint(text), className);
  parent.append(p);
  return p;
}
const activities = activityPages({
  content, el, button, icon, paragraph, act, audio, closePanel, notice,
  isTouch: () => touchMode,
  recipe(id) {
    query = D.items[id].name;
    category = 'All';
    batch = 1;
    openPanel('Craft');
  }
});
function clearInputs() {
  touch.clear();
  keys = {};
  mining = false;
  jumpQueued = false;
  sendInput();
}
function notice(text) {
  const hint = controlHint(text);
  game.notify(hint);
  $('panelFoot').textContent = hint;
}
function failure(error) {
  leaveScreen(
    'Rendering unavailable',
    'WebGL 2 and the local game assets are required. Enable hardware acceleration and reload the harbor.'
  );
  console.error('Emberwake renderer failed', error);
}
function leaveScreen(title, message) {
  if (ended) return;
  ended = true;
  started = false;
  clearInterval(sender);
  clearInputs();
  if (panel.open) panel.close();
  if (document.pointerLockElement) document.exitPointerLock();
  socket?.disconnect();
  for (const id of ['loading', 'welcome', 'hud', 'storm']) $(id).hidden = true;
  $('exitTitle').textContent = title;
  $('fatalText').textContent = message;
  $('fatal').hidden = false;
  renderer?.dispose();
  renderer = null;
}
$('reload').onclick = () => location.reload();
function resumePlay() {
  if (!started || game.state.status !== 'alive') return;
  game.paused = false;
  if (touchMode) return;
  try {
    const p = canvas.requestPointerLock();
    p?.catch(() =>
      notice('Mouse capture was declined. Click the world to try again; Esc opens your field notes.')
    );
  } catch {
    notice('Click the world to capture the mouse.');
  }
}
function closePanel() {
  if (game.openChest) act({ op: 'closeChest' });
  panel.close();
  clearInputs();
  resumePlay();
}
function openPanel(name = 'Journal') {
  if (!started || game.state.status === 'disaster') return;
  clearInputs();
  game.paused = true;
  tab = name;
  if (document.pointerLockElement) document.exitPointerLock();
  if (!panel.open) panel.showModal();
  renderPanel();
}
$('resume').onclick = closePanel;
$('emergencyHome').onclick = () => act({ op: 'home' }, closePanel);
panel.addEventListener('cancel', event => {
  event.preventDefault();
  closePanel();
});
onPress($('menuButton'), () => openPanel('Journal'));
function renderPanel() {
  const festival = D.events.byId(game.state.eventId);
  if (!festival && tab === 'Festival') tab = 'Journal';
  const changedPage = content.dataset.page !== tab;
  const focus = !changedPage && document.activeElement.id === 'packSearch'
    ? [document.activeElement.selectionStart, document.activeElement.selectionEnd] : null;
  const scroll = changedPage ? 0 : content.scrollTop;
  content.dataset.page = tab;
  $('panelTitle').textContent = tab;
  $('emergencyHome').textContent = game.state.base ? 'Unstuck · Return to base' : 'Unstuck · Return to starter island';
  const tabs = $('tabs');
  tabs.replaceChildren();
  for (const name of ['Journal', ...(festival ? ['Festival'] : []), 'Expedition', 'Pack', 'Craft', 'Chart', 'Statues', 'Angling', 'Mining', 'Camp', 'Crew', 'Help']) {
    const b = button(
      name,
      () => {
        tab = name;
        renderPanel();
      },
      tab === name ? 'active' : ''
    );
    b.setAttribute('aria-current', tab === name ? 'page' : 'false');
    tabs.append(b);
  }
  if (touchMode && changedPage) tabs.querySelector('.active')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  content.replaceChildren();
  content.className = '';
  if (tab === 'Challengers') registerPage();
  if (tab === 'Wayfinder') compassPage();
  if (tab === 'Treasury of Rain' || tab === 'Gallery of Echoes') treasuryPage();
  if (tab === 'Pack') packPage();
  if (tab === 'Craft') craftPage();
  if (tab === 'Journal') journalPage(festival);
  if (tab === 'Festival') festivalPage(festival);
  if (tab === 'Expedition') expeditionPage();
  if (tab === 'Chart' || tab === 'Portal crossings') chartPage();
  if (tab === 'Statues') activities.statues(game);
  if (tab === 'Angling' || tab === 'Mining') activities.angling(game.state, myNumber, tab === 'Mining');
  if (tab === 'Camp') campPage();
  if (tab === 'Camp visit') activities.talk(game.state, residentRole);
  if (tab === 'Echo the tide') activities.concert(game.state, tune);
  if (tab === 'Crew') crewPage();
  if (tab === 'Help') helpPage();
  $('panelFoot').textContent =
    'The world continues while anyone is aboard. Your progress is saved to your account.';
  content.scrollTop = scroll;
  if (focus && $('packSearch')) {
    $('packSearch').focus({ preventScroll: true });
    $('packSearch').setSelectionRange(...focus);
  }
}
function onExpedition() {
  return game.world.realm !== 'home';
}
function realmName() {
  return W.realms.names[game.world.realm];
}
function crossingTasks() {
  const s = game.state;
  const completed = s.quest.restored;
  return [
    [!!s.base, 'Plant your harbor pennant', 'Set your base in the original archipelago. This is where you wake if an expedition ends.'],
    ...W.realms.caches.home.map(c => [s.quest.finds.includes(c.id), c.name, W.realms.homeClue(c, s.homeLayout)]),
    [completed || !!s.inventory.reachKey, 'Craft the ' + D.items.reachKey.name, 'Take all three seals and two copper ingots to a workbench. Find the key in the recipe book.'],
    [completed, 'Restore the crossing', 'Find the open diamond on the home chart. Aim at the keystone and press E with the key in your pack. Each sailor restores their own crossing.']
  ];
}
let register, practice = false;
const minutesLeft = wait => wait ? Math.max(1, Math.ceil((wait - 1) / 60000)) : 0;
function registerPage() {
  const { id, wait, health } = register;
  const active = W.realms.roster.find(entry => entry.id === id);
  const heading = el('div', undefined, 'toolbar');
  const portals = W.realms.challengers.length;
  for (const [label, mode] of [['Portal bosses · ' + portals, false], ['Practice · ' + (W.realms.roster.length - portals), true]]) {
    heading.append(button(label, () => { practice = mode; renderPanel(); content.scrollTop = 0; }, practice === mode ? 'active' : ''));
  }
  content.append(heading);
  if (active) {
    const live = el('strong', active.species.name + ' · ' + health + ' HP remaining');
    live.id = 'floorHealth';
    content.append(live);
    paragraph(wait ? 'Finish this fight or wait for 30 minutes without combat. About ' +
      minutesLeft(wait) + ' min left.' : 'The floor has been quiet for over 30 minutes. Replacing this boss discards the old fight and all hits.');
  }
  paragraph(practice ? 'Rehearse any previous guardian. Practice awards no loot or passage.' :
    'Land one damaging hit and your passage opens when the crew wins. Enter the sand north of this desk. Bring a ranged weapon.');
  const grid = el('div', undefined, 'grid boss-grid');
  content.append(grid);
  for (const [index, entry] of W.realms.roster.entries()) {
    if (!!entry.practice !== practice) continue;
    const { species, locked } = entry;
    const card = el('article', undefined, 'card boss-card');
    const title = practice ? W.realms.names[entry.id] : 'Portal ' + (index + 1) + (locked ? ' · Sealed' :
      ' · ' + W.realms.names[entry.id] + (game.state.quest.circuit.wins.includes(entry.id) ? ' · Open' : ''));
    const portrait = icon('boss-' + species.form);
    portrait.alt = '';
    card.append(el('small', title), portrait, el('strong', species.name));
    paragraph(species.health + ' HP · ' + species.damage + ' damage' + (species.timedShield ? ' · Shield' : ''), card);
    if (!practice && !locked) paragraph(window.EWActors.tactics[species.form] || 'Shoot from turquoise. Jump on gold at impact. Fire again when the mane flashes orange.', card);
    const select = button(locked ? 'Locked' : entry.id === id ? 'On the floor' : id ? 'Replace boss' : 'Summon',
      () => act({ op: 'summon', boss: entry.id, replace: id }, closePanel), 'primary');
    select.disabled = !!(locked || wait || entry.id === id);
    card.append(select);
    grid.append(card);
  }
}
function sealed(gate) {
  if (gate.id === 'underworld') return !game.state.underworldOpen;
  const { quest, victories, realm } = game.state;
  if (realm === 'arena' && W.realms.understory[gate.id])
    return !quest.wards.includes(gate.id) || !victories.includes(gate.id);
  return W.realms.circuitSealed(gate, quest.circuit);
}
function descentNotes() {
  const { realm, quest, expedition } = game.state;
  content.append(el('h3', realmName()));
  if (realm === 'hollow') {
    paragraph('North leads to the galleries. Gold dots mark fresh geodes and grey dots mark resting ones. Hold Mine with any pickaxe at the gold seam between two lamps. See Mining for daily records and rewards.');
    paragraph('Watch for bats and crabs. The roof and floor end in bedrock. You can dig new paths through basalt. No fishing here.');
    paragraph('The western Molten Stair and eastern Glass Chasm remain sealed. Return to Sunwake at 0, 150. The gold assay counter at 3, 145 pays yesterday’s winners.');
    for (const item of ['hollowPortal', 'gemheartLamp']) paragraph(recipeClue(item));
  } else if (realm === 'treasury') {
    paragraph('Each coffer is yours once. Carry the key home to the Underworld Gate on Sunwake Cay. One sailor opens the gate for everyone.');
    for (const c of game.world.wayCaches) cacheClue(c.id);
  } else {
    paragraph('Only the entrance circle is safe. The red eye at 0, 0 can reach the whole arena. Two imps join every 30 seconds, up to ten. They vanish when the Devourer falls. Your map shows imps in orange and the Sun Eater in turquoise.');
    paragraph('Intercept the turquoise Sun Eater on its orbit. It ignores you. Kill it to expose the Devourer for 25 seconds, then hunt it again. Even on Easy you cannot pierce this shield.');
    paragraph('Move off the falling star. Below two thirds, sidestep the long cut. In the final third, dodge diagonally out of the cross. The first wound starts a 24-hour hunt.');
    const boss = expedition.creatures['devourer:0'];
    if (boss?.recoveryAt) paragraph((boss.health ? 'Recovery' : 'Return') + ' · ' + new Date(boss.recoveryAt).toLocaleString());
    paragraph(quest.circuit.vault ? '✓ Use the gold stone at −5, 36 for your treasure.' :
      'Deal at least 1 damage to the Devourer in a winning hunt to open the Dawn Vault at −5, 36. Credit survives disconnects.');
  }
}
function circuitNotes() {
  const { realm, quest, expedition } = game.state;
  const { wins, clears } = quest.circuit;
  content.append(el('h3', 'The Tenfold Circuit · ' + clears.length + '/10 lights'));
  paragraph('Hit a Colosseum challenger to earn passage when it falls. Hit the guardian beyond its portal to light your seal when the crew wins. You keep your contribution even if you leave.');
  if (realm === 'arena') {
    paragraph('Follow the red carpet to the register at 0, 36. Aim at the brass herald or a gold diamond and press E or tap Use. Choose a portal boss or practise against any of twelve former guardians. Only one fight can run at a time. After more than 30 minutes without combat the desk can replace it.');
    paragraph('Bosses attack as soon as you enter the gold rim. Shots from outside cannot hurt them. Stand on turquoise, jump from gold at impact and avoid red even where it crosses a ring. Watch the counter above the clock. Some challenges require you to turn or to shoot from safety. A shot can move the target for everyone. When the shield breaks, fire for double damage. Targets shrink at half health. In challenges 2–10 the local map shows the whole court. The white arrow is you. The amber rim counts down to impact.');
    const active = W.realms.opponent(expedition.bout?.id);
    if (active && !active.species.breachRealm) {
      paragraph(active.species.name + ' · ' + (window.EWActors.tactics[active.species.form] ||
        'Shoot from the turquoise circle and stay there. On the next cast jump from the gold beacon at impact.'));
      if (window.EWActors.tactics[active.species.form])
        paragraph('At half health · ' + window.EWActors.finale(active.species.form));
    }
    paragraph('The northern Star Road at 0, −39 leads to the Orrery. The southern stairs return to charts where you opened the ward and your crew won.');
  } else if (realm === 'hub') {
    paragraph('Portal 1 is east of the southern arch at 14, 42. Win portals 1–10 in any order. With ten lights, use the central keystone at 0, 0 to challenge the Devourer.');
    for (const gate of game.world.gates.filter(g => g.route))
      paragraph(gate.name + ' · ' + gate.x + ', ' + gate.z + ' · ' + (clears.includes(gate.id) ? 'Lit' : wins.includes(gate.id) ? 'Open' : gate.hint));
  } else if (D.orrery.routes[realm]) {
    const route = D.orrery.routes[realm];
    const { species, id } = game.world.regions.at(-1);
    paragraph(route.story);
    paragraph(route.field);
    paragraph('Step on the patterned floor south of the large emblem. Each sailor nearby adds light.');
    paragraph('Cast for ' + route.fish[1] + ' in the spring at 26, 142 or along the coast. Use a Solstice pick for ' +
      route.materials[1] + ' and the ' + route.materials[4] + ' seams. An outcrop stands at −20, 142.');
    content.append(el('h3', 'Wildlife'));
    for (const region of game.world.regions.slice(0, 3)) {
      const animal = region.species;
      const loot = Object.entries(animal.loot).map(([item, n]) => n + ' × ' + D.items[item].name);
      paragraph(region.name + ' · ' + animal.name + ' · ' + loot.join(', '));
    }
    content.append(el('h3', 'Optional treasures'));
    for (const site of game.world.wayCaches)
      paragraph((quest.finds.includes(site.id) ? '✓ ' : '○ ') + site.name + ' · ' + site.x + ', ' + site.z + ' · ' + site.hint);
    paragraph('The last coffer contains a ' + route.goods[3] + '. You can also forge one. It pierces this guardian’s armour.');
    content.append(el('h3', route.court + ' · 0, −144'));
    paragraph(species.name + ' · ' + species.health + ' HP · ' + species.damage + ' damage. ' + window.EWActors.tactics[species.form]);
    paragraph('At half health · ' + window.EWActors.finale(species.form));
    paragraph('Approach within 25 m. Hold turquoise, jump on gold and avoid red. Attack during each opening. The hunt lasts 24 hours from the first wound. The guardian returns five minutes after defeat.');
    const record = expedition.creatures[id + ':0'];
    if (record?.recoveryAt) paragraph((record.health ? 'Recovery' : 'Return') + ' · ' + new Date(record.recoveryAt).toLocaleString());
    paragraph((clears.includes(realm) ? '✓ Seal lit. The Wayfinder shortcut is open.' : 'Deal damage during the winning hunt to light your seal.') +
      ' Return south to 0, 165 for the Orrery.');
    content.append(el('h3', 'Local crafts'));
    paragraph(D.items[realm + 'Charm'].name + ' · ' + D.items[realm + 'Charm'].effect + '. Equip in Pack.');
    for (const suffix of ['Bow', 'Charm', 'Meal', 'Tile', 'Lamp', 'Portal', 'Trophy']) paragraph(recipeClue(realm + suffix));
  } else {
    paragraph('Cut the golden reeds, search the pipe tops for violet geodes with a Solstice pick and cast for Lyretail bass. Recover four hidden scores to claim a playable pocket cathedral for your camp.');
    paragraph('Play the keyboard bridge at 0, 0. Walk along the white keys on the east side or step west for the black keys. Bring friends to play chords. Turn on sound to hear each step.');
    for (const c of game.world.wayCaches) cacheClue(c.id);
    content.append(el('h3', 'Vesper, the Choir Serpent'));
    paragraph('At 0, −144 alternate between the turquoise ring and either echo pool. Hold position until impact, then fire for double damage. A first wound starts a 24-hour hunt. Vesper returns five minutes after defeat.');
    const record = expedition.creatures['deltaCourt:0'];
    if (record?.recoveryAt) paragraph((record.health ? 'Recovery' : 'Return') + ' · ' + new Date(record.recoveryAt).toLocaleString());
    paragraph(clears.includes('delta') ? '✓ Your Delta seal burns. Return south or take the Causeway shortcut on a later trip.' : 'Defeat Vesper to clear the Delta. Return by the southern arch.');
    for (const key of ['tuningBow', 'concertHarp', 'deltaPortal', 'chorusStew']) paragraph(recipeClue(key));
  }
}
function compassPage() {
  const { quest } = game.state;
  content.append(el('h3', 'The Sundered Causeway'));
  if (!quest.wayfinder) {
    paragraph('Fit your compass to the keystone once. Each new route you open will then appear here.');
    content.append(button('Install Wayfinder compass', () => act({ op: 'installCompass' }), 'primary'));
  } else paragraph('Your compass remembers every passage. Choose a landing to sail directly there.');
  const routes = el('div', undefined, 'grid');
  for (const realm of quest.wayfinder ? G.shortcuts(quest) : ['reach']) {
    const b = button('', () => act({ op: 'shortcut', realm }, closePanel), 'route-choice');
    const arrival = realm === 'arena' ? W.realms.gates.arena.find(g => g.id === quest.circuit.entry) : W.realms.gates[realm][0];
    b.append(icon(W.realms.portalKeys[realm] || realm + 'Dew'), el('strong', W.realms.names[realm]), el('small', arrival.name));
    routes.append(b);
  }
  content.append(routes);
}
function treasuryPage() {
  const item = D.items[viewingLegend], s = game.state;
  const entry = el('article', undefined, 'legend');
  const plate = el('div', undefined, 'legend-plate'), figure = icon(viewingLegend);
  figure.alt = item.name;
  plate.append(figure);
  const copy = el('div');
  const gallery = W.realms.afterglow[s.realm] ? D.afterglowLegends : D.legends;
  const number = gallery.indexOf(viewingLegend) + 1;
  copy.append(el('span', 'LEGEND 0' + number + '  /  0' + gallery.length, 'eyebrow'), el('h2', item.name));
  paragraph(item.lore, copy);
  const stats = item.weapon ? [item.weapon + ' damage', item.range + ' m range', item.swing + ' s per strike', 'Pierces all shells']
    : [item.effect || item.armor + '% protection from creatures'];
  const row = el('div', undefined, 'cost');
  for (const stat of stats) row.append(el('strong', stat, 'chip'));
  copy.append(row);
  const offer = G.offerings[viewingLegend];
  if (!offer) {
    paragraph('Sealed · Its story continues in a later expedition.', copy, 'caption');
  } else if (s.quest[offer.flag]) {
    paragraph('✓ Yours to carry. ' + (item.weapon ? 'Assign it to a hotbar slot in Pack.' : 'Equip it in Pack.'), copy, 'done');
  } else {
    const tasks = G.legendTasks(s.quest, s.victories, viewingLegend);
    for (const [id, n] of Object.entries(offer.cost))
      tasks.push([(s.inventory[id] || 0) >= n, D.items[id].name + ' · ' + (s.inventory[id] || 0) + ' / ' + n]);
    copy.append(el('h3', D.afterglowLegends.includes(viewingLegend) ? 'Understory offering' : viewingLegend === 'firstLight' ? 'Dawn offering' : viewingLegend === 'starBreaker' ? 'Solstice offering' : 'Afterglow offering'));
    const list = el('ul', undefined, 'legend-tasks');
    for (const [done, label] of tasks) list.append(el('li', (done ? '✓ ' : '○ ') + label, done ? 'done' : ''));
    const claim = button('Offer dew and claim ' + item.name, () => act({ op: 'claimLegend' }, () => audio.effect('craft')), 'primary');
    claim.disabled = tasks.some(([done]) => !done);
    copy.append(list, claim);
  }
  entry.append(plate, copy);
  content.append(entry);
}
function highwaterNotes() {
  const { realm, quest, expedition } = game.state;
  const bloom = realm === 'bloom', progress = quest.tuning[realm];
  content.append(el('h3', bloom ? 'A courier for the wind' : 'The chorus underfoot'));
  paragraph(bloom
    ? 'Walk toward the next garden and tap Space in the middle of a pink bed. Sprinting can take you too far. Aim for another petal to soften your landing. From the water, swim to the low pink beds beside the lower gardens. A sail mantle lets you glide by holding Space.'
    : 'The reef strikes every 12 seconds. Follow the turquoise veil caps above the forest floor, or jump just before the countdown ends. Sanctuaries also shelter you.');
  paragraph(bloom
    ? 'Each launch coats you in pollen for 30 seconds. Carry it to the next bud and press E. Launch again to refill it.'
    : 'Follow the luminous path. Tune the first and last buds with E in the three seconds before a pulse. The middle bud answers in the three seconds after it.');
  for (const [i, bud] of game.world.trials.entries())
    paragraph((progress > i ? '✓ ' : '○ ') + (i + 1) + ' · ' + bud.name + ' · ' + bud.x + ', ' + bud.z);
  paragraph('All three notes let you fight the northern guardian. Your notes survive a lost expedition.');
  content.append(el('h3', 'The Treasury of Rain'));
  paragraph('Both charts lead to the same treasure at 0, 0. Face any of the five plinths and press E to study its legend. Save two drops of Cherry dew and two of Abyssal dew for First Light.');
  guardianNotes(realm, expedition);
  for (const id of bloom ? ['sunSilk', 'nectarBow', 'petalCoat'] : ['lunarPearl', 'opalLance', 'abyssPlate']) paragraph(recipeClue(id));
  nextCrossingNotes(quest);
  content.append(el('h3', 'Hidden treasures'));
  for (const c of game.world.wayCaches) if (!c.gate) cacheClue(c.id);
}
function nextCrossingNotes(quest) {
  const gate = game.world.gates[1], next = gate.destination.realm;
  const route = W.realms.wardRoutes[next];
  content.append(el('h3', gate.name + ' · ' + W.realms.names[next]));
  for (const id of route.keyFinds) cacheClue(id);
  paragraph(quest.frontierOpen.includes(next) ? '✓ Your key has opened this crossing.' :
    recipeClue(route.key) + ' Use it at the northern keystone.');
}
function solsticeNotes(route) {
  const { realm, expedition, quest } = game.state;
  const ash = realm === 'ash';
  content.append(el('h3', ash ? 'Inside the cone' : 'Along the glacier'));
  paragraph(ash ? 'The southern notch leads through the crater rim. Avoid exposed vents. Look for red geodes on the slopes and beside the monuments.' :
    'Bring a coat, a Hearthfire brooch or warming food. Follow the blue ice north through the silver firs. Look for pale geodes on the banks and beside the monuments.');
  wardNotes(route);
  for (const id of ash ? ['rubySteel', 'sunMaul', 'rubyScale', 'ashPortal'] :
    ['polarSilver', 'winterStaff', 'silverRuff', 'frostPortal']) paragraph(recipeClue(id));
  guardianNotes(realm, expedition);
  paragraph(ash ? 'Stay between the two rails. Jump over Hammerfall, then run along the rails to dodge Crossbar.' :
    'Run toward or away from the owl to dodge Falling Stars. For Midnight, stand still in the small clear eye.');
  content.append(el('h3', 'The Comet fox'));
  paragraph('A lone fox loops through the centre and both flanks. Sidestep each lunge and strike back while it pauses. It bolts after three lunges. Its first wound starts a seven-day hunt. The final blow earns a Comet hearth worth 60 comfort.');
  const record = expedition.creatures[realm + 'Comet:0'];
  if (record?.recoveryAt) paragraph(record.health + ' HP · Full recovery ' + new Date(record.recoveryAt).toLocaleString());
  content.append(el('h3', 'Starbreaker'));
  paragraph(quest.starBreaker ? '✓ Starbreaker is yours.' :
    'Claim First Light, open both Solstice wards and defeat both guardians with the crew. Offer two Smouldering and two Winter dew at the second plinth in either Treasury of Rain.');
  nextCrossingNotes(quest);
  paragraph('The new lands hold tier 5 rock. Gather supplies from both Solstice charts. ' + recipeClue('solsticePick'));
  content.append(el('h3', 'Other hidden treasures'));
  for (const c of game.world.wayCaches) if (!c.gate && !route.wardFinds.includes(c.id)) cacheClue(c.id);
}
function afterglowNotes(route) {
  const { realm, expedition } = game.state, spire = realm === 'spire';
  content.append(el('h3', spire ? 'A ring in the clouds' : 'Under the paper walls'));
  paragraph(spire
    ? 'Take the high bridges and climb the spiral stairs on the south side of each tower. Glide to the eastern nest with a sail mantle or climb the south slope.'
    : 'Swim the concentric canals. Look for paired lamps at water level below each pagoda, then follow the shell tiles around the bends.');
  paragraph('Follow the central bridge north to the gallery and ward. For tier 5 rock, bring a Solstice pick. ' + recipeClue('solsticePick'));
  for (const id of spire ? ['galeBronze', 'spireRifle', 'spireMail', 'spirePortal'] :
    ['irisGlass', 'inkBowgun', 'inkCoat', 'inkPortal']) paragraph(recipeClue(id));
  wardNotes(route);
  guardianNotes(realm, expedition);
  const rare = game.world.habitats.find(h => h.species?.roamer);
  content.append(el('h3', rare.species.name));
  paragraph('Watch for a three-lobed patrol. Sidestep high dives and jump low sweeps. Strike while it hovers. After four passes it escapes. The first wound starts a seven-day hunt for a Dragonfly mobile.');
  const record = expedition.creatures[rare.id + ':0'];
  if (record?.recoveryAt) paragraph(record.health + ' HP · Full recovery ' + new Date(record.recoveryAt).toLocaleString());
  nextCrossingNotes(game.state.quest);
  content.append(el('h3', 'Two galleries'));
  paragraph('At 0, 0, press E at each plinth in the Gallery of Echoes to claim seven legends. Open both Understory wards, find all ten treasures there and win both battles as a crew. Each plinth takes one Firefly dew and one Kiln dew.');
  paragraph('Return to the Treasury of Rain in either Highwater chart. After Starbreaker, open both new wards for the Mantle, win one new guardian fight with your crew for Godtide, then win both and find every Afterglow treasure for The Last Eclipse. Each costs one dew from each new land.');
  content.append(el('h3', 'Other hidden treasures'));
  for (const c of game.world.wayCaches) if (!c.gate && !route.wardFinds.includes(c.id)) cacheClue(c.id);
}
function understoryNotes(route) {
  const { realm, expedition } = game.state;
  const forest = realm === 'cap';
  content.append(el('h3', forest ? 'A wedding above the trees' : 'When the sea was fired'));
  paragraph(forest
    ? 'Vela invited the fireflies to her wedding. Follow their green paths up to the red caps. The west and east paths meet at the bridal arch. From there descend north to the ward. Look under the gills for foxfire. Each cap has a shaft of rising sparks on its southeast side. Hold Space to ride up from the bog or C to descend.'
    : 'A potter fired the ocean into a single bowl. Take the central road north, looking out for bones on either side. At each fossil look for paired lanterns toward the road. Follow the gold tiles down and around the bend. Mine the red pockets for cinnabar. Underground passages link the western fossils to each other and the eastern skulls to the shell. Hold Shift on the gold strip to skate.');
  paragraph('Use a Solstice pick for the seams. ' + recipeClue('solsticePick'));
  wardNotes(route);
  for (const id of [realm + 'Tile', realm + 'Portal', forest ? 'capSling' : 'boneLance', realm + 'Trophy'])
    paragraph(recipeClue(id));
  guardianNotes(realm, expedition);
  paragraph('After victory, take the north door to the Sunfall Colosseum. Cast in coastal waters for ' + D.items[D.provisions.specialties[realm]].name + '.');
  content.append(el('h3', 'Two more treasures'));
  for (const c of game.world.wayCaches) if (!route.wardFinds.includes(c.id)) cacheClue(c.id);
  content.append(el('h3', 'Gallery of Echoes'));
  paragraph('Return to 0, 0 in the Aerie or Labyrinth. Each of the seven legends costs one dew from each Understory chart. Your first three finds and the well on each chart supply all seven drops.');
  for (const [done, label] of G.legendTasks(game.state.quest, game.state.victories, 'lastHorizon'))
    paragraph((done ? '✓ ' : '○ ') + label);
}
function dewNotes() {
  const { quest, utcDay, realm } = game.state;
  const [x, , z] = game.world.dewWell;
  const taken = quest.daily[realm] >= utcDay;
  paragraph((taken ? '✓ Collected ' : '○ Gather ') + D.items[realm + 'Dew'].name + ' · well at ' + x + ', ' + z +
    '. Press E at the arrival plinth. Each sailor gets one drop per chart per day, resetting at midnight UTC. ' +
    (D.orrery.routes[realm] ? 'Use one drop for the local accessory or trophy.' : W.realms.circuit.includes(realm) ? 'Use these drops for star marble, a bow or a harp.' : W.realms.understory[realm] ? 'Save these drops for the Gallery of Echoes.' : W.realms.afterglow[realm] ? 'Save these drops for the Treasury of Rain.' : 'See Craft → Accessories.'));
}
function expeditionPage() {
  content.className = 'notes';
  const { quest, inventory, realm, expedition } = game.state;
  if (D.descent.maps.includes(realm)) return descentNotes();
  dewNotes();
  if (W.realms.circuit.includes(realm)) return circuitNotes();
  if (W.realms.understory[realm]) return understoryNotes(W.realms.understory[realm]);
  if (W.realms.afterglow[realm]) return afterglowNotes(W.realms.afterglow[realm]);
  if (W.realms.highwater[realm]) return highwaterNotes();
  if (W.realms.solstice[realm]) return solsticeNotes(W.realms.solstice[realm]);
  const frontier = W.realms.frontiers[realm];
  if (frontier) {
    frontierNotes(frontier);
    guardianNotes(realm, expedition);
    return;
  }
  if (W.realms.surveys[realm]) {
    const [next, route] = Object.entries(W.realms.frontiers).find(([, route]) => route.origin === realm);
    content.append(el('h3', 'Passage to ' + W.realms.names[next]));
    for (const id of route.keyFinds) cacheClue(id);
    paragraph(recipeClue(route.key));
    paragraph(quest.frontierOpen.includes(next) ? '✓ Your key has opened this crossing.' :
      'After the crew defeats the guardian, use the keystone with your key. It opens this route permanently for you.');
    surveyNotes();
    guardianNotes(realm, expedition);
    return;
  }
  content.append(el('h3', 'The crossing to Wayfarer’s Reach'));
  const list = el('ol', undefined, 'objective-list');
  for (const [done, title, clue] of crossingTasks()) {
    const row = el('li');
    row.append(el('strong', (done ? '✓ ' : '○ ') + title, done ? 'done' : ''), el('p', clue));
    list.append(row);
  }
  content.append(list, el('h3', 'Beyond the keystone'));
  paragraph('Bring a weapon, cooked food, light and a pick. The Reach is one wild continent. Its creatures can kill, and glowing mineral vents burn underfoot. Walk away from the glow or mine the vent. Losing an expedition returns you to your home pennant with your pack.');
  paragraph('Use the arrival keystone to retrace your crossing. Each buildable chart has its own craftable travel pad. Place two outside sacred ground, then step onto one to choose your exit.');
  const { gate: underworld, stairs } = W.realms.sunwake;
  content.append(el('h3', underworld.name));
  paragraph(`On Sunwake Cay, look for lanterns at ${stairs.x}, ${stairs.z}. Descend the south steps into the hollow. ` + (game.state.underworldOpen ? 'Open to all. Cross to the Prism Hollows.' : underworld.hint));
  if (!quest.restored) return;
  content.append(el('h3', 'Shortcuts from home'));
  paragraph(quest.wayfinder ? '✓ Your compass is installed. Press E at the Causeway and pick any open route.' :
    recipeClue('wayfinder') + ' Press E at the Causeway to install it and sail directly to any chart you have opened.');
  paragraph('Beyond the Hourglass Sea and Thunderloom, open both the Hanging Orchard and the Pulse Reef to raise your camp level limit to 16.');
  content.append(el('h3', 'The expedition key'));
  for (const relic of W.realms.expeditionFinds) {
    const find = W.realms.caches.reach.find(c => c.id === relic);
    paragraph((quest.finds.includes(relic) ? '✓ ' : '○ ') + D.items[relic].name + ' · ' + find.hint);
  }
  const recipe = D.recipes.find(r => r.out === 'expeditionKey');
  const cost = Object.entries(recipe.cost).map(([id, n]) => n + ' × ' + D.items[id].name).join(', ');
  paragraph((quest.expeditionOpen || inventory.expeditionKey ? '✓ ' : '○ ') +
    'Craft ' + D.items.expeditionKey.name + ' at a workbench with ' + cost + '.');
  paragraph((quest.expeditionOpen ? '✓ Both crossings restored. ' : 'Carry the key to either keystone. ') +
    'The Folded Hour leads to the Auroral Strand. The Hushed Aperture leads to the Gloam Hollows. One key attunes both crossings for you.');
  const ledger = realm === 'home' ? 'reach' : realm;
  content.append(el('h3', W.realms.names[ledger] + ' field ledger'));
  for (const find of W.realms.caches[ledger].filter(c => !W.realms.expeditionFinds.includes(c.id))) {
    paragraph((quest.finds.includes(find.id) ? '✓ ' : '○ ') + find.name + ' · ' + find.hint);
  }
}
function cacheClue(id) {
  const cache = game.world.wayCaches.find(c => c.id === id);
  paragraph((game.state.quest.finds.includes(id) ? '✓ ' : '○ ') + cache.name + ' · ' + cache.hint);
}
function recipeClue(id) {
  const r = D.recipes.find(r => r.out === id);
  const cost = Object.entries(r.cost).map(([key, n]) => n + ' × ' + D.items[key].name).join(', ');
  return 'Craft ' + D.items[id].name + ' at the ' + D.items[r.station].name + ' with ' + cost + '.';
}
function wardNotes(frontier) {
  const [x, , z] = game.world.wardLock;
  content.append(el('h3', 'The arena ward'));
  paragraph('Three scattered coffers hold the pieces of your writ. Each sailor claims their own set.');
  for (const id of frontier.wardFinds) cacheClue(id);
  paragraph(recipeClue(frontier.writ));
  paragraph(game.wardOpen() ? '✓ The ward recognizes your writ. Enter the arena when you are ready.' :
    'Approach the south side of the ring at ' + x + ', ' + z + ' and press E on the ward lock to present your writ.');
}
function frontierNotes(frontier) {
  const glass = game.state.realm === 'glass';
  const station = glass ? 'glassKiln' : 'stormFrame';
  const gate = game.world.gates.find(g => g.guarded);
  const next = gate.destination.realm, quest = game.state.quest;
  const route = W.realms.highwater[next];
  content.append(el('h3', gate.name + ' · ' + W.realms.names[next]));
  paragraph((quest.echoes.includes(route.origin) ? '✓ ' : '○ ') + 'Open your arena ward, then catch a returning note at any local deposit to learn the next key.');
  paragraph((quest.highwaterOpen.includes(next) || game.state.inventory[route.key] ? '✓ ' : '○ ') + recipeClue(route.key));
  paragraph(quest.highwaterOpen.includes(next) ? '✓ You have opened the route.' :
    '○ After your crew defeats the guardian, use the keystone at ' + gate.x + ', ' + gate.z + ' to turn your key.');
  wardNotes(frontier);
  content.append(el('h3', 'Sounding the deposits'));
  paragraph(recipeClue('soundingMallet'));
  paragraph('Select the mallet and press E on a ' + D.items[glass ? 'hourglassGeode' : 'fulguriteSpool'].name +
    '. Keep your aim there and strike again when the note rings true. A successful sounding yields ' +
    D.items[glass ? 'chronoSand' : 'stormFilament'].name + '. Search for another deposit while the first recharges.');
  content.append(el('h3', 'Outfitting the hunt'));
  paragraph(recipeClue(station));
  paragraph(recipeClue(glass ? 'nacrePlate' : 'stormCord'));
  paragraph(recipeClue(glass ? 'saltglassGlaive' : 'stormNeedle'));
  paragraph(recipeClue(glass ? 'nacreMail' : 'stormweaveCoat'));
  paragraph(recipeClue(W.realms.portalKeys[game.state.realm]) + ' Place two pads to link local stops.');
  content.append(el('h3', 'Other hidden treasures'));
  for (const c of game.world.wayCaches) if (!frontier.wardFinds.includes(c.id)) cacheClue(c.id);
}
const surveyChoices = new Map();
function surveyNotes() {
  const { realm, inventory, quest, expedition } = game.state;
  const light = realm === 'light';
  const sites = W.realms.surveys[realm];
  const caches = game.world.wayCaches;
  const hit = game.target();
  const facing = hit?.id === D.ids.wayCoffer && caches.find(c => W.key(...c.chest) === W.key(hit.x, hit.y, hit.z));
  const last = sites.at(-1);
  const final = caches.find(c => c.id === last.record);
  if (facing?.id === final.id && !quest.finds.includes(final.id) &&
      final.requires.every(id => quest.finds.includes(id)) && inventory[final.tool]) {
    content.append(el('h3', final.name));
    paragraph(light ? 'Set the three rings to the bearings you recorded below.' : 'Tune the three pipes to the notes you recorded below.');
    const settings = W.realms.settings[realm];
    const choiceKey = game.world.seed + realm;
    if (!surveyChoices.has(choiceKey)) surveyChoices.set(choiceKey, ['', '', '']);
    const choices = surveyChoices.get(choiceKey);
    const submit = button('Submit readings', () => act({ op: 'interpretSurvey', settings: choices.map(Number) }));
    const ready = () => { submit.disabled = choices.includes(''); };
    sites.slice(0, 3).forEach((site, i) => {
      const label = el('label', site.name + ' ');
      const select = el('select');
      select.setAttribute('aria-label', site.name + ' reading');
      select.append(new Option('Choose…', ''), ...settings.map((text, n) => new Option(text, n)));
      select.value = choices[i];
      select.addEventListener('change', () => { choices[i] = select.value; ready(); });
      label.append(select);
      paragraph('').append(label);
    });
    ready();
    content.append(submit);
  }
  function showProjects() {
    content.append(el('h3', 'Crew restorations'));
    for (const c of caches.filter(c => W.realms.fieldworks[c.id])) {
      const project = W.realms.fieldworks[c.id];
      const stage = expedition.fieldworks[c.id] || 0;
      content.append(el('strong', project.name + ' · ' + stage + '/' + project.stages.length));
      paragraph(c.name + ' · ' + c.hint);
      if (stage) paragraph('Available nearby to every sailor: ' + project.stations.slice(0, stage).map(id => D.items[id].name).join(', ') + '.');
      if (stage === project.stages.length) continue;
      const cost = project.stages[stage];
      paragraph('Next delivery adds a ' + D.items[project.stations[stage]].name + '. Bring ' +
        Object.entries(cost).map(([id, qty]) => qty + ' × ' + D.items[id].name + ' (' + (inventory[id] || 0) + ' carried)').join(', ') + '.');
      if (quest.finds.includes(c.id) && facing?.id === c.id)
        content.append(button('Deliver supplies', () => act({ op: 'restoreSite', site: c.id, stage })));
      else paragraph('Inspect the coffer with E, then face it and open Expedition to deliver supplies.');
    }
  }
  if (W.realms.fieldworks[facing?.id]) showProjects();
  content.append(el('h3', 'Cave surveys'));
  paragraph('The triangles on the chart mark four survey entrances. Each has a side ledger and a deep instrument. ' +
    'Carry a copper pick for the seams, follow the inlaid passage, and watch the glowing crust at the cutting.');
  const tool = D.items[final.tool].name;
  paragraph('Refine ' + (light ? 'heliodor with copper into Sunfire foil' : 'vesperite with iron into Resonant steel') +
    ' at a forge. Use it at a workbench to make the ' + tool + ' for the later readings.');
  for (const [i, site] of sites.entries()) {
    const read = quest.finds.includes(site.record);
    content.append(el('strong', (read ? '✓ ' : '') + site.name));
    paragraph(site.hint);
    for (const id of [site.id + 'Sketch', site.record]) {
      const c = caches.find(c => c.id === id);
      paragraph((quest.finds.includes(id) ? '✓ ' : '○ ') + c.name + ' · ' +
        (c.relocated ? 'The original plinth was excavated. Find the reserve coffer at the arrival keystone.' : c.hint));
    }
    if (read && i < 3) paragraph((light ? 'Recorded bearing · ' : 'Recorded note · ') +
      W.realms.settings[realm][game.world.surveyReading(site)]);
  }
  const complete = quest.finds.includes(last.record);
  paragraph((complete ? '✓ Design recovered. Craft the ' : 'Combine the first three readings at the final coffer to learn the ') +
    D.items[light ? 'strandAstrolabe' : 'gloamOrgan'].name + (complete ? ' at an artisan table.' : ' design.'));
  if (!W.realms.fieldworks[facing?.id]) showProjects();
}
function guardianNotes(realm, expedition) {
  const guardian = game.world.regions.find(r => r.species?.guardian);
  content.append(el('h3', guardian.species.name));
  paragraph(expedition.guardianDefeated
    ? '✓ The crew has opened the guardian’s precinct. ' + game.world.gates.find(g => g.guarded).hint
    : 'The guardian bars the final arch. Defeat it once to open the precinct for the whole crew.');
  const record = expedition.creatures[guardian.id + ':0'];
  if (record?.recoveryAt) {
    const date = new Date(record.recoveryAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
    paragraph((record.health ? 'The guardian recovers all its health on ' : 'The guardian returns on ') + date + ' (your local time).');
  } else {
    paragraph('The first wound starts a 24-hour hunt for the whole crew. At the deadline, the guardian returns to full health, even if the harbor has been empty.');
  }
  if (W.realms.afterglow[realm] || W.realms.understory[realm]) {
    paragraph(realm === 'cap'
      ? 'Two flowers open together. Follow the arrow to either turquoise bloom and stay on the ground inside it at impact.'
      : realm === 'bone'
      ? 'Stay about 12 m from Orro. Plant your feet in the turquoise ring for Ballast. For Breach the ring turns gold. Jump when the call appears and stay over the ring.'
      : realm === 'spire'
      ? 'When the Roc calls lightning, run into the turquoise beacon before impact to ground it. The beacon switches sides. Stand on the arena floor.'
      : 'Move into the turquoise ring around the Kraken. Shoot it from the ring before impact and keep someone inside when the waves break. Alternate between 10 and 17 metres from the centre.');
    paragraph(game.state.difficulty === 'easy'
      ? 'Bring a ranged weapon. On Easy, a shielded hit deals 15% of the damage of a hit during the orange glow. A successful counter opens the shield for the whole crew for 2.2 seconds.'
      : 'Bring a ranged weapon. Only the orange glow after a successful counter lets you hurt the guardian. Fire immediately for 2.2 seconds of double damage. At half health the safe area shrinks and attacks speed up.');
    return;
  }
  if (realm === 'light') paragraph('The Stag leads a moving target. When the crown stops tracking, change course. Cross a row of three suns from front to back and keep clear of its hooves at impact.');
  else if (realm === 'dark') paragraph('The Bell aims down your path. Break sideways out of a single fault, or diagonally between crossing faults. Its toll also hits anyone standing at its feet.');
  else if (realm === 'bloom') paragraph('Pierce its shell with the Honeysong bow. Jump as Brushfire closes. Sidestep the three feathers of Rising Tail. Keep four metres from the bird.');
  else if (realm === 'deep') paragraph('Bring the Night opal lance. Stand in the empty ring of Undertow, about four metres from the mark. For Conch, move four metres toward the guardian from the mark. Avoid its feet.');
  else paragraph('Only hunters inside the ward can join the fight. The guardian’s shell resists ordinary weapons. Craft the local weapon to pierce it and move clear of the marked ground before impact.');
  paragraph('Wear armor in your pack. Strike during the brief glow after a cast for double damage. Inside an open portal precinct, creatures lose sight of you. Step outside to attack.');
}
function objectives() {
  const s = game.state;
  return [
    [
      s.stats.mined >= 6,
      'Gather driftwood on the beach',
      'Hold left click on six logs. Logs also yield resin. Press E at a berry bush for food, fiber and seeds.'
    ],
    [
      s.crafted.includes('woodPick') && s.crafted.includes('bench'),
      'Make a place to work',
      'Open Craft and turn logs into planks. Craft a workbench and a driftwood pick. Assign them in Pack. Aim at the ground and right click to set down the bench.'
    ],
    [
      s.crafted.includes('stonePick'),
      'Follow the cave trail',
      'Chart marks every cave entrance. A driftwood pick mines stone and copper. Craft a stone pick at your bench to mine iron.'
    ],
    [
      s.crafted.includes('kiln') && s.crafted.includes('copperPick'),
      'Warm the forge',
      'Gather clay on the low shores, coal and copper underground. A kiln smelts copper; make a copper pick for prism seams.'
    ],
    [
      s.crafted.includes('raft'),
      'Raise a small sail',
      'Eight logs and four ropes at a bench make a raft. Wade into water, select it, then right click to launch and board.'
    ],
    [
      s.discoveries.length >= 3,
      'A wider horizon',
      'Visit three islands. Discovery unlocks regional designs. Landmarks contain optional stories and pearls.'
    ],
    [
      s.stats.harvest > 0 && s.stats.fish > 0,
      'Set a generous table',
      'Place a garden bed and press E with a seed in your pack. Cast a fishing rod toward low open water with E; stay close until the catch. See Angling for the contest. In the Prism Hollows hold Mine with a pickaxe at gold geodes. See Mining for stone records.'
    ],
    [
      s.crafted.includes('artisans'),
      'Learn the finer crafts',
      'Smelt iron at a forge; weave cloth at a loom. Build an artisan table for stonework, instruments and late luxuries.'
    ],
    [
      game.luxury().points >= 95,
      'A home worth returning to',
      'Place your harbor pennant to anchor your camp. Furnish within 24 blocks: light, rest, gardens, art, water, music, and thoughtful architecture. Reach 95 comfort.'
    ],
    [
      D.legacy.islands.every(id => s.secrets.includes(id)) && game.luxury().points >= 135,
      'Become a tidekeeper',
      'Find five quiet stories and build a 135-comfort sanctuary. Then keep building: this is your archipelago.'
    ]
  ];
}
function festivalPage(event) {
  const { eventSite, eventProgress: progress, eventPhase, inventory, homeLayout, quest } = game.state;
  const open = ['home', ...G.destinations(quest)];
  content.append(el('h3', event.title + ' · ' + event.dates));
  paragraph('Sail to Starfall Shoal (' + eventSite.join(', ') + ') or take a Tideglass portal. Press E to talk to a host, search the named coffers and return to the same host. Even an opened coffer can hold a festival find.');
  if (event === D.events.winter26) {
    const present = progress?.gift ? '✓ Starfall snow globe unwrapped.' : eventPhase === 'gift'
      ? 'Today only · Press E on the wrapped present beneath the tree.'
      : '25 Dec · One Christmas present per sailor beneath the tree.';
    paragraph(present + '   31 Dec & 1 Jan · Fireworks at night on the shoal.', content, 'festival-dates');
  }
  const cards = el('div', undefined, 'grid');
  for (const job of event.quests) {
    const active = progress?.active.includes(job.id), done = progress?.completed.includes(job.id);
    const ready = active && job.finds.every(f => inventory[f.item]);
    const card = el('section', undefined, 'card'), heading = el('h3');
    const reward = D.items[job.reward];
    heading.append(icon(job.reward), el('span', job.title));
    card.append(heading, el('strong', done ? '✓ Complete' : ready ? 'Return to ' + job.npc :
      active ? job.npc : 'Talk to ' + job.npc, done || ready ? 'done' : ''));
    paragraph(job.count + ' × ' + reward.name + (reward.effect ? ' · ' + reward.effect : ''), card);
    if (!done) {
      if (!active) paragraph(job.request, card);
      for (const { realm, cache, item } of job.finds) {
        const site = W.realms.caches[realm].find(c => c.id === cache);
        const found = inventory[item], unlocked = open.includes(realm);
        card.append(el('strong', (found ? '✓ ' : '') + D.items[item].name, found ? 'done' : ''));
        paragraph(W.realms.names[realm] + (unlocked ? '' : ' · Route locked'), card);
        if (active && !found && unlocked)
          paragraph(site.name + ' · ' + (realm === 'home' ? W.realms.homeClue(site, homeLayout) : site.hint), card);
      }
    }
    cards.append(card);
  }
  content.append(cards);
  paragraph('Turn in your finds before the festival ends. Unused quest items disappear. All earned rewards stay yours.');
}
function journalPage(festival) {
  if (touchMode) paragraph('Drag Move to walk and drag the world to aim. Hold Mine to gather blocks. Tap Use to interact. Swipe the tabs above for more pages, including Help.');
  if (festival) {
    const link = button('', () => openPanel('Festival'), 'festival-link');
    link.append(icon(festival.gift?.reward || festival.quests[0].reward), el('strong', festival.title),
      el('small', festival.dates), el('b', 'Festival quests →'));
    content.append(link);
  }
  const waiting = game.state.statues - game.state.quest.nextMiniature;
  const plan = D.statues[waiting ? game.state.quest.nextMiniature : game.state.statues];
  const actions = el('div', undefined, 'journal-actions');
  actions.append(button('Open the expedition log', () => openPanel('Expedition')));
  if (plan) {
    const link = button('', () => openPanel('Statues'), waiting ? 'primary' : '');
    const title = waiting ? 'Statues · ' + waiting + (waiting === 1 ? ' miniature waiting' : ' miniatures waiting')
      : 'Crew build · ' + plan.name;
    link.append(icon(plan.reward), el('strong', title));
    actions.append(link);
  }
  content.append(actions);
  if (onExpedition()) {
    content.append(el('h3', 'Field notes · ' + realmName()));
    if (D.descent.maps.includes(game.state.realm)) return descentNotes();
    if (W.realms.immutable(game.state.realm)) return circuitNotes();
    paragraph('Consult Expedition for treasure clues and the chart for keystones. Place ' + D.blocks[game.portalBlock].name + ' pads outside sacred ground to link local stops.');
    return;
  }
  const s = game.state;
  const split = el('div', undefined, 'split'),
    left = el('div', undefined, 'notes'),
    right = el('div', undefined, 'notes');
  split.append(left, right);
  content.append(split);
  left.append(el('h3', 'The road to a sanctuary'));
  const ol = el('ol', undefined, 'objective-list');
  for (const [done, title, description] of objectives()) {
    const li = el('li');
    li.append(el('strong', `${done ? '✓' : '○'} ${title}`, done ? 'done' : ''), el('p', controlHint(description)));
    ol.append(li);
  }
  left.append(ol);
  right.append(el('h3', 'Your harbor pennant'));
  paragraph(
    'Your last hotbar slot holds a pennant. Place it beyond the landing beach and at least 76 m from every treasure. Its 64 m radius protects your whole camp from seabed to sky. Mine it to move home. You return here after a storm.',
    right
  );
  paragraph('Meet Kit near the pennant for comfort advice. Open Camp to see who can move in and what they need.', right);
  right.append(el('h3', 'Salvage log · ' + s.salvaged.length + '/5'));
  paragraph(
    'Three flooded passages and two sealed land chambers hold salvage for every sailor. There is no oxygen timer. Swim down with C and up with Space. Press E on a coffer.',
    right
  );
  for (const find of game.world.soundings)
    paragraph((s.salvaged.includes(find.id) ? '✓ ' : '○ ') + find.name + ' · ' + find.hint, right);
  right.append(el('h3', 'The floating islands'));
  paragraph(
    'Take a pick and building supplies. Sail to a wingtip or a fork, dive to the seabed and build beside the cliff. Jump and place blocks beneath you until you can step across. A portal makes the return trip quick.',
    right
  );
  for (const site of game.world.sky.sites) {
    const found = site.vaults.filter(v => s.sky.finds.includes(v.id)).length;
    right.append(el('h3', site.name + ' · ' + found + '/2 treasures'));
    paragraph(site.biome + ' · ' + site.x + ', ' + site.z, right);
    for (const v of site.vaults) {
      if (s.sky.finds.includes(v.id)) paragraph('✓ ' + D.items[v.reward].name + '. ' + v.story, right);
      else if (s.discoveries.includes(site.id)) paragraph(v.clue, right);
    }
  }
  right.append(el('h3', 'Tideglass portals'));
  paragraph(
    'At a workbench, craft a portal from four glass, two copper ingots and four stone. Place pads at the stops you want to connect. Step onto one and choose an exit on the chart. Mine a pad to move it.',
    right
  );
  right.append(el('h3', 'The Spectrum Shores'));
  paragraph(
    'Sail to the four outer islands for sculpture stone. Hold left click to gather the colored layers by hand, equip a stone from your pack, then right click a face to build. Each shore also has pigment seams for a driftwood pick, and a local creature that drops the same pigment.',
    right
  );
  for (const i of D.islands.filter(i => i.shades))
    paragraph(
      `${i.name} (${i.x}, ${i.z}) · ${i.colors.map(([shade]) => shade).join(', ')} · ${i.creature}`,
      right
    );
  paragraph(
    'For a seven-band arch, stack scarlet, tangerine, sunflower, emerald, cobalt, indigo and violet in nested curves. Mix all four pigments with clay at a kiln for a striped mosaic.',
    right
  );
  right.append(el('h3', 'Outer gardens'));
  paragraph(
    'Sail west to Reedglass Haven or east to Honeycomb Isle. Their coordinates are on the chart. Mine their caves for jade and amber, gather bamboo, and build a renewable bamboo nursery. The crew shares progress on each island restoration.',
    right
  );
  for (const [id, stages] of Object.entries(D.projects)) {
    const progress = game.state.expedition.projects[id],
      island = D.islands.find(i => i.id === id);
    right.append(el('h3', `${island.landmark} · ${progress}/${stages.length}`));
    for (const [n, stage] of stages.entries())
      paragraph(
        `${n < progress ? '✓' : '○'} ${stage.name}: ${Object.entries(stage.cost)
          .map(([item, count]) => `${count} ${D.items[item].name}`)
          .join(
            ', '
          )}${stage.defeats ? `; shoo ${stage.defeats} mites (${game.state.expedition.defeated} so far)` : ''}. ${stage.unlock ? `Unlocks ${D.items[stage.unlock].name}.` : 'Awards regional materials.'}`,
        right
      );
    paragraph(
      'Bring supplies to the gold surface tablet and press E to restore one stage. Completing both stages creates a rest stop and unlocks a special camp furnishing.',
      right
    );
  }
  right.append(el('h3', 'Notes washed ashore'));
  paragraph(
    `Cave collection: ${game.state.caveFinds.length} / ${D.islands.length} tidekeeper caches. Explore the deepest chamber on each island; each cache rewards you once.`,
    right
  );
  paragraph(
    'No rush. Honeycomb Isle and the four Spectrum Shores have gentle creatures: three barehanded hits or one staff hit shoo one. They stay on their island and cannot kill you. Hunger takes over two hours to empty and never kills you. Berries regrow; tools never break. Cold calls for a cloak, tea, or a warm home.',
    right
  );
  for (const id of game.state.secrets) {
    const index = D.islands.findIndex(i => i.id === id);
    right.append(el('h3', D.islands[index].landmark));
    paragraph(D.lore[index], right);
  }
  if (!game.state.secrets.length)
    paragraph(
      'Look for gold tablets near each island’s heart. The chart gives their locations; the stories are yours to find.',
      right
    );
  paragraph(
    `The expanded sea is finite. Warnings begin at radius ${D.C.warning}; danger buoys at ${D.C.danger}. Crossing radius ${D.C.border} sweeps you home with your pack. Leaving during the storm still sends you home.`,
    right
  );
}
function chestPage(s, k) {
  const stock = s.harvests['chest:' + k] || {};
  const block = D.blocks[s.placed[k]], capacity = G.chestCapacity(block.id);
  content.append(el('h3', block.name));
  const toolbar = el('div', undefined, 'toolbar chest-amounts');
  toolbar.setAttribute('role', 'group');
  toolbar.setAttribute('aria-label', 'Transfer quantity');
  toolbar.append(el('strong', 'Move'));
  for (const amount of [1, 10, 100, 1000, 'all']) {
    const selected = amount === chestBatch;
    const control = button(amount === 'all' ? 'All' : String(amount), () => {
      chestBatch = amount;
      renderPanel();
    }, selected ? 'primary' : '');
    control.setAttribute('aria-pressed', String(selected));
    toolbar.append(control);
  }
  content.append(toolbar);
  const split = el('div', undefined, 'split');
  for (const deposit of [true, false]) {
    const bin = el('section');
    const source = deposit ? s.inventory : stock;
    const title = deposit ? 'Deposit from pack' : 'Withdraw from chest';
    bin.append(el('h3', title));
    paragraph(`${G.total(source).toLocaleString()} / ${(deposit ? D.C.pack : capacity).toLocaleString()} items`, bin);
    const entries = Object.keys(source)
      .filter(id => id !== 'baseMarker' && !D.items[id].temporary && !W.realms.boundRelics.includes(id))
      .sort((a, b) => D.items[a].name.localeCompare(D.items[b].name));
    if (!entries.length) paragraph(deposit ? 'Your pack has no items to store.' : 'Chest is empty.', bin);
    for (const id of entries) {
      const limit = G.transferLimit(s.inventory, stock, id, deposit, s.armor, capacity, s.accessories);
      const count = chestBatch === 'all' ? limit : Math.min(chestBatch, limit);
      const name = D.items[id].name;
      const entry = button('', () => act({ op: 'transfer', item: id, count: chestBatch === 'all' ? 'all' : count, deposit }), 'chest-item');
      entry.disabled = count === 0;
      entry.setAttribute('aria-label', `${deposit ? 'Store' : 'Take'} ${count} ${name}`);
      entry.title = entry.getAttribute('aria-label');
      entry.append(icon(id), el('span', name), el('b', '× ' + source[id].toLocaleString()));
      bin.append(entry);
    }
    split.append(bin);
  }
  content.append(split);
}
const equipmentKeys = new Set(D.recipes.filter(r => r.category === 'Equipment').map(r => r.out));
function packCategory(id) {
  const item = D.items[id];
  if (item.accessory) return 'Accessories';
  if (item.weapon || item.armor || item.tool || id === 'sailMantle' || equipmentKeys.has(id)) return 'Gear & tools';
  if (item.temporary || W.realms.boundRelics.includes(id)) return 'Quest items';
  if (item.food || item.crop || id === 'seed') return 'Food & seeds';
  if (item.block) return item.category ? 'Furnishings' : 'Blocks';
  return 'Materials';
}
function packPage() {
  const s = game.state;
  if (game.openChest && G.chestCapacity(s.placed[game.openChest])) {
    chestPage(s, game.openChest);
    return;
  }
  paragraph(
    `Pack ${G.total(s.inventory)} / ${D.C.pack} · ` + (touchMode
      ? `Tap a slot below, then tap an item to assign it. Slot ${s.selected + 1} is selected.`
      : `Click an item to assign it to hotbar slot ${s.selected + 1}. Select another slot with 1–8 or below.`)
  );
  const toolbar = el('div', undefined, 'toolbar');
  for (let n = 0; n < 8; n++)
    toolbar.append(
      button(
        `${n + 1}: ${D.items[s.hotbar[n]].name}`,
        () => {
          act({ op: 'select', slot: n });
        },
        s.selected === n ? 'primary' : ''
      )
    );
  toolbar.classList.add('pack-hotbar');
  const layout = el('div', undefined, 'pack-layout'), bag = el('section'), gear = el('aside');
  layout.append(bag, gear);
  content.append(toolbar, layout);
  gear.append(el('h3', 'Accessories'));
  const slots = el('div', undefined, 'charm-slots');
  const owned = Object.keys(s.inventory).filter(id => D.items[id].accessory);
  for (const [slot, current] of s.accessories.entries()) {
    const box = el('div', undefined, 'charm-slot');
    const select = el('select');
    select.setAttribute('aria-label', 'Accessory ' + (slot + 1));
    select.append(new Option('Empty slot', ''));
    for (const id of owned) if (id !== s.accessories[1 - slot]) select.append(new Option(D.items[id].name, id));
    select.value = current || '';
    select.disabled = !owned.length;
    select.onchange = () => act({ op: 'accessory', slot, item: select.value || null });
    box.append(current ? icon(current) : el('b', '0' + (slot + 1)), select,
      el('small', current ? D.items[current].effect : 'Choose a crafted accessory'));
    slots.append(box);
  }
  gear.append(slots);
  if (!owned.length) paragraph('Gather dew at each chart’s arrival arch. Open Craft → Accessories to see the designs.', gear);
  const armor = Object.keys(s.inventory).filter(id => D.items[id].armor);
  if (armor.length) {
    gear.append(el('h3', 'Armor'));
    const equipment = el('div', undefined, 'toolbar');
    for (const id of armor) {
      const worn = s.armor === id, item = D.items[id];
      const b = button('', () => act({ op: 'equip', item: worn ? null : id }), worn ? 'primary' : '');
      b.append(icon(id), document.createTextNode(`${worn ? 'Remove' : 'Wear'} ${item.name} · ${item.armor}% protection`));
      b.setAttribute('aria-pressed', String(worn));
      equipment.append(b);
    }
    gear.append(equipment);
  }
  const grid = el('div', undefined, 'pack'), filters = el('div', undefined, 'toolbar pack-filters');
  const search = el('input'), group = el('select'), matches = el('small');
  search.type = 'search';
  search.id = 'packSearch';
  search.maxLength = 60;
  search.placeholder = 'Search your pack…';
  search.setAttribute('aria-label', 'Search pack');
  search.value = packSearch;
  group.setAttribute('aria-label', 'Pack category');
  for (const name of ['All', 'Blocks', 'Furnishings', 'Gear & tools', 'Accessories', 'Food & seeds', 'Materials', 'Quest items'])
    group.append(new Option(name, name));
  group.value = packGroup;
  const reset = button('Clear filters', () => {
    search.value = '';
    group.value = 'All';
    filter();
    search.focus();
  });
  matches.setAttribute('role', 'status');
  filters.append(search, group, reset, matches);
  bag.append(filters);
  const entries = Object.entries(s.inventory).sort(([a], [b]) => D.items[a].name.localeCompare(D.items[b].name));
  for (const [id, n] of entries) {
    const b = button('', () => {
      act({ op: 'assign', slot: s.selected, item: id });
    });
    if (D.items[id].temporary) {
      b.disabled = true;
      b.title = 'Temporary festival find · Return to Starfall Shoal.';
    }
    b.append(icon(id), el('span', D.items[id].name), el('b', `× ${n}`));
    const crop = D.provisions.crops[D.items[id].crop];
    if (crop) b.title = `Press E at an empty garden bed to plant. Grows in ${crop.seconds} seconds.`;
    grid.append(b);
  }
  bag.append(grid);
  const empty = paragraph(entries.length ? 'No matching items. Try another name or clear the filters.' :
    'An empty pack, an open shore. Gather the driftwood ahead; press E at a sunberry bush.', bag);
  function filter() {
    packSearch = search.value;
    packGroup = group.value;
    const term = packSearch.trim().toLowerCase();
    let count = 0;
    entries.forEach(([id], i) => {
      const show = (packGroup === 'All' || packCategory(id) === packGroup) && D.items[id].name.toLowerCase().includes(term);
      grid.children[i].hidden = !show;
      if (show) count++;
    });
    matches.textContent = count + ' / ' + entries.length + ' items';
    empty.hidden = count !== 0;
    reset.disabled = !packSearch && packGroup === 'All';
  }
  search.oninput = group.onchange = () => {
    filter();
    const offset = bag.getBoundingClientRect().top - content.getBoundingClientRect().top;
    if (offset < 0) content.scrollTop += offset;
  };
  filter();
}
function craftPage() {
  const toolbar = el('div', undefined, 'toolbar'),
    search = el('input');
  search.type = 'search';
  search.placeholder = 'Find a recipe or material…';
  search.setAttribute('aria-label', 'Search recipes');
  search.value = query;
  const select = el('select');
  select.setAttribute('aria-label', 'Recipe category');
  for (const name of ['All', ...new Set(D.recipes.map(r => r.category))]) {
    const option = el('option', name);
    option.value = name;
    select.append(option);
  }
  select.value = category;
  const quantity = el('select');
  quantity.setAttribute('aria-label', 'Craft batch count');
  for (const n of [1, 5, 10]) {
    const option = el('option', `${n} batch${n > 1 ? 'es' : ''}`);
    option.value = n;
    quantity.append(option);
  }
  quantity.value = batch;
  toolbar.append(search, select, quantity);
  content.append(toolbar);
  const summary = el(
    'p',
    `${D.recipes.length} recipes · Stations work within 7 blocks · ${
      game.stations().size
        ? Array.from(game.stations())
            .map(k => D.items[k].name)
            .join(', ')
        : 'No nearby stations'
    }`,
    'caption'
  );
  const tracking = el('div', undefined, 'toolbar');
  content.append(summary, tracking);
  const grid = el('div', undefined, 'grid');
  content.append(grid);
  const fill = () => {
    grid.replaceChildren();
    tracking.replaceChildren();
    if (trackedRecipe) {
      const { recipe, batches } = trackedRecipe;
      tracking.append(button('Tracking ' + D.items[recipe.out].name + ' × ' + recipe.count * batches, () => {
        search.value = query = D.items[recipe.out].name;
        select.value = category = 'All';
        quantity.value = batch = batches;
        fill();
      }), button('Stop tracking', () => {
        trackedRecipe = null;
        fill();
      }));
    }
    tracking.hidden = !trackedRecipe;
    for (const r of D.recipes) {
      if (category !== 'All' && r.category !== category) continue;
      if (
        query &&
        !`${D.items[r.out].name} ${Object.keys(r.cost)
          .map(k => D.items[k].name)
          .join(' ')}`
          .toLowerCase()
          .includes(query.toLowerCase())
      )
        continue;
      const card = el('article', undefined, 'card'),
        title = el('h3');
      title.append(icon(r.out), el('span', D.items[r.out].name));
      card.append(title);
      const item = D.items[r.out];
      if (item.accessory) paragraph(item.effect + '. Equip in Pack.', card);
      if (item.food) paragraph(`+${item.food} food · +${item.healing ?? 15} health` + (item.buff ? ` · ${item.buff} s of warmth` : ''), card);
      if (r.out === 'wayfinder') paragraph('Install at the home Causeway for direct crossings.', card);
      if (item.armor) paragraph(`${item.armor}% less creature damage when worn. Equip in Pack.`, card);
      if (item.storage) paragraph(`Holds up to ${item.storage.toLocaleString()} items.`, card);
      if (item.breach) paragraph(`Pierces the guardian’s shell in ${W.realms.names[item.breach]}.`, card);
      if (r.out === 'soundingMallet') paragraph('Face an Hourglass geode or a Fulgurite spool with the mallet selected. Press E to sound it and E again during the returning note.', card);
      if (item.tool) paragraph('Mines up to tier ' + item.tool + ' rock.', card);
      if (item.weapon) paragraph(`${item.weapon} damage · ${item.range || 3.2} m reach · ${item.swing || .55} s per strike`, card);
      paragraph(
        `${r.category} · makes ${r.count * batch}${r.station ? ' · ' + D.items[r.station].name : ' · hand craft'}`,
        card
      );
      const cost = el('div', undefined, 'cost');
      for (const [id, n] of Object.entries(r.cost)) {
        const have = game.state.inventory[id] || 0;
        cost.append(
          el(
            'span',
            `${D.items[id].name} ${have}/${n * batch}`,
            'chip' + (have < n * batch ? ' missing' : '')
          )
        );
      }
      card.append(cost);
      if (r.discovery) paragraph(`Discover ${D.destinations.find(i => i.id === r.discovery).name}`, card);
      const status = game.recipeStatus(r, batch),
        b = button(status.ok ? 'Craft' : status.reason, () => {
          act({ op: 'craft', item: r.id, count: batch }, () => audio.effect('craft'));
        });
      b.disabled = !started || !status.ok;
      b.dataset.recipe = r.id;
      const active = trackedRecipe?.recipe === r && trackedRecipe.batches === batch;
      const track = button(active ? 'Stop tracking' : 'Track materials', () => {
        trackedRecipe = active ? null : { recipe: r, batches: batch };
        fill();
      }, 'track-recipe');
      track.setAttribute('aria-pressed', String(active));
      card.append(b, track);
      grid.append(card);
    }
  };
  refreshCraft = fill;
  search.addEventListener('input', () => {
    query = search.value.slice(0, 60);
    fill();
  });
  select.onchange = () => {
    category = select.value;
    fill();
  };
  quantity.onchange = () => {
    batch = Number(quantity.value);
    fill();
  };
  fill();
}
let baseMap,
  lastChart = 0;
function chartPage() {
  const split = el('div', undefined, 'split'),
    wrap = el('div', undefined, 'map-wrap'),
    notes = el('div', undefined, 'notes'),
    canvas = el('canvas');
  canvas.width = 640;
  canvas.height = 640;
  canvas.setAttribute(
    'aria-label',
    realmName() + ' chart. North is up. The white arrow marks your position and diamonds mark crossings.'
  );
  wrap.append(canvas);
  split.append(wrap, notes);
  content.append(split);
  const ctx = canvas.getContext('2d');
  if (!baseMap || baseMap.world !== game.world || baseMap.revision !== game.world.revision) {
    const c = document.createElement('canvas'),
      raster = window.EWChart.raster(game.world);
    c.width = raster.width;
    c.height = raster.height;
    c.getContext('2d').putImageData(new ImageData(raster.data, raster.width, raster.height), 0, 0);
    baseMap = { world: game.world, revision: game.world.revision, canvas: c };
  }
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(baseMap.canvas, 0, 0, 640, 640);
  const limits = game.world.limits;
  const map = v => ((v + limits.extent) / (limits.extent * 2)) * 640;
  ctx.strokeStyle = '#d9b77b';
  ctx.setLineDash([3, 6]);
  if (game.state.realm === 'hollow') window.EWChart.drawSeams(ctx, game.state, map, map, 6);
  for (const r of game.state.realm === 'hollow' ? [] : [limits.warning, limits.border]) {
    ctx.beginPath();
    ctx.arc(320, 320, (r / (limits.extent * 2)) * 640, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.font = '12px system-ui';
  ctx.textAlign = 'center';
  for (const i of game.world.regions) {
    ctx.fillStyle = '#fff4dc';
    // Give the close-set original islands labels on opposite sides of the channel.
    ctx.textAlign = ['forest', 'tropic'].includes(i.id)
      ? 'right'
      : ['dunes', 'frost'].includes(i.id)
        ? 'left'
        : 'center';
    const besideWard = i.species?.guardian && W.realms.wardRoutes[game.state.realm];
    const baseline = map(i.z) + (besideWard ? 8 : i.id === 'iris' ? -24 : 33);
    if (W.realms.wardRoutes[game.state.realm]) {
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#182536';
      ctx.strokeText(i.name, map(i.x), baseline);
      ctx.lineWidth = 1;
    }
    ctx.fillText(i.name, map(i.x), baseline);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffc247';
    if (!onExpedition()) {
      const tablet = W.realms.sunwake.tablet(i);
      ctx.fillText('✦', map(tablet.x), map(tablet.z));
    }
  }
  for (const site of game.world.sky.sites) {
    ctx.fillStyle = '#f4e8d4';
    ctx.fillText(site.name, map(site.x), map(site.z) - 17);
  }
  const shoal = game.world.eventIsland;
  if (shoal) {
    ctx.fillStyle = '#82f5e2';
    ctx.fillText(shoal.name, map(shoal.x), map(shoal.z) - 13);
  }
  for (const cave of game.world.networks) {
    ctx.fillStyle = '#ffc247';
    ctx.strokeStyle = '#322b2a';
    ctx.lineWidth = 3;
    ctx.strokeText('▲', map(cave.entrance[0]), map(cave.entrance[2]));
    ctx.fillText('▲', map(cave.entrance[0]), map(cave.entrance[2]));
    ctx.lineWidth = 1;
  }
  for (const gate of game.world.gates) {
    ctx.fillStyle = sealed(gate) ? '#dec3a3' : '#b1ffff';
    ctx.font = gate.id === W.realms.sunwake.gate.id ? 'bold 11px system-ui' : 'bold 19px system-ui';
    const symbol = gate.route ? String(gate.route) : sealed(gate) ? '◆' : '◇';
    if (W.realms.wardRoutes[game.state.realm]) {
      ctx.strokeStyle = '#182536';
      ctx.lineWidth = 3;
      ctx.strokeText(symbol, map(gate.x), map(gate.z));
      ctx.lineWidth = 1;
    }
    ctx.fillText(symbol, map(gate.x), map(gate.z));
  }
  if (W.realms.understory[game.state.realm]) {
    const forest = game.state.realm === 'cap';
    ctx.save();
    ctx.font = 'bold 20px system-ui';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 2;
    for (const { id, x, z } of game.world.survey.guides) {
      const found = game.state.quest.finds.includes(id);
      ctx.strokeStyle = found ? '#7effcf' : '#ffda75';
      ctx.fillStyle = '#182536';
      ctx.beginPath();
      ctx.arc(map(x), map(z), 12, 0, 2 * Math.PI);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = ctx.strokeStyle;
      ctx.fillText(found ? '✓' : forest ? '↑' : '↓', map(x), map(z));
    }
    ctx.restore();
    paragraph((forest ? '↑ Spore lifts · Hold Space to rise or C to descend.' :
      '↓ Paired lamps · Take the stairs into the fossil galleries.') + ' A check marks a treasure you’ve collected.', notes);
  }
  const p = game.state.player;
  ctx.save();
  const ward = W.realms.wardRoutes[game.state.realm]?.arena;
  if (ward) {
    const [x, , z] = game.world.wardLock;
    ctx.strokeStyle = game.wardOpen() ? '#115548' : '#892b32';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(map(ward.x), map(ward.z), map(ward.radius) - map(0), 0, 2 * Math.PI);
    ctx.stroke();
    ctx.fillStyle = '#ffe17f';
    ctx.fillRect(map(x) - 4, map(z) - 4, 8, 8);
    ctx.strokeRect(map(x) - 4, map(z) - 4, 8, 8);
    paragraph((game.wardOpen() ? '✓ Open ward' : '■ Ward lock') + ' · ' + x + ', ' + z + '. See Expedition for the three coffer clues.', notes);
  }
  if (game.world.trials?.length) {
    ctx.fillStyle = '#ffcf65';
    ctx.strokeStyle = '#181f27';
    ctx.font = 'bold 17px system-ui';
    for (const [i, site] of game.world.trials.entries()) {
      const label = game.state.quest.tuning[game.state.realm] > i ? '✓' : String(i + 1);
      ctx.strokeText(label, map(site.x), map(site.z));
      ctx.fillText(label, map(site.x), map(site.z));
    }
    ctx.strokeText('✦', map(0), map(0));
    ctx.fillText('✦', map(0), map(0));
    paragraph('✦ Treasury of Rain · 0, 0. Gold numbers mark the tuning order.', notes);
    for (const [i, site] of game.world.trials.entries()) paragraph((i + 1) + ' · ' + site.name + ' · ' + site.x + ', ' + site.z, notes);
  }
  if (W.realms.afterglow[game.state.realm]) {
    ctx.fillStyle = '#ffcf65';
    ctx.font = 'bold 19px system-ui';
    ctx.fillText('✦', map(0), map(0));
    paragraph('✦ Gallery of Echoes · 0, 0. Inspect seven legends here. See Expedition for offerings.', notes);
  }
  ctx.translate(map(p.x), map(p.z));
  ctx.rotate(-p.yaw);
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.moveTo(0, -9);
  ctx.lineTo(5, 6);
  ctx.lineTo(-5, 6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#ff6a1f';
  if (!onExpedition()) ctx.fillText('⌂', map(game.state.camp.x), map(game.state.camp.z));
  for (const b of bases) {
    ctx.strokeStyle = b.color;
    ctx.beginPath();
    ctx.arc(map(b.x), map(b.z), (64 * 320) / limits.extent, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = b.color;
    ctx.fillText('⚑', map(b.x), map(b.z));
  }
  for (const peer of peers) {
    ctx.fillStyle = peer.color;
    ctx.beginPath();
    ctx.arc(map(peer.x), map(peer.z), 4, 0, Math.PI * 2);
    ctx.fill();
  }
  const picking = tab === 'Portal crossings';
  const exits = portalMarkers(ctx, map, picking ? game.lastPortal : null);
  if (picking) {
    portalChart(canvas, notes, exits);
    return;
  }
  const realm = game.state.realm, point = waypoints.get(realm);
  function markPoint({ x, z }) {
    waypoints.set(realm, { x, z });
    miniSignature = '';
    renderPanel();
  }
  canvas.classList.add('waypoint-chart');
  canvas.onclick = event => {
    const rect = canvas.getBoundingClientRect();
    const coord = v => Math.round((2 * v - 1) * limits.extent);
    const x = coord((event.clientX - rect.left) / rect.width);
    const z = coord((event.clientY - rect.top) / rect.height);
    if (Math.hypot(x, z) >= limits.border) return notice('Choose a point inside the storm line.');
    markPoint({ x, z });
  };
  const controls = el('div', undefined, 'waypoint');
  if (point) {
    drawWaypoint(ctx, map(point.x), map(point.z));
    controls.append(el('strong', 'Waypoint · ' + point.x + ', ' + point.z), button('Clear waypoint', () => {
      waypoints.delete(realm);
      miniSignature = '';
      renderPanel();
    }));
  } else controls.append(el('small', 'Select a point on the chart to set a waypoint for this voyage.'));
  wrap.append(controls);
  controls.append(button(touchMode ? 'Light a rally flare here' : 'Light a rally flare here · G', () => act({ op: 'signal' })));
  for (const f of game.state.signals || []) {
    ctx.font = 'bold 25px system-ui';
    ctx.strokeStyle = '#171a20';
    ctx.lineWidth = 3;
    ctx.fillStyle = f.color;
    ctx.strokeText('✹', map(f.x), map(f.z));
    ctx.fillText('✹', map(f.x), map(f.z));
    paragraph('✹ ' + f.name + ' · ' + f.x + ', ' + f.z + ' · elevation ' + f.y, notes);
  }
  if (exits.length)
    paragraph('Turquoise rings mark the crew’s shared portals. Step onto a pad to choose an exit.', notes);
  if (shoal)
    paragraph(`${shoal.name} · ${shoal.x}, ${shoal.z} · Protected event island. Take any Tideglass portal or sail north between Mossbell Reach and Saffron Atoll.`, notes);
  notes.append(el('h3', realmName()));
  for (const gate of game.world.gates) {
    paragraph((gate.guarded && !game.state.expedition.guardianDefeated ? '◆ Guardian’s precinct · ' : sealed(gate) ? '◆ Dormant arch · ' : '◇ Crossing · ') + gate.name + ' · ' + gate.x + ', ' + gate.z, notes);
  }
  if (realm === 'home') {
    const { stairs, shell } = W.realms.sunwake;
    paragraph(`South stairs · ${stairs.x}, ${stairs.z} · The gate is ${game.state.underworldOpen ? 'open to all' : 'locked'}. The Listening Shell stands on the northeast rim at ${shell.x}, ${shell.z}.`, notes);
    notes.append(button('Mark the Underworld stairs', () => markPoint(stairs)));
  }
  for (const site of W.realms.surveys[game.state.realm] || []) {
    paragraph('▲ ' + site.name + ' · ' + site.x + ', ' + site.z, notes);
  }
  paragraph(
    realm === 'hollow' ? 'Teal marks the main passages at elevation 21. Dark rock surrounds them. The local map follows your elevation. Gold dots mark fresh geodes and grey dots mark spent ones. The orange square by the entrance is the assay counter.' :
    'The chart and local map reflect mining and building. North is up (−Z). The white arrow marks you. Dots mark other sailors. Dashed rings mark warning waters and the fatal boundary.' +
      (onExpedition() ? (game.world.networks.length ? ' ▲ Cave entrances.' : '') : ' Colored circles mark home claims. ✦ Tidekeeper landmarks.'),
    notes
  );
  for (const i of [...game.world.regions, ...game.world.sky.sites]) {
    notes.append(el('strong', `${game.state.discoveries.includes(i.id) ? '✓' : '○'} ${i.name}`));
    paragraph(
      `${i.biome} · ${i.x}, ${i.z} · ${Math.round(Math.hypot(i.x - p.x, i.z - p.z))} m from you`,
      notes
    );
  }
  paragraph(
    W.realms.immutable(realm) ? 'No mining or building here. Follow the fixed arches.' : onExpedition() ? 'Use the arrival keystone to retrace your crossing. ' + D.blocks[game.portalBlock].name + ' pads connect stops within this chart. Beyond the outer ring the expedition ends.' : 'Allow 10–25 seconds for a short crossing. The Spectrum quarries are farther out. Measure a route on the chart and allow about seven seconds per 100 m by raft. Caves descend along walkable ramps into three branches. Follow the amber entrance mark.',
    notes
  );
}
function drawWaypoint(ctx, x, z) {
  ctx.save();
  ctx.translate(x, z);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = '#ffbd50';
  ctx.strokeStyle = '#171a20';
  ctx.lineWidth = 2;
  ctx.fillRect(-5, -5, 10, 10);
  ctx.strokeRect(-5, -5, 10, 10);
  ctx.restore();
}
function portalMarkers(ctx, map, origin) {
  const exits = [];
  for (const id of game.portalStops()) {
    const [x, y, z] = W.decodeKey(id),
      mx = map(x + 0.5),
      mz = map(z + 0.5);
    ctx.beginPath();
    ctx.arc(mx, mz, 7, 0, Math.PI * 2);
    ctx.fillStyle = id === origin ? '#ffc247' : '#82f5e2';
    ctx.fill();
    ctx.strokeStyle = '#172b39';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(mx, mz, 3, 0, Math.PI * 2);
    ctx.fillStyle = '#173a49';
    ctx.fill();
    if (id !== origin) exits.push({ id, x, y, z, mx, mz });
  }
  if (origin) {
    const [x, , z] = W.decodeKey(origin);
    ctx.beginPath();
    ctx.arc(map(x + 0.5), map(z + 0.5), 10, 0, Math.PI * 2);
    ctx.strokeStyle = '#ffc247';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  return exits;
}
function portalChart(canvas, notes, exits) {
  exits.sort((a, b) => a.x - b.x || a.z - b.z || a.y - b.y);
  canvas.setAttribute(
    'aria-label',
    'Portal destinations on the world chart. Each exit also appears in the destination list.'
  );
  notes.append(el('h3', 'Choose an exit'));
  paragraph(
    exits.length
      ? 'Select a turquoise marker or choose its coordinates below. Gold marks your entrance.'
      : 'This is the crew’s only pad in this realm. Craft a matching pad and place it at your destination.',
    notes
  );
  const list = el('div', undefined, 'portal-exits');
  notes.append(list);
  function travel(exit) {
    act({ op: 'travel', exit: exit.id }, () => {
      portalLatch = exit.id;
      closePanel();
      audio.effect('use');
    });
  }
  function choices(matches, page = 0) {
    list.replaceChildren();
    for (const e of matches.slice(page * 12, page * 12 + 12)) {
      const name = game.world.islandAt(e.x, e.y, e.z)?.name || 'Open sea';
      list.append(button(name + ' · ' + [e.x, e.y, e.z].join(', '), () => travel(e)));
    }
    if (page > 0) list.append(button('Previous exits', () => choices(matches, page - 1)));
    if ((page + 1) * 12 < matches.length) list.append(button('More exits', () => choices(matches, page + 1)));
    if (matches !== exits) list.append(button('Show all exits', () => choices(exits)));
  }
  choices(exits);
  canvas.classList.add('portal-chart');
  canvas.onclick = event => {
    const rect = canvas.getBoundingClientRect();
    const mx = ((event.clientX - rect.left) * canvas.width) / rect.width;
    const mz = ((event.clientY - rect.top) * canvas.height) / rect.height;
    const hits = exits.filter(e => Math.hypot(mx - e.mx, mz - e.mz) <= 14);
    if (hits.length === 1) travel(hits[0]);
    else if (hits.length > 1) {
      choices(hits);
      notice('These portals share a marker. Choose an exit by its coordinates.');
      list.querySelector('button')?.focus();
    }
  };
}
function campPage() {
  const l = game.luxury(), stats = game.campStats();
  content.append(el('div', `Level ${stats.level} · ${l.points} comfort`, 'metric'), el('h3', l.rank));
  paragraph(`${stats.maxHealth} maximum health · +${stats.strength}% attack strength · ${stats.resistance}% damage resistance`);
  paragraph(stats.level < G.levelCap(game.state.quest)
    ? `Next level at ${stats.level * G.comfortStep} camp comfort. Each level adds 3 maximum health, 3% strength and 2% resistance.`
    : stats.level === G.maxCampLevel ? 'Your camp grants the highest comfort level.' :
      stats.level < 16 ? 'Open both the Hanging Orchard and the Pulse Reef to unlock levels 12–16.' :
      stats.level === 28 ? 'Open the Lanternwild and the Porcelain Expanse for levels 29–34. Mica arrives at 660 comfort.' :
      stats.level === 22 ? 'Open both the Brass Aerie and the Inksea Labyrinth to unlock levels 23–28.' :
      'Each Solstice crossing you open adds three more levels, up to 22. Each step takes another 20 comfort.');
  if (!game.state.base) paragraph('Plant your harbor pennant to start earning comfort from your furnishings.');
  if (onExpedition()) paragraph('Your home camp in the archipelago grants these bonuses on every chart.');
  activities.camp(game.state);
  paragraph('Moving your pennant or removing furnishings immediately changes your level. Health above the new maximum is lost. Rebuild and rest to regain it.');
  paragraph(
    `${l.varieties} distinct furnishings · ${l.categories} comfort categories · ${l.architecture} architecture points · ${l.house} house bonus`
  );
  paragraph(
    'Build within 24 blocks of the pennant and 14 levels of the camp landing. Each furnishing design scores once. Mix categories and spread furnishings into several areas. General architecture adds up to 18 points.'
  );
  content.append(el('h3', l.house ? '✓ A sheltered home' : `Build a home for +${G.houseBonus} comfort`));
  paragraph('At a workbench, choose Houses. Lay a 5 × 5 floor and build two rows of walls around the edges. Fit the upper arch over the lower posts and turn each corner with R until the walls join. Cover the whole 3 × 3 interior with a roof. One house bonus per camp.');
  paragraph(`A Comet hearth adds ${D.items.cometHearth.quality} comfort. Track the roaming Comet fox in the two lands beyond Highwater.`);
  const grid = el('div', undefined, 'grid');
  for (const [rank, threshold] of [
    ['Welcoming homestead', 30],
    ['Coastal retreat', 60],
    ['Island estate', 95],
    ['Tidekeeper sanctuary', 135]
  ]) {
    const card = el('div', undefined, 'card');
    card.append(el('h3', `${l.points >= threshold ? '✓ ' : ''}${rank}`), el('p', `${threshold} comfort`));
    grid.append(card);
  }
  content.append(grid);
}
function crewPage() {
  const here = bases.find(b => b.number === myNumber);
  content.className = 'notes';
  content.append(el('h3', peers.length + 1 + ' in ' + realmName()));
  paragraph(
    'You sail as ' +
      game.callsign +
      '. Crew callsigns identify players on this chart and above their avatars.'
  );
  for (const p of peers) paragraph(p.name + ' · ' + Math.round(p.x) + ', ' + Math.round(p.z));
  content.append(el('h3', 'Home waters'));
  paragraph(
    onExpedition() ? 'Your pennant stands in the original archipelago at ' + game.state.base + '.' : here
      ? 'Your pennant stands at ' + [here.x, here.y, here.z].map(Math.floor).join(', ') + '.'
      : 'Equip the harbor pennant in your pack and place it on a block to claim a base.'
  );
  paragraph(
    'Visitors can enter, look around and use any portal. Only the owner can mine, place, harvest or use storage and workstations inside a base. Plain storage outside bases is shared. The first completed withdrawal gets the items.'
  );
  for (const b of bases) paragraph(b.name + ' · 64 m radius · ' + Math.floor(b.x) + ', ' + Math.floor(b.z));
  content.append(el('h3', 'Server checkpoint'));
  paragraph(
    checkpoint
      ? 'Last confirmed write at ' + new Date(checkpoint).toLocaleTimeString() + '.'
      : 'The first checkpoint will be written during play or when you leave.'
  );
  paragraph(
    'The harbor saves every 30 seconds of active play and on departure. Returning to the game restores your location. Joining from another tab or device takes control there.'
  );
  content.append(
    button('Leave the voyage', () =>
      leaveScreen('Back ashore', 'Your character has left the shared world. Reopen the harbor to sail again.')
    )
  );
}
function helpPage() {
  content.className = 'notes';
  const split = el('div', undefined, 'split'),
    a = el('div'),
    b = el('div');
  split.append(a, b);
  content.append(split);
  a.append(el('h3', 'Hands, feet, and a horizon'));
  const controls = touchMode ? [
    ['Move', 'Drag the stick to walk, swim or sail. Push to the rim to sprint or skate.'],
    ['Look', 'Drag the world to steer. Aim the center crosshair at your target. Adjust Look sensitivity below.'],
    ['Jump / Dive', 'Tap Jump to leap. Hold to rise, swim up or glide with a sail mantle. Hold Dive to descend.'],
    ['Mine', 'Hold to gather a block or attack a creature. Drag while holding to follow a moving target.'],
    ['Use', 'Interact with the target, board or leave a boat, or cast a fishing rod.'],
    ['Hotbar', 'Tap a slot to select it. In Pack, choose a slot and tap an item to assign it.'],
    ['Place / Rotate', 'Place builds, eats the selected food or launches a raft. Rotate turns a furnishing.'],
    ['Eat', 'Eat the selected food or a sunberry. On Easy, tap Eat in the rescue prompt to recover.'],
    ['Field notes', 'Swipe the tabs for more pages. Track materials in Craft. Set a waypoint or light a flare in Chart.'],
    ['Statues', 'Pin a plan, aim at your first block and tap Trace. Use − and + to change rows.']
  ] : [
    ['WASD', 'Walk / swim / sail. Mouse steers your view and vessel.'],
    ['Space / Shift', 'Jump or swim upward / walk faster. C dives while swimming.'],
    [
      'Hold left click',
      'Mine the target, or bonk a nearby island creature. Picks are required for stone and ores.'
    ],
    ['Right click', 'Place selected block; eat selected food; launch selected raft in water.'],
    ['R', 'Turn the furnishing you are looking at one quarter turn. New furnishings face according to your view when placed.'],
    ['E', 'Use a keystone, coffer, bush, garden, fishing rod, bed, furniture, chest, tablet or vessel.'],
    ['1–8 / mouse wheel', 'Select hotbar slot. Assign any owned item through Pack.'],
    ['Tab / I / B / M / J', 'Field notes / pack / recipes / chart / journal.'],
    ['I', 'Search the Pack by name and category. Clear filters to see everything.'],
    ['B', 'Choose a batch and select Track materials to see missing ingredients while exploring.'],
    ['G', 'Light a rally flare here for one minute. Crew on this chart see your direction and can find all flares on M.'],
    ['J → Statues', 'Build together on any chart. Pin the grid. Aim at your first block and press V to trace the plan. Use [ and ] to change rows.'],
    ['M', 'Click the chart to mark a waypoint. Follow its compass direction and distance as you travel.'],
    ['Esc', 'Release mouse and open field notes. Return to play captures the mouse.'],
    ['F', 'Eat selected food, or a sunberry if you have one.']
  ];
  for (const [key, action] of controls) {
    const p = el('p');
    p.append(el('strong', key + ' · '), document.createTextNode(action));
    a.append(p);
  }
  if (game.state.difficulty === 'easy') {
    b.append(el('h3', 'Easy difficulty'));
    paragraph('Enemy hits cost half as much Life. You have more room and time to dodge guardian attacks. Hits through a shield deal 15% of the damage of an exposed hit. Hunger and cold are for practice. If you reach zero Life, press F within five seconds to eat the food in the rescue prompt.', b);
  }
  b.append(el('h3', 'Life in the archipelago'));
  paragraph(
    'No oxygen timer or tool durability. Honeycomb and each of the four Spectrum Shores host six weak local creatures. Hold left click to shoo them: three hits barehanded, one with a bamboo staff or copper sabre. They rest five minutes after defeat and leave regional materials. They cannot leave their island or kill you. On Normal, hunger and cold can lower health to 25 on the home chart. Rest restores health. Look for darters in the shallows and bonito offshore. Each expedition map has its own fish, and every fourth catch brings a pearl. World time advances while anyone is aboard. Your food and warmth advance only while you are connected.',
    b
  );
  b.append(el('h3', 'Kitchen garden'));
  paragraph(
    'Pick bushes or mine leaves for garden seeds and specialty seeds. Garden seeds grow golden roots or grain by bed position. For beans, peas, beets, mint, peppers, tomatoes, maize or squash, select that seed on your hotbar. Press E at an empty garden bed to plant, E with a watering can to speed growth and E at maturity to harvest. Find dishes by ingredient in Craft → Kitchen.',
    b
  );
  paragraph(
    'Cedar chests hold 4,000 items. The larger vault holds 20,000, with up to 12,000 of one item. Choose a transfer quantity, then click an item under Deposit or Withdraw. Campfire cooks fish; galley prepares full meals. Workstations must be placed within seven blocks. Inventory crafting is atomic: failed recipes consume nothing. There is no crafting grid; the recipe book is the full crafting system.',
    b
  );
  paragraph(
    'Crossing the outer storm line carries you back to your pennant, or to the public landing if you have yet to claim a base. Your pack stays with you.',
    b
  );
  paragraph(
    'At Sunfall, press E on the front desk to choose a boss. Land a hit and win to unlock a route in the Orrery. Practice fights give no rewards.',
    'Creatures, falls and vents can end an expedition. Use the arrival keystone to return. Beyond the Colosseum, defeat the guardian in each portal world to light its seal.',
    b
  );
  paragraph(
    'Open Field notes and choose Crew to leave.',
    b
  );
  const settings = changes => act({ op: 'settings', ...game.state.settings, ...changes });
  const toolbar = el('div', undefined, 'toolbar');
  toolbar.append(
    button(game.state.settings.sound ? 'Mute sound' : 'Enable gentle sound', () => {
      audio.enable(!game.state.settings.sound);
      settings({ sound: !game.state.settings.sound });
    })
  );
  const range = el('input');
  range.type = 'range';
  range.min = '.25';
  range.max = '3';
  range.step = '.05';
  range.value = game.state.settings.sensitivity;
  range.setAttribute('aria-label', 'Look sensitivity');
  range.onchange = () => settings({ sensitivity: Number(range.value) });
  const view = el('select');
  view.setAttribute('aria-label', 'Render distance');
  for (const n of [3, 4, 5]) {
    const option = el(
      'option',
      `${n === 3 ? 'Low' : n === 4 ? 'Balanced' : 'Wide'} view (${(n * 2 + 1) ** 2} chunks)`
    );
    option.value = n;
    view.append(option);
  }
  view.value = game.state.settings.view;
  view.onchange = () => settings({ view: Number(view.value) });
  toolbar.append(el('label', 'Look sensitivity'), range, view);
  content.append(toolbar);
}
function playing() {
  return started && !game.paused && !panel.open && game.state.status === 'alive' &&
    (touchMode || document.pointerLockElement === canvas);
}
function look(dx, dy, scale) {
  const p = game.state.player;
  const sensitivity = scale * game.state.settings.sensitivity;
  const yaw = p.yaw - dx * sensitivity;
  p.yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw));
  p.pitch = W.clamp(p.pitch - dy * sensitivity, -1.49, 1.49);
}
const touch = touchControls({
  canvas, stick: $('moveStick'), jump: $('touchJump'), dive: $('touchDive'), mine: $('touchMine'),
  active: () => touchMode && playing() && !game.state.rescueMs,
  look: (dx, dy) => look(dx, dy, .006),
  send: sendInput
});
document.body.classList.toggle('touch-play', touchMode);
// Follow the actual input on hybrids, including the tap that closes a dialog.
document.addEventListener('pointerdown', event => {
  const direct = event.pointerType === 'touch' || event.pointerType === 'pen';
  if (touchMode === direct || (!direct && event.target !== canvas && !panel.open && started)) return;
  clearInputs();
  touchMode = direct;
  document.body.classList.toggle('touch-play', direct);
  if (direct && document.pointerLockElement === canvas) document.exitPointerLock();
}, true);
addEventListener('resize', () => {
  if (touchMode && started) clearInputs();
});
function playButton(node, action) {
  onPress(node, () => {
    if (touchMode && playing()) action();
  });
}
playButton($('touchPlace'), place);
playButton($('touchUse'), use);
playButton($('touchRotate'), rotate);
playButton($('touchEat'), () => act({ op: 'eat' }));
for (const button of document.querySelectorAll('.rescue button')) {
  button.onclick = () => { if (game.state.rescueMs) act({ op: 'eat' }); };
}
canvas.addEventListener('webglcontextlost', event => {
  event.preventDefault();
  failure(new Error('WebGL context lost'));
});
canvas.addEventListener('click', () => {
  if (!touchMode && !panel.open && document.pointerLockElement !== canvas) resumePlay();
});
canvas.addEventListener('contextmenu', event => event.preventDefault());
canvas.addEventListener('mousedown', event => {
  if (document.pointerLockElement !== canvas || game.paused || game.state.status !== 'alive') return;
  if (event.button === 0) {
    mining = true;
    sendInput();
  }
  if (event.button === 2) place();
});
function place() {
  const action = { op: 'place' };
  if (D.items[game.selected()]?.rotatable) action.facing = ((Math.round(-game.state.player.yaw / (Math.PI / 2)) % 4) + 4) % 4;
  act(action, () => audio.effect('place'));
}
function rotate() {
  act({ op: 'rotate' }, () => audio.effect('place'));
}
addEventListener('mouseup', () => {
  if (!mining) return;
  mining = false;
  sendInput();
});
addEventListener('mousemove', event => {
  if (document.pointerLockElement !== canvas || game.paused) return;
  look(event.movementX, event.movementY, .0022);
});
let lastWheel = 0;
canvas.addEventListener(
  'wheel',
  event => {
    if (document.pointerLockElement === canvas) {
      event.preventDefault();
      if (performance.now() - lastWheel > 120) {
        lastWheel = performance.now();
        act({ op: 'select', slot: (game.state.selected + (event.deltaY > 0 ? 1 : 7)) % 8 });
      }
    }
  },
  {
    passive: false
  }
);
addEventListener('keydown', event => {
  if (!started || event.target.matches('input,select,textarea')) return;
  if (game.state.rescueMs && event.code === 'KeyF') {
    if (!event.repeat) act({ op: 'eat' });
    return;
  }
  if (/^Digit[1-8]$/.test(event.code)) {
    if (!event.repeat) act({ op: 'select', slot: Number(event.code.slice(-1)) - 1 });
    return;
  }
  if (panel.open) {
    if (event.code === 'Tab') return;
    if (['KeyI', 'KeyB', 'KeyM', 'KeyJ'].includes(event.code)) {
      event.preventDefault();
      openPanel(
        {
          KeyI: 'Pack',
          KeyB: 'Craft',
          KeyM: 'Chart',
          KeyJ: 'Journal'
        }[event.code]
      );
    }
    return;
  }
  if (!started || game.state.status !== 'alive') return;
  if (['Tab', 'KeyI', 'KeyB', 'KeyM', 'KeyJ', 'Escape'].includes(event.code)) {
    event.preventDefault();
    openPanel(
      {
        KeyI: 'Pack',
        KeyB: 'Craft',
        KeyM: 'Chart',
        KeyJ: 'Journal'
      }[event.code] || 'Journal'
    );
    return;
  }
  if (event.repeat) return;
  keys[event.code] = true;
  if (['Space', 'KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(event.code)) event.preventDefault();
  if (game.paused) return;
  if (event.code === 'KeyV') activities.project(game);
  if (event.code === 'KeyG') act({ op: 'signal' });
  if (event.code === 'BracketLeft' || event.code === 'BracketRight')
    activities.stepPlan(game, event.code === 'BracketLeft' ? -1 : 1);
  if (event.code === 'Space') jumpQueued = true;
  if (event.code === 'KeyE') use();
  if (event.code === 'KeyR') rotate();
  if (event.code === 'KeyF') act({ op: 'eat' });
  sendInput();
});
function use() {
  const instrument = D.blocks[game.target()?.id]?.key;
  act({ op: 'use' }, result => {
    if (result.resident) {
      residentRole = result.resident;
      openPanel('Camp visit');
    }
    if (result.melody) {
      tune = result.melody;
      openPanel('Echo the tide');
    }
    audio.effect(
      instrument === 'nightjarChimes'
        ? 'nightjar'
        : ['gramophone', 'reedOrgan', 'gloamOrgan'].includes(instrument)
          ? 'music'
          : 'use'
    );
    if (result.chest) openPanel('Pack');
    if (result.register) {
      register = result.register;
      if (tab !== 'Challengers' || !panel.open) practice = false;
      openPanel('Challengers');
    }
    if (result.compass) openPanel('Wayfinder');
    if (result.legend) {
      viewingLegend = result.legend;
      openPanel(W.realms.afterglow[game.state.realm] ? 'Gallery of Echoes' : 'Treasury of Rain');
    }
  });
}
addEventListener('keyup', event => {
  delete keys[event.code];
  sendInput();
});
document.addEventListener('pointerlockchange', () => {
  // A shortcut can finish and open the journal while mouse capture is still pending.
  if ((panel.open || touchMode) && document.pointerLockElement === canvas) document.exitPointerLock();
  if (touchMode) return;
  if (document.pointerLockElement !== canvas) {
    clearInputs();
    if (started && !panel.open && $('fatal').hidden && game.state.status === 'alive') openPanel('Journal');
  }
});
addEventListener('blur', () => {
  clearInputs();
  if (started && game.state.status === 'alive') openPanel('Journal');
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    clearInputs();
    if (started && game.state.status === 'alive') {
      openPanel('Journal');
    }
  }
});
addEventListener('pagehide', () => socket?.disconnect());
let miniChart, miniSignature = '', courtActive = false,
  miniNext = 0;
function hud(now) {
  const s = game.state,
    p = s.player,
    island = game.world.islandAt(p.x, p.y, p.z),
    boat = s.boats.find(b => b.id === p.boat);
  $('location').textContent = boat
    ? 'Under sail · ' + D.items[boat.type].name
    : s.realm === 'home' && p.y >= W.realms.sunwake.gate.y && W.realms.sunwake.approach(Math.floor(p.x), Math.floor(p.z))
      ? W.realms.sunwake.gate.name : island?.name || realmName();
  $('coordinates').textContent =
    `${Math.round(p.x)}, ${Math.round(p.z)} · elevation ${Math.floor(p.y)} · day ${1 + Math.floor(s.time / 1200)}`;
  const stats = game.campStats();
  $('health').textContent = `♥ ${Math.ceil(p.health)}/${stats.maxHealth} HP · Lv ${stats.level}` + (s.difficulty === 'easy' ? ' · Easy' : '');
  for (const message of [$('rescue'), $('panelRescue')]) {
    message.hidden = !s.rescueMs;
    if (!message.hidden) {
      const food = D.items[game.rescueFood()];
      message.querySelector('button').hidden = !food;
      message.querySelector('span').textContent = `0 Life · ${Math.ceil(s.rescueMs / 1000)} s · ` +
        (food ? (touchMode ? food.name : `Press F to eat ${food.name} and recover`) : 'No healing food in your pack');
    }
  }
  $('food').textContent = `◒ Food ${Math.ceil(p.food)}`;
  $('warmth').textContent = `☀ Warmth ${Math.ceil(p.warmth)}`;
  const point = waypoints.get(s.realm), bearing = $('bearing');
  bearing.hidden = !point;
  if (point) {
    const dx = point.x - p.x, dz = point.z - p.z, distance = Math.round(Math.hypot(dx, dz));
    const heading = Math.round(Math.atan2(dx, -dz) * 4 / Math.PI);
    bearing.textContent = distance <= 3 ? '◆ Waypoint reached' :
      '◆ ' + ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][(heading + 8) % 8] + ' · ' + distance + ' m';
  }
  activities.showPlan(game);
  const flare = s.signals?.find(signal => signal.number !== myNumber);
  const rally = $('rally');
  rally.hidden = !flare;
  if (flare) {
    const dx = flare.x + .5 - p.x, dz = flare.z + .5 - p.z;
    const arrow = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'][Math.round((Math.atan2(dx, -dz) + p.yaw) * 4 / Math.PI) & 7];
    const distance = Math.round(Math.hypot(dx, dz));
    rally.textContent = '✹ ' + flare.name + ' · ' + (distance <= 3 ? 'Here' : arrow + ' ' + distance + ' m') +
      ' · elevation ' + flare.y + ' · ' + flare.seconds + 's';
  }
  const checklist = $('checklist');
  checklist.hidden = !trackedRecipe;
  if (trackedRecipe) {
    const { recipe, batches } = trackedRecipe;
    const missing = [];
    for (const [id, n] of Object.entries(recipe.cost)) {
      const need = n * batches - (s.inventory[id] || 0);
      if (need > 0) missing.push(need + ' × ' + D.items[id].name);
    }
    checklist.textContent = D.items[recipe.out].name + ' × ' + recipe.count * batches + ' · ' +
      (missing.length ? 'Need ' + missing.join(', ') : '✓ Materials ready' + (recipe.station ? ' · ' + D.items[recipe.station].name : ''));
  }
  const guardian = game.encounters.actors.find(a => a.species.guardian);
  const sanctuary = game.isSanctuary(p.x, p.z);
  const encounter = $('encounter');
  const fox = game.encounters.actors.find(a => a.species.roamer && a.alive && Math.hypot(a.x - p.x, a.z - p.z) < 30);
  encounter.hidden = !guardian && !sanctuary && !fox;
  let counterCue = '';
  if (!encounter.hidden) {
    const details = [];
    if (fox) details.push(fox.species.name + ' · ' + s.expedition.creatures[fox.id].health + ' HP' + (fox.winding ? ' · Dodge!' : ''));
    if (sanctuary) details.push('Sanctuary · concealed from creatures');
    if (guardian) {
      details.push(`${guardian.species.name} · ${s.expedition.creatures[guardian.id]?.health ?? guardian.species.health}/${guardian.species.health} HP`);
      const tactic = !sanctuary && window.EWActors.tacticalHint(guardian, p, s.time);
      if (guardian.species.final) {
        const records = s.expedition.creatures, guard = records['sunEater:0'];
        const stage = window.EWActors.finalStage(records[guardian.id].health, guardian.species.health);
        details.push('Stage ' + stage + '/3', guard?.health ? 'Shielded · Sun Eater ' + guard.health + ' HP' :
          'Exposed · ' + Math.max(0, Math.ceil((guard?.respawn || 0) - s.time)) + ' s');
        if (!sanctuary && guardian.mark) details.push(window.EWActors.castWarning(guardian.cast) +
          ' · ' + Math.max(0, guardian.cast.impactAt - s.time).toFixed(1) + ' s');
      } else if (!game.canFightGuardian(guardian)) details.push(W.realms.courts[s.realm] ? s.realm === 'arena' ? 'Enter the gold rim to fight' : 'Enter the court to fight' : W.realms.highwater[s.realm] ? 'Tune all three buds to fight' : 'Enter the ward to fight');
      else if (tactic) {
        const countdown = W.realms.courts[s.realm] && guardian.mark
          ? ' · ' + Math.max(0, guardian.cast.impactAt - s.time).toFixed(1) + ' s' : '';
        details.push(tactic + countdown);
        if (guardian.mark && guardian.cast.beat !== undefined && p.health > 0)
          counterCue = window.EWActors.castWarning(guardian.cast);
      }
      else if (guardian.mark && window.EWActors.insideCast(guardian, p) && !sanctuary)
        details.push(s.time < guardian.cast.lockAt ? 'Tracking your path…' : window.EWActors.castWarning(guardian.cast));
      else if (guardian.exposed) details.push('Exposed · double damage');
    }
    encounter.textContent = details.join(' · ');
  }
  const objective = onExpedition() ? null : objectives().find(o => !o[0]);
  const surveys = W.realms.surveys[s.realm];
  $('objectiveText').textContent = surveys
    ? surveys.filter(site => s.quest.finds.includes(site.record)).length + '/4 cave surveys · ' +
      Object.values(s.expedition.fieldworks).filter(stage => stage === 2).length + '/2 landmarks restored. Clues in Expedition.'
    : onExpedition()
    ? realmName() + ' · ' + W.realms.caches[s.realm].filter(c => s.quest.finds.includes(c.id)).length + ' / ' + W.realms.caches[s.realm].length + ' caches. Clues in Expedition.'
    : objective ? objective[1] + (touchMode ? '' : '. ' + objective[2]) : 'Consult Expedition to follow the keystone trail.';
  if (s.realm === 'arena') {
    const bout = s.expedition.bout;
    $('objectiveText').textContent = !bout ? 'Register · 0, 36   /   Orrery · 0, −39' :
      W.realms.roster.find(entry => entry.id === bout.id)?.practice ? 'Practice · No rewards' :
      s.quest.circuit.arenaHit ? 'Hit recorded · Defeat ' + W.realms.opponent(bout.id).species.name :
      game.world.arenaAt(p.x, p.z) ? 'Break the shield and deal damage' : 'Enter the sand · 0, 0';
  }
  if (s.quest.circuit.hunts.includes(s.realm))
    $('objectiveText').textContent = 'Hit recorded · Defeat ' + game.world.regions.at(-1).species.name;
  if (s.realm === 'ruin') {
    const progress = s.quest.circuit;
    const next = guardian?.exposed ? 'Attack the Devourer' : 'Hunt the turquoise Sun Eater';
    $('objectiveText').textContent = progress.vault && (sanctuary || !guardian) ? 'Dawn Vault · −5, 36' :
      guardian ? (progress.finalHit ? 'Hit recorded · ' : '') + next : 'Devourer returns in five minutes';
  }
  if (s.realm === 'hollow') $('objectiveText').textContent = 'Gold dots · Hold Mine with a pickaxe   /   Assay counter · 3, 145';
  if (s.realm === 'hub') {
    const { wins, clears } = s.quest.circuit;
    const gate = game.world.gates.find(g => g.route && wins.includes(g.id) && !clears.includes(g.id));
    $('objectiveText').textContent = clears.length + '/10 lights · ' +
      (gate ? gate.name + ' · ' + gate.x + ', ' + gate.z :
        clears.length === W.realms.areas.length ? 'Devourer · 0, 0' : 'Challenge a boss at Sunfall');
  }
  if (W.realms.highwater[s.realm]) {
    const count = s.quest.tuning[s.realm], bud = game.world.trials[count];
    const next = bud ? 'Next · ' + bud.name + ' (' + bud.x + ', ' + bud.z + ')' :
      s.expedition.guardianDefeated ? 'Treasury of Rain · 0, 0' : 'Guardian awake · head north';
    const pollen = s.pollenUntil > s.time ? 'Pollen · ' + Math.ceil(s.pollenUntil - s.time) + ' s' : 'Jump from pink petals';
    const pulse = 'Pulse in ' + (12 - s.time % 12).toFixed(1) + ' s';
    $('objectiveText').textContent = next + ' · ' + (s.realm === 'deep' ? pulse : pollen);
  }
  const radius = Math.hypot(p.x, p.z);
  const limits = game.world.limits;
  const hazard = onExpedition() && game.world.hazardAt(p.x, p.y, p.z);
  $('boundary').hidden = radius < limits.warning && !hazard;
  $('boundary').textContent = radius >= limits.warning
    ? (onExpedition() ? 'ASH FRONT' : 'OUTER WATERS') + (radius >= limits.danger ? ' · DANGER' : ' · Warning') +
      ' · Turn inland. Crossing the boundary in ' + Math.max(0, Math.ceil(limits.border - radius)) + ' m sends you home.'
    : hazard ? hazard.name + ' · Hot ground. Move to safety.' : '';
  if (s.realm === 'deep' && s.time % 12 >= 9 && !sanctuary && radius < limits.warning &&
      !boat && game.world.get(p.x, p.y - .2, p.z) !== D.ids.veilCap) {
    $('boundary').hidden = false;
    $('boundary').textContent = 'REEF PULSE · Jump just before zero · ' + (12 - s.time % 12).toFixed(1) + ' s';
  }
  const target = game.target(),
    actor = game.encounters.target();
  let label = actor
    ? `${actor.species.name} · ${s.expedition.creatures[actor.id]?.health ?? '–'}/${actor.species.health || 3} · ${sanctuary ? 'leave sanctuary to attack' : 'hold left click'}`
    : target
      ? D.blocks[target.id].name +
        (D.blocks[target.id].category ||
        ['berryBush', 'relic', 'skyCoffer', 'tideCoffer', 'reachGate', 'dormantGate', 'wayCoffer', 'wardLock'].includes(D.blocks[target.id].key)
          ? ' · E to use'
          : '') +
        (D.blocks[target.id].rotatable && s.placed[W.key(target.x, target.y, target.z)] ? ' · R to rotate' : '') +
        (target && D.blocks[target.id].tier > 0 && D.blocks[target.id].tier < 99 ? ' · ' + G.pickNames[D.blocks[target.id].tier] + ' or better' : '')
      : game.fishing
        ? `Fishing · ${Math.ceil(game.fishing)}s`
        : '';
  if (actor?.species.final && !actor.exposed) label = 'Devourer shielded · Hunt the Sun Eater';
  if (s.realm === 'home' && W.realms.sunwake.doorAt(target)) label = s.underworldOpen ? 'Underworld Gate · E to cross' :
    s.inventory.underworldKey ? 'Underworld Gate · E to unlock for all' : 'Underworld Gate · Locked · E to inspect';
  if (target?.id === D.ids.assayDesk) label = 'Assay counter · E for yesterday’s prizes';
  if (target?.id === D.ids.hollowSeam && !actor) {
    const wait = s.expedition.seams[W.key(target.x, target.y, target.z)] - s.time;
    label = wait > 0 ? 'Geode reforms in ' + Math.ceil(wait) + ' s' : 'Prismatic geode · Hold Mine with a pickaxe';
  }
  if (target?.id === D.ids.victoryDesk || W.realms.heraldAt(game, target)) label = 'Front desk · E to select a boss';
  if (target && (W.realms.circuit.includes(s.realm) || D.descent.maps.includes(s.realm)) && [D.ids.reachGate, D.ids.dormantGate].includes(target.id)) {
    const gate = game.world.gates.find(g => g.x === target.x && g.z === target.z);
    if (gate) label = gate.name + (sealed(gate) ? ' · Sealed · ' + gate.hint : ' · E to cross');
  }
  if (target?.id === D.ids.dewWell)
    label = D.items[s.realm + 'Dew'].name + (s.quest.daily[s.realm] >= s.utcDay ? ' · refills at midnight UTC' : ' · E to gather');
  if (target?.id === D.ids.reliquary) label = (W.realms.afterglow[s.realm] ? 'Gallery of Echoes' : 'Treasury of Rain') + ' · E to inspect legend';
  if (target?.id === D.ids.springPetal) label = 'Spring petal · Space to launch';
  if (s.realm === 'cap' && game.world.survey.liftAt(p))
    label = 'Spore lift · Hold Space to rise · Walk off at the top · C to descend';
  if (s.realm === 'bone' && p.y < 17 && game.world.get(p.x, p.y - .2, p.z) === D.ids.boneTile && !target)
    label = 'Glazed trail · Hold Shift to skate along the gold strip';
  if (target?.id === D.ids.tuningBud) {
    const i = game.world.trials.findIndex(t => t.x === target.x && t.z === target.z);
    const task = s.realm === 'deep' ? game.tuningWindow() ? 'Press E now' : i === 1 ? 'Wait for the pulse to pass' : 'Wait for the last 3 s'
      : s.pollenUntil > s.time ? 'E to pollinate' : 'Launch from a pink petal first';
    label = game.world.trials[i].name + ' · ' +
      (i < s.quest.tuning[s.realm] ? 'Tuned' : i === s.quest.tuning[s.realm] ? task : 'Tune earlier buds first');
  }
  const site = G.resonanceSites[s.realm];
  if (site && target?.id === D.ids[site.node]) {
    const attempt = game.resonance;
    let hint = 'Select the sounding mallet · E to sound';
    if (attempt?.key === W.key(target.x, target.y, target.z)) {
      if (s.time < attempt.open) hint = 'Returning note in ' + (attempt.open - s.time).toFixed(1) + ' s';
      else if (s.time <= attempt.close) {
        hint = 'Ringing! Press E now';
        if (game.lastChime !== attempt.open) {
          audio.tone(s.realm === 'glass' ? 784 : 523, .45);
          game.lastChime = attempt.open;
        }
      }
    }
    label = D.blocks[target.id].name + ' · ' + hint;
  }
  const host = D.events.hostAt(game, target);
  const person = D.events.figureAt(game, target, game.residents);
  if (person) {
    const role = window.EWHomestead.residents[person.role];
    label = person.role === 'weighmaster' ? window.EWHomestead.weighmaster + ' · E for yesterday’s prizes' :
      role.name + (person.number !== myNumber ? ' · Visiting only' : role.pool ?
        ' · E to collect · ' + s.campLife.stock[person.role].count + ' ready' : ' · E to talk');
  } else if (host) {
    label = host.npc ? host.npc + ' · E to talk' :
      s.eventProgress?.gift ? 'Christmas gift · Already opened' : 'Christmas gift · E to unwrap';
  } else if (target?.id === D.ids.wayCoffer && s.eventProgress) {
    const cache = game.world.wayCaches.find(c => W.key(...c.chest) === W.key(target.x, target.y, target.z));
    const find = cache && D.events.findAt(s, cache.id);
    if (find) label = D.items[find.item].name + ' · E to collect';
  }
  $('targetLabel').textContent = controlHint(label);
  $('mining').hidden = game.mineProgress <= 0;
  $('mining').value = target ? game.mineProgress / D.blocks[target.id].hardness : 0;
  if (noticeSerial !== game.messageSerial) {
    noticeSerial = game.messageSerial;
    noticeTime = now;
    if (game.message.startsWith('Gathered')) audio.effect('mine');
  }
  const line = counterCue || (now - noticeTime > 6500 ? '' : game.message);
  if ($('notice').textContent !== line) $('notice').textContent = line;
  const signature = JSON.stringify([touchMode, s.hotbar, s.inventory, s.selected]);
  if (signature !== hotSignature) {
    hotSignature = signature;
    $('hotbar').replaceChildren();
    s.hotbar.forEach((id, n) => {
      const cell = el(touchMode ? 'button' : 'div', undefined, 'hot' + (n === s.selected ? ' active' : ''));
      if (touchMode) {
        playButton(cell, () => act({ op: 'select', slot: n }));
        cell.setAttribute('aria-label', `Slot ${n + 1} · ${D.items[id].name} × ${s.inventory[id] || 0}`);
        cell.setAttribute('aria-pressed', String(n === s.selected));
      }
      cell.title = D.items[id].name;
      cell.append(el('small', String(n + 1)), icon(id), el('b', String(s.inventory[id] || 0)));
      $('hotbar').append(cell);
    });
  }
  document.body.classList.toggle('underwater', game.world.waterAt(p.x, p.y + 1.62, p.z));
  const orbit = s.realm === 'ruin';
  const court = orbit ? D.descent.court : W.realms.courts[s.realm];
  const showCourt = !!(court && guardian && (orbit || window.EWActors.tactics[guardian.species.form]) && game.canFightGuardian(guardian));
  if (showCourt !== courtActive) {
    courtActive = showCourt;
    $('miniChart').classList.toggle('court', showCourt);
    $('miniCaption').textContent = showCourt ? 'N ↑ · Court · ' + court.radius * 2 + ' m' : 'N ↑ · 128 m · M chart';
    $('miniMap').setAttribute('aria-label', showCourt ? 'Court, incoming strikes and safe areas' : 'Local map');
    miniNext = 0;
    miniSignature = '';
  }
  if (showCourt) {
    const fields = guardian.mark ? window.EWActors.castShapes(guardian.cast) : [];
    window.EWChart.drawCourt($('miniMap').getContext('2d'), court, p, peers, guardian, fields, s.time,
      orbit && { gate: game.world.gates[0], radius: W.realms.sacredRadius, actors: game.encounters.actors });
  } else if (now >= miniNext) {
    const cave = s.realm === 'hollow';
    const level = cave ? Math.floor(p.y) : 21;
    miniNext = now + (cave ? 350 : 750);
    $('miniCaption').textContent = cave ? 'N ↑ · Level ' + level + ' · M chart' : 'N ↑ · 128 m · M chart';
    const signature =
      peers.map(o => Math.floor(o.x) + ',' + Math.floor(o.z)).join('/') +
      `:${s.seed}:${Math.floor(p.x)}:${Math.floor(p.z)}:${game.world.revision}:${p.yaw.toFixed(1)}`;
    if ((cave || miniSignature !== signature) && (!touchMode || $('miniChart').offsetWidth)) {
      miniSignature = signature;
      const raster = miniChart.raster(p.x, p.z, level),
        ctx = $('miniMap').getContext('2d');
      ctx.putImageData(new ImageData(raster.data, 128, 128), 0, 0);
      const mx = x => 64 + x - Math.floor(p.x), mz = z => 64 + z - Math.floor(p.z);
      if (cave) {
        window.EWChart.drawSeams(ctx, s, mx, mz, 3);
        for (const gate of game.world.gates) {
          ctx.fillStyle = gate.future ? '#f67b56' : '#cbfff4';
          ctx.fillRect(mx(gate.x) - 3, mz(gate.z) - 3, 6, 6);
        }
      }
      for (const o of peers) {
        ctx.fillStyle = o.color;
        ctx.fillRect(62 + Math.floor(o.x) - Math.floor(p.x), 62 + Math.floor(o.z) - Math.floor(p.z), 4, 4);
      }
      ctx.save();
      if (point) {
        const dx = point.x - p.x, dz = point.z - p.z;
        const scale = Math.max(1, Math.abs(dx) / 56, Math.abs(dz) / 56);
        drawWaypoint(ctx, 64 + dx / scale, 64 + dz / scale);
      }
      ctx.translate(64, 64);
      ctx.rotate(-p.yaw);
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.moveTo(0, -5);
      ctx.lineTo(3, 4);
      ctx.lineTo(-3, 4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }
  audio.ambient(s.time, s.realm !== 'hollow' && p.y < D.C.sea + 0.5);
}
function sendInput(force = false) {
  if (!started || !socket.connected) return;
  const p = game.state.player;
  const held = touch.state;
  const bits = [
    keys.KeyW || held.forward,
    keys.KeyS || held.back,
    keys.KeyA || held.left,
    keys.KeyD || held.right,
    keys.Space || jumpQueued || held.jump,
    keys.ShiftLeft || keys.ShiftRight || held.sprint,
    keys.KeyC || held.down,
    mining || held.mine
  ];
  const mask = playing() ? bits.reduce((value, down, n) => (down ? value | (1 << n) : value), 0) : 0;
  const signature = [mask, p.yaw, p.pitch].join(',');
  const now = performance.now();
  if (!force && signature === lastInput && now - sentAt < 200) return;
  socket.emit('input', { seq: ++seq, keys: mask, yaw: p.yaw, pitch: p.pitch });
  jumpQueued = false;
  lastInput = signature;
  sentAt = now;
}
function act(action, success) {
  if (!started || !socket.connected) return;
  sendInput();
  socket.timeout(5000).emit('act', action, (err, result) => {
    if (!started) return;
    if (err) return notice('The harbor has not confirmed that action. Check your pack before retrying.');
    if (!result.ok) return notice(result.message || 'That action is unavailable.');
    if (action.op === 'travel' || action.op === 'home') resetMotion = true;
    success?.(result);
  });
}
function installArrival(snapshot) {
  const previousRenderer = renderer;
  const next = new G.Game(snapshot.state);
  myNumber = snapshot.number;
  bases = snapshot.bases;
  peers = [];
  next.callsign = snapshot.name;
  next.residents = snapshot.residents;
  next.canBuild = (x, z) => !next.world.isProtected(x, z) && !bases.some(b =>
    b.number !== myNumber && Math.hypot(Math.floor(x) + .5 - b.x, Math.floor(z) + .5 - b.z) <= window.EWSoundings.baseRadius
  );
  next.paused = panel.open || (!touchMode && document.pointerLockElement !== canvas);
  motion.receive(next.state.player, next.state.time, performance.now(), true);
  previousRenderer?.dispose();
  game = next;
  renderer = new Renderer(canvas, game, audio);
  miniChart = new window.EWChart.LocalChart(game.world);
  $('miniChart').classList.toggle('cave', game.world.realm === 'hollow');
  game.world.onEdit = (x, y, z) => {
    miniChart.invalidate(x, z);
    renderer.invalidateColumn(x, z);
  };
  portalLatch = null;
  baseMap = null;
  hotSignature = miniSignature = uiSignature = '';
  miniNext = lastHud = 0;
  refreshCraft = null;
  delete content.dataset.page;
  noticeSerial = -1;
  resetMotion = false;
  document.body.classList.toggle('in-reach', onExpedition());
  if (panel.open) {
    if (['Challengers', 'Portal crossings', 'Wayfinder', 'Treasury of Rain', 'Gallery of Echoes', 'Camp visit', 'Echo the tide'].includes(tab)) tab = 'Chart';
    renderPanel();
  }
  return renderer.ready;
}
function applyFrame(f) {
  if (!game || ended) return;
  if (f.arrival) {
    try {
      clearInputs();
      installArrival(f.arrival).catch(failure);
    } catch (error) {
      failure(error);
      return;
    }
  }
  const s = game.state;
  motion.receive(f.player, f.time, performance.now(), resetMotion || s.status !== f.status || s.player.boat !== f.player.boat);
  resetMotion = false;
  for (const key of ['health', 'food', 'warmth', 'boat']) s.player[key] = f.player[key];
  if (f.rescueMs && !s.rescueMs) clearInputs();
  Object.assign(s, { time: f.time, status: f.status, rescueMs: f.rescueMs, disaster: f.disaster, buff: f.buff, boats: f.boats });
  game.mineProgress = f.mining;
  game.fishing = f.fishing;
  game.resonance = f.resonance;
  s.pollenUntil = f.pollenUntil;
  const rosterChanged =
    peers.map(p => p.number).join() !== f.peers.map(p => p.number).join() ||
    JSON.stringify(bases) !== JSON.stringify(f.bases);
  peers = f.peers;
  s.signals = f.signals;
  game.peers = peers;
  game.residents = f.residents;
  bases = f.bases;
  game.encounters.actors = f.actors.map(([id, island, x, y, z, winding, cast, exposed]) => ({
    id,
    island,
    x,
    y,
    z,
    alive: true,
    home: { x },
    winding,
    cast,
    mark: cast && !cast.landed ? cast.aim : null,
    exposed,
    species: game.world.realm === 'arena' ? W.realms.opponent(island.slice(5)).species :
      game.world.habitats.find(i => i.id === island)?.species || window.EWActors.mite
  }));
  for (const [x, y, z, id, placed] of f.delta.blocks) {
    game.world.set(x, y, z, id);
    const k = W.key(x, y, z);
    if (placed) s.placed[k] = placed;
    else delete s.placed[k];
  }
  for (const [k, turns] of f.delta.facings) {
    if (turns) s.facings[k] = turns;
    else delete s.facings[k];
    const [x, , z] = W.decodeKey(k);
    game.world.dirty.add(game.world.chunkKey(x, z));
  }
  for (const [k, crop] of f.delta.crops) {
    if (crop) s.crops[k] = crop;
    else delete s.crops[k];
  }
  if (f.self) {
    const { skyFinds, chest, stock, ...personal } = f.self;
    if (personal.statues > s.statues) {
      const statue = D.statues[personal.statues - 1];
      activities.celebrate({ id: statue.reward, statue });
    }
    Object.assign(s, personal);
    s.sky.finds = skyFinds;
    game.openChest = chest;
    s.harvests = chest ? { ['chest:' + chest]: stock } : {};
  }
  const saved = f.savedAt !== checkpoint;
  checkpoint = f.savedAt;
  $('saveStatus').textContent = checkpoint
    ? 'Saved ' + new Date(checkpoint).toLocaleTimeString()
    : 'Awaiting first checkpoint';
  $('crewTitle').textContent = peers.length + 1 + ' here · ' + game.callsign;
  if (panel.open) {
    if (tab === 'Challengers' && f.register) {
      const last = register;
      register = f.register;
      if (last.id !== register.id || minutesLeft(last.wait) !== minutesLeft(register.wait)) renderPanel();
      else if (last.health !== register.health) {
        const active = W.realms.roster.find(entry => entry.id === register.id);
        $('floorHealth').textContent = active.species.name + ' · ' + register.health + ' HP remaining';
      }
    }
    const movingChart =
      ['Crew', 'Chart'].includes(tab) && performance.now() - lastChart > 1500 && peers.length > 0;
    if (movingChart) lastChart = performance.now();
    const hunt = tab === 'Expedition' && Object.values(s.expedition.creatures).find(c => c.recoveryAt);
    const signature = JSON.stringify([
      s.difficulty,
      s.eventPhase,
      s.eventProgress,
      s.inventory,
      s.hotbar,
      s.armor,
      s.accessories,
      s.victories,
      s.statues,
      tab === 'Chart' && s.signals?.map(f => [f.number, f.x, f.z]),
      s.utcDay,
      s.homeComfort?.points,
      tab === 'Camp' && s.campLife,
      tab === 'Angling' && s.angling,
      tab === 'Mining' && s.prospecting,
      s.underworldOpen,
      tab === 'Chart' && s.expedition.seams && Object.values(s.expedition.seams).map(t => t > s.time),
      s.homestead,
      s.selected,
      s.harvests,
      s.settings,
      s.crafted,
      s.discoveries,
      s.quest,
      s.base,
      s.expedition.projects,
      s.expedition.fieldworks,
      s.expedition.guardianDefeated,
      hunt?.recoveryAt,
      hunt?.health === 0
    ]);
    if (uiSignature !== signature || f.delta.blocks.length || rosterChanged || saved || movingChart) {
      if (tab === 'Craft' && refreshCraft) refreshCraft();
      else if (['Journal', 'Festival', 'Pack', 'Crew', 'Expedition', 'Chart', 'Wayfinder', 'Treasury of Rain', 'Gallery of Echoes', 'Portal crossings', 'Camp', 'Camp visit', 'Statues', 'Angling', 'Mining', 'Help'].includes(tab)) renderPanel();
      uiSignature = signature;
    }
  }
  if (f.notice) notice(f.notice);
  if (f.recordFlash) activities.celebrate(f.recordFlash);
  if (s.status === 'disaster' && $('storm').hidden) {
    if (panel.open) panel.close();
    clearInputs();
    $('lossTitle').textContent = onExpedition() ? 'Expedition lost' : 'Swept overboard';
    $('lossDetail').textContent = onExpedition() ? 'The trail has vanished. You will wake at your home pennant with your pack.' : 'The outer sea is carrying you back to your base.';
    $('storm').hidden = false;
    audio.effect('storm');
    if (document.pointerLockElement) document.exitPointerLock();
  } else if (s.status === 'alive' && !$('storm').hidden) {
    $('storm').hidden = true;
    openPanel('Camp');
  }
}
function frame(now) {
  if (ended) return;
  requestAnimationFrame(frame);
  if (!started) return;
  const dt = Math.max(0, Math.min(0.1, (now - last) / 1000));
  last = now;
  try {
    const p = game.state.player;
    const eyeOffset = motion.sample(p, now);
    const here = game.standingPortal();
    if (portalLatch && here === portalLatch) {
      game.lastPortal = here;
      portalLatch = null;
    }
    if (!portalLatch && !game.paused && game.enteredPortal()) openPanel('Portal crossings');
    if (now - lastHud > 150) {
      hud(now);
      lastHud = now;
    }
    renderer.render(dt, eyeOffset);
  } catch (error) {
    failure(error);
  }
}
const reasons = {
  TAKEN_OVER: ['Voyage moved', 'A newer tab or device is now sailing as your character.'],
  MAINTENANCE: [
    'Harbor closed for maintenance',
    'The harbormaster has paused the world. Return after the harbor reopens.'
  ],
  SESSION_ENDED: ['Sign in again', 'Your site session or permission to sail ended.'],
  ROOM_FULL: ['The crew is full', 'Eight sailors are already aboard. Try the harbor again later.'],
  CREW_FULL: ['Berths are full', 'The archipelago has reached its permanent crew limit.'],
  WORLD_BUSY: ['Harbor is changing watch', 'Another server holds the world checkpoint. Try again shortly.'],
  SAVE_UNAVAILABLE: [
    'Harbor checkpoint unavailable',
    'The harbor has stopped play while it recovers its checkpoint.'
  ],
  SERVER_STOPPING: ['Harbor is shutting down', 'Return after the server is available again.'],
  BUSY: ['Harbor connection busy', 'Reopen the harbor for a fresh connection.'],
  INVALID_INPUT: ['Connection ended', 'The harbor closed this connection. Reopen the harbor to join again.']
};
function depart(reason) {
  const message = reasons[reason] || [
    'Connection lost',
    'Reopen the harbor to reconnect at your last server position.'
  ];
  leaveScreen(...message);
}
$('joinGame').onclick = () => {
  if (socket || ended) return;
  document.querySelector('.emberwake-site-nav').hidden = true;
  $('welcome').hidden = true;
  $('loading').hidden = false;
  try {
    socket = window.io('/voyage', {
      path: '/emberwake-online/live',
      transports: ['websocket'],
      autoConnect: false,
      reconnection: false,
      forceNew: true,
      auth: { csrf: document.querySelector('meta[name="csrf-token"]').content }
    });
    socket.on('closed', depart);
    socket.on('disconnect', () => depart());
    socket.on('connect_error', error => depart(error.message));
    socket.on('state', applyFrame);
    socket.on('joined', async snapshot => {
      try {
        $('loadText').textContent = 'Drawing the terrain and the crew’s buildings';
        await installArrival(snapshot);
        if (ended) return;
        started = true;
        $('loading').hidden = true;
        $('hud').hidden = false;
        sender = setInterval(sendInput, 50);
        openPanel('Journal');
        audio.enable(game.state.settings.sound);
        requestAnimationFrame(frame);
      } catch (error) {
        failure(error);
      }
    });
    socket.connect();
  } catch (error) {
    failure(error);
  }
};

$('joinGame').disabled = $('joinGame').dataset.available !== 'true';
