'use strict';

(function expose(root) {
  const cast = {
    aren: 'Aren Vale',
    bram: 'Bram Alder',
    cael: 'Sir Cael',
    mira: 'Mira Fen',
    mara: 'Mara “Cinder” Vell',
    lucen: 'Prince Lucen',
    edric: 'King Edric',
    elara: 'Queen Elara',
    keeper: 'Iven · Seed keeper',
    nell: 'Nell · Miller',
    owen: 'Owen · Ferryman',
    field: 'Field notes',
  };
  const endings = {
    severed: [
      'The Severed Dawn',
      'severed-dawn',
      'Edric dies on Frostcrown reaching for a door that no longer exists. Elara dies three days later. Across Asterra, the circles cool, and no single region will ever be drained to keep the gate alive.',
    ],
    crown: [
      'A Crown of Ash and Peace',
      'crown-of-ash',
      'The gate opens too late for Elara. Lucen takes a repaired crown and lays down his father’s sword before the citizens of both saved and lost villages. His first treaty is with Veyra; his second places the gate under civilian stewardship.',
    ],
    open: [
      'The Open Sky',
      'open-sky',
      'Veyra gives moonleaf under one condition: Edric abdicates. Elara survives. Lucen becomes king. The gate remains open beneath a two-world council, and the seven circles share their gentle cost again.',
    ],
  };
  const say = (speaker, text, extra) => ({ speaker, text, ...extra });
  const aren = (text, extra) => say('aren', text, extra);
  const field = (text, extra) => say('field', text, extra);
  const reply = (id, label, next, set, extra) => ({ id, label, next, set, ...extra });
  const ask = (speaker, text, ...options) => say(speaker, text, { options });
  const voice = (text, id, extra) => aren(text, { voice: 'aren_' + id, ...extra });
  const cross = (text, zone, cue) => field(text, { set: { zone }, cue });
  const scenes = {
    copper: {
      start: [
        voice(
          'Coppercaps, moonbells, fox-ears. Three baskets in one, and home before the stew gives up on me.',
          'intro_mushrooms',
          { cue: 'gather' }
        ),
        aren('Mum said supper for six. That means twelve by the time Dad’s finished inviting people.'),
      ],
    },
    bell: {
      start: [
        aren(
          'Moonbells. Leave the small ones. Mum always says a mushroom patch is a promise you make to next autumn.',
          { cue: 'gather' }
        ),
        field(
          'Inside the basket, a folded notice. “Winter couriers wanted. No horse required.” Tomas has underlined that last bit twice.'
        ),
      ],
    },
    fox: {
      start: [
        aren('Fox-ears! And the handle held. Dad’s new willow is still green enough to smell.', { cue: 'gather' }),
        ask(
          'aren',
          'When they ask about the courier road tonight, what do I tell them?',
          reply('yes', 'I’ll put my name down tomorrow.', 'promise', { courier: true }),
          reply('stay', 'I’d like one more winter at home.', 'hearth')
        ),
      ],
      promise: [aren('I can carry a letter across the Hand. Surely I can say six words across a table.')],
      hearth: [aren('There’s a loose slate above my bed. I’ll get up there with Dad before the frost.')],
    },
    sigil: {
      start: [
        field(
          'Seven sockets. Even the stone in the middle has a little hinge. Someone’s cut a warning into the underside.'
        ),
        aren('“Share the thirst between the seven. One alone will drink the well.” That explains the dead grass.'),
      ],
    },
    ridge: {
      start: [
        aren('There’s smoke below the ridge. That’s our roof. The men on the road have the king’s red sashes.', {
          cue: 'smoke',
        }),
        ask(
          'aren',
          'A patrol’s coming up the path. I can hear someone calling from the ditch.',
          reply('help', 'Pull the stranger under cover.', 'ditch', { helped: true }),
          reply('watch', 'Stay low and listen to the orders.', 'orders', { orders: true })
        ),
      ],
      ditch: [
        say(
          'bram',
          'Easy, lad. That’s my bad shoulder. Here, give me the basket. You’ll want both hands going down.'
        ),
        cross('Bram takes the old sheep track to Willowmere. You follow him into the ash.', 'willow'),
      ],
      orders: [
        field(
          '“Seat the stone. Burn the manifests. No witnesses to the crossing.” The voice cracks on the last word.'
        ),
        cross('A broad man limps out of the ditch. He points you down the sheep track to Willowmere.', 'willow'),
      ],
    },
    home: {
      start: [
        voice('Mum. Dad. I came home. I was only— I was in the woods.', 'after_fire'),
        field(
          'Two strips of linen on the memorial rail. Nessa Vale. Tomas Vale. The corner of his has a thumbprint in flour.'
        ),
        aren((f) =>
          f.courier
            ? 'I was going to tell you tonight. I’d even worked out which end of the table I’d stand at.'
            : 'I was going to stay. We were going to fix that roof.'
        ),
        aren('I’ll take a strip. I need something of yours that hasn’t burned.'),
      ],
    },
    banner: {
      start: [
        field(
          'A brass tag inside the scorched banner records two deliveries. Mossreach, then Willowmere. Each marked “Circle restored. Civil costs pending.”'
        ),
        aren('Civil costs. I know exactly how much flour was in that tin and they couldn’t even count the people.'),
      ],
    },
    bram: {
      start: [
        say('bram', (f) =>
          f.helped
            ? 'I owe you this shoulder. Bram Alder. I cut the beams for half these houses.'
            : 'Bram Alder. I heard those orders too. I’d give a year to have misheard them.'
        ),
        aren('You wrote the names on the rail. Were you with them?'),
        say(
          'bram',
          'Your mother got six people into the root cellar. Went back for Tomas. The crystal warden came through the floor before they could get out.'
        ),
        ask(
          'bram',
          'I can sit with you, or I can tell you where the soldiers went.',
          reply('sit', 'Stay. Tell me how you knew Mum.', 'sit', { close: true }),
          reply('road', 'I need to know who gave the order.', 'road')
        ),
      ],
      sit: [
        say(
          'bram',
          'She took in my Piri for a month when Sella was laid up. Taught her to whistle with an acorn cap. You’d hear that child three farms away.'
        ),
        aren('Can she still do it?'),
        say('bram', 'I lost them both at Mossreach. Same soldiers. Same beautiful blue light.', { next: 'farm' }),
      ],
      road: [
        say('bram', (f) =>
          f.banner
            ? 'You saw the tag. Mossreach was my village. My wife Sella and our girl Piri are two of those costs.'
            : 'King Edric rode with them. I saw him at Mossreach too, the day I lost my wife and little girl.'
        ),
        say('bram', 'I followed his horse for six days. Forgot to feed the dog. Forgot to bury my dead.', {
          next: 'farm',
        }),
      ],
      farm: [
        say(
          'bram',
          'There’s a wounded knight at Rowanstead. Knows the stones by name. Let’s hear him before we go looking for a man to hurt.'
        ),
        aren('I’ll walk with you. Don’t ask me to forgive anyone yet.'),
      ],
    },
    cael: {
      start: [
        say(
          'cael',
          'Mind my shoulder. The stitches will hold if I keep still. I am Cael. I took something from your king.'
        ),
        aren('Then why did he come looking under our house?'),
        say(
          'cael',
          'Seven crystals used to hold a door open between Asterra and Veyra. I scattered them. Edric is putting them back. When a stone returns, its warden wakes.'
        ),
        say('bram', 'You might have put that on a sign.', { next: 'questions' }),
      ],
      questions: [
        ask(
          'cael',
          'His men have split between two fingers of the Hand. I have a map. What else do you need?',
          reply('how', 'What happens if we leave one alone?', 'thirst', { thirst: true }, { when: (f) => !f.thirst }),
          reply(
            'who',
            'Which side of the door are you from?',
            'lie',
            { suspicious: true },
            { when: (f) => !f.suspicious }
          ),
          reply('go', 'Show me the two roads.', 'fork')
        ),
      ],
      thirst: [
        say('cael', (f) =>
          f.sigil
            ? 'That verse you found is literal. A single circle takes the whole cost of the gate. First the wells, then the roots.'
            : 'A lone stone will drain the land around it. Seven spread the cost. None would let the land heal.'
        ),
        aren('So stopping him halfway could starve us.', { next: 'questions' }),
      ],
      lie: [
        say(
          'cael',
          'I took my oath in a garden where the leaves turn silver at night. I’ve given you more of an answer than I should.'
        ),
        aren('You’ve given me a colour.', { next: 'questions' }),
      ],
      fork: [
        ask(
          'bram',
          'Greenwake can still empty its canals. Ashfinger’s mill bell is already ringing. Whichever road we take, we’ll be late to the other.',
          reply('green', 'Warn Greenwake before the army arrives.', 'green', { first: 'green' }),
          reply('ash', 'Get the mill families out of Ashfinger.', 'ash', { first: 'ash' })
        ),
      ],
      green: [say('cael', 'Take the reed ferry. Tell Mira the water will rise before the stone shines.')],
      ash: [say('cael', 'Take the mill road. The west sluice still works if you can find its wheel.')],
    },
    reed: {
      start: [cross('The reed ferry threads the southern canals. There is still washing on the lines.', 'green')],
    },
    mill: {
      start: [cross('Across the high pass, the bell keeps losing a beat. Someone is ringing it by hand.', 'ash')],
    },
    gauge: {
      start: [
        field('The tide staff is wet above the highest flood mark. Small silver fish are caught in the nettles.'),
        aren('The current’s running inland. Even I could row a loaded ferry up that.'),
      ],
    },
    mira: {
      start: [
        say(
          'mira',
          'If you’ve come to requisition boats, they’ve all got holes in. If you’ve come to help, grab an oar. Mira Fen. I keep the locks.'
        ),
        aren('The wardens will come up through the beds. We have to move everyone.'),
        say(
          'mira',
          'My brother can’t walk the bank. The ferry takes twelve and I’ve got thirty-one. I keep getting to twelve and starting again.'
        ),
        ask(
          'mira',
          'Where do I put the others?',
          reply(
            'tide',
            'Tow the grain barges on the reversed tide.',
            'boats',
            { crew: true },
            { require: (f) => f.gauge, hint: 'Read the tide staff' }
          ),
          reply('bank', 'We’ll carry him. Take the children first.', 'bank')
        ),
      ],
      boats: [
        say(
          'mira',
          'You read the staff! Cut the grain loose, Owen. Charge it to the crown. I’ll come with you when we land.',
          { set: { saved: 'Greenwake' }, cue: 'boats' }
        ),
        say('owen', 'What do I put under “reason for loss”?'),
        say('mira', 'Thirty-one excellent reasons.'),
      ],
      bank: [
        say('bram', 'Lash the doors in pairs. Two handles at each end. I’ll take the uphill side.', { cue: 'boats' }),
        say(
          'mira',
          'We’re all clear. I’ll stay with my brother. Take my lock key. It opens any mill this side of the palm.',
          { set: { saved: 'Greenwake' } }
        ),
      ],
    },
    silt: {
      start: [
        field(
          'There are thirty-one chalk strokes on a ferry ticket. Only twelve have been crossed off. The ink on the back has run.'
        ),
        say('bram', 'Look for footprints past the reeds. If we find even one, we follow it.'),
      ],
    },
    owen: {
      start: [
        say(
          'owen',
          'The lock keeper pushed us off with a broom. Made a joke about my rowing. I went back as soon as I could.'
        ),
        aren('What was her name?'),
        say('owen', 'Mira. Write that I went back. Her brother will ask.'),
        aren('I’ll write what she said about your rowing, too. He’ll know it’s her.'),
      ],
    },
    sluice: {
      start: [
        field(
          'A chalk diagram on the wheel shows a spillway below the mill. Three slow turns will empty the lane without breaking the gate.'
        ),
        aren('The pin’s bent. That’s why it keeps slipping back. A wedge should do it.', { cue: 'wheel' }),
      ],
    },
    nell: {
      start: [
        say(
          'nell',
          'Don’t pull the bell rope! It’s tied round my waist. If I let go the men below will think we’ve got out.'
        ),
        voice('We are not here to win their battle. We are here to get everyone out of it.', 'rescue_line'),
        ask(
          'bram',
          'The warden’s between us and the lane. We can move the water or we can move the soldiers.',
          reply(
            'water',
            'Wedge the pin and drain the spillway.',
            'drain',
            { clear: true },
            { require: (f) => f.sluice, hint: 'Check the sluice wheel' }
          ),
          reply('rope', 'Ring the bell from the empty yard.', 'decoy')
        ),
      ],
      drain: [
        say('nell', 'I can see the steps! Come on, one hand on the rail. Even you, Gran.', { cue: 'turn' }),
        say('bram', 'Last one across has a sack of seed on his back. Reckons there’ll be a spring.', {
          set: { saved: 'Ashfinger' },
        }),
      ],
      decoy: [
        say('nell', 'They’re going for the bell! Leave the sacks. We’ve only got a minute.', { cue: 'turn' }),
        say(
          'bram',
          'Everyone’s across, but we lost the seed. Come spring the valley will need more than a new mill.',
          { set: { saved: 'Ashfinger' } }
        ),
      ],
    },
    rope: {
      start: [
        field(
          'The bell rope ends in a loop just big enough to fit a waist. The fibres have worn through one by one.'
        ),
        aren('Somebody held on for a long time.'),
      ],
    },
    marker: {
      start: [
        say('bram', 'The miller used to mark every flood on this post. See that last cut? Higher than my hand.'),
        aren((f) =>
          f.crew ? 'Mira, can you get a boat under the beams?' : 'I have a lock key. Can we open the spillway?'
        ),
        say('bram', 'Too late for the houses. We can still give the river back its course. Give me a hand.', {
          cue: 'turn',
        }),
      ],
    },
    secondAsh: {
      start: [cross('You climb the old towpath. By the time you reach Ashfinger, the mill bell has stopped.', 'ash')],
    },
    secondGreen: { start: [cross('The road runs downhill to a ferry floating loose in the reeds.', 'green')] },
    fire: {
      start: [
        aren('I’ve made too much stew. I thought I was cooking for six.'),
        say('bram', (f) =>
          f.close
            ? 'Sella used to freeze the rest in a pail. You’d be surprised how often I go out back to fetch it.'
            : 'First time I cooked after Mossreach, I set three places. Took me half the winter to put the other bowls away.'
        ),
        ask(
          'bram',
          'Do you want to talk about them?',
          reply('tell', 'Dad used to repair things that weren’t broken.', 'willow', { told: true }),
          reply('listen', 'Tell me something funny about Piri.', 'bird', { bird: true })
        ),
      ],
      willow: [
        aren(
          'He put a new handle on my basket. The old one was fine. I think he’d seen the courier notice and wanted me to have something for the road.'
        ),
        say('bram', 'Pass it over. I’ll put a longer strap on it.', { next: 'night' }),
      ],
      bird: [
        say(
          'bram',
          'She sold me the same carved bird every morning for a week. Kept stealing it back while I was asleep.'
        ),
        aren('Did you ever catch her?'),
        say('bram', 'Third morning. Had to pretend to snore for the other four.', { next: 'night' }),
      ],
      night: [
        say('bram', (f) =>
          f.crew
            ? 'Mira’s found us a road through the basalt. Pack up before she starts charging us for the guide.'
            : 'Look west. Red sky under the clouds. Edric is taking the fifth stone to Cinder Thumb.'
        ),
      ],
    },
    west: {
      start: [cross('On the western thumb the trees give out. Steam rises through the road in pairs.', 'cinder')],
    },
    vents: {
      start: [
        field(
          'Two short breaths of steam. A pause long enough to cross. Under the hiss, a man is repeating a woman’s name.'
        ),
        aren('Elara. That’s the queen.'),
      ],
    },
    king: {
      start: [
        say('edric', 'You there. Get off the seam. I’ve lost three engineers to it today.'),
        aren('You lost my parents on Tuesday. Did anyone tell you?'),
        say('edric', 'Willowmere. Yes. They told me the houses were empty.'),
        ask(
          'bram',
          'He’s bringing the stone down. Aren, I’m stuck!',
          reply(
            'steam',
            'Count two breaths and cross to Edric.',
            'steam',
            { audience: true },
            { require: (f) => f.vents, hint: 'Study the vents' }
          ),
          reply('shield', 'Pull Bram clear behind the basalt.', 'rock', { shield: true })
        ),
      ],
      steam: [
        say(
          'edric',
          'My wife has eleven days if the physicians are generous. There is a garden through the gate where her medicine grows. What would you give for eleven days?'
        ),
        voice(
          'A dying queen does not turn villages into kindling. I will hear the rest, but I will not excuse this.',
          'cinder_refusal',
          { next: 'seat' }
        ),
      ],
      rock: [
        say('bram', 'That was a good coat once. Listen. He’s shouting for Elara.'),
        say('edric', 'For the queen! Lower it now!', { next: 'seat' }),
      ],
      seat: [
        field('The fifth crystal seats itself. In the glare, the king’s carriage breaks for the coast.', {
          cue: 'ignite',
        }),
        say('bram', 'His son sent a rider under a white flag. Wants us at the archive in Crown City.'),
      ],
    },
    palm: {
      start: [cross('Six days of black roads end at the palace walls. The sixth circle is already lit.', 'city')],
    },
    lucen: {
      start: [
        say('lucen', 'If I bow, will you stop calling me Your Highness? It makes the guards look round.'),
        aren('Will you read the names of everyone your father killed? Out loud, where the guards can hear?'),
        say('lucen', (f) =>
          f.banner
            ? 'Give me that brass tag. The quartermaster has to keep a copy of each return. Now I know where to start.'
            : 'I’ve been collecting the returns. Entire villages are missing. I’ll take every name you can give me.'
        ),
        say(
          'lucen',
          'Mother is dying. Father asked Veyra for moonleaf, and the gate closed before an answer came. He called that a declaration of war.'
        ),
        ask(
          'lucen',
          'I can get you into one locked room before the watch changes. Which?',
          reply('desk', 'Open the royal study. I want the letters.', 'desk', { key: 'desk' }),
          reply('vault', 'Open the vault. I want the gate ledger.', 'vault', { key: 'vault' })
        ),
      ],
      desk: [say('lucen', 'Mother writes in the margins when she disagrees with him. Some pages are nearly black.')],
      vault: [say('lucen', 'Take a rubbing. The figures were cut into the cover so nobody could tear them out.')],
    },
    desk: {
      start: [
        say(
          'elara',
          '“Edric, you sent a request on the day their river froze. When I was a girl it took six weeks to get a letter across our own river.”'
        ),
        say('elara', '“Ask again. And this time, please sign my name. It is my life you’re writing to them about.”'),
        aren('It’s still folded inside his journal. He never sent it.'),
      ],
    },
    vault: {
      start: [
        field(
          'Seven rings draw a cup apiece. Six draw a barrel. One drains an aquifer. During total eclipse the flow reverses for ninety heartbeats.'
        ),
        aren('There’s a second column. They pay exactly as much on the other side.'),
      ],
    },
    truth: {
      start: [
        say('cael', (f) =>
          f.suspicious
            ? 'You asked which side I came from. Veyra. The garden I described grows moonleaf.'
            : 'I was born in Veyra. I was the keeper at the other end of this gate.'
        ),
        aren('Was there a letter for the queen?'),
        say(
          'cael',
          'In my saddlebag. Our seer saw an army in the garden. I took the stones before I delivered the reply. I thought if nobody could cross, nobody would die.'
        ),
        say('bram', 'And when the first warden woke?'),
        say('cael', 'I hid. I have tried to find a kinder word for it.'),
        ask(
          'cael',
          'Only in total eclipse can we break all seven through the last one. Help me, and neither world can ever bleed the other dry.',
          reply('seal', 'Help Cael. Take the glassbreaker.', 'seal', { oath: 'seal' }),
          reply('open', 'Keep the gate intact. Take the tuning fork.', 'open', { oath: 'open' })
        ),
      ],
      seal: [
        voice(
          'I will help seal the gate. Not because you hid the choice well, Cael—because one starving circle could become another Willowmere.',
          'cael_seal'
        ),
      ],
      open: [
        voice(
          'You decided for two worlds and called it necessity. I will stop Edric, but I will not destroy the only door before both sides can speak.',
          'cael_open'
        ),
      ],
    },
    mara: {
      start: [
        say(
          'mara',
          'Mara Vell. Cinder if you’re shouting. Which you will be, in about thirty seconds. Meet the Starling.'
        ),
        aren('It’s a boat.'),
        say(
          'mara',
          'First working airship on the Hand, and he spots the boat. Yes. I built her for a flood. Then the water kept getting higher.'
        ),
        ask(
          'mara',
          'The watch is at the winch. We need to shed weight. The records or the spare fuel?',
          reply('proof', 'Keep the evidence. Fly on the wind.', 'wind', { proof: true }),
          reply('fuel', 'Hide the records here. Keep the fuel.', 'fuel', { fuel: true }),
          reply(
            'barge',
            'Let Mira float the records out below.',
            'both',
            { proof: true, fuel: true },
            { require: (f) => f.crew, hint: 'Mira must be travelling with you' }
          )
        ),
      ],
      wind: [
        say('mara', 'Good. I’ve wanted to try this with the engine off. You didn’t hear that.', { next: 'launch' }),
      ],
      fuel: [say('lucen', 'Under the floorboards, then. I’ll be here when the watch arrives.', { next: 'launch' })],
      both: [
        say('mira', 'Another requisition for the crown. I’m going to enjoy writing this one.', { next: 'launch' }),
      ],
      launch: [
        say('mara', 'Cut the forward line. Yes, that one. Now look down.', { cue: 'launch' }),
        aren('I can see all five fingers. From up here the Hand looks like it’s asking for something.', {
          cue: 'flight',
        }),
        say(
          'mara',
          (f) =>
            f.fuel
              ? 'Enough fuel for the return journey. If we have to turn back, tell me before you try anything heroic.'
              : 'We get one landing, Aren. The wind’s turning. Make sure it counts.',
          { cue: 'flight' }
        ),
        cross('The Starling rides the night wind north. A shadow begins to eat the moon.', 'frost', 'flight'),
      ],
    },
    anchor: {
      start: [
        say('cael', 'The fracture runs all the way through. One blow here and the other six stones will hear it.'),
        aren('If I lift this hammer, I’m the one who’ll have to explain it to Lucen.'),
        say('cael', 'We both will. I’ll stand beside you this time.'),
      ],
    },
    chime: {
      start: [
        field(
          'The fork vibrates against the ice. Six clear notes, a space, then the same six notes from very far away.'
        ),
        aren('There’s somebody there. Someone’s counting with us.'),
      ],
    },
    eclipse: {
      start: [
        say('edric', (f) =>
          f.audience
            ? 'Eleven days. Do you remember? We’ve used ten.'
            : 'One step back, boy. That stone is my wife’s last morning.'
        ),
        ask(
          'edric',
          'Give my guards one reason to let you near it.',
          reply(
            'letter',
            'Read Elara’s unsent letter aloud.',
            'letter',
            {},
            { require: (f) => f.desk && f.proof, hint: 'Bring the royal journal' }
          ),
          reply(
            'cost',
            'Show both columns of the ledger.',
            'cost',
            {},
            { require: (f) => f.vault && f.proof, hint: 'Bring the gate ledger' }
          ),
          reply('divert', 'Signal the Starling to draw them away.', 'divert')
        ),
      ],
      letter: [
        say('edric', 'She always signed herself Ellie. Even on the orders of succession. Let him through.', {
          next: 'last',
        }),
      ],
      cost: [
        say('edric', 'I was told we alone paid the cost. Captain, stand down. Let me see that.', { next: 'last' }),
      ],
      divert: [
        say(
          'mara',
          (f) =>
            f.fuel
              ? 'A little hot air over their heads. They’ll be chasing my shadow for a week.'
              : 'One good gust. You’ll have to make it count!',
          { cue: 'launch', next: 'last' }
        ),
      ],
      last: [
        voice(
          'No more choices made for people who never got a voice. This one is mine, and I know who it will cost.',
          'frostcrown_choice',
          { cue: 'eclipse' }
        ),
        ask(
          'bram',
          'The ledge is cracking under him. If you stop him now he’ll fall. If you let him cross, we follow.',
          reply(
            'break',
            'Strike the seam. Sever the worlds forever.',
            'break',
            {},
            { when: (f) => f.oath === 'seal' }
          ),
          reply(
            'tune',
            'Turn the stone away from him. Restore the gate ourselves.',
            'tune',
            {},
            { when: (f) => f.oath === 'open' }
          ),
          reply('follow', 'Let Edric cross. Go after him.', 'follow')
        ),
      ],
      break: [
        say('cael', 'Now!', { cue: 'break' }),
        aren('The ice gave way. I reached for him, Bram. I did.'),
        say('bram', 'I saw. Come away from the edge.', { set: { ending: 'severed' } }),
      ],
      tune: [
        aren('He slipped! Throw the line!', { cue: 'fall' }),
        say('bram', 'It won’t reach. Aren, look at me. You still have the fork.'),
        aren('Then help me hold it steady. If anyone can hear me, there’s a woman in Crown City who needs you.', {
          set: { ending: 'crown' },
        }),
      ],
      follow: [
        say('edric', 'Elara!', { cue: 'gate' }),
        say('bram', 'Aren! Both hands on the strap. Whatever’s on the other side, we go together.'),
        cross('The seven circles turn as one. A warm rain falls on the other side.', 'veyra'),
      ],
    },
    leaf: {
      start: [
        field(
          'Each silver leaf bears a paper tag. On the oldest, in careful Asterran letters, “For Elara. Keep the roots damp.”'
        ),
        aren('They had it ready. All this time.'),
      ],
    },
    keeper: {
      start: [
        say(
          'keeper',
          'That man in the red cloak pulled three plants out by the roots. I let him. In an hour they’ll be useless.'
        ),
        aren('Can you still save them?'),
        say(
          'keeper',
          'With soil and a good box. My daughter packed one when your letter came. She’s been taking it to the gate every morning.'
        ),
        aren('I’ve got a basket. Will that do?'),
        say('keeper', 'Willow? Even better. But I want his seal in exchange. No soldiers through my garden again.'),
      ],
    },
    mercy: {
      start: [
        say('edric', 'They turned black in my hands. I thought if I got here fast enough…'),
        aren('A keeper has a living plant for us. The price is your crown.'),
        say(
          'edric',
          'I read every return. Every name they sent me. I kept thinking when she was well I’d take her round the villages and we’d make it right.'
        ),
        ask(
          'edric',
          'Will you tell her that?',
          reply('honest', 'I’ll tell her what happened. All of it.', 'honest', { witness: true }),
          reply('face', 'You’ll tell her yourself, without the crown.', 'face')
        ),
      ],
      honest: [say('edric', 'Then start with my name. I gave the orders.', { next: 'accord' })],
      face: [
        say('edric', 'I’m frightened of her seeing me. I suppose that’s a poor excuse for keeping her waiting.', {
          next: 'accord',
        }),
      ],
      accord: [
        say('edric', 'Take my seal. Lucen is king. Tell the keeper that no one will cross without her leave.'),
        aren('Write it down. I’ll carry it.', { set: { ending: 'open' } }),
      ],
    },
  };

  // Coordinates are metres, with north along -Z. A route remains visible while locked.
  const places = {
    wood: ['Birchwood', 'The supper errand', 87, 39],
    willow: ['Willowmere', 'Names in ash', 82, 47],
    green: ['Greenwake', 'The reed ferry', 82, 76],
    ash: ['Ashfinger', 'The mill bell', 67, 29],
    cinder: ['Cinder Thumb', 'The fifth circle', 17, 67],
    city: ['Crown City', 'The unsent letter', 47, 48],
    frost: ['Frostcrown Isle', 'Ninety heartbeats', 47, 9],
    veyra: ['Veyra', 'A basket of soil'],
  };
  const site = (id, label, kind, x, z, lock = () => '', show = () => true) => ({ id, label, kind, x, z, lock, show });
  const need = (id, hint) => (f) => !f[id] && hint;
  const late = (f) => f.zone !== f.first;
  const early = (f) => !late(f);
  const afterVillage = [
    site(
      'secondAsh',
      'Mill road to Ashfinger',
      'sign',
      4,
      -20,
      need('mira', 'Help Mira first'),
      (f) => early(f) && f.zone === 'green'
    ),
    site(
      'secondGreen',
      'Towpath to Greenwake',
      'sign',
      4,
      -20,
      need('nell', 'Rescue the mill families'),
      (f) => early(f) && f.zone === 'ash'
    ),
    site('fire', 'Camp with Bram', 'bram', -6, -12, (f) => !(f.marker || f.owen) && 'Look for survivors', late),
    site('west', 'West to Cinder Thumb', 'sign', 4, -20, need('fire', 'Rest with Bram'), late),
  ];
  const zones = {
    wood: [
      site('copper', 'Coppercaps', 'cap', 2.05, 8.5),
      site('bell', 'Moonbells', 'cap', 8, 0),
      site('fox', 'Fox-ears', 'cap', -7, -8),
      site('sigil', 'Weathered sigil', 'sigil', -10, 3),
      site(
        'ridge',
        'Willowmere ridge',
        'sign',
        1,
        -19,
        (f) => !(f.copper && f.bell && f.fox) && 'Gather all three varieties'
      ),
    ],
    willow: [
      site('home', 'Memorial rail', 'rail', -4, 9),
      site('banner', 'Scorched banner', 'flag', 8, 6),
      site('bram', 'Bram Alder', 'bram', 2, 1, need('home', 'Read the memorial')),
      site('cael', 'Sir Cael · Rowanstead', 'cael', -4, -10, need('bram', 'Speak to Bram')),
      site('reed', 'Reed ferry', 'sign', 11, -18, (f) => f.first !== 'green' && 'Choose the reed ferry with Cael'),
      site('mill', 'Mill road', 'sign', -11, -18, (f) => f.first !== 'ash' && 'Choose the mill road with Cael'),
    ],
    green: [
      site('gauge', 'Tide staff', 'staff', -7, 7, undefined, early),
      site('mira', 'Mira Fen', 'mira', 4, -4, undefined, early),
      site('silt', 'Ferry ticket', 'book', -7, 7, undefined, late),
      site('owen', 'Owen', 'owen', 6, -3, need('silt', 'Check the ticket'), late),
      ...afterVillage,
    ],
    ash: [
      site('sluice', 'Sluice wheel', 'wheel', 8, 8, undefined, early),
      site('nell', 'Nell', 'nell', -4, -6, undefined, early),
      site('rope', 'Broken rope', 'rope', 8, 8, undefined, late),
      site('marker', 'Flood marker', 'staff', 5, -4, need('rope', 'Inspect the rope'), late),
      ...afterVillage,
    ],
    cinder: [
      site('vents', 'Steam vents', 'vent', -8, 5),
      site('king', 'King Edric', 'edric', 3, -8),
      site('palm', 'Road to Crown City', 'sign', -6, -19, need('king', 'Confront Edric')),
    ],
    city: [
      site('lucen', 'Prince Lucen', 'lucen', 0, 10),
      site('desk', 'Royal study', 'book', -12, 0, (f) => f.key !== 'desk' && 'Requires the study key'),
      site('vault', 'Gate vault', 'book', 12, 0, (f) => f.key !== 'vault' && 'Requires the vault key'),
      site('truth', 'Sir Cael', 'cael', -3, -7, (f) => !(f.desk || f.vault) && 'Read the royal evidence'),
      site('mara', 'Mara · Starling', 'mara', 6, -16, need('truth', 'Hear Cael’s confession')),
    ],
    frost: [
      site('anchor', 'Fracture ledge', 'sigil', -11, 2, (f) => f.oath !== 'seal' && 'Requires the glassbreaker'),
      site('chime', 'Resonance ledge', 'crystal', 11, 2, (f) => f.oath !== 'open' && 'Requires the tuning fork'),
      site(
        'eclipse',
        'Edric · Seventh circle',
        'edric',
        0,
        -11,
        (f) => !(f.anchor || f.chime) && 'Prepare your tool'
      ),
    ],
    veyra: [
      site('leaf', 'Moonleaf', 'leaf', -6, 7),
      site('keeper', 'Iven', 'keeper', 6, -2, need('leaf', 'Inspect the moonleaf')),
      site('mercy', 'Edric', 'edric', -3, -15, need('keeper', 'Talk to Iven')),
    ],
  };
  const optional = new Set(['sigil', 'banner', 'gauge', 'sluice', 'vents']);
  function sites(f) {
    return zones[f.zone]
      .filter((s) => s.show(f))
      .map((s) => ({
        ...s,
        locked: s.lock(f) || '',
        done: !!f[s.id],
        optional: optional.has(s.id),
      }));
  }
  function objective(f) {
    const remaining = sites(f).filter((s) => !s.locked && !s.done && !s.optional);
    if (f.zone === 'wood' && remaining[0]?.kind === 'cap')
      return 'Gather mushrooms · ' + (3 - remaining.length) + ' / 3';
    const next = remaining[0];
    if (!next) return endings[f.ending]?.[0] || 'Check your journal';
    if (next.id === 'fire') return 'Rest with Bram by the fire';
    if (next.kind === 'sign') return 'Travel · ' + next.label;
    return (cast[next.kind] ? 'Talk to ' : 'Inspect ') + next.label;
  }
  function epilogue(f) {
    const letters = [
      f.crew
        ? 'Mira’s first ferry back carries thirty-one people and a sack of grain marked “Return to sender”.'
        : f.saved === 'Greenwake'
          ? 'Mira sends a lock key for each of the thirty-one names on her ferry list.'
          : f.clear
            ? 'In Ashfinger, the first spring wheat comes from the sack Nell’s family carried through the spillway.'
            : 'Nell writes from Ashfinger. The seed from Crown City came just in time for sowing.',
      f.bird
        ? 'Every morning Bram sells me Piri’s wooden bird. Every night I leave it on his windowsill.'
        : f.told
          ? 'Bram has replaced that strap three times. I think he likes knowing I’ll be back for the fourth.'
          : 'Bram and I put up a rail at Mossreach. This time he lets me write the names.',
      f.courier
        ? 'I signed on for the winter road. My first letter is addressed to Nessa and Tomas Vale. I know where to leave it.'
        : 'I kept my promise. One winter at home, putting a roof on the first house in Willowmere. There’s room for twelve.',
    ];
    return letters.join(' ');
  }
  const api = { cast, endings, scenes, sites, places, objective, epilogue };
  if (typeof module !== 'undefined') module.exports = api;
  else root.AdventureStory = api;
})(globalThis);
