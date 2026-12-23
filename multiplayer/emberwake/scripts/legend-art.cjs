/* Original transparent plate illustrations, also used as sprites over the vault plinths. */
const path = (fill, d) => `<path fill="${fill}" d="${d}"/>`;
const line = (stroke, width, d) =>
  `<path fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" d="${d}"/>`;
const mirror = half => half + `<g transform="translate(64) scale(-1 1)">${half}</g>`;
const star = (x, y, size) => `<g transform="translate(${x} ${y}) scale(${size})">` +
  path('#fffad8', 'M0-4L.8-.8 4 0 .8.8 0 4-.8.8-4 0-.8-.8Z') + '</g>';
const gold = 'url(#gold)', fire = 'url(#fire)', ice = 'url(#ice)', dawn = 'url(#dawn)';
const ivory = '#fff6d2', midnight = '#252440';
const bezels = '<defs>' +
  '<linearGradient id="gold" x1="0" y1="0" x2=".35" y2="1">' +
  '<stop stop-color="#fff2c5"/><stop offset=".32" stop-color="#ffce55"/>' +
  '<stop offset=".52" stop-color="#c97739"/><stop offset=".76" stop-color="#ffdf7f"/>' +
  '<stop offset="1" stop-color="#ae442c"/></linearGradient>' +
  '<linearGradient id="fire" x1="0" y1="0" x2=".2" y2="1">' +
  '<stop stop-color="#ffead0"/><stop offset=".45" stop-color="#ff786f"/><stop offset="1" stop-color="#8a235b"/></linearGradient>' +
  '<linearGradient id="ice" x1="0" y1="0" x2=".1" y2="1">' +
  '<stop stop-color="#caffeb"/><stop offset=".4" stop-color="#38ffee"/><stop offset="1" stop-color="#315494"/></linearGradient>' +
  '<linearGradient id="dawn" x1="0" y1="0" x2=".55" y2="1">' +
  '<stop stop-color="#ff9c75"/><stop offset=".5" stop-color="#c15fb2"/><stop offset="1" stop-color="#50377e"/></linearGradient></defs>';

function firstLight() {
  const wing = path(gold, 'M37 33C40 17 30 15 23 8Q18 3 23-4L15 1 17-5Q5 5 21 15L14 14Q17 20 27 20L21 22Q33 22 30 33Z') +
    path(fire, 'M38 26C36 14 27 16 22 3Q32 10 30 4Q36 9 35 14L39 10Q39 13 37 16L42 14Z') +
    path(ivory, 'M32 18Q21 14 15 5Q17 13 32 18Z') +
    line('#833939', .8, 'M30 19Q35 21 34 27M12 5Q13 11 20 14') +
    path(gold, 'M28 24L34 27 42 19 40 29 33 33Z');
  return '<g transform="translate(6 4) scale(.83) rotate(-40 32 32)">' +
    line(ivory, .95, 'M16 2L5 32 16 62') +
    wing + '<g transform="translate(0 64) scale(1 -1)">' + wing + '</g>' +
    path('#fdaa4e', 'M2 26L12 30 14 32 12 34 2 38 6 32Z') +
    path(gold, 'M5 31H53L48 25 67 32 48 39 53 33H5Z') +
    path(ivory, 'M9 32L55 31 52 28 67 32Z') +
    '<circle cx="35" cy="32" r="6" fill="#953e33" stroke="#fff4ac" stroke-width="1.4"/>' +
    path('#f88954', 'M35 27L40 32 35 37 30 32Z') + star(35,32,1.4) + '</g>' +
    star(45,4,.7) + star(58,36,.9) + star(28,16,.7) + star(24,55,.75);
}

