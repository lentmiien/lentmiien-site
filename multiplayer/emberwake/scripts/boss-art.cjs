// Heraldic portraits. Draw the left side of each mask, then reflect it
// about the vertical seam. Each silhouette uses the actual encounter livery.
function portrait({ name, form, colors: [body, trim] }) {
  const dark = '#171326', light = '#fff5ce';
  const path = (d, fill = trim) => `<path fill="${fill}" d="${d}"/>`;
  const line = (d, stroke = trim, width = 3) => `<path fill="none" stroke="${stroke}" stroke-width="${width}" d="${d}"/>`;
  const gem = (x, y, r, color = light) => path(`M${x} ${y-r}l${r} ${r}-${r} ${r}-${r}-${r}Z`, color);
  const wing = path('M60 52Q35 28 7 26L20 43 10 39 26 57 14 53 40 73 19 79 60 94Z', body) +
    line('M52 58L20 34M50 64L22 48M45 68L31 62');
  const face = path('M65 33L44 39 36 56 43 83 65 100Z', body) +
    path('M64 43L42 49 49 70 64 87Z', dark) + path('M64 72L47 80 64 94Z') +
    path('M64 55L42 46 46 54 60 60Z') + path('M59 63L46 57 50 65 57 67Z', light);
  const horn = path('M56 47L24 37 18 12 37 31 58 35Z') + path('M50 43L24 26 35 37Z', light);
  const snout = path('M64 70L50 76 56 89 64 91Z', body) + path('M64 75L56 78 64 84Z', dark);
  const antler = line('M54 47L31 28 36 6M32 29L19 24 16 13M41 36L46 16', trim, 5);
  const mask = {
    lion: path('M64 9L52 22 32 17 33 32 10 31 20 50 6 59 24 68 14 86 40 84 38 100 64 115Z') +
      path('M64 18L45 35 26 26 34 48 15 57 38 64 26 78 52 82 64 109Z', body) +
      line('M25 56L40 60M42 83L55 90', light) + face + snout + gem(64, 40, 7),
    stag: antler + path('M47 42L13 37 35 54Z', body) + face + snout + gem(64, 52, 8),
    wasp: wing + line('M56 41Q46 12 24 16') + face + path('M55 63L35 44 42 72Z') + path('M64 81L54 87 64 116Z'),
    golem: path('M64 20L33 25 29 42 12 45 7 82 34 76 46 97 64 104Z', body) +
      line('M39 45L21 51 17 71 35 66M64 28L52 36 56 47') + face + gem(64, 80, 9, dark),
    spider: line('M50 60L20 36 7 73M49 56L35 16 11 31M44 67L24 62 12 96M54 71L32 80 26 107', trim, 5) +
      face + gem(54, 49, 5) + gem(47, 43, 3) + path('M49 72L55 100 41 86Z'),
    jackal: path('M52 58L24 5 27 60 43 78 11 87 48 90Z', body) + line('M40 50L29 24 33 53') + face + snout,
    crab: path('M46 71L32 57 28 20 19 42 9 25 6 55 22 65 20 78Z') +
      line('M42 72L19 83 13 98M45 78L30 96', body, 6) + face + gem(47, 40, 7),
    seer: path('M64 10Q14 36 15 108L44 94 64 102Z', body) + path('M64 32L35 76 64 91Z', dark) +
      path('M64 48Q43 48 34 62Q49 75 64 75Z') + gem(64, 61, 12, dark) + gem(64, 61, 6),
    wyrm: horn + path('M51 49L8 39 30 58 14 62 42 72 27 80 52 91Z', body) +
      face + snout + line('M55 80Q15 73 19 100Q26 110 29 97'),
    king: face + path('M64 11L51 31 31 16 41 48 64 40Z') + gem(64, 34, 6, body) + line('M43 69L35 95 53 86'),
    antlers: antler + face + path('M39 57L15 42 23 67 45 73Z') + snout,
    bell: path('M64 21Q33 21 33 55Q33 75 16 82L16 90H64Z', body) +
      line('M64 27Q42 29 41 53L35 72M23 82H64M64 15L57 22') + gem(64, 56, 14) + gem(64, 94, 11),
    scarab: wing + path('M64 12L50 24 55 38 38 60 39 85 64 110Z') + path('M62 53Q27 73 62 101Z', body) + gem(64, 43, 9),
    manta: path('M64 42L4 24 20 69 54 79 64 113Z', body) + line('M15 38L25 61 57 71 52 51M36 48L42 58') + gem(53, 48, 6),
    phoenix: wing + face + path('M64 12L58 36 37 8 47 45 64 51ZM64 68L54 74 64 105Z'),
    nautilus: path('M64 12Q-9 19 27 84L64 99Z', body) + line('M64 28Q14 29 35 73Q49 94 64 74M64 47Q38 47 53 64H64M47 84L35 105') + gem(64, 60, 8),
    ram: path('M53 30Q6 12 7 55Q16 91 34 60L22 52 29 41 48 52Z') + face + snout,
    owl: wing + face + path('M64 55L31 24 42 50Z') + gem(49, 60, 12) + gem(49, 60, 7, dark) + gem(49, 60, 3),
    moth: path('M64 52Q-21 -20 19 63Q8 91 46 107L64 72Z', body) + gem(32, 48, 13) +
      gem(32, 48, 7, dark) + gem(36, 81, 8) + line('M64 83L56 39 41 20'),
    whale: path('M64 31Q34 21 32 64L4 56 26 79 42 78 64 98Z', body) + line('M64 77L38 67M64 85L48 76M64 30L52 12') + gem(44, 57, 6),
    roc: wing + face + path('M64 66L49 75 64 95ZM64 16L40 24 64 43Z'),
    kraken: line('M48 62Q3 48 16 88T32 77M59 75Q29 101 50 108', trim, 7) + face + gem(64, 36, 12)
  }[form];
  if (!mask) throw Error('Missing portrait ' + form);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><title>${name}</title>
  <circle cx="64" cy="64" r="60" fill="${dark}" stroke="${body}" stroke-width="3"/>
  <circle cx="64" cy="64" r="54" fill="none" stroke="${trim}" stroke-dasharray="1 6" stroke-width="5"/>
  <g id="mask">${mask}</g><use href="#mask" transform="translate(128 0) scale(-1 1)"/></svg>`;
}
module.exports = { portrait };
