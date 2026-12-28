// Aren's notebook only contains things he has already had a chance to learn.
const profiles = {
  aren: 'Nineteen. Good with a basket, less good at telling my parents what I want to do with my life.',
  bram: 'A woodcutter from Mossreach. He remembers a house by its beams and a family by the sounds that used to come out of it.',
  cael: 'He scattered the seven crystals. Even when he’s in pain he lines the corners of his maps up with the edge of the table.',
  mira: 'Lock keeper at Greenwake. Can tell which way a boat will drift by looking at the feet of the herons.',
  owen: 'He works the reed ferry. He keeps count in chalk because the paper gets wet.',
  nell: 'Ashfinger’s miller. If she ever asks you to hold a rope, find out what’s at the other end.',
  edric:
    'King of Asterra. He knows the color of every sash under his command. I wish he knew as much about the villages.',
  lucen: 'The king’s son. In his own city he has to ask people to keep his name down.',
  elara: 'Queen of Asterra. Her husband keeps her letters folded inside his journal.',
  mara: 'She built the Starling. Apparently being willing to travel in a boat is enough to qualify as airship crew.',
  keeper:
    'Iven tends the garden on the far side of the gate. She taught her daughter to pack a plant for a long journey.',
};

export function knownPeople(state) {
  const speakers = new Set(['aren']);
  for (const entry of state.history) for (const line of entry.lines) speakers.add(line.speaker);
  speakers.delete('field');
  return [...speakers].map((id) => ({ id, description: profiles[id] }));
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
  if (f.first)
    entries.push([
      'The fork',
      f.first === 'green' ? 'We took the reed ferry to Greenwake.' : 'We took the high road to Ashfinger.',
    ]);
  if (f.gauge) entries.push(['Reversed tide', 'Even a loaded grain barge will float inland.']);
  if (f.sluice) entries.push(['West sluice', 'Wedge the bent pin and turn the wheel three times.']);
  if (f.saved) entries.push(['Survivors', f.saved + ' made it out.' + (f.crew ? ' Mira came with us.' : '')]);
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
  if (f.oath)
    entries.push([
      'The eclipse',
      f.oath === 'seal'
        ? 'I took the glassbreaker. Look for a fracture on the western ledge.'
        : 'I kept the tuning fork. Listen for the answering note on the eastern ledge.',
    ]);
  if (f.leaf) entries.push(['Moonleaf', 'Keep the roots damp. The old willow basket will do.']);
  return entries.reverse();
}