function starBreaker() {
  return '<g transform="rotate(40 32 32)">' +
    path(midnight, 'M32-7L40 6 39 23 42 19 38 39H26L22 19 25 23 24 6Z') +
    path(fire, 'M32-6L39 7 37 17 39 14 36 35H28L25 14 27 17 25 7Z') +
    path(dawn, 'M32-6L39 7 37 17 39 14 36 35H32Z') +
    path(ivory, 'M32-6L25 7 28 16 27 7ZM32 0L30 12 32 33 34 12Z') +
    line(ivory, .85, 'M25 20L28 35M39 18L36 35M33 12L35 8 32 4 29 8 31 12') +
    path(midnight, 'M28 39H36L35 61H29Z') + line('#de9770', 1.4, 'M30 49L34 51M30 53L34 55M30 57L34 59') +
    mirror(path(gold, 'M32 48L25 43 14 44 18 39 10 30 21 36 21 29 32 38Z') +
      path('#843556', 'M19 37L32 41 32 46 25 41H20L22 40Z')) +
    path(gold, 'M32 27L37 36 42 40 32 51 22 40 27 36ZM32 58L37 63 32 69 27 63Z') +
    path(dawn, 'M32 32L38 40 32 47 26 40Z') + star(32,40,1.45) + star(32,63,.68) + '</g>' +
    star(22,12,1.1) + star(13,17,.48) + star(50,34,.85);
}

function godTide() {
  return '<g transform="translate(5.76 6.26) scale(.82) rotate(32 32 32)">' +
    path(ice, 'M32-4L38 13 35 11 35 36H29V11L26 13Z') +
    mirror(path(ice, 'M32 29Q15 28 18 11L15 16 11 1 8 19 12 15Q12 33 32 35Z') +
      path(ivory, 'M11 1L8 19 11 12ZM16 17Q16 27 29 29Q18 25 16 17Z') +
      path(gold, 'M11 17L17 22 21 16 22 26 31 30 26 33 19 29Z')) +
    path(midnight, 'M29 32H35V62L32 67 29 62Z') +
    line('#77fffb', 2, 'M32 39V62') + line(ivory, 1.3, 'M32 0V23M30 48L34 46M30 51L34 49M30 54L34 52') +
    path(gold, 'M32 19L36 27 43 27 36 35 37 42 32 39 27 42 28 35 21 27 28 27ZM32 55L36 61 32 67 28 61Z') +
    path(ice, 'M32 23L37 30 32 36 27 30Z') + star(32,30,1.4) +
    line('#60edd8', 1.3, 'M26 34Q16 37 10 30M38 34Q48 37 54 30M25 38Q19 42 17 39M39 38Q45 42 47 39') +
    '</g>' + star(16,18,1.2) + star(46,42,.8) + star(53,38,.5);
}

function sunMantle() {
  return path(dawn, 'M21 12L43 12 58 57 44 53 46 60 32 54 18 60 20 53 6 57Z') +
    path(midnight, 'M17 18H47L45 30 42 36 45 47 32 56 19 47 22 36 19 30Z') +
    mirror(path(gold, 'M27 15L20 7 18 12 10 7 13 14 3 11 9 21 3 22 12 28 5 31 17 33 22 26 19 37 32 45 32 23Z') +
      path('#98403f', 'M5 14L22 20 14 21 11 24 24 22 19 26 32 32 32 37 22 30 16 31 11 30 17 27Z') +
      path(gold, 'M32 45L21 39 18 44 32 51ZM32 17L23 6 24 15 32 25Z') +
      line(ivory, 1, 'M10 17L19 20M15 25L20 24M21 32L32 39M21 44L32 50M16 37L10 52 16 49')) +
    path(gold, 'M32 13L38 21 46 21 38 29 32 40 26 29 18 21 26 21Z') +
    path(fire, 'M32 17L38 25 32 34 26 25Z') + star(32,25,1.55) + star(32,5,.8) +
    star(13,40,.7) + star(51,40,.7);
}

function eclipseRing() {
  return '<g transform="rotate(16 32 32)">' +
    '<circle cx="32" cy="36" r="19" fill="none" stroke="url(#gold)" stroke-width="9"/>' +
    '<circle cx="32" cy="36" r="19" fill="none" stroke="#723774" stroke-width="3"/>' +
    mirror(path(gold, 'M30 27L21 22 13 27 8 21 8 31 11 34 7 37 16 41 12 35 20 32 23 24Z') +
      path('#cb9bff', 'M12 27L16 30 12 33 10 30Z') +
      line(ivory, 1, 'M12 41L17 45 18 50 25 52 28 55')) +
    path(gold, 'M32 1L37 8 47 7 44 16 50 21 41 25 39 33 32 28 25 33 23 25 14 21 20 16 17 7 27 8Z') +
    '<circle cx="32" cy="18" r="11" fill="url(#dawn)"/>' +
    '<circle cx="34" cy="16" r="8.5" fill="#231f44"/>' +
    line(ivory, 1, 'M22 18A10 10 0 0 0 33 28') +
    star(38,13,.85) + star(29,20,.5) + star(32,55,.85) + '</g>' +
    star(10,9,1.15) + star(18,5,.64) + star(52,51,1);
}

