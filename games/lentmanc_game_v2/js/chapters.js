'use strict';

// Everything here comes from completed encounters, including on a resumed or rewound journey.
// Never count optional discoveries or locked alternatives towards story progress.
(function expose(root) {
  const { sites, places, endings } = root.AdventureStory || require('./story');
  const chapterCount = 7;

  function route(f) {
    const villages = f.first === 'ash' ? ['ash', 'green'] : ['green', 'ash'];
    const path = ['wood', 'willow', ...villages, 'cinder', 'city', 'frost', 'veyra'];
    return path.slice(0, path.indexOf(f.zone) + 1);
  }

  function chapter(f, zone = f.zone) {
    const number = route(f).indexOf(zone) + 1;
    const [place, title] = places[zone];
    return {
      number,
      place,
      title: number === 4 ? 'What the water left' : title,
      label: zone === 'veyra' ? 'Coda' : 'Chapter ' + number + ' of ' + chapterCount,
    };
  }

  // One thing to do and one reason to do it. The short lines play over the
  // landscape. They're also available in the journal, without a reading timer.
  const goals = {
    ridge: () => [
      'Follow the smoke to the ridge',
      'aren',
      'That smoke is coming from Willowmere. I can see red sashes on the road home.',
    ],
    home: () => [
      'Search the memorial rail',
      'aren',
      'Our house is gone. People are tying names to the rail. Please, let Mum and Dad be somewhere else.',
    ],
    bram: () => [
      'Ask Bram about the fire',
      'aren',
      'Both their names. Bram was here when it happened. I need to know what he saw.',
    ],
    cael: () => [
      'Find Sir Cael at Rowanstead',
      'bram',
      'We both lost our families when the king put those crystals back. Cael knows where the soldiers are going next.',
    ],
    reed: () => [
      'Take the ferry to Greenwake',
      'aren',
      'We chose Greenwake. If we get to the locks before the army, we can get the families out.',
    ],
    mill: () => [
      'Take the road to Ashfinger',
      'aren',
      'We chose Ashfinger. If the mill bell is still ringing, there’s time to warn the families.',
    ],
    mira: (f) => [
      'Help Mira evacuate the canal',
      'bram',
      f.gauge
        ? 'That current could carry more than a ferry. Tell Mira what you saw.'
        : 'Mira keeps the locks across the bridge. We need a way to get everyone onto the water.',
    ],
    nell: (f) => [
      'Help Nell empty the mill',
      'bram',
      f.sluice
        ? 'That wheel could drain a way out. Tell Nell about the bent pin.'
        : 'The millers are trapped behind the water. That’s Nell ringing for help over there.',
    ],
    secondAsh: (f) => [
      'Look for survivors in Ashfinger',
      f.crew ? 'mira' : 'bram',
      f.crew
        ? 'All thirty-one are safe. You’ve got my oar now, Aren. Let’s see who we can reach at the mill.'
        : 'Greenwake’s clear. Mira’s staying with her brother. That patrol took the high road to Ashfinger.',
    ],
    secondGreen: (f) => [
      'Look for survivors in Greenwake',
      'bram',
      f.clear
        ? 'The families got out with seed for spring. Now for the canals. We’re a long way behind the king’s men.'
        : 'We lost the seed but the mill families are safe. Let’s see if anyone got off the canal at Greenwake.',
    ],
    rope: (f) => [
      'Inspect the broken bell rope',
      'aren',
      f.refuge
        ? 'Nell got some of the families out. What happened to the warning bell?'
        : 'We warned Greenwake first. By the time we got here the mill lane was under water. Who was ringing that bell?',
    ],
    marker: () => [
      'Check the flood marker',
      'aren',
      'The water’s still rising. If we can work out where it came from, we can save the farms.',
    ],
    silt: () => [
      'Read the stranded ferry ticket',
      'aren',
      'We warned Ashfinger first. Now the locks are gone. Did the ferry get anyone out?',
    ],
    owen: (f) => [
      'Find Owen across the bridge',
      'aren',
      f.refuge
        ? 'The other nineteen reached the lime kiln. I need to tell the ferryman they made it.'
        : 'Twelve names crossed off, nineteen left. The ferryman might know what happened to the rest.',
    ],
    fire: (f) => [
      'Join Bram at the campfire',
      'aren',
      f.marker
        ? 'We cleared the spillway. The houses are gone, but the water’s leaving the fields. Bram’s made a fire.'
        : f.refuge
          ? 'Twelve on the ferry. Nineteen in the hills. All accounted for. I want Bram to hear that.'
          : 'Owen took twelve to safety. I can’t stop thinking about the people on that bank. I need to talk to Bram.',
    ],
    west: () => [
      'Go west to Cinder Thumb',
      'aren',
      'Four circles are lit. The king is taking a fifth stone west. I want him to answer for Willowmere.',
    ],
    king: (f) => [
      'Confront King Edric',
      'bram',
      f.vents
        ? 'Two breaths and a gap. You can reach Edric through that steam. Ask him about the queen.'
        : 'There’s Edric by the circle. Those vents can scald a man, but I think there’s a pattern.',
    ],
    palm: (f) => [
      'Meet the prince in Crown City',
      'aren',
      f.audience
        ? 'Edric is opening the gate to save his dying wife. His son says there’s another way. I’ll hear him out.'
        : 'The fifth crystal is in. Edric did it for the queen. His son Lucen wants us at the archive.',
    ],
    lucen: () => [
      'Speak to Prince Lucen',
      'bram',
      'The sixth circle is already lit. One more opens the gate. Let’s find out why the prince wants to stop his father.',
    ],
    desk: () => [
      'Read the letters in the study',
      'aren',
      'The queen needs a plant from Veyra. If Edric won’t listen to us, perhaps he’ll listen to her.',
    ],
    vault: () => [
      'Read the ledger in the vault',
      'aren',
      'The queen needs a plant from Veyra. I want to know what opening the gate will cost everyone else.',
    ],
    truth: (f) => [
      'Question Cael about the gate',
      'aren',
      f.desk
        ? 'Elara wanted to ask Veyra for help again. Cael was there when the gate closed. Did her first request get through?'
        : 'Every circle draws water from both worlds. Cael scattered the crystals. Was he trying to protect Veyra?',
    ],
    mara: (f) => [
      'Board Mara’s airship',
      'aren',
      (f.oath === 'seal' ? 'I can break the gate for good.' : 'I can open the gate without Edric.') +
        ' Either way I need to reach Frostcrown before the eclipse.',
    ],
    anchor: () => [
      'Test the western fracture',
      'aren',
      'Cael’s glassbreaker can shatter all seven stones at the eclipse. First I need to find the crack in the ice.',
    ],
    chime: () => [
      'Sound the fork on the east ledge',
      'aren',
      'Six stones are draining the wells. If I can tune the seventh to Veyra, we can share the cost safely.',
    ],
    eclipse: (f) => [
      'Face Edric at the last circle',
      'aren',
      f.oath === 'seal'
        ? 'Strike the seam and no warden wakes again. But the only cure for Elara is on the far side.'
        : 'The fork is ready. I can take control of the gate, or follow Edric through and ask for help in person.',
    ],
    leaf: () => [
      'Find the silver moonleaf',
      'aren',
      'We let Edric through. Now we’re in Veyra, where the only plant that can save Queen Elara grows.',
    ],
    keeper: () => [
      'Ask Iven about the medicine',
      'aren',
      'They had a plant ready for Elara all along. The seed keeper must know how to get it home alive.',
    ],
    mercy: () => [
      'Bring Iven’s terms to Edric',
      'aren',
      'Iven will give us a living plant if Edric gives up his crown. He’ll have to choose.',
    ],
  };

  // Only offer detours that are still in this area. A late visit can still
  // explain what happened, but mustn't promise an option that's already passed.
  const detours = {
    sigil: () => 'Why is the grass dead around that stone?',
    banner: () => 'Find out where the soldiers came from.',
    dispatch: () => 'A letter survived the fire. Somebody is waiting for it.',
    gauge: (f) => (f.saved ? 'See how the current changed.' : 'Check the current before deciding how to evacuate.'),
    sluice: (f) => (f.saved ? 'Find out how the mill flooded.' : 'Look for another way to free the millers.'),
    refuge: () => 'Someone left directions in chalk.',
    vents: (f) =>
      f.king ? 'Listen to the steam on the crossing.' : 'Find a way through the steam before facing Edric.',
    ada: (f) =>
      f.dispatch
        ? 'Deliver Kit’s letter to his sister.'
        : f.refuge
          ? 'Ask the baker to send bread to the survivors.'
          : 'The baker is looking for news of Willowmere.',
    beacon: () => 'Try to contact someone across the gate.',
    outbox: () => 'Find out who else has been waiting for a reply.',
  };

  function guide(f) {
    const open = sites(f).filter((p) => !p.done && !p.locked && !f.ending);
    const main = open.filter((p) => !p.optional);
    const optional = open.filter((p) => p.optional).map((p) => ({ ...p, hint: detours[p.id](f) }));
    let line;
    if (f.ending) line = [endings[f.ending][0]];
    else if (main[0].kind === 'cap') {
      let thought =
        'Mum’s expecting me back in Willowmere for supper. Tonight I have to tell my parents if I’m leaving home to be a courier.';
      if (f.fox)
        thought = f.courier
          ? 'I’ve decided to take the winter post. I just have to tell Mum and Dad over supper.'
          : 'One more winter at home. First I’d better bring Mum the rest of those mushrooms.';
      else if (f.bell)
        thought =
          'Dad hid the courier notice in my basket. He must have known I’d be turning it over the whole way home.';
      else if (f.copper)
        thought =
          'Mum’s counting on three kinds for the stew. Moonbells are blue. Fox-ears are yellow and grow in the shade.';
      line = ['Gather mushrooms · ' + (3 - main.length) + '/3', 'aren', thought];
    } else line = goals[main[0].id](f);
    const [objective, speaker, reason] = line;
    return { ...chapter(f), objective, speaker, reason, main, optional };
  }

  // A detour gets its own short reaction, without replacing the active goal.
  const reactions = {
    sigil: () => 'Seven sockets and a warning about empty wells. I’ve copied the words into my journal.',
    banner: () => 'The same soldiers were at Mossreach. This tag might help us prove what happened.',
    dispatch: () => 'A letter for Ada Reed at the North Oven. If I reach Crown City, I’ll find her.',
    gauge: (f) =>
      f.saved && 'Look how far above the flood mark those fish ended up. We got everyone out just in time.',
    sluice: (f) =>
      f.saved && 'That bent pin kept the wheel from turning. The millers will need a new one when they return.',
    vents: (f) => f.king && 'I can see where the engineers tried to cross. Someone should mark the safe way through.',
    refuge: (f) =>
      'Survivors at the ' +
      (f.first === 'green' ? 'quarry' : 'lime kiln') +
      '. I’ll show these directions to the next baker I meet.',
    ada: (f) =>
      (f.dispatch ? 'Kit’s letter made it.' : 'Ada’s going to look for Kit.') +
      (f.relief ? ' A cart of bread is on its way to the survivors.' : ' She’s taking bread home to Willowmere.'),
    beacon: () => 'Three flashes. A reply is waiting. If I show Edric, he might let me through.',
    outbox: () => 'I’ll take the waiting letters home with me. My bag can hold a few more.',
  };

  function reaction(id, f) {
    return reactions[id]?.(f);
  }

  // Write only what Aren has learned. The two middle pages swap places
  // and tell different stories depending on the road taken at Rowanstead.
  const pages = {
    wood(f) {
      const lines = [
        'I’m Aren Vale, nineteen, from Willowmere. A job carrying letters could take me across Asterra. We call it the Hand because of the five long fingers of land you can see on a map.',
      ];
      if (f.fox)
        lines.push(
          f.courier
            ? 'I meant to tell my parents over supper that I’d take the winter post.'
            : 'I decided to spend one more winter at home.'
        );
      if (f.ridge)
        lines.push(
          f.helped
            ? 'I saw our roof burning. I pulled a stranger out of a patrol’s path and he showed me a way home.'
            : 'Our house was burning. I heard a patrol ordered to put a stone in place and leave no witnesses.'
        );
      return lines;
    },
    willow(f) {
      const lines = [];
      if (f.home)
        lines.push('My parents, Nessa and Tomas, died in the fire. I wear a strip of their memorial linen.');
      if (f.dispatch)
        lines.push('Six children escaped. I took a letter from one of them, Kit, for his sister Ada in Crown City.');
      if (f.bram)
        lines.push(
          'Bram lost his family at Mossreach. In both villages the king’s soldiers put a crystal back in its circle, waking a stone beast called a warden. We set out to warn the next village together.'
        );
      if (f.cael)
        lines.push(
          'Sir Cael scattered the seven stones that opened a gate between our world and Veyra. King Edric is restoring them. His army split up. We could only warn ' +
            places[f.first][0] +
            ' in time.'
        );
      return lines;
    },
    green(f) {
      if (f.mira)
        return [
          f.crew
            ? 'We used the reversed tide to tow grain barges. All thirty-one people got out. Mira, the lock keeper, joined us.'
            : 'We carried the people who couldn’t walk. All thirty-one got out. Mira stayed with her brother and gave me her key.',
        ];
      if (f.first === 'green') return [];
      const lines = ['We came to Greenwake too late to warn the families at the locks.'];
      if (f.silt) lines.push('The ferry ticket accounted for twelve out of thirty-one.');
      if (f.owen) lines.push('Owen told me how Mira pushed the ferry to safety, then stayed behind.');
      if (f.refuge) lines.push('We found a message from Mira. All nineteen reached the lime kiln.');
      return lines;
    },
    ash(f) {
      if (f.nell)
        return [
          f.clear
            ? 'Nell and I drained the spillway. The mill families got out with enough seed to plant in spring.'
            : 'We drew the soldiers away with the bell. The mill families escaped, but we had to leave the seed.',
        ];
      if (f.first === 'ash') return [];
      const lines = ['We came to Ashfinger too late to warn the millers. The river took their homes.'];
      if (f.marker) lines.push('Bram and I cleared the spillway to save the farms.');
      if (f.refuge) lines.push('Nell left a message. Nine people reached the quarry.');
      return lines;
    },
    cinder(f) {
      if (!f.king) return [];
      return [
        f.audience
          ? 'I crossed the vents. Edric told me why he’s reopening the gate. His wife is dying and her medicine grows in Veyra.'
          : 'I pulled Bram out of the steam. We heard Edric shout the queen’s name as his men lowered the fifth stone.',
        'Edric got away, but his son sent for us.',
      ];
    },
    city(f) {
      const lines = [];
      if (f.lucen)
        lines.push(
          'Prince Lucen told us King Edric had asked Veyra for moonleaf to save Queen Elara. When the gate closed he took their silence for an act of war.'
        );
      if (f.desk) lines.push('Elara wanted him to ask again. He never sent her letter.');
      if (f.vault) lines.push('The ledger showed both worlds pay the same cost in water.');
      if (f.truth)
        lines.push(
          'Cael was Veyra’s keeper. Fearing an invasion, he closed the gate before their reply could get through.' +
            (f.oath === 'seal'
              ? ' I took his glassbreaker to destroy the gate.'
              : ' I took the tuning fork to open it myself.')
        );
      if (f.mara)
        lines.push(
          f.fuel && f.proof
            ? 'Mira got the evidence out by barge so we could keep the fuel.'
            : f.proof
              ? 'We took the evidence aboard the Starling and left the spare fuel.'
              : 'We hid the evidence in the city to make room for fuel.'
        );
      return lines;
    },
    frost(f) {
      const lines = ['We flew to Frostcrown, the seventh circle, to reach Edric during the eclipse.'];
      if (f.beacon) lines.push('Across the ice someone answered my lamp. Three flashes meant a reply was waiting.');
      if (f.answered) lines.push('The answering light convinced him to let me through.');
      if (f.eclipse)
        lines.push(
          f.ending === 'severed'
            ? 'I struck the seam. All seven stones shattered and Edric fell.'
            : f.ending === 'crown'
              ? 'I turned the stone. Edric fell, but we held the gate open.'
              : 'I let Edric cross. Bram and I followed him into Veyra.'
        );
      return lines;
    },
    veyra(f) {
      const lines = [];
      if (f.leaf) lines.push('The moonleaf had been waiting for Elara all along.');
      if (f.outbox) lines.push('I packed a bag of letters for people on our side of the gate.');
      if (f.keeper)
        lines.push(
          'Iven, the seed keeper, asked for Edric’s crown and a promise to keep soldiers out of her garden.'
        );
      if (f.mercy)
        lines.push(
          f.witness
            ? 'Edric gave up his seal. I promised to tell Elara the whole truth.'
            : 'Edric gave up his seal. I asked him to tell Elara himself.'
        );
      return lines;
    },
  };

  function recap(f) {
    return route(f)
      .map((zone, i) => {
        const lines = pages[zone](f);
        if (i === 3 && f.fire)
          lines.push('At the fire we decided to confront Edric before he could light a fifth circle.');
        if (zone === 'city' && f.ada) lines.push(reactions.ada(f));
        return { ...chapter(f, zone), zone, text: lines.join(' ') };
      })
      .filter((entry) => entry.text);
  }

  const api = { chapter, chapterCount, guide, reaction, recap, route };
  if (typeof module !== 'undefined') module.exports = api;
  else root.AdventureChapters = api;
})(globalThis);
