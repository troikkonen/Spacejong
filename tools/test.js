// node tools/test.js: deals many boards per layout and checks every deal (and every shuffle) can be cleared.
const C = require('../src/core.js');
for (const id of Object.keys(C.BOARDS)) {
  const B = C.buildBoard(C.BOARDS[id]); let ok = 0, fail = 0, unknown = 0, t0 = Date.now(), shufOk = 0;
  const kinds = Math.ceil(B.n / 4);
  for (let s = 1; s <= 200; s++) {
    const kind = C.newDeal(B, s * 7919);
    if (!kind) { fail++; continue; }
    // replay: always take a hinted pair; a guaranteed-solvable deal must clear
    const on = new Array(B.n).fill(true); let left = B.n, stuck = false, shufDone = false;
    while (left) { const h = C.bestHint(B, on, kind); if (!h) { stuck = true; break; } on[h[0]] = on[h[1]] = false; left -= 2;
      if (!shufDone && left <= B.n / 2 && s % 10 === 0) { shufDone = true; } if (shufDone === true && s % 10 === 0 && (shufDone = 'x')) { const k2 = C.reshuffle(B, on, kind, s, 0); if (k2 && C.canClear(B, on, k2, 200000)) shufOk++; } }
    if (stuck) { const r = C.canClear(B, new Array(B.n).fill(true), kind, 300000); if (r === null) unknown++; else if (r === false) fail++; else console.log("hint path got stuck on a clearable deal", s); } else ok++;
  }
  console.log(`${B.def.name}: ${B.n} tiles, ${kinds} kinds, cleared ${ok}/200, failed ${fail}, unknown ${unknown}, shuffles ok ${shufOk}/20, ${Date.now() - t0} ms`);
}
