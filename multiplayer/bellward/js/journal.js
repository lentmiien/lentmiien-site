import { el, node } from './menu.js';

function lamps(p) {
  if (!p.oil) return 'Help defeat a Wax eel in Glassmere. Stay within 12 m for oil.';
  if (p.east && p.north) return 'Return to Una by the south road.';
  if (p.east) return 'Light the north lamp.';
  if (p.north) return 'Light the east lamp.';
  return 'Light the east and north lamps in either order.';
}

// Only accepted, unfinished requests supply a title or next step. A room,
// job or field change must never start a request or forget a completion.
function entries(p, catalog, vanes) {
  const list = [];
  function add(id, title, task, zone) {
    list.push({ id, title, task, zone });
  }
  if (p.stage > 0 && p.stage < catalog.story.length - 1) {
    const task = catalog.story[p.stage][0] + (p.stage === 1 ? ' · ' + p.hares + '/2' : '');
    add('objective', 'The missing note', task, p.stage === 1 ? 'downs' : p.stage === 3 ? 'wood' : 'city');
  }
  if (p.swifts && p.swifts !== 'done') {
    const back = p.swifts === 'return';
    add(
      'swifts-note',
      'An empty spire',
      back
        ? 'Report to Regent Elin in the audience chamber.'
        : 'Ask Tavia in the north orchard of Rookfast about the swifts.',
      back ? 'court' : 'rookfast'
    );
  }
  if (p.founder && p.founder !== 'done') {
    const back = p.founder === 'return';
    add(
      'founder-note',
      'Count backwards',
      back
        ? 'Tell Archivist Vale in the audience chamber.'
        : 'Find the Bellfounder west of the north orchard in Rookfast.',
      back ? 'court' : 'rookfast'
    );
  }
  if (['sentries', 'iron', 'rime', 'report'].includes(p.hunt)) {
    const missing = { sentries: 'Rime moth and Ironback', iron: 'Rime moth', rime: 'Ironback' };
    add(
      'watch-note',
      'The west watch',
      p.hunt === 'report'
        ? 'Return to Marshal Io in the audience chamber.'
        : 'Defeat the ' + missing[p.hunt] + ' on Stillwood’s west trail. Stay within 12 m.',
      p.hunt === 'report' ? 'court' : 'wood'
    );
  }
  if (p.hunt === 'bough' || p.hunt === 'return') {
    const back = p.hunt === 'return';
    add(
      'hunt-note',
      'A call in the thorns',
      back
        ? 'Return to Marshal Io in the audience chamber.'
        : 'Hunt the White Bough in Thornhush, west of Stillwood. Bring a friend and evade three rings.',
      back ? 'court' : 'nest'
    );
  }
  if (p.thread === 'active') {
    add(
      'thread-note',
      'Pell’s torn kite',
      p.bag.silk
        ? 'Bring a strand of silk to Pell in the southern Downs.'
        : 'Find silk from a Hush moth on Oakfold Rise or in Stillwood.',
      p.bag.silk ? 'downs' : p.zone === 'wood' ? 'wood' : 'rise'
    );
  }
  if (p.survey && !p.survey.returned) {
    const count = p.survey.heard.length;
    const pending = vanes.filter((site) => !p.survey.heard.includes(site.id));
    const next = pending.find((site) => site.zone === p.zone) || pending[0];
    add(
      'survey-status',
      'A beat ahead',
      next
        ? 'Sound the ' + next.name + ' in ' + catalog.zones[next.zone].name + ' · ' + count + '/' + vanes.length
        : 'Return to Toll by the tower in Larkspire.',
      next?.zone || 'city'
    );
  }
  if (p.stair && p.stair !== 'done') {
    add(
      'stair-note',
      'The return wind · Salt Stair',
      p.stair === 'started'
        ? 'Pin the counterweight by Fen in the south.'
        : 'Test the cradle lift in the northwest.',
      'stair'
    );
  }
  if (p.mere && !p.mere.done) add('mere-note', 'Two lights upstream · Glassmere', lamps(p.mere), 'mere');
  if (p.net && p.net !== 'done') {
    const tasks = {
      hunting: 'Help defeat a Sedge crab on Rushbank. Stay within 12 m for the float.',
      found: 'Fasten Jori’s float to the drawnet on the east bank of Rushbank.',
      raised: 'Return to Jori by the drying racks in southern Rushbank.'
    };
    add('net-note', 'A net cast uphill', tasks[p.net], 'rush');
  }
  if (p.signal && p.signal !== 'done') {
    const rung = p.signal === 'rung';
    add(
      'signal-note',
      'Yesterday’s echo',
      rung
        ? 'Take Nessa’s signal to Guard Aven at the Rookfast gate in northern Crownmead.'
        : 'Ring the watch bell on the east edge of Brasswind Scar.',
      rung ? 'mead' : 'scar'
    );
  }
  if (p.flock && p.flock !== 'done') {
    const safe = p.flock === 'return';
    add(
      'flock-note',
      'The ninth bell',
      safe
        ? 'Return to Hal by the west stall in Crownmead.'
        : 'Help defeat Old Bellwether west of the road on Brasswind Scar. Bring friends and leave the gold ring.',
      safe ? 'mead' : 'scar'
    );
  }
  if (p.errands?.reeds !== undefined) {
    const count = p.errands.reeds;
    const ready = count === 2;
    add(
      'reeds-note',
      'Paper windows · Repeatable',
      ready
        ? 'Bring two reeds in your pack to Miri in Larkspire.'
        : 'Gather fresh reeds in Linnet Downs · ' + count + '/2',
      ready ? 'city' : 'downs'
    );
  }
  if (p.errands?.moth) {
    add(
      'moth-note',
      'The quiet trail · Repeatable',
      p.errands.moth === 'hunting'
        ? 'Help defeat one Hush moth in Stillwood.'
        : 'Return to Anet in southern Stillwood.',
      'wood'
    );
  }
  return list;
}

export function journal(catalog, vanes) {
  let previous;
  return (p) => {
    const quests = entries(p, catalog, vanes);
    const key = JSON.stringify([quests, p.survey?.heard]);
    if (key !== previous) {
      previous = key;
      el('journal-empty').hidden = !!quests.length;
      el('active-quests').replaceChildren(
        ...quests.map(({ id, title, task }) => {
          const step = node('p', '', task);
          step.id = id;
          const row = node('article', '', node('h4', '', title), step);
          if (id === 'survey-status') {
            const notes = node('ul', '');
            notes.id = 'survey-notes';
            for (const site of vanes) {
              const heard = p.survey.heard.includes(site.id);
              const name = node('strong', '', (heard ? '✓ ' : '') + site.name);
              notes.append(node('li', '', name, ' · ' + (heard ? site.line : site.clue)));
            }
            row.append(notes);
          }
          return row;
        })
      );
    }
    const local = quests.find((q) => q.zone === p.zone);
    return (local || quests[0])?.task || catalog.zones[p.zone].description;
  };
}
