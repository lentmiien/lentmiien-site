/* Hand-drawn silhouettes on the existing 64-pixel pack canvas. */
const wood = '#ab7850', brass = '#ebc481', ink = '#35404b', cream = '#f5e4ba', leaf = '#799a68';
const path = (d, fill) => `<path d="${d}" fill="${fill}"/>`;
const line = (d, stroke, width = 3) => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
const dot = (x, y, r, fill) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const gem = c => path('M8 27l10-13 23-4 15 15-23 29z', c) + path('M8 27l21 2 12-19-1 18-7 26z', '#29283960') + line('M18 16l10 11 12-15M12 26l16 2 21-3', cream, 2);
const coat = c => path('M24 12l8-5 8 5 15 36-13-2-10 9-10-9-13 2z', c) + path('M24 12q8 9 16 0l-8 34z', ink) + line('M20 22l-7 20m28-20 7 20', cream, 2) + dot(32, 23, 2, brass);
const fish = c => path('M7 35l12-10 12-4 9 1 15-8-2 16 4 10-16-2-10 7-14-1z', c) + path('M17 30l10-7-4-6 14 4 5 6z', c) + line('M17 36q7 7 15 2m-3-11q-4 6 0 12', '#314c60', 2) + dot(16, 33, 2, ink);
const bowl = c => path('M6 33q26-12 52 0-3 21-26 21T6 33', '#859596') + path('M7 32q25-15 50 0-22 12-50 0z', c) + line('M23 23q-5-6 1-13m8 11q-5-7 1-12m7 14q-4-5 1-11', cream, 2) + dot(26, 30, 2, leaf) + dot(38, 32, 2, '#a4654f');
const scroll = c => path('M10 20l30-11q8-3 11 5l5 25q2 9-7 12l-31 7z', c) + path('M10 20q6 3 9-1l7 29-7 4zM44 10q-5 4 0 8l9-1q-1-10-9-7z', '#6b50395e') + line('M23 25l14-5m-12 12 16-5m-14 12 11-3', ink, 2);
const ingot = c => path('M7 35l11-14 31-6 9 15-10 13-32 7z', c) + path('M7 35l32-7 10-13 9 15-11 13-31 7z', '#45393248') + line('M10 35l29-7 8-10m-8 10 7 12', cream, 2);
const berry = c => dot(24, 35, 11, c) + dot(40, 33, 11, c) + dot(32, 44, 10, c) + path('M29 26Q15 24 13 12q14 0 20 11 2-12 17-15 0 13-17 19z', leaf) + dot(20, 31, 2, cream) + dot(37, 30, 2, cream);
const loaf = c => path('M7 39q-1-12 15-22 19-11 31 0 9 9 0 22-9 10-31 13Q9 50 7 39z', c) + path('M9 40q20 9 45-11-3 18-31 23Q12 52 9 40z', '#7a503e') + line('M24 19l7 6m3-11 7 5m-25 9 7 5', cream, 3);
const sealMark = {
  dawnLens: 'M22 36q10-16 20 0m-20 4h20m-10-16v-5m-9 8-3-3m21 3 3-3',
  gloamLens: 'M37 20q-17 5-12 18 6 12 19 2-14 3-14-9 0-6 7-11z',
  tideSeal: 'M21 33q5-7 11 0t11 0m-22 6q5-7 11 0t11 0',
  starSeal: 'M32 19l3 9 9 3-9 3-3 10-3-10-9-3 9-3z',
  rootSeal: 'M32 20v19m0-9-7-5m7 2 7-6m-7 17-8 6m8-8 7 6m-7-3v6'
};
function spindle(c, thread) {
  return line('M11 52L52 11', wood, 4) + path('M14 37l23-22 13 12-23 23z', c) +
    line('M14 34l17 16m2-36 17 16', wood, 5) +
    line('M22 34l13 7m-9-12 13 7m-8-12 13 7', thread, 2);
}
function crossingKey(c, seal) {
  return line('M34 29L13 52m5-7 6 5m0-11 6 5', c, 6) +
    path('M37 5l15 5 7 15-10 12-17-3-9-12z', c) +
    dot(41, 21, 11, ink) + line(seal, cream, 2.4);
}
// Each day's glass phial has a different etched seal for identification without colour.
const dewMarks = {
  rimeDew: 'M32 25v18m-8-9h16m-14-6 12 12m-12 0 12-12',
  wispDew: 'M27 27h10l5 8-5 8H27l-5-8z',
  cairnDew: 'M22 41h20m-17-6h14m-10-6h6',
  silkDew: 'M35 25a10 10 0 1 0 6 16q-16-1-6-16z',
  galeDew: 'M32 24l9 9-9 12-9-12zM23 33h18',
  rustDew: 'M24 34a8 8 0 1 0 16 0 8 8 0 1 0-16 0m8-8v16m-8-8h16',
  veilDew: 'M21 35q11-13 22 0-11 13-22 0m11-3v6',
  voidDew: 'M21 28l5 6 6-9 6 9 5-6-3 13H24z',
  thornDew: 'M32 44V32m0 7-8-5m8 5 8-5m-12-6 4 4 4-4',
  arenaDew: 'M22 28q-3 16 12 17m8-17q3 16-12 17M21 33l6 2m16-2-6 2',
  hubDew: 'M32 23l3 8 8 3-8 3-3 8-3-8-8-3 8-3z',
  deltaDew: 'M28 40V28l11-3v12m-11 3h-5m16-3h-5',
  capDew: 'M22 39q10-18 20 0zM32 39v9',
  boneDew: 'M23 35l9 6 9-6m-9 6v7',
  spireDew: 'M22 36h12a3 3 0 1 0-3-3m-9 8h16a3 3 0 1 1-3 3',
  inkDew: 'M24 39a8 8 0 1 0 8-8 6 6 0 1 0 6 6 3 3 0 1 0-3 3',
  ashDew: 'M22 46l7-10 4 4 4-4 5 10zM32 35v-5',
  frostDew: 'M32 30v18m-8-14 16 10m-16 0 16-10',
  homeDew: 'M23 39q4-6 9 0t9 0m-18 6q4-6 9 0t9 0',
  reachDew: 'M25 47L38 33m-9 10-3-8m7 4-1-7m-3 11 8 2m-4-6h7',
  lightDew: 'M32 31v17M23 39h18M26 33l12 12m0-12L26 45',
  darkDew: 'M34 31q-12 5-8 12 4 8 13 1-10-2-5-13z',
  glassDew: 'M26 32h12L26 46h12z',
  loomDew: 'M35 30l-10 11h8l-4 7 10-11h-8z',
  bloomDew: 'M32 39q-10-10 0-8 10-2 0 8 10-10 8 0 2 10-8 0 10 10 0 8-10 2 0-8-10 10-8 0-2-10 8 0z',
  deepDew: 'M22 40h5l3-8 4 14 3-6h5'
};
function dewIcon(item) {
  return path('M25 6h14v12H25z', wood) + path('M23 12h18v10q15 10 11 24-5 15-20 13Q9 60 12 39q1-9 11-17z', '#c9f5fa') +
    path('M18 32q7-5 14-2t14-1q12 23-14 27-23-2-14-24z', item.color) +
    line('M23 14h18m-15 6h12', brass, 5) + line('M18 33l4-5m5-3 2-1', '#fff', 3) +
    line(dewMarks[item.key], ink, 2);
}
function highwaterPad(c, bloom) {
  const mark = bloom ? path('M0-2Q-9-17 0-15 9-17 2-2 17-9 15 0 17 9 2 2 9 17 0 15-9 17-2 2-17 9-15 0-17-9 0-2Z', cream)
    : line('M-15 0h7l4-11 7 22 5-11h7', cream, 3);
  return path('M3 32l29-17 29 17v8L32 56 3 40z', bloom ? '#8e3758' : '#284768') +
    path('M3 32l29-17 29 17-29 17z', c) + '<g transform="translate(32 32) scale(1 .55)">' +
    dot(0, 0, 19, bloom ? '#ca6075' : '#216583') + mark + '</g>';
}
function itemArt(item) {
  const c = item.color;
  const local = /^(rime|wisp|cairn|silk|gale|rust|veil|thorn|void)(Gem|Heart|Meal|Bow|Charm)$/.exec(item.key);
  if (local) {
    const mark = line(dewMarks[local[1] + 'Dew'], ink, 2);
    if (local[2] === 'Charm') return line('M12 8l12 14m28-14L40 22', brass, 5) +
      dot(32, 34, 21, brass) + dot(32, 34, 18, ink) + dot(32, 34, 15, c) + mark + dot(32, 55, 4, c);
    if (local[2] === 'Gem') return gem(c) + mark;
    if (local[2] === 'Heart') return path('M32 56L8 32Q5 6 32 17Q59 6 56 32Z', c) + mark;
    if (local[2] === 'Meal') return bowl(c) + line('M17 32q12 6 29 0', cream, 2);
    if (/cannon|gun|repeater/.test(item.name))
      return path('M8 45l30-30 12 12-31 29z', c) + line('M36 14l15 15M41 9l15 15M23 35l10 10', brass, 5) +
        path('M22 45l14 1-1 12-6 1z', wood);
    if (item.name.includes('sling')) return line('M16 14l12 27 1 15m-1-15 20-24', wood, 6) +
      line('M16 14l12 15 20-12', brass) + dot(29, 27, 8, c);
    return line('M10 50Q3 5 53 12', c, 6) + line('M10 50l43-38M9 9l44 44', brass, 2) +
      path('M6 6l13 4-9 8z', cream);
  }
  if (dewMarks[item.key]) return dewIcon(item);
  if (sealMark[item.key]) return path('M31 6l21 11 5 23-16 16-25-3L6 32l9-20z', '#6d665d') + path('M31 11l16 8 5 19-13 13-20-2-8-17 8-16z', c) + line(sealMark[item.key], ink, 3);
  switch (item.key) {
    case 'spirePortal': case 'inkPortal': {
      const sky = item.key === 'spirePortal';
      return path('M3 32l29-17 29 17v8L32 56 3 40z', sky ? '#906335' : '#4d337a') +
        path('M3 32l29-17 29 17-29 17z', c) + '<g transform="translate(32 32) scale(1 .55)">' +
        dot(0, 0, 21, sky ? '#2d6d72' : '#513a82') +
        (sky ? path('M0-19L4-5 19 0 4 5 0 19-4 5-19 0-4-5Z', c) + dot(0, 0, 3, cream) :
          line('M-15 0A15 15 0 1 0 0-15 11 11 0 1 0 11-4 7 7 0 1 0 4 3', c, 4)) + '</g>';
    }
    case 'solsticePick': return line('M10 54l30-36', '#784a42', 7) +
      line('M16 47l5 4m0-10 5 4m-1-10 5 4', brass, 3) +
      path('M7 18Q24 1 41 14L35 25Q27 15 7 18Z', '#f16844') +
      path('M35 25l6-11q17 8 15 33Q46 29 35 25Z', '#7dccfc') +
      line('M12 16q14-8 22-3m9 5q9 7 11 20', cream, 2) + dot(37, 19, 7, brass) + dot(37, 19, 3, ink);
    case 'capKey': return crossingKey(c, 'M34 21q7-13 14 0zM41 21v6');
    case 'boneKey': return crossingKey(c, 'M35 18l6 6 6-6m-6 6v4');
    case 'capDrop': return path('M32 5Q71 52 32 58-7 52 32 5Z', c) + line('M19 37l10-17m-9 24 3 4', cream, 4);
    case 'capWing': return path('M12 53Q5 15 57 6 48 51 12 53Z', c) + line('M12 53l36-38M24 41V25m9 7h10', cream);
    case 'capVeil': return path('M7 49l13-36h24l13 36-12 6-13-7-13 7z', c) + line('M20 13h24M20 12l-5-6m24 8 8-8', brass, 4);
    case 'boneTooth': return path('M9 16q12-16 41-3 3 26-29 45 14-27-12-42Z', c) + line('M13 20l36-4', brass, 4);
    case 'boneDisc': return path('M6 13l21 6 5-14 6 14 20-6-9 26 4 14-21-6-21 6 4-14z', c) + dot(32, 33, 12, cream) + dot(32, 33, 6, ink);
    case 'bonePearl': return dot(32, 32, 25, c) + dot(24, 21, 7, cream) + line('M24 49q20 4 24-13', '#414391', 3);
    case 'foxFire': return path('M31 4Q6 27 17 43L7 32Q9 61 36 56T51 16l-7 15Z', c) + dot(32, 42, 10, cream);
    case 'cinnabar': return path('M7 43L18 9l14 21L49 7l8 38-24 12z', c) + line('M18 13l14 40L48 10', cream);
    case 'capHeart': case 'boneHeart': return gem(c) + line('M19 25l13 12 13-12m-13 12v9', cream, 4);
    case 'capSling': return line('M10 54l21-22-2-23m2 23 23 2', wood, 8) + line('M29 9l25 25', cream, 3) + dot(42, 22, 9, c);
    case 'boneLance': return line('M10 54l32-32', ink, 14) + line('M9 48l29-29', brass, 6) +
      path('M29 15L59 5 49 36l-5-16z', c) + line('M12 35l17 17', cream, 4);
    case 'spireKey': return crossingKey(c, 'M34 22h9q7 0 4-5t-6 1m-2 9h5');
    case 'inkKey': return crossingKey(c, 'M35 21a6 6 0 1 0 6-6 4 4 0 1 0 4 4');
    case 'spireReed': return line('M13 51l35-39', c, 10) + line('M20 49l-6-6m34-24-6-6', brass, 5) +
      dot(27, 35, 2, ink) + dot(33, 28, 2, ink) + dot(39, 22, 2, ink) + line('M10 54l4-4', cream, 5);
    case 'spireVane': return line('M32 12v43m-9 0h18', wood, 5) + dot(32, 10, 5, c) +
      path('M5 27l19-11-3 8h23l10-8v22l-10-8H21l3 8z', c) + dot(32, 27, 4, cream);
    case 'spireBell': return dot(32, 50, 8, brass) + line('M26 14q6-16 12 0', brass, 4) +
      path('M9 47Q16 41 17 26a15 15 0 0 1 30 0q1 15 8 21z', c) +
      line('M12 44h40m-31-8h22', '#d6814b', 3) + line('M22 29q0-8 5-10', '#fff', 3);
    case 'inkPen': return path('M11 55l6-23 15-15 15 15-15 15z', c) +
      path('M32 17L45 4l15 15-13 13z', '#6d599d') +
      line('M11 55l16-16', ink, 2) + dot(28, 38, 4, ink) + line('M28 20l16 16', brass, 4);
    case 'inkScroll': return path('M13 14h38l-5 33H8z', c) + line('M16 14h34M9 47h36', '#c0916b', 11) +
      dot(15, 14, 5, cream) + dot(9, 47, 5, cream) + line('M33 15l-6 36', '#893d62', 4);
    case 'inkStamp': return path('M21 29Q12 12 32 5q20 7 11 24l5 9H16z', c) +
      path('M16 35h32l7 16H9z', wood) + line('M11 53h42', '#af6dda', 4) + dot(27, 21, 3, ink) + dot(37, 21, 3, ink);
    case 'stormBrass': return ingot(c) + path('M34 12L20 33h10l-4 14 17-24H32z', '#fff5cf');
    case 'irisOpal': return gem(c) + path('M30 14l11 16-11 16-8-16z', '#74fce2') + dot(31, 28, 4, cream);
    case 'irisGlass': return path('M19 11h37L45 49H8z', c) + line('M21 16h29L41 44H13zm6 15 9-10m-7 17 14-17', '#adfff1', 2);
    case 'spireRifle': return path('M5 47l19-15 7 6-7 6-7 15z', wood) +
      line('M25 36l27-27', ink, 9) + line('M25 32l24-24m-10 8 8 8m-2-14 8 8', c, 4) +
      line('M18 27l10-10M15 26l5 5m6-16 5 5', brass, 5) + dot(29, 34, 6, c) + dot(29, 34, 3, cream);
    case 'inkBowgun': return line('M11 53l32-33', '#604f99', 9) +
      line('M14 14l10 26 26 10M20 17l10 17 17 10', cream, 2) +
      path('M6 17Q14 2 34 15l9 5 6 10q13 20-2 28 6-15-12-29Q21 11 6 17Z', c) +
      line('M27 37l24-24', brass, 3) + path('M55 9l-4 14-10-10z', c) + dot(28, 36, 5, '#c583fc');
    case 'spireMail': return coat(c) + path('M8 27l6-12 13 2-6 9zm48 0-6-12-13 2 6 9z', '#759599') +
      line('M18 25l14 7 14-7m-27 8 13 6 13-6m-23 9 10 5 10-5', cream, 3);
    case 'inkCoat': return coat(c) + path('M23 15L38 40l-6 14-15-21z', '#4b3c69') +
      line('M20 24q5 8 9 2 4 6 8 0 4 6 8 0M22 33q5 7 9 1 4 6 8 0m-12 8 6 3 6-5', '#91efd7', 3);
    case 'spireHeart': return gem(c) + line('M19 26l12 8 12-8M21 33l10 7 10-7', cream);
    case 'inkHeart': return gem(c) + line('M20 29a11 11 0 1 0 11-11 8 8 0 1 0 8 8 4 4 0 1 0-4 4', cream);
    case 'giltSailfin': return fish(c) + path('M16 27Q22 9 46 7l-6 18z', '#e88342') +
      line('M21 23l11-10m-4 10 10-11m-3 12 6-9M19 37l16-4', cream, 2);
    case 'chord': return gem(c) + line('M20 29v7m6-12v16m6-20v23m6-18v11', cream, 2);
    case 'ariaHeart': return path('M31 56L6 30Q5 3 31 16Q59 1 57 28Z', c) + line('M27 38V25l12-4v13m-12 4h-5m17-4h-5', cream);
    case 'chorusStew': return bowl(c);
    case 'glowLoach': return fish(c) + line('M10 36L4 43m10-5-6 10M25 31l12-3', cream, 2) + dot(43, 22, 4, brass);
    case 'glazeCarp': return fish(c) + line('M31 20l4 8-6 6 4 8m2-14 9-3', brass);
    case 'auroraChar': return fish(c) + line('M22 33q10-12 25 0m-23 3q10-10 20 0', '#458890', 2);
    case 'honeyBarb': return fish(c) + line('M23 27l6 14m0-16 6 15m1-15 5 12', ink, 4);
    case 'jadeGar': return fish(c) + path('M4 33l14-4-3 9zM35 25l10-17v15z', c) + line('M21 36l17-7', '#336747');
    case 'silkMinnow': return fish(c) + line('M38 23Q53 3 57 14M38 38q16 20 22 7', '#dc66af', 3);
    case 'kiteMarlin': return fish(c) + path('M1 30l18 2v5zM20 25L41 5l1 19z', '#325d9e') + line('M27 22l10-10', cream);
    case 'rivetCat': return fish(c) + line('M11 36Q4 36 4 46m9-8q-3 8-1 13M39 24l-7 17', ink, 2) + dot(37, 31, 3, brass);
    case 'mirrorSole': return fish(c) + dot(19, 37, 2, ink) + path('M30 23l8 8-8 9-7-9z', cream);
    case 'underworldKey': return line('M17 47l22-22M14 44l7 7m0-14 7 7', brass, 7) +
      dot(43, 20, 14, c) + dot(43, 20, 8, ink) + path('M43 12l5 8-5 8-5-8z', cream);
    case 'moonScale': return fish(c) + path('M19 24l8-17 14 17zM20 40l6 14 12-14z', '#93f4e7');
    case 'emberOpal': return gem(c) + path('M32 19l7 19-7 6-8-6z', cream);
    case 'ghostJade': return gem(c) + line('M22 35l10-10 10 10-10 8z', cream, 3);
    case 'starSpinel': return gem(c) + path('M32 18l4 10 10 4-10 4-4 10-4-10-10-4 10-4z', cream);
    case 'deepIolite': return gem(c) + line('M23 28l9 9 9-9M26 37l6 6 6-6', cream, 3);
    case 'roseFin': return fish(c) + path('M20 25l11-14 2 7 10-7-4 13zM24 42l11 11 2-13z', '#ed4564');
    case 'lyreBass': return fish(c) + line('M41 24q8-14 17-12M40 38q10 14 18 8', brass);
    case 'inkPuffer': return path('M43 31l14-12v26l-14-6zM14 22l-3-10 13 4 7-9 6 10 10-5-2 13-8 21 1 11-12-6-9 6-1-12z', '#69c9be') +
      dot(28, 33, 20, c) + path('M10 39q16-8 34-1-18 25-34 1Z', cream) +
      dot(17, 29, 3, ink) + dot(28, 22, 3, '#524380') + dot(35, 29, 3, '#524380');
    case 'sailfinPie': return loaf(c) + line('M14 36l18-19m-8 25 22-23M17 26l16 15m-6-22 15 17', cream, 3);
    case 'inkChowder': return bowl(c) + dot(36, 34, 4, '#8ce5d4') + dot(25, 36, 3, cream);
    case 'starcake': return path('M6 44q26-14 52 0-1 12-26 12T6 44', '#93c5dc') +
      path('M11 27q21-14 42 0v16q-20 15-42 0z', '#a45334') +
      path('M11 36q21 11 42 0v5q-21 11-42 0z', c) +
      path('M10 31v-6q22-15 44 0v8q-4 6-9 0-6 13-11 3-7 6-11-3-6 8-13-2z', '#fffaee') +
      path('M32 4l4 9 10 1-8 7 2 10-8-5-9 5 2-10-7-7 10-1z', c) +
      dot(41, 28, 4, '#cf334f') + dot(47, 25, 3, '#ef4860');
    case 'winterCharm': return line('M13 7l19 18L51 7', brass, 4) +
      dot(32, 37, 21, brass) + dot(32, 37, 18, '#1b4e76') +
      [0, 60, 120, 180, 240, 300].map(a => '<g transform="rotate(' + a + ' 32 37)">' +
        line('M32 37V21m-5 4 5 5 5-5', c, 2.5) + '</g>').join('') + dot(32, 37, 4, '#fff');
    case 'eventToken0': return path('M32 5l8 17 19 3-14 14 3 18-16-9-17 9 4-18L5 25l19-3z', c) +
      line('M32 16l5 11 11 1-9 9 2 10-9-5-10 5 3-10-9-9 11-1z', '#fff', 3) +
      dot(31, 31, 2, '#e57130');
    case 'eventToken1': return path('M31 41Q24 33 12 34q4-10-7-18 12 1 16-7 1 10 13 12-5 13-3 20z', c) +
      path('M32 41q5-10 4-19 10 2 12-11 3 11 12 10-10 6-7 16-10-4-21 4z', '#65bf73') +
      line('M18 21l14 22 15-17', '#c0e582', 2) + dot(25, 43, 7, '#d82e45') +
      dot(39, 41, 7, '#ed4757') + dot(33, 51, 7, '#bd2540') + dot(22, 41, 2, cream);
    case 'eventToken2': return path('M26 29L12 56l11-6 3 8 6-26 10 26 3-9 11 4-17-27z', '#95acd6') +
      path('M32 24Q5-4 6 28q0 16 26 4 26 12 26-4 1-32-26-4z', c) +
      line('M13 26q4-4 14 2m10 0q10-6 14-2', '#758bbc', 4) + dot(32, 28, 7, '#fff');
    case 'eventToken3': case 'eventToken4': case 'eventToken5': {
      const mark = {
        eventToken3: dot(32, 31, 5, cream) + line('M32 21v2m0 16v2M22 31h2m16 0h2', cream, 2),
        eventToken4: line('M32 22v18m-8-14 16 10m-16 0 16-10', '#fff', 2.8),
        eventToken5: path('M36 21Q21 26 26 36q6 10 15 0-12-1-5-15z', cream)
      };
      return line('M26 18V12a6 6 0 0 1 12 0v6', brass, 4) + dot(32, 50, 7, brass) +
        path('M11 45q6-5 6-15a15 15 0 0 1 30 0q0 10 6 15v6H11z', c) +
        line('M11 46h42', cream, 3) + mark[item.key];
    }
    case 'ashKey': return crossingKey(c, 'M34 26l5-10 3 5 3-4 3 9z');
    case 'frostKey': return crossingKey(c, 'M41 14v14m-6-11 12 8m-12 0 12-8');
    case 'capBow': case 'boneBow':
    case 'spireBow': case 'inkBow':
    case 'ashBow': case 'frostBow': return dot(34, 27, 20, c) + dot(34, 27, 12, ink) + line('M23 42l-9 10M30 17l-6 5', c, 7);
    case 'capBit': case 'boneBit':
    case 'spireBit': case 'inkBit':
    case 'ashBit': case 'frostBit': return line('M46 15L12 49m7-7 9 9m0-18 9 9', c, 8) + line('M45 13L16 42', cream, 2);
    case 'ashHorn': return path('M9 12q1 39 47 23L44 55Q3 54 9 12z', c) + line('M41 55l15-20M24 47l5-10', brass, 4);
    case 'ashBellows': return path('M12 52l6-27 18-16 19 19-17 18z', c) + line('M9 55l16-19 19-17M19 28l17 17', cream, 5);
    case 'ashBrand': return line('M10 54l24-24', wood, 7) + line('M24 20l12 12 18-18-13-6-17 12z', c, 6);
    case 'frostQuill': return path('M16 44Q10 20 55 7Q51 49 16 44z', c) + line('M9 55L46 17m-20 22 13-4', brass, 3);
    case 'frostMap': return scroll(c) + line('M34 32l10 10m0-10L34 42', '#b35435', 3);
    case 'frostSeal': return dot(32, 22, 14, c) + path('M24 28h16l8 18H16z', c) + line('M12 48h40', brass, 8);
    case 'capWrit': case 'boneWrit':
    case 'spireWrit': case 'inkWrit':
    case 'ashWrit': case 'frostWrit': return scroll(c) + dot(39, 39, 9, ink) + line('M34 39l4 4 6-10', cream);
    case 'fireRuby': case 'starQuartz': return gem(c) + line('M31 19l-6 12 7 11 6-11z', cream, 2);
    case 'galeBronze': case 'polarSilver': case 'rubySteel': return ingot(c);
    case 'ramHeart': case 'owlHeart': return gem(c) + path('M21 26q2-10 11-3 9-7 11 3l-11 14z', cream);
    case 'sunMaul': return line('M10 55l33-34', wood, 7) + path('M18 16L32 4l27 27-13 14z', c) + line('M24 11l27 27', cream, 5);
    case 'winterStaff': return line('M10 55l36-36', brass, 6) + dot(44, 19, 15, c) + line('M44 8v22m-9-16 18 10m-18 0 18-10', ink, 2);
    case 'silverRuff': case 'rubyScale': return coat(c) + line('M17 21l15 12 16-12m-34 8 18 14 19-14', cream, 4);
    case 'bloomPortal': return highwaterPad(c, true);
    case 'deepPortal': return highwaterPad(c, false);
    case 'bloomKey': return crossingKey(c, 'M41 28V17m0 6q-8 0-8-6 8 0 8 6 0-6 8-6 0 6-8 6');
    case 'deepKey': return crossingKey(c, 'M32 22h5l2-6 4 10 2-4h4');
    case 'wayfinder': return line('M26 13q0-9 6-9t6 9', brass, 3) + dot(32, 34, 23, c) + dot(32, 34, 19, ink) +
      path('M32 17l3 13 14 4-14 4-3 13-3-13-14-4 14-4z', '#6f95a5') + path('M18 48l10-18 7 8z', cream) +
      path('M46 20L35 38l-7-8z', '#ff7e59') + dot(32, 34, 3, brass);
    case 'emberBrooch': return dot(32, 33, 22, brass) + dot(32, 33, 18, ink) +
      path('M31 10q17 11 10 22l7-4q2 22-15 21-24 0-12-24 2 7 7 7 9-6 3-22z', c) +
      path('M32 32q14 14 0 17-11-1 0-17z', cream);
    case 'larkAnklet': return line('M15 31q12-12 29-6t2 16Q28 50 16 42t-1-11z', brass, 5) +
      path('M26 34Q9 30 7 8q6 10 25 12l-4 3 11 1z', c) + line('M11 15l12 11', cream, 2) +
      dot(32, 44, 9, c) + path('M32 36l4 8-4 8-4-8z', cream);
    case 'downPin': return path('M19 43q-6-13 6-25l5 7 1-11q10-6 26-8-2 14-10 25l-13 3 8 2q-8 13-23 7z', c) +
      line('M9 55l39-39', cream, 3) + dot(18, 46, 6, brass) + dot(18, 46, 3, ink);
    case 'poppyLocket': return line('M12 9l20 25L52 9', brass, 3) + [0, 72, 144, 216, 288].map(a =>
      '<g transform="rotate(' + a + ' 32 39)">' + dot(32, 29, 10, c) + '</g>').join('') +
      dot(32, 39, 8, ink) + line('M32 34v10m-5-5h10', cream, 3);
    case 'thornBand': return path('M9 40l-3-22 14 10 1-17 11 14L43 9l1 19 14-10-4 22-22 10z', brass) +
      path('M8 18l14 13-1-20 11 16 11-18-1 22 16-13-14 19-12 6-13-6z', c) +
      path('M32 20l7 15-7 12-7-12z', ink) + path('M32 26l4 9-4 7-4-7z', cream);
    case 'pearlGuard': return line('M12 29a20 20 0 1 0 40 0', brass, 8) + path('M5 24L32 9l27 15-15 14-12 3-12-3z', c) +
      dot(32, 24, 16, brass) + dot(32, 24, 13, '#1e3458') + dot(27, 20, 4, cream) +
      line('M34 33q5-1 6-6', c, 3);
    case 'nectar': return path('M11 25l11-8 10 6 12-6 10 8v13l-12 8-9-5-11 6-11-9z', c) +
      line('M11 25l11 6 10-8 11 7 10-5m-31 6v15m21-16v15', cream, 2) + dot(32, 11, 5, c);
    case 'nightOpal': return gem(c) + path('M32 15l11 16-11 15-11-15z', '#3166a2') +
      path('M32 18l3 10 8 3-8 3-3 9-3-9-8-3 8-3z', cream);
    case 'sunSilk': return spindle(c, cream) + path('M45 25l2 6 7 2-7 2-2 6-2-6-7-2 7-2z', cream);
    case 'lunarPearl': return dot(32, 32, 21, '#5a71af') + dot(30, 30, 19, c) +
      path('M32 12a17 17 0 1 0 15 25Q23 41 32 12z', cream) + dot(39, 22, 4, '#fff');
    case 'nectarBow': return line('M12 49Q9 27 24 22T49 9', wood, 5) + line('M12 49L49 9', brass, 1.8) +
      path('M12 43Q1 21 13 15l7-2-4 10 14-9 15-2-10 9-12 3-6 5z', c) + dot(21, 24, 4, cream) +
      line('M12 19l35 29', brass, 2) + path('M52 52l-14-4 9-9z', c);
    case 'petalCoat': return coat(c) + path('M11 48l10-9 7 11-5-21-5-2zM53 48L43 39l-7 11 5-21 5-2z', '#b54968') +
      line('M23 16l14 22m3-21L26 39m-4-5h20', cream, 2);
    case 'opalLance': return line('M8 56L44 19', '#428197', 6) + path('M27 30L42 9l16-5-5 17-20 16z', c) +
      line('M28 24l12 13m-15-9 11 12M32 32L53 9', cream, 2) + dot(33, 31, 4, brass);
    case 'abyssPlate': return coat(c) + path('M15 13l16 8 18-8 9 15-10-2-4 16-12 10-13-10-4-16-9 2z', ink) +
      line('M14 19l18 9 18-9M19 27l13 8 13-8M22 36l10 6 10-6', '#8affeb', 3) + dot(32, 26, 4, brass);
    case 'bloomHeart': return gem(c) + path('M23 25q4-12 10 2 8-12 10-2 1 6-10 15-11-9-10-15z', '#fff5ac');
    case 'deepHeart': return gem(c) + line('M19 30h7l4-10 4 18 3-8h7', cream, 3);
    case 'ashFan': return path('M28 49L6 17Q13 11 20 15 31 5 37 13 51 9 59 21L33 51z', c) +
      line('M10 21q24-8 44 3M31 48L21 15m10 33 3-34m-3 34 18-30', cream, 2) + dot(31, 48, 6, brass);
    case 'tideHarp': return line('M9 14q11 42 43 38L47 12Q26 25 9 14z', c, 6) +
      line('M20 18v14m8-12v21m8-23v28m7-30v32', cream, 2) + dot(47, 13, 6, brass);
    case 'petalFin': return fish(c) + path('M24 24q0-8 16-15l-5 14 10-10-4 12zM28 38q8 1 9 15l-11-8z', '#ee6883');
    case 'reefSkate': return path('M9 27L18 8l20 16 12 2-12 13-20 16z', c) +
      line('M19 18l18 12-18 15m21-13q10 1 15 15', cream, 2) + dot(17, 30, 3, ink) + dot(27, 27, 2, cream);
    case 'roseCake': return loaf(c) + dot(29, 17, 5, '#e25260') + dot(37, 20, 4, '#ed6c77');
    case 'kelpPie': return loaf(c) + line('M14 34l16-17m-4 20 18-17m-4 13 10-9', leaf, 3);
    case 'petalRoll': return path('M14 26l22-12 18 6v19L31 52l-17-7z', leaf) +
      path('M14 26l22-12 18 6-21 13z', cream) + path('M15 25l22-12 14 5-23 11z', c);
    case 'capSoup': return bowl(c) + dot(32, 28, 4, cream);
    case 'dawnSpindle': return spindle(c, '#fff0b8');
    case 'dawnWeight': return line('M28 20q-6-12 3-14 10-1 5 13', brass, 4) + path('M25 16h13l9 20-16 21-15-21z', c) + path('M30 21h5l4 15-8 14z', cream);
    case 'duskShuttle': return path('M6 49q6-26 20-36l27-8q-1 29-25 40z', c) + path('M17 35l19-16 8 2-6 10-16 9z', ink) + line('M23 34l12-10m-7 11 10-9', cream, 2);
    case 'duskBobbin': return spindle(c, '#dcd6f8');
    case 'glassKey': return crossingKey(c, 'M36 15h10l-10 12h10z');
    case 'loomKey': return crossingKey(c, 'M44 12l-9 11h7l-4 8 10-12h-7z');
    case 'glassScute': return path('M8 20l18-9 22 4 9 14-11 18-19 8-15-12z', c) + line('M14 24l16 9 20-9m-35 9 15 9 16-8m-16-13v27', '#796c63', 3);
    case 'glassEye': return path('M5 35q23-36 54-4-27 29-54 4z', '#8f7f72') + dot(32, 32, 14, c) + path('M32 21q-8 11 0 23 8-12 0-23z', ink) + dot(28, 27, 3, cream);
    case 'glassTooth': return path('M10 14l18-7 21 11-8 23-21 16 7-30z', c) + line('M13 15l16 8 17-5m-11 9-9 18', '#927968', 3);
    case 'loomReed': return line('M10 49l36-37m-29 40 33-31', c, 6) + line('M16 40l10 8m-2-17 10 8', brass, 3) + path('M38 16l14-9-5 16z', cream);
    case 'loomComb': return path('M8 29l33-18 10 7-36 21z', c) + line('M15 36l9 17m-2-21 9 17m-2-21 9 17m-2-21 9 17m-2-21 9 17', c, 3);
    case 'loomSpool': return spindle(c, brass) + path('M37 30l-10 9h7l-4 7 11-11h-6z', cream);
    case 'glassWrit': return scroll(c) + dot(40, 40, 9, '#749c83') + line('M36 35h8l-8 10h8z', cream, 1.6);
    case 'loomWrit': return scroll(c) + dot(40, 40, 9, '#797192') + line('M42 34l-7 8h6l-3 5', cream, 2);
    case 'brineCrystal': return path('M7 29l14-7 14 5v15l-14 9-14-7zm23-8 13-7 14 5v15l-14 9-13-7z', c) + line('M8 30l13 6 13-7m-13 7v13m10-27 12 6 13-7m-13 7v13', cream, 2);
    case 'fulgurite': return line('M16 53l14-16-2-12 11-15m-10 24 14-6 9-12m-30 26-7-8-5-14', c, 6) + line('M23 45l7-8-1-7m7-14 4-7', cream, 2);
    case 'soundingMallet': return line('M12 54l27-30', wood, 7) + path('M22 14l9-9 25 22-10 12z', c) + line('M24 17l10-11m9 27 10-11', brass, 4);
    case 'chronoSand': return path('M8 45l13-10 11-14 9 13 13 12-22 6z', c) + path('M22 40l10-15 4 11-7 5z', cream) + dot(25, 13, 2, c) + dot(33, 9, 2, c) + dot(30, 17, 1.5, brass);
    case 'stormFilament': return line('M8 47q4-20 18-26t27-7M13 50q5-15 18-20t19-8m-31 30q8-12 18-13t17-10', c, 3) + line('M32 15l-7 10 7-1-4 9', cream, 2.4);
    case 'nacrePlate': return path('M7 35l6-14 27-9 17 10-7 16-30 12z', c) + line('M13 30l23-8 10 2m-28 11 21-8m-17 13 17-8', cream, 2);
    case 'stormCord': return line('M10 48q3-15 20-18t24-18M12 52q4-14 19-18t25-18', c, 5) + line('M15 38l6 7m2-15 5 7m4-10 4 7m5-12 4 6', brass, 2);
    case 'saltglassGlaive': return line('M10 55l30-33', wood, 5) + path('M30 27L55 5l-3 20-11 10-12 1 8-11z', c) + line('M36 31l13-14m-19 16 5 5', cream, 2);
    case 'stormNeedle': return line('M14 50l27-28', ink, 8) + path('M20 34l5-17 17-8-9 13 9-2 9-8-4 17-13 9z', c) + line('M27 34l21-24m-9 22 13-12', cream, 2) + dot(27, 32, 4, brass);
    case 'nacreMail': return coat(c) + line('M19 25l7 3 6-4 6 3 7-5m-26 12 6 3 8-5 6 3 7-5m-22 12 8 3 9-5', cream, 3);
    case 'stormweaveCoat': return coat(c) + line('M26 18l-5 11h7l-7 12m17-23-4 12h6l-8 13', '#dfd8ff', 2.5);
    case 'glassHeart': return gem(c) + line('M23 22h17L24 40h15z', cream, 2.5);
    case 'stormHeart': return gem(c) + path('M35 18l-14 16h11l-8 12 20-22H33z', cream);
    case 'brineChar': return fish(c) + line('M22 27q8-5 16-4m-16 9 15-4', '#f5d9aa', 2) + dot(31, 34, 2, '#a65e5d');
    case 'ribbonRay': return path('M9 22l18-1 19-8-1 15 6 9-21 4-9 11-8-19z', c) + line('M41 22q12-5 14-14m-33 21 13 3', cream, 2) + dot(17, 28, 2, ink);
    case 'saltCradle': return fish(c) + path('M14 34q6-14 23-11l6 5-20 9z', '#e2d6bd') + dot(24, 29, 2, '#a38579');
    case 'cloudRoll': return path('M9 35l18-20 24 1q11 8 3 19L36 50l-21-1z', c) + path('M15 32l17 3 4 15-20-3z', '#849e89') + dot(25, 41, 5, '#e7d4bb') + line('M28 25l20 1m-23 4 16 2', cream, 2);
    case 'rod': return line('M12 53Q22 24 44 9', wood, 5) + line('M12 53l7-13', '#51423e', 7) + line('M44 9q9 15 5 28l-1 6', '#e0dbc0', 2) + path('M45 34q5-6 8 0l-4 8z', '#e37e65') + line('M48 44v3q-1 8-6 2', '#d5dce1', 2) + dot(22, 37, 4, brass);
    case 'axe': return line('M15 54l28-39', wood, 7) + path('M34 12l13 7q-5 11-1 19-13-1-21-12z', c) + line('M26 27q7 8 17 9', cream, 2);
    case 'shovel': return line('M25 36l18-24', wood, 5) + line('M38 13l7-8 7 5-7 8z', c, 4) + path('M26 27l11 9q-5 17-24 19-1-17 13-28z', c) + line('M29 35l-9 12', cream, 2);
    case 'wateringCan': return line('M35 22q20-10 19 6 0 8-11 10', c, 5) + path('M16 24h26l4 25q-17 7-28 0zM19 38L8 29l-4 2 11 15 8 1z', c) + path('M3 27l8-5 3 5-9 6z', brass) + line('M21 25h17m-14 5 2 12', cream, 2);
    case 'coat': return coat(c);
    case 'rivetedJack': case 'meridianCuirass': case 'gloamHauberk':
      return path('M21 10l5-2q6 8 12 0l6 2 12 13-9 8-3-5 2 23-14 8-15-8 2-23-3 5-9-8z', c) + path('M22 19l10 6 10-6-1 24-9 7-10-7z', '#51495866') + line('M21 26l11 5 11-5m-21 8 10 5 10-5m-18 8 8 5 8-5', cream, 2) + dot(20, 17, 2, brass) + dot(44, 17, 2, brass);
    case 'reedBow': return line('M10 50q4-14 18-19Q45 23 48 8', c, 5) + line('M10 50L48 8', cream, 1.5) + line('M20 30l26 14', wood, 3) + path('M52 48l-11-1 5-8z', brass);
    case 'sunspike': return line('M11 55L47 13', wood, 5) + path('M29 31l8-16 16-9-5 17-7 3 7 3-5 7-10-4z', c) + line('M34 28l13-14', cream, 2);
    case 'gloamArbalest': return line('M15 53l32-38', wood, 8) + line('M18 14q16 0 23 9 9 7 9 23', c, 6) + line('M18 14l7 25 25 7', cream, 2) + line('M23 42l26-31', ink, 3) + path('M53 7l-3 12-8-7z', c);
    case 'fiber': return line('M14 52q3-20 16-38m-14 38q15-25 35-32m-31 33q18-9 27-24', c, 5) + path('M23 34q-10-8-6-17 10 5 10 13zM33 29q-1-14 11-21 0 10-11 21z', leaf) + line('M11 45l13 7', brass, 3);
    case 'resin': case 'amber': return path('M32 6q1 11 12 21 12 12 5 22-8 12-22 6-15-6-9-20 3-8 14-29z', c) + line('M23 37q-5 10 3 13', cream, 4);
    case 'coal': return path('M7 38l7-16 14-8 16 4 12 11-5 18-23 8-17-6z', c) + path('M28 17l3 17-15-7zM14 46l17-11 16 11-19 5z', '#889199');
    case 'facetLoupe': return line('M15 52l14-15', wood, 6) + dot(38, 24, 15, c) + dot(38, 24, 10, '#a1c9c8') + line('M32 25l8-7m-3 11 6-5', cream, 2);
    case 'echoFork': return line('M20 54l12-26m-16-9 9 8q6 5 10 1l12-19m-23 9L32 6', c, 5) + line('M13 20l11-15', c, 4) + line('M37 30l13-5', cream, 2);
    case 'heliodor': return gem(c) + line('M19 39l7-14 11 1 5-9', brass, 2);
    case 'vesperite': return path('M6 38l14-19 12 4 14-9 12 18-17 15-25 6z', c) + line('M14 41l14-12 5 6 13-13', '#dbe9f2', 3);
    case 'sunFoil': return path('M8 32l30-17 18 12-31 23z', c) + path('M8 37l17 15 31-22v4L25 57 8 42z', brass) + line('M18 33l18-10', cream, 2);
    case 'hushSteel': case 'copper': case 'iron': return ingot(c);
    case 'crystal': case 'jade': case 'sunOpal': return gem(c);
    case 'cloth': return path('M7 33l27-18 23 12-27 23z', c) + path('M7 33l23 12 27-18v8L30 55 7 42z', '#b99778') + line('M12 34l18 9 21-14m-35 9 12 6', cream, 2);
    case 'rope': return line('M48 17q-7-14-24-5T8 34q1 12 16 11t22-17q2-12-9-12T17 30q-2 7 4 9 7 2 15-9l-2 12q0 10 16 11', '#755740', 7) + line('M48 17q-7-14-24-5T8 34q1 12 16 11t22-17q2-12-9-12T17 30q-2 7 4 9 7 2 15-9l-2 12q0 10 16 11', c, 4);
    case 'shell': return path('M10 30q-3-9 6-12 1-8 11-6 6-7 13 0 10-1 11 8 9 2 5 12L35 50h-8z', c) + line('M15 24l14 21m-6-28 7 27m2-29v29m10-26-8 26m16-21L35 45', '#bd918b', 2);
    case 'pearl': return dot(32, 32, 18, '#b9adbc') + dot(30, 30, 16, c) + dot(24, 24, 5, '#fff8e9');
    case 'mintSeed': case 'pepperSeed': case 'tomatoSeed': case 'maizeSeed': case 'squashSeed':
    case 'seed': case 'beanSeed': case 'beetSeed': case 'peaSeed': return path('M11 42q-3-16 18-21 8 20-14 25zm17-5q0-17 21-19 4 16-17 22zm5 12q4-13 22-14-1 17-20 17z', c) + line('M15 41l10-15m8 8 10-10', cream, 2);
    case 'grain': return line('M12 54l35-43m-29 38 31-19', wood, 2) + path('M21 39q-10-3-7-15 10 3 10 11-3-13 2-17 7 5 4 12 0-12 7-17 5 7 1 12l9-16q8 12-4 19 13-1 11 5-8 8-18 4 3 4 7 3-9 10-19 6z', c);
    case 'berry': return berry(c);
    case 'fish': return fish(c);
    case 'lagoonDarter': return fish(c) + line('M27 25l4 7m4-10 4 7m-18-1 2 5', cream, 3);
    case 'bluewaterBonito': return fish(c) + line('M23 30l16-4m-17 8 18-4m-18 7 16-3', '#334d72', 2);
    case 'saltglassPerch': return fish(c) + path('M20 24l4-10 4 6 5-10 5 11 2-7 3 11z', c) + line('M29 27l3 10m5-12 2 9', '#518574', 3);
    case 'dawnKoi': return fish(c) + path('M19 27q9-8 13-4-6 2-3 7-9 7-10-3zm12 12q6-12 12-10l-1 6z', '#f9e6bd') + line('M12 36l-5 6m9-5-2 6', c, 2);
    case 'veilEel': return line('M9 41q9-19 22-4t21-17', c, 9) + path('M6 42l8-12 7 4-4 9-11 3zM46 25l10-14-2 15z', c) + dot(12, 38, 1.6, ink);
    case 'lanternBean': return path('M16 18q16-11 15 7-5 15 9 9 13-7 11 7-2 17-21 14-19-4-19-19 0-12 5-18z', c) + line('M20 24q-7 18 9 23', cream, 3);
    case 'frostPea': return path('M8 47q7-27 41-34l7-5-2 10q-3 30-37 35z', leaf) + dot(20, 41, 7, c) + dot(32, 33, 7, c) + dot(44, 25, 6, c);
    case 'tideMint': return path('M31 40Q7 40 8 16q23-2 23 24M34 31Q30 6 54 7q1 22-20 24M35 47q3-18 22-15-3 17-22 15', c) +
      line('M30 56l4-26 13-15M32 42L15 23m16 26 17-11', leaf, 3);
    case 'sparkPepper': return path('M8 54Q26 42 27 23q5-16 20-4 9 9-3 20Q29 55 8 54', c) +
      path('M26 23q5-14 17-8 10 4 9 16l-8-7-5 5-3-9z', leaf) + line('M41 17q2-10 11-10', leaf, 4) +
      line('M20 48q16-9 17-18', cream, 2);
    case 'duskTomato': return dot(31, 34, 22, c) + dot(42, 34, 15, c) +
      path('M33 16l-16 1 9 4-5 8 11-6 9 7-3-9 11-5-14 1 6-11-7 1z', leaf) + line('M17 30q-2 2-2 8', cream, 3);
    case 'sunMaize': case 'fireCorn': return path('M12 40Q27 6 49 6q13 16-20 47z', c) +
      line('M22 28l15 12m-9-20 15 12m-7-18 13 10M22 42l22-30m-16 34 20-27', item.key === 'sunMaize' ? cream : '#9e5836', 2) +
      path('M11 54L8 24q15 4 17 22l26-9q-14 19-35 15l-3 6z', item.key === 'sunMaize' ? leaf : wood);
    case 'honeySquash': return dot(23, 35, 18, c) + dot(41, 35, 18, c) +
      line('M26 20q-15 18 0 32m12-32q15 18 0 32', '#b35d36', 3) + line('M32 22q-5-9 5-14', leaf, 6) +
      line('M12 30q2-6 8-7', cream, 3);
    case 'coalBream': return fish(c) + path('M18 26l3-9 4 3 5-9 4 6 5-4 3 10zM20 42l18-2-9 12z', '#f27945') +
      line('M25 27l4 8m4-9 4 6', cream, 2);
    case 'glassSmelt': return path('M4 36q10-16 34-9l18-12-2 16 5 12-20-7q-15 11-35 0', c) +
      line('M16 36l27-5m-15-6-2-6 9 6', cream, 3) + dot(13, 33, 2, ink);
    case 'squashWedges': return [0, 10, 20].map(y => '<g transform="translate(0 ' + y + ')">' +
      path('M7 9q22 17 50 0Q39 49 7 9', c) + line('M8 11q22 35 48 0', leaf, 4) + line('M20 19l9 3', cream, 2) + '</g>').join('');
    case 'duskSalsa': return bowl(c) + dot(19, 31, 4, '#8d4350') + dot(31, 34, 3, leaf) + dot(35, 29, 4, '#f69264');
    case 'peaSalad': return bowl(c) + [19, 30, 41].map(x => dot(x, 29, 5, '#609372') + dot(x + 1, 28, 3, '#aad787')).join('');
    case 'maizeCakes': return [35, 25, 15].map(y => '<g transform="translate(0 ' + y + ')">' +
      path('M9 7q22-14 46 0v8q-22 12-46 0z', c) + line('M10 12q21 10 44 0', wood, 3) + '</g>').join('') +
      path('M23 19l10-4 10 5-11 4z', cream);
    case 'stuffedSquash': return path('M7 26q26-18 50 0-3 30-26 28T7 26', c) + line('M17 34q0 9 7 14m23-14q0 9-7 14', wood, 3) +
      dot(21, 24, 8, leaf) + dot(42, 25, 8, leaf) + dot(30, 18, 7, '#e7bc64') + dot(33, 27, 6, '#e05343');
    case 'harvestPot': return bowl(c) + line('M6 34q-3-18 10-23 27-13 40 21M18 51h28', ink, 4) +
      path('M21 26h8v8h-8zm13 2h9v7h-9z', '#ffb24a');
    case 'pepperBream': return fish(c) + line('M21 27l5 11m3-12 5 11m3-11 5 9', ink, 2) +
      dot(22, 25, 4, '#fa553c') + dot(31, 30, 3, '#fa553c') + dot(36, 24, 4, leaf);
    case 'smeltFritters': return path('M6 35q24-9 52 0-1 20-26 20T6 35', cream) +
      [[19, 34], [44, 34], [32, 21]].map(([x, y]) => dot(x, y, 12, wood) + dot(x, y - 2, 11, c) +
        dot(x - 4, y - 3, 2, leaf) + dot(x + 3, y - 5, 2, cream)).join('');
    case 'emberBeet': return path('M14 29q8-16 30-7 15 10-2 23-10 6-14 13l-1-6q-15-10-13-23z', c) + path('M29 24Q10 14 13 8q13-1 18 12-1-14 10-16 5 12-8 21z', leaf) + line('M18 32q-1 7 5 10', cream, 2);
    case 'reefSkewer': return line('M9 55l46-47', wood, 4) + path('M15 40l10-10 10 8-11 12zm16-17 10-10 11 7-9 13z', c) + dot(29, 33, 5, leaf) + dot(43, 17, 4, leaf);
    case 'peaSoup': case 'bakedBeet': return bowl(c);
    case 'grilledFish': return fish(c) + line('M24 25l5 9m4-10 5 8', '#724e3a', 2);
    case 'carrot': return path('M11 54q3-17 15-32 7-7 15-2 8 5 1 14-12 12-31 20z', c) + path('M37 20q-3-13 3-16l3 10 7-8 3 3-7 9 11-1q-3 8-16 8z', leaf) + line('M28 26l4 4m-11 5 4 3', '#ac663f', 2);
    case 'stew': case 'shootSoup': case 'saltBroth': return bowl(c);
    case 'bread': case 'waybread': return loaf(c);
    case 'mintTea': case 'nectarTea': case 'tea': case 'honeyTea': return path('M12 24h32l-3 18q-11 9-23-1z', c) + line('M44 25q14-3 8 8l-9 4M10 48q20 8 39-1', brass, 3) + line('M23 19q-5-5 0-12m10 11q-4-5 1-10', cream, 2);
    case 'jam': return path('M18 24h29v25q-15 10-29 0z', c) + path('M15 16h35v9H15z', brass) + path('M21 32h23v12H21z', cream) + dot(32, 38, 4, '#b75b71');
    case 'feast': return path('M4 38q26-14 56 0-9 17-30 14T4 38z', cream) + path('M10 36q0-16 15-18 17 1 21 16-15 10-36 2z', c) + dot(44, 36, 5, leaf) + dot(50, 38, 4, '#c77c68');
    case 'fossil': return path('M9 41l4-21 26-9 17 11-2 22-19 11z', c) + line('M44 30q-3-13-17-8T21 40q7 8 15 1t-1-13q-7-4-8 3t6 4', '#806954', 3);
    case 'paper': case 'starChart': return scroll(c) + (item.key === 'starChart' ? line('M26 41l5-11 6 5 7-13', cream, 2) : '');
    case 'bambooShoot': return path('M11 50l8-26 14-15 1 12 10-4-1 13 10-1-15 22z', c) + line('M15 48l19-19m-13 19 18-11', leaf, 3);
    case 'blueSalt': return path('M7 41l9-15 12 2 5-13 12 9 11 17-18 9-23-2z', c) + line('M18 28l6 11 8-8m3-13 4 12 10 7', cream, 2) + dot(22, 17, 2, c);
    case 'wardenHorn': return path('M9 46q28-10 36-37 4 17-1 29-7 16-26 18z', c) + line('M11 45l9 10m-2-13 9 9m5-19 6 4', wood, 3);
    case 'meridianPin': return path('M25 7h14l-3 12-2 30-4 9-3-39z', c) + line('M20 18h24m-13 3v23', brass, 3);
    case 'expeditionKey': return path('M25 30l7 5-13 19-8 2 1-9 6-1 1-8z', brass) +
      path('M29 9l14-3 13 11-1 14-14 9-14-7-4-13z', c) + dot(40, 23, 10, '#f4db98') +
      path('M42 13q-13 14 6 16-7 9-16 0-6-11 10-16z', '#75618f');
    case 'lumenShard': return path('M9 48l7-21 12-13 3 20L46 8l2 22-13 20z', c) + line('M16 42l10-17m7 16 12-22', cream, 2);
    case 'umberShard': return gem(c) + line('M19 37l10-6 8 2 10-10', '#e7c9ff', 3);
    case 'sunAntler': return line('M13 53l18-24 9-20m-16 31-9-5-4-12m19 9 14-6 8-12m-27 24 16 1 7-5', c, 5) + line('M10 52l6 4', brass, 4);
    case 'bellClapper': return dot(28, 43, 10, c) + line('M29 36l11-21', c, 7) + line('M38 14q-5-9 4-9 9 2 0 11z', brass, 4) + dot(25, 40, 2, cream);
    case 'reachKey': return path('M11 19l21-11 22 12-7 28-16 9-15-12z', c) + path('M19 21l13-7 14 8-14 8z', '#f9d394') + path('M17 26l12 7v14l-8-5z', '#73bcca') + path('M35 33l12-8-5 18-7 5z', '#89a879');
    case 'wardPike': return line('M12 56l34-42', wood, 5) + path('M35 27l7-16 15-7-5 16-12 11z', c) + line('M36 28l6 5m6-18-6 9', cream, 2);
    default: return null;
  }
}
module.exports = { itemArt };
