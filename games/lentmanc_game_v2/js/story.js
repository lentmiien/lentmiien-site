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
    ada: 'Ada Reed · Baker',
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
  const places = {
    wood: ['Birchwood', 'Home before dark', 87, 39],
    willow: ['Willowmere', 'Names in ash', 82, 47],
    green: ['Greenwake', 'The reed ferry', 82, 76],
    ash: ['Ashfinger', 'The mill bell', 67, 29],
    cinder: ['Cinder Thumb', 'The fifth circle', 17, 67],
    city: ['Crown City', 'The missing reply', 47, 48],
    frost: ['Frostcrown Isle', 'Ninety heartbeats', 47, 9],
    veyra: ['Veyra', 'A basket of soil'],
  };
  const say = (speaker, text, extra) => ({ speaker, text, ...extra });
  const aren = (text, extra) => say('aren', text, extra);
  const field = (text, extra) => say('field', text, extra);
  const reply = (id, label, next, set, extra) => ({ id, label, next, set, ...extra });
  const ask = (speaker, text, ...options) => say(speaker, text, { options });
  const decide = (notice, ...args) => ({ ...ask(...args), notice });
  const voice = (text, id, extra) => aren(text, { voice: 'aren_' + id, ...extra });
  const cross = (text, zone, cue) =>
    field(text, { set: { zone }, cue, continueLabel: 'Travel to ' + places[zone][0] });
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
          'Inside the basket, a folded notice. “Winter couriers wanted. No horse required.” Dad has underlined that last bit twice.'
        ),
      ],
    },
    fox: {
      start: [
        aren('Fox-ears! And the handle held. Dad’s new willow is still green enough to smell.', { cue: 'gather' }),
        ask(
          'aren',
          'The winter post would take me away from Willowmere for months. What do I tell Mum and Dad tonight?',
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
          'Every strip on this rail names someone who died in the fire. Side by side, Nessa Vale and Tomas Vale. His still has a thumbprint in flour.'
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
        aren(
          'I’ll keep the tag. Somewhere in the king’s books there ought to be a list of what those two words cost.'
        ),
      ],
    },
    dispatch: {
      start: [
        field(
          'A letter sticks out of the village post box. “Ada Reed, North Oven, Crown City.” A child has drawn a loaf in place of a stamp.'
        ),
        field(
          'The flap won’t stay shut. “Ada, all six of us got out of the cellar. We’re in the orchard. Please come. Kit.”'
        ),
        aren((f) =>
          f.courier
            ? 'My first letter, then. Sorry about the corner, Kit. I’ll keep it dry from here.'
            : 'I can take one letter. I don’t need a winter contract for that.'
        ),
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
          'Your mother got six children into the root cellar. She went back for Tomas. That was when the soldiers put the crystal back in the circle.'
        ),
        say('bram', (f) =>
          f.dispatch
            ? 'Kit and the others crawled out through the coal chute. Your parents were still inside when the warden, that great stone beast, tore up the floor.'
            : 'A great stone beast tore up the floor. The soldiers called it a warden. The children crawled out through the coal chute. Your parents never made it out.'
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
          'King Edric’s taking more crystals up the road. A wounded knight called Cael is at Rowanstead. He knows where they’re going. Maybe we can get there first.'
        ),
        aren('Mum got six out. If we can do that for the next village, I’ll walk with you.'),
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
          'See the two lights on that ring? There used to be seven. Together they opened a gate from Asterra to a world called Veyra. I scattered the stones. Edric is putting them back.',
          { cue: 'circles' }
        ),
        say(
          'bram',
          'Each time a stone goes back, a warden wakes. Mossreach first, now Willowmere. Where’s the next one?',
          { next: 'questions' }
        ),
      ],
      questions: [
        ask(
          'cael',
          'Two patrols. Two more villages. We need to warn them before the wardens wake. What else do you need to know?',
          reply(
            'how',
            'What happens if he only puts some of them back?',
            'thirst',
            { thirst: true },
            { when: (f) => !f.thirst }
          ),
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
            : 'The circles draw water from the land. Seven share the cost. A lone stone will drain every well for miles.'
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
        decide(
          'Choose which village gets a warning',
          'bram',
          'We can reach both villages, but we can only warn one in time. Do we head for the canals at Greenwake or the mill at Ashfinger?',
          reply('green', 'Warn Greenwake before the army arrives.', 'green', { first: 'green' }),
          reply('ash', 'Get the mill families out of Ashfinger.', 'ash', { first: 'ash' })
        ),
      ],
      green: [
        say(
          'cael',
          'Take the reed ferry. Tell Mira the water will rise before the stone shines. Check the tide staff on the way.'
        ),
      ],
      ash: [
        say(
          'cael',
          'Take the mill road. Look for the sluice wheel on the near bank. If it still turns, Nell can empty the lane.'
        ),
      ],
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
        aren(
          'The king’s men are bringing a crystal. Its warden will tear up the canal bed. We have to move everyone.'
        ),
        say(
          'mira',
          'My brother can’t walk the bank. The ferry takes twelve and I’ve got thirty-one. I keep getting to twelve and starting again.'
        ),
        decide(
          'Choose how to evacuate Greenwake',
          'mira',
          'Where do I put the others?',
          reply(
            'tide',
            'Tow the grain barges on the reversed tide.',
            'boats',
            { crew: true },
            { source: 'gauge', require: (f) => f.gauge, hint: 'Read the tide staff' }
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
        aren((f) => (f.refuge ? 'Was that Mira? We found her message.' : 'What was her name?')),
        say('owen', (f) =>
          f.refuge
            ? 'She got out? Tell her I went back. Tell her I went back as soon as I could.'
            : 'Mira. Write that I went back. Her brother will ask.'
        ),
        aren((f) =>
          f.refuge
            ? 'She left a note. Nineteen at the lime kiln. Go on, Owen. Tell her yourself.'
            : 'I’ll write what she said about your rowing, too. He’ll know it’s her.'
        ),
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
        decide(
          'Choose how to free the mill families',
          'bram',
          'The warden’s between us and the lane. We can move the water or we can move the soldiers.',
          reply(
            'water',
            'Wedge the pin and drain the spillway.',
            'drain',
            { clear: true },
            { source: 'sluice', require: (f) => f.sluice, hint: 'Check the sluice wheel' }
          ),
          reply('rope', 'Ring the bell from the empty yard.', 'decoy')
        ),
      ],
      drain: [
        say('nell', 'I can see the steps! Come on, one hand on the rail. Even you, Gran.', { cue: 'drain' }),
        say('bram', 'Last one across has a sack of seed on his back. Reckons there’ll be a spring.', {
          set: { saved: 'Ashfinger' },
          cue: 'turn',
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
        aren((f) =>
          f.refuge
            ? 'Nell must have held on until the last of them got up to the quarry. How high did the water get?'
            : 'Somebody held on for a long time. Look, there’s a flood mark across the river.'
        ),
      ],
    },
    marker: {
      start: [
        say('bram', 'The miller used to mark every flood on this post. See that last cut? Higher than my hand.'),
        aren((f) =>
          f.crew ? 'Mira, can you get a boat under the beams?' : 'I have a lock key. Can we open the spillway?'
        ),
        say(
          'bram',
          'Too late for the houses. We can still clear the spillway so the river won’t take the farms. Give me a hand.',
          {
            cue: 'drain',
          }
        ),
      ],
    },
    refuge: {
      start: [
        field((f) =>
          f.first === 'green'
            ? 'On the back of a flour board, in chalk. “Mill families at the quarry. Nine so far. Send bread. Nell.”'
            : 'A ferry timetable, turned over. “Lock families at the lime kiln. Nineteen here. No food left. Mira.”'
        ),
        aren((f) =>
          f.first === 'green'
            ? f.rope
              ? 'The miller got out. That loop in the rope was hers.'
              : 'Someone made it out of the mill. There’s still time to help.'
            : f.silt
              ? 'Twelve on the ferry. Nineteen here. Mira got the rest up the hill.'
              : 'Someone made it up the hill. There’s still time to help.'
        ),
        say('bram', 'Take a rubbing. The next baker we find will want to know where to send a cart.'),
      ],
    },
    secondAsh: {
      start: [cross('You climb the old towpath. By the time you reach Ashfinger, the mill bell has stopped.', 'ash')],
    },
    secondGreen: { start: [cross('The road runs downhill to a ferry floating loose in the reeds.', 'green')] },
    fire: {
      start: [
        aren((f) =>
          f.dispatch
            ? 'Kit drew a loaf on this letter. One of Mum’s, with the three cuts. I’ve gone and made enough stew for six.'
            : 'I’ve made too much stew. I thought I was cooking for six.'
        ),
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
        say(
          'bram',
          'Look west. Two villages behind us and both circles lit. That makes four. Edric is taking the fifth stone to Cinder Thumb.'
        ),
        aren((f) =>
          f.crew
            ? 'Mira found a way through the basalt. This time we go straight to Edric. I want to hear why he thinks this is worth it.'
            : 'No more following him from one ruin to the next. At Cinder Thumb I’ll ask him myself. What’s on the other side that’s worth all this?'
        ),
      ],
    },
    west: {
      start: [cross('On the western thumb the trees give out. Steam rises through the road in pairs.', 'cinder')],
    },
    vents: {
      start: [
        field((f) =>
          f.king
            ? 'Two short breaths of steam. A pause long enough to cross. Half a red sash hangs from the rock.'
            : 'Two short breaths of steam. A pause long enough to cross. Under the hiss, a man is repeating a woman’s name.'
        ),
        aren((f) =>
          f.king ? 'He lost three engineers here. Did anyone ask their names?' : 'Elara. That’s the queen.'
        ),
      ],
    },
    king: {
      start: [
        say('edric', 'You there. Get off the seam. I’ve lost three engineers to it today.'),
        aren((f) =>
          f.orders
            ? 'I heard your men at Willowmere. “No witnesses.” My parents died there. Did you give that order?'
            : 'You lost my parents on Tuesday. Did anyone tell you?'
        ),
        say('edric', (f) =>
          f.orders
            ? 'I ordered them to clear the village. My officers swore to me the houses were empty.'
            : 'Willowmere. Yes. They told me the houses were empty.'
        ),
        ask(
          'bram',
          'He’s bringing the stone down. Aren, I’m stuck!',
          reply(
            'steam',
            'Count two breaths and cross to Edric.',
            'steam',
            { audience: true },
            { source: 'vents', require: (f) => f.vents, hint: 'Study the vents' }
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
        say(
          'bram',
          'A rider brought this under a white flag. Prince Lucen wants us at the archive in Crown City. Says he can get us ahead of his father.'
        ),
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
          'My mother, Queen Elara, is dying. Only moonleaf can save her, and it grows in Veyra. Father asked for some. The gate closed before an answer came.'
        ),
        say(
          'lucen',
          'He took the silence for a declaration of war. He’s on his way to the last circle on Frostcrown Isle. If we can show him he’s wrong, he might stop.'
        ),
        decide(
          'Only one room will open',
          'lucen',
          'We have time to open one room. Mother’s letters might change his mind. The vault will tell you what the gate costs us.',
          reply('desk', 'Open the royal study. I want the letters.', 'desk', { key: 'desk' }),
          reply('vault', 'Open the vault. I want the gate ledger.', 'vault', { key: 'vault' })
        ),
      ],
      desk: [say('lucen', 'Mother writes in the margins when she disagrees with him. Some pages are nearly black.')],
      vault: [say('lucen', 'Take a rubbing. The figures were cut into the cover so nobody could tear them out.')],
    },
    ada: {
      start: [
        say(
          'ada',
          'You’ve got willow ash on your coat. Was it bad? My little brother Kit was there for the harvest.'
        ),
        aren((f) =>
          f.dispatch
            ? 'Ada Reed? I have a letter for you. Kit and five other children made it to the orchard.'
            : 'My mother saved six children. I never got their names. Try the orchard, that’s where we used to wait out fires.'
        ),
        say('ada', (f) =>
          f.dispatch
            ? 'That backwards K. We practised that in flour on the kitchen table all summer. I’ll take the first cart home.'
            : 'Six chances are better than I had this morning. I’ll take the first cart home.'
        ),
        ask(
          'ada',
          'I’ve got a second cart full of bread. Who needs it most?',
          reply(
            'camp',
            'Show her the directions the survivors left.',
            'camp',
            { relief: true },
            { source: 'refuge', when: (f) => f.refuge }
          ),
          reply('home', 'Take it to Willowmere. Feed the children.', 'home')
        ),
      ],
      camp: [
        say('ada', (f) =>
          f.first === 'green'
            ? 'The quarry above Ashfinger. The driver knows that road. They’ll have warm bread by morning.'
            : 'The lime kiln above Greenwake. We used to buy our whitewash there. I’ll send the driver now.'
        ),
      ],
      home: [say('ada', 'I’ll take some dough, too. Let them shape their own. Kit makes very good hedgehogs.')],
    },
    desk: {
      start: [
        say(
          'elara',
          '“Edric, you sent a request on the day their river froze. When I was a girl it took six weeks to get a letter across our own river.”'
        ),
        say('elara', '“Ask again. And this time, please sign my name. It is my life you’re writing to them about.”'),
        aren('He never sent her second request. Cael closed the gate. He might know what happened to the first one.'),
      ],
    },
    vault: {
      start: [
        field(
          'Seven rings draw a cup apiece. Six draw a barrel. One drains an aquifer. During total eclipse the flow reverses for ninety heartbeats.'
        ),
        aren('Veyra pays exactly as much as we do. Did Cael know this when he shut the gate? I need to ask him.'),
      ],
    },
    truth: {
      start: [
        say('cael', (f) =>
          f.suspicious
            ? 'You asked which side I came from. Veyra. The garden I described grows moonleaf.'
            : 'I was born in Veyra. I was the keeper at the other end of this gate.'
        ),
        aren('Edric thinks Veyra refused to help Elara. Did anyone answer his request?'),
        say(
          'cael',
          'A courier was coming with a reply. Then our seer saw an army in the garden. I scattered the stones before the courier could cross. I thought if nobody could cross, nobody would die.'
        ),
        say('bram', 'And when the first warden woke?'),
        say('cael', 'I hid. I have tried to find a kinder word for it.'),
        say(
          'cael',
          (f) =>
            f.vault
              ? 'You saw the figures. With six circles lit, wells on both sides are running dry. Either all seven share the cost or we must put them all out.'
              : 'The circles draw water from both worlds. Seven share the cost safely. Six will drain the wells. We have to open the gate all the way or destroy it.',
          { cue: 'circles' }
        ),
        decide(
          'Your tool opens one ledge on Frostcrown',
          'cael',
          'At the eclipse, one blow on Frostcrown can shatter all seven forever. Or you can tune the last stone and keep the door open. Which tool will you take?',
          reply('seal', 'Help Cael. Take the glassbreaker.', 'seal', { oath: 'seal' }),
          reply('open', 'Keep the gate intact. Take the tuning fork.', 'open', { oath: 'open' })
        ),
      ],
      seal: [
        voice(
          'I will help seal the gate. Not because you hid the choice well, Cael—because one starving circle could become another Willowmere.',
          'cael_seal'
        ),
        say(
          'cael',
          'We need to reach the western ledge on Frostcrown ahead of him. Mara’s airship is our only chance.'
        ),
      ],
      open: [
        voice(
          'You decided for two worlds and called it necessity. I will stop Edric, but I will not destroy the only door before both sides can speak.',
          'cael_open'
        ),
        say(
          'cael',
          'Listen for the other side on Frostcrown’s eastern ledge. Mara’s airship can get us there before the eclipse.'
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
        decide(
          'Choose what leaves Crown City',
          'mara',
          'We’re too heavy to clear the wall. Bring the records to sway Edric, or keep enough fuel for a second flight?',
          reply('proof', 'Keep the evidence. Fly on the wind.', 'wind', { proof: true }),
          reply('fuel', 'Hide the records here. Keep the fuel.', 'fuel', { fuel: true }),
          reply(
            'barge',
            'Let Mira float the records out below.',
            'both',
            { proof: true, fuel: true },
            {
              source: 'mira',
              when: (f) => f.mira,
              require: (f) => f.crew,
              hint: 'Mira stayed with her brother',
            }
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
    beacon: {
      start: [
        field(
          'An old courier lamp faces the gate. A brass plate gives two signals. One flash asks “Is anyone there?” Three mean “A reply is waiting.”'
        ),
        aren('The wick is still good. One flash, then.', { cue: 'signal' }),
        field(
          'A pinprick of light in the ice. Once. Twice. A third time. Someone has been keeping watch on the other side.',
          { cue: 'answer' }
        ),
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
            { when: (f) => f.desk, require: (f) => f.proof, hint: 'You left the letter in Crown City' }
          ),
          reply(
            'cost',
            'Show both columns of the ledger.',
            'cost',
            {},
            { when: (f) => f.vault, require: (f) => f.proof, hint: 'You left the ledger in Crown City' }
          ),
          reply(
            'signal',
            'Show Edric the keeper’s answering light.',
            'signal',
            { answered: true },
            { source: 'beacon', when: (f) => f.beacon }
          ),
          reply('divert', 'Signal the Starling to draw the guards away.', 'divert')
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
      signal: [
        aren('Watch the ice. Three flashes. The courier code for a reply waiting.', { cue: 'answer' }),
        say(
          'edric',
          'I used to hold the lamp while Elara worked the shutter. Captain, let him pass. I want to see it again.',
          { next: 'last' }
        ),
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
        decide(
          'Decide the fate of the gate',
          'bram',
          (f) =>
            f.oath === 'seal'
              ? 'A blow will break the gate and the ice under Edric. Elara will lose her only cure. Or we let him cross and go after him.'
              : 'Turn the stone and we control the gate, but the ice under Edric will give way. Or we let him cross and go after him.',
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
    outbox: {
      start: [
        field(
          'The mail rack is full. A wedding invitation. A bill for a rowing boat. A child asking whether a dog will remember him.'
        ),
        aren((f) =>
          f.dispatch && f.ada
            ? 'I wish they could have seen Ada reading Kit’s letter. No one here should have to wait another winter.'
            : 'One answer for a queen, and all these other people waiting for theirs. I can make room in my bag.'
        ),
      ],
    },
    keeper: {
      start: [
        say('keeper', (f) =>
          f.answered
            ? 'You saw my lamp! Your king ran straight past it. He tore three plants out of the ground. In an hour they’ll be useless.'
            : 'That man in the red cloak pulled three plants out by the roots. I let him. In an hour they’ll be useless.'
        ),
        aren('Can you still save them?'),
        say(
          'keeper',
          'With soil and a good box. My daughter packed one when your letter came. She’s been taking it to the gate every morning.'
        ),
        aren('I’ve got a basket. Will that do?'),
        say(
          'keeper',
          'Willow? Even better. But Edric must give up his crown. Bring me his royal seal and a promise that no army will ever cross here.'
        ),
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
        aren(
          (f) =>
            f.outbox
              ? 'Write it down. I’ll carry it. There’s a whole bag of letters going home today.'
              : 'Write it down. I’ll carry it.',
          { set: { ending: 'open' } }
        ),
      ],
    },
  };

  // Coordinates are metres, with north along -Z. A route remains visible while locked.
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
    site('refuge', 'Chalk message', 'board', 10, -6, undefined, late),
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
      site('dispatch', 'Village post box', 'post', -9.5, 2),
      site('bram', 'Bram Alder', 'bram', 2, 1, need('home', 'Read the memorial')),
      site('cael', 'Sir Cael · Rowanstead', 'cael', -4, -10, need('bram', 'Speak to Bram')),
      site(
        'reed',
        'Reed ferry',
        'sign',
        11,
        -18,
        (f) => f.first !== 'green' && (f.first ? 'You chose Ashfinger first' : 'Choose a road with Cael')
      ),
      site(
        'mill',
        'Mill road',
        'sign',
        -11,
        -18,
        (f) => f.first !== 'ash' && (f.first ? 'You chose Greenwake first' : 'Choose a road with Cael')
      ),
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
      site('ada', 'Ada · North Oven', 'ada', -8, 9),
      site(
        'desk',
        'Royal study',
        'book',
        -12,
        0,
        (f) => f.key !== 'desk' && (f.key ? 'You chose the vault key' : 'Ask Lucen for a key')
      ),
      site(
        'vault',
        'Gate vault',
        'book',
        12,
        0,
        (f) => f.key !== 'vault' && (f.key ? 'You chose the study key' : 'Ask Lucen for a key')
      ),
      site('truth', 'Sir Cael', 'cael', -3, -7, (f) => !(f.desk || f.vault) && 'Read the royal evidence'),
      site('mara', 'Mara · Starling', 'mara', 6, -16, need('truth', 'Speak to Cael')),
    ],
    frost: [
      site('beacon', 'Courier lamp', 'lamp', 4, 10),
      site('anchor', 'Fracture ledge', 'sigil', -11, 2, (f) => f.oath !== 'seal' && 'You took the tuning fork'),
      site('chime', 'Resonance ledge', 'crystal', 11, 2, (f) => f.oath !== 'open' && 'You took the glassbreaker'),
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
      site('outbox', 'Waiting letters', 'post', 10, -7),
      site('keeper', 'Iven', 'keeper', 6, -2, need('leaf', 'Inspect the moonleaf')),
      site('mercy', 'Edric', 'edric', -3, -15, need('keeper', 'Talk to Iven')),
    ],
  };
  const optional = new Set([
    'sigil',
    'banner',
    'dispatch',
    'gauge',
    'sluice',
    'refuge',
    'vents',
    'ada',
    'beacon',
    'outbox',
  ]);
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
  // Count the stones Edric has returned, not the sites the player has visited.
  function crystals(f) {
    if (f.ending === 'severed') return 0;
    if (f.eclipse) return 7;
    if (f.palm) return 6;
    if (f.king) return 5;
    if (f.secondAsh || f.secondGreen) return 4;
    if (f.saved) return 3;
    if (f.ridge) return 2;
    return 0;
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
        ? 'I signed on for the winter road. One letter is addressed to Nessa and Tomas Vale. I know where to leave it.'
        : 'I kept my promise. One winter at home, putting a roof on the first house in Willowmere. There’s room for twelve.',
    ];
    if (f.ada) {
      const reunion = f.dispatch
        ? 'Kit and Ada send me a loaf with a backwards K baked into the crust.'
        : 'Ada finds Kit in the orchard on her third morning home.';
      const cart = f.relief
        ? ' Her second cart reaches the ' +
          (f.first === 'green' ? 'quarry above Ashfinger' : 'lime kiln above Greenwake') +
          ' before the snow.'
        : ' Six little bread hedgehogs come back from the orchard.';
      letters.splice(1, 0, reunion + cart);
    } else if (f.dispatch) {
      letters.splice(
        1,
        0,
        'I sent Kit’s letter on with a winter courier. I still look for an answer when I hear the cart.'
      );
    }
    if (f.outbox)
      letters.splice(
        -1,
        0,
        'The first reply to Veyra is three muddy paw prints and a very short note. “He remembers.”'
      );
    return letters.join('\n');
  }
  const api = { cast, endings, scenes, sites, places, crystals, epilogue };
  if (typeof module !== 'undefined') module.exports = api;
  else root.AdventureStory = api;
})(globalThis);
