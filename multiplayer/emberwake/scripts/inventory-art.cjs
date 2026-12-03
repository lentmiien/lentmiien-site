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
  tideSeal: 'M21 33q5-7 11 0t11 0m-22 6q5-7 11 0t11 0',
  starSeal: 'M32 19l3 9 9 3-9 3-3 10-3-10-9-3 9-3z',
  rootSeal: 'M32 20v19m0-9-7-5m7 2 7-6m-7 17-8 6m8-8 7 6m-7-3v6'
};
function itemArt(item) {
  const c = item.color;
  if (sealMark[item.key]) return path('M31 6l21 11 5 23-16 16-25-3L6 32l9-20z', '#6d665d') + path('M31 11l16 8 5 19-13 13-20-2-8-17 8-16z', c) + line(sealMark[item.key], ink, 3);
  switch (item.key) {
    case 'rod': return line('M12 53Q22 24 44 9', wood, 5) + line('M12 53l7-13', '#51423e', 7) + line('M44 9q9 15 5 28l-1 6', '#e0dbc0', 2) + path('M45 34q5-6 8 0l-4 8z', '#e37e65') + line('M48 44v3q-1 8-6 2', '#d5dce1', 2) + dot(22, 37, 4, brass);
    case 'axe': return line('M15 54l28-39', wood, 7) + path('M34 12l13 7q-5 11-1 19-13-1-21-12z', c) + line('M26 27q7 8 17 9', cream, 2);
    case 'shovel': return line('M25 36l18-24', wood, 5) + line('M38 13l7-8 7 5-7 8z', c, 4) + path('M26 27l11 9q-5 17-24 19-1-17 13-28z', c) + line('M29 35l-9 12', cream, 2);
    case 'wateringCan': return line('M35 22q20-10 19 6 0 8-11 10', c, 5) + path('M16 24h26l4 25q-17 7-28 0zM19 38L8 29l-4 2 11 15 8 1z', c) + path('M3 27l8-5 3 5-9 6z', brass) + line('M21 25h17m-14 5 2 12', cream, 2);
    case 'coat': return coat(c);
    case 'fiber': return line('M14 52q3-20 16-38m-14 38q15-25 35-32m-31 33q18-9 27-24', c, 5) + path('M23 34q-10-8-6-17 10 5 10 13zM33 29q-1-14 11-21 0 10-11 21z', leaf) + line('M11 45l13 7', brass, 3);
    case 'resin': case 'amber': return path('M32 6q1 11 12 21 12 12 5 22-8 12-22 6-15-6-9-20 3-8 14-29z', c) + line('M23 37q-5 10 3 13', cream, 4);
    case 'coal': return path('M7 38l7-16 14-8 16 4 12 11-5 18-23 8-17-6z', c) + path('M28 17l3 17-15-7zM14 46l17-11 16 11-19 5z', '#889199');
    case 'copper': case 'iron': return ingot(c);
    case 'crystal': case 'jade': case 'sunOpal': return gem(c);
    case 'cloth': return path('M7 33l27-18 23 12-27 23z', c) + path('M7 33l23 12 27-18v8L30 55 7 42z', '#b99778') + line('M12 34l18 9 21-14m-35 9 12 6', cream, 2);
    case 'rope': return line('M48 17q-7-14-24-5T8 34q1 12 16 11t22-17q2-12-9-12T17 30q-2 7 4 9 7 2 15-9l-2 12q0 10 16 11', '#755740', 7) + line('M48 17q-7-14-24-5T8 34q1 12 16 11t22-17q2-12-9-12T17 30q-2 7 4 9 7 2 15-9l-2 12q0 10 16 11', c, 4);
    case 'shell': return path('M10 30q-3-9 6-12 1-8 11-6 6-7 13 0 10-1 11 8 9 2 5 12L35 50h-8z', c) + line('M15 24l14 21m-6-28 7 27m2-29v29m10-26-8 26m16-21L35 45', '#bd918b', 2);
    case 'pearl': return dot(32, 32, 18, '#b9adbc') + dot(30, 30, 16, c) + dot(24, 24, 5, '#fff8e9');
    case 'seed': return path('M11 42q-3-16 18-21 8 20-14 25zm17-5q0-17 21-19 4 16-17 22zm5 12q4-13 22-14-1 17-20 17z', c) + line('M15 41l10-15m8 8 10-10', cream, 2);
    case 'grain': return line('M12 54l35-43m-29 38 31-19', wood, 2) + path('M21 39q-10-3-7-15 10 3 10 11-3-13 2-17 7 5 4 12 0-12 7-17 5 7 1 12l9-16q8 12-4 19 13-1 11 5-8 8-18 4 3 4 7 3-9 10-19 6z', c);
    case 'berry': return berry(c);
    case 'fish': return fish(c);
    case 'grilledFish': return fish(c) + line('M24 25l5 9m4-10 5 8', '#724e3a', 2);
    case 'carrot': return path('M11 54q3-17 15-32 7-7 15-2 8 5 1 14-12 12-31 20z', c) + path('M37 20q-3-13 3-16l3 10 7-8 3 3-7 9 11-1q-3 8-16 8z', leaf) + line('M28 26l4 4m-11 5 4 3', '#ac663f', 2);
    case 'stew': case 'shootSoup': case 'saltBroth': return bowl(c);
    case 'bread': case 'waybread': return loaf(c);
    case 'tea': case 'honeyTea': return path('M12 24h32l-3 18q-11 9-23-1z', c) + line('M44 25q14-3 8 8l-9 4M10 48q20 8 39-1', brass, 3) + line('M23 19q-5-5 0-12m10 11q-4-5 1-10', cream, 2);
    case 'jam': return path('M18 24h29v25q-15 10-29 0z', c) + path('M15 16h35v9H15z', brass) + path('M21 32h23v12H21z', cream) + dot(32, 38, 4, '#b75b71');
    case 'feast': return path('M4 38q26-14 56 0-9 17-30 14T4 38z', cream) + path('M10 36q0-16 15-18 17 1 21 16-15 10-36 2z', c) + dot(44, 36, 5, leaf) + dot(50, 38, 4, '#c77c68');
    case 'fossil': return path('M9 41l4-21 26-9 17 11-2 22-19 11z', c) + line('M44 30q-3-13-17-8T21 40q7 8 15 1t-1-13q-7-4-8 3t6 4', '#806954', 3);
    case 'paper': case 'starChart': return scroll(c) + (item.key === 'starChart' ? line('M26 41l5-11 6 5 7-13', cream, 2) : '');
    case 'bambooShoot': return path('M11 50l8-26 14-15 1 12 10-4-1 13 10-1-15 22z', c) + line('M15 48l19-19m-13 19 18-11', leaf, 3);
    case 'blueSalt': return path('M7 41l9-15 12 2 5-13 12 9 11 17-18 9-23-2z', c) + line('M18 28l6 11 8-8m3-13 4 12 10 7', cream, 2) + dot(22, 17, 2, c);
    case 'wardenHorn': return path('M9 46q28-10 36-37 4 17-1 29-7 16-26 18z', c) + line('M11 45l9 10m-2-13 9 9m5-19 6 4', wood, 3);
    case 'reachKey': return path('M11 19l21-11 22 12-7 28-16 9-15-12z', c) + path('M19 21l13-7 14 8-14 8z', '#f9d394') + path('M17 26l12 7v14l-8-5z', '#73bcca') + path('M35 33l12-8-5 18-7 5z', '#89a879');
    case 'wardPike': return line('M12 56l34-42', wood, 5) + path('M35 27l7-16 15-7-5 16-12 11z', c) + line('M36 28l6 5m6-18-6 9', cream, 2);
    default: return null;
  }
}
module.exports = { itemArt };