// Afterglow gallery. The wheel and the needle quote the same compass rose.
function spokes(n, art) {
  return Array.from({ length: n }, (_, i) => '<g transform="rotate(' + 360 * i / n + ' 32 32)">' + art + '</g>').join('');
}
const disc = (x, y, r, fill) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
function lastHorizon() {
  return spokes(6,
    path(fire, 'M12 21Q18 2 38 2L32 8Q38 5 50 10L39 11 38 15 29 16 25 13Z') +
    path(gold, 'M15 23Q16 12 36 3L27 10 41 9 34 16 26 14Z') +
    path(ivory, 'M21 11Q29 3 38 2L30 5Z')) +
    '<circle cx="32" cy="32" r="17" fill="none" stroke="url(#gold)" stroke-width="5"/>' +
    '<circle cx="32" cy="32" r="16" fill="none" stroke="#9e4548" stroke-width="2"/>' +
    spokes(6, path(gold, 'M25 16L32 8 39 16 32 22Z') +
      path(dawn, 'M28 16L32 11 36 16 32 20Z') + star(32,15,.9)) +
    line(ivory, 1, 'M18 32H46M32 18V46') + disc(32,32,8,fire) +
    path(gold, 'M32 20L35 29 44 32 35 35 32 44 29 35 20 32 29 29Z') +
    star(32,32,1.65) + star(11,9,.8) + star(53,55,1.1);
}
function nightwatch() {
  return path(midnight, 'M16 20L21 9 32 16 43 9 48 20 44 37 53 58 40 53 32 61 24 53 11 58 20 37Z') +
    mirror(path(ice, 'M30 18L20 5 18 13 10 6 13 15 4 13 10 21 2 24 12 31 18 27 16 37 22 32 13 51 23 46 20 55 32 47 32 27Z') +
      path('#324678', 'M9 19L18 17 25 23 20 12 32 24 32 51 25 47 30 41 22 43 27 37 19 38 23 29 15 26 11 28 5 24 14 24Z') +
      path(gold, 'M11 15L21 21 25 29 15 24 8 25 18 22ZM32 39L23 35 21 31 32 36ZM32 46L23 43 26 40 32 42Z') +
      line('#aef8ff', 1, 'M16 11L21 17M22 23L32 29M16 51L21 45M24 51L32 56')) +
    path(gold, 'M32 15L37 24 48 24 38 30 32 43 26 30 16 24 27 24Z') +
    path(ice, 'M32 19L39 27 32 37 25 27Z') +
    disc(32,27,5,midnight) + star(32,27,1.6) + star(32,7,.8) + star(13,36,1) + star(51,36,1);
}
function starCrown() {
  return path(dawn, 'M7 22Q32 34 57 22L49 47Q32 39 15 47Z') +
    mirror(path(gold, 'M14 50L3 14 16 27 17 9 28 27 32 24 32 52 23 48Z') +
      path(fire, 'M5 18L19 34 18 15 27 31 22 44 15 42Z') +
      path(midnight, 'M8 32L19 39 23 35 32 44 32 49 23 45 15 46Z') +
      line(ivory, 1.25, 'M6 20L15 38M18 15L24 28M13 40L20 43') +
      disc(17,12,3,dawn) + star(17,12,.85) + star(16,36,1)) +
    path(gold, 'M32 2L39 23 49 30 40 34 32 56 24 34 15 30 25 23Z') +
    path(fire, 'M32 6L37 24 43 29 36 34 32 49 27 33 20 29 27 24Z') +
    path(dawn, 'M32 6L37 24 43 29 36 34 32 49Z') + star(32,28,2.6) +
    star(6,8,.9) + star(57,7,.6) + star(23,54,.8) + star(45,54,1.2);
}
function tideKnot() {
  return spokes(3,
    path(ice, 'M32 3Q49 10 45 27L50 22Q53 26 48 33Q45 40 31 44L24 39Q37 35 37 27Q37 18 32 13Q25 19 27 24L19 31Q13 13 32 3Z') +
    path(gold, 'M32 2L40 11 32 21 24 11Z') +
    path(ice, 'M32 6L37 11 32 17 27 11Z') + star(32,11,1.1) +
    line(ivory, 1, 'M22 23Q21 18 25 14M41 17Q46 33 32 39')) +
    disc(32,32,8,gold) + disc(32,32,6,midnight) + disc(32,32,4,ice) + star(31,31,.8) +
    star(7,16,.87) + star(56,15,1.3) + star(32,55,.9);
}
function moonMoth() {
  return mirror(line(gold, 1.6, 'M32 25Q26 10 20 10M28 40Q16 56 12 44Q7 37 15 37') +
    path(dawn, 'M32 31Q20 10 2 9Q3 27 14 31L7 30Q12 40 23 36Q10 42 20 49L12 61Q22 62 27 46L32 37Z') +
    path(gold, 'M31 31Q18 16 3 11Q5 21 16 28L13 26Q16 34 29 32ZM30 35Q14 43 23 47L17 58Q25 52 30 35Z') +
    path(dawn, 'M29 30L8 16Q17 33 29 30ZM29 36Q20 40 23 44Z') +
    line('#ffe5fd', 1, 'M6 21Q17 37 25 32M19 51Q23 50 22 48') +
    disc(18,25,4.8,midnight) + star(18,25,1) + star(19,9,.75)) +
    path(gold, 'M32 15L37 26 34 39 32 51 30 39 27 26Z') +
    path(fire, 'M32 22L35 29 32 40 29 29Z') + star(32,28,1.1) +
    star(11,51,.6) + star(53,49,.9) + star(32,57,.9);
}
function windGreaves() {
  return '<g transform="rotate(-12 32 32)">' +
    path(midnight, 'M19 9H41L37 40 42 53H4Q4 45 17 43L24 36Z') +
    path(gold, 'M16 8L26 13 44 7 39 33 43 50 36 54H6L4 49 21 44 28 34 29 20 18 17Z') +
    path('#984435', 'M22 16L38 12 32 28 35 46 8 51 22 43 27 35Z') +
    path(gold, 'M28 39L27 18 37 25Q52 24 59 9Q59 25 47 30L58 29Q53 39 43 39L49 43 36 44Z') +
    path(ivory, 'M35 30Q47 29 56 18Q53 29 35 33ZM37 35L52 32Q47 36 37 38Z') +
    line(ivory, 1.3, 'M19 12L30 16M13 49L24 47M27 45L36 51') +
    disc(30,36,8,gold) + disc(30,36,6,fire) + star(30,36,1.5) + '</g>' +
    star(9,26,1.1) + star(44,4,.7) + star(46,53,.83);
}
function deepCompass() {
  return disc(32,32,25,gold) + disc(32,32,22,dawn) + disc(32,32,19,midnight) +
    spokes(8, path(gold, 'M32 2L36 9 32 12 28 9Z') + line('#b2c4ff', 1.1, 'M32 14V17') +
      path('#7562ab', 'M30 29L32 18 34 29Z') + star(32,8,.8)) +
    '<g transform="rotate(26 32 32)">' +
    path(ice, 'M32 10L37 30 32 35 27 30Z') +
    path(gold, 'M24 27L32 34 40 27 32 55Z') + path(fire, 'M32 34L40 27 32 55Z') +
    disc(32,32,6,gold) + disc(32,32,4,dawn) + star(32,32,1.2) + '</g>' +
    star(10,11,1.1) + star(5,45,.6) + star(54,54,1);
}
const plates = { firstLight, starBreaker, godTide, sunMantle, eclipseRing,
  lastHorizon, nightwatch, starCrown, tideKnot, moonMoth, windGreaves, deepCompass };
function legendArt(key) {
  return bezels + plates[key]();
}

module.exports = { legendArt };
