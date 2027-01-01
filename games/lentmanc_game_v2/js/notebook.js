// Aren's notebook only contains things he has already had a chance to learn.
const profiles = {
  aren: 'Nineteen. Good with a basket, less good at telling my parents what I want to do with my life.',
  bram: 'A woodcutter from Mossreach. He remembers a house by its beams and a family by the sounds that used to come out of it.',
  cael: 'He scattered the seven crystals. Even when he’s in pain he lines the corners of his maps up with the edge of the table.',
  mira: 'Lock keeper at Greenwake. Can tell which way a boat will drift by looking at the feet of the herons.',
  owen: 'He works the reed ferry. He keeps count in chalk because the paper gets wet.',
  ada: 'The baker at the North Oven in Crown City. Her little brother Kit was in Willowmere when the army arrived.',
  nell: 'Ashfinger’s miller. If she ever asks you to hold a rope, find out what’s at the other end.',
  edric:
    'King of Asterra. He knows the color of every sash under his command. I wish he knew as much about the villages.',
  lucen: 'The king’s son. In his own city he has to ask people to keep his name down.',
  elara: 'Queen of Asterra. Edric says the only medicine that can save her grows beyond the gate.',
  mara: 'She built the Starling. Apparently being willing to travel in a boat is enough to qualify as airship crew.',
  keeper:
    'Iven tends the garden on the far side of the gate. She taught her daughter to pack a plant for a long journey.',
};

export function knownPeople(state) {
  const speakers = new Set(['aren']);
  for (const entry of state.history) for (const line of entry.lines) speakers.add(line.speaker);
  speakers.delete('field');
  const f = state.facts;
  const updates = {
    aren: f.home && 'I lost Mum and Dad in Willowmere. I’m carrying their names with me on a strip of linen.',
    bram:
      f.bram &&
      'A woodcutter from Mossreach. The first warden took his wife and daughter. We’re walking together now.',
    cael:
      f.truth &&
      'A gate keeper from Veyra. He feared an invasion and scattered the seven crystals before his people’s reply could reach the queen.',
    mira: f.crew
      ? 'Lock keeper at Greenwake. We got thirty-one people out together. She’s travelling with us now.'
      : f.owen && 'Greenwake’s lock keeper. She stayed on the bank to get Owen’s ferry away safely.',
    edric:
      (f.audience || f.lucen) &&
      'King of Asterra. He’s risking the lives of his people for a chance to save his wife Elara.',
    lucen:
      f.lucen &&
      'Son of Edric and Elara. He wants the truth about the villages to come out, even if it implicates his father.',
    elara: f.lucen && 'Queen of Asterra. The only medicine that can save her is moonleaf, which grows in Veyra.',
  };
  if (f.dispatch) speakers.add('ada');
  if (f.bram) speakers.add('edric');
  if (f.owen) speakers.add('mira');
  if (f.refuge) speakers.add(f.first === 'green' ? 'nell' : 'mira');
  if (f.lucen || f.audience) speakers.add('elara');
  return [...speakers].map((id) => ({ id, description: updates[id] || profiles[id] }));
}

export function notes(f) {
  const entries = [];
  if (f.zone === 'wood') {
    entries.push([
      'The supper errand',
      'Mum needs coppercaps, moonbells and fox-ears. I promised to be back in Willowmere before the stew boils down.',
    ]);
  }
  if (f.sigil)
    entries.push(['Seven sockets', '“Share the thirst between the seven. One alone will drink the well.”']);
  if (f.home) entries.push(['A strip of linen', 'Nessa and Tomas Vale. I tied it around my wrist.']);
  if (f.banner)
    entries.push([
      'Brass tag',
      'A single unit served at both Mossreach and Willowmere. The quartermaster must have a record.',
    ]);
  if (f.dispatch)
    entries.push([
      'Kit’s letter',
      f.ada
        ? 'Delivered to Ada at the North Oven. She knew his writing at once.'
        : 'Six children escaped the fire. Kit wants his sister Ada at the North Oven in Crown City to know.',
    ]);
  if (f.first)
    entries.push([
      'The fork',
      f.first === 'green' ? 'We chose to warn Greenwake first.' : 'We chose to warn Ashfinger first.',
    ]);
  if (f.gauge) entries.push(['Reversed tide', 'Even a loaded grain barge will float inland.']);
  if (f.sluice) entries.push(['West sluice', 'Wedge the bent pin and turn the wheel three times.']);
  if (f.saved) entries.push(['Survivors', f.saved + ' made it out.' + (f.crew ? ' Mira came with us.' : '')]);
  if (f.refuge)
    entries.push([
      'Chalk directions',
      f.first === 'green'
        ? 'Nine millers at the quarry above Ashfinger. Nell asked for bread.'
        : 'Mira and eighteen others are sheltering at the lime kiln above Greenwake. They need food.',
    ]);
  if (f.ada)
    entries.push([
      'A cart of bread',
      f.relief
        ? 'Ada sent her second cart to the shelter marked in chalk.'
        : 'Ada is taking bread home to the children in Willowmere.',
    ]);
  if (f.vents) entries.push(['Steam pattern', 'Two short breaths, then a gap. Time enough to cross the seam.']);
  if (f.key && !f[f.key])
    entries.push([
      'Lucen’s key',
      'The watch will let us into the ' + (f.key === 'desk' ? 'western study' : 'eastern vault') + '.',
    ]);
  if (f.desk) entries.push(['Elara’s letter', 'She asked Edric to write again, in her own name. He never did.']);
  if (f.vault)
    entries.push([
      'Gate ledger',
      'Both worlds pay the same price. The flow reverses for ninety heartbeats during total eclipse.',
    ]);
  if (f.oath && !f.eclipse)
    entries.push([
      'The eclipse',
      f.oath === 'seal'
        ? 'I took the glassbreaker. Look for a fracture on the western ledge.'
        : 'I kept the tuning fork. Listen for the answering note on the eastern ledge.',
    ]);
  if (f.eclipse)
    entries.push([
      'The eclipse',
      f.ending === 'severed'
        ? 'The seven crystals shattered together.'
        : f.ending === 'crown'
          ? 'The fork held the gate open.'
          : 'We followed Edric through the gate.',
    ]);
  if (f.beacon)
    entries.push([
      'The courier signal',
      'One flash asks if anyone is there. Three flashes mean a reply is waiting.' +
        (f.answered ? ' Edric recognised the code.' : ''),
    ]);
  if (f.leaf) entries.push(['Moonleaf', 'Keep the roots damp. The old willow basket will do.']);
  if (f.outbox) entries.push(['Veyran post', 'A whole bag of letters to carry back across the gate.']);
  return entries.reverse();
}
