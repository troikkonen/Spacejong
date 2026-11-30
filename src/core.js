// ---------- core: boards, the free-tile rule, solvable deals (also loaded by tools/test.js) ----------
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// Each kind: picture, name, symbol. The symbol is drawn on every tile so a tile never depends on colour.
const KINDS = [
  ['earth', 'Earth', 'plus'], ['mars', 'Mars', 'arrow'], ['jupiter', 'Jupiter', 'bolt'], ['saturn', 'Saturn', 'ringed'],
  ['sun', 'The Sun', 'target'], ['moon', 'The Moon', 'crescent'], ['neptune', 'Neptune', 'trident'], ['venus', 'Venus', 'sparkle'],
  ['io', 'Io', 'triangle'], ['europa', 'Europa', 'drop'], ['uranus', 'Uranus', 'diamond'], ['pluto', 'Pluto', 'heart'],
  ['blackhole', 'Black hole', 'hourglass'], ['titan', 'Titan', 'hexagon'], ['mercury', 'Mercury', 'half'], ['star_blue', 'Blue star', 'star'],
  ['ganymede', 'Ganymede', 'square'], ['kepler16b', 'Kepler-16b', 'twodots'], ['enceladus', 'Enceladus', 'wave'],
  ['callisto', 'Callisto', 'threedots'], ['triton', 'Triton', 'chevrons'], ['ceres', 'Ceres', 'flag'], ['charon', 'Charon', 'tee'], ['vesta', 'Vesta', 'bars'],
];

// Boards: layers of rows, one character per tile ('#' = tile). x/y place the layer in half-tile steps.
const BOARDS = {
  m: { name: 'Moon', blurb: 'Small, 64 tiles', layers: [
    { x: 0, y: 0, rows: ['.####.', '######', '######', '######', '######', '######', '.####.'] },
    { x: 2, y: 2, rows: ['####', '####', '####', '####', '####'] },
    { x: 4, y: 4, rows: ['##', '##', '##'] },
  ] },
  r: { name: 'Ring', blurb: 'Medium, 76 tiles', layers: [
    { x: 0, y: 0, rows: ['..####..', '.######.', '########', '###..###', '###..###', '########', '.######.', '..####..'] },
    { x: 2, y: 2, rows: ['.####.', '##..##', '#.##.#', '#.##.#', '##..##', '.####.'] },
    { x: 6, y: 6, rows: ['##', '##'] },
  ] },
  k: { name: 'Rocket', blurb: 'Tall, 76 tiles', layers: [
    { x: 0, y: 0, rows: ['...##...', '..####..', '..####..', '.######.', '.######.', '.######.', '.######.', '########', '##.##.##', '#......#'] },
    { x: 2, y: 2, rows: ['..##..', '.####.', '.####.', '.####.', '.####.', '.####.'] },
    { x: 6, y: 6, rows: ['##', '##'] },
  ] },
  t: { name: 'Twin Suns', blurb: 'Two peaks, 82 tiles', layers: [
    { x: 0, y: 0, rows: ['.##..##.', '########', '########', '########', '########', '########', '.##..##.'] },
    { x: 0, y: 2, rows: ['.##..##.', '.##..##.', '.##..##.', '.##..##.', '.##..##.'] },
    { x: 2, y: 4, rows: ['##..##', '##..##', '##..##'] },
    { x: 3, y: 6, rows: ['#...#'] },
  ] },
  g: { name: 'Galaxy', blurb: 'Big, 96 tiles', layers: [
    { x: 0, y: 0, rows: ['.######.', '########', '########', '########', '########', '########', '########', '########', '.######.'] },
    { x: 4, y: 3, rows: ['####', '####', '####', '####', '####', '####'] },
    { x: 6, y: 6, rows: ['##', '##'] },
  ] },
};

// Positions in half-tile units; a tile covers x..x+2, y..y+2 on its layer z.
function buildBoard(def) {
  const P = [];
  def.layers.forEach((L, z) => L.rows.forEach((row, r) => { for (let c = 0; c < row.length; c++) if (row[c] === '#') P.push({ x: L.x + c * 2, y: L.y + r * 2, z }); }));
  const n = P.length, above = [], left = [], right = [];
  for (let i = 0; i < n; i++) {
    const a = P[i]; above[i] = []; left[i] = []; right[i] = [];
    for (let j = 0; j < n; j++) {
      if (i === j) continue; const b = P[j];
      if (b.z > a.z && Math.abs(b.x - a.x) < 2 && Math.abs(b.y - a.y) < 2) above[i].push(j);
      if (b.z === a.z && Math.abs(b.y - a.y) < 2) { if (b.x === a.x - 2) left[i].push(j); if (b.x === a.x + 2) right[i].push(j); }
    }
  }
  return { def, P, n, above, left, right };
}
// a tile can be taken when nothing lies on it and one long side (left or right) is open
function isFree(B, on, i) {
  if (!on[i]) return false;
  for (const j of B.above[i]) if (on[j]) return false;
  let l = true, r = true;
  for (const j of B.left[i]) if (on[j]) { l = false; break; }
  for (const j of B.right[i]) if (on[j]) { r = false; break; }
  return l || r;
}
function freeList(B, on) { const f = []; for (let i = 0; i < B.n; i++) if (isFree(B, on, i)) f.push(i); return f; }

// Deal by playing the game backwards: keep taking two random free tiles off a full board; that removal
// order is a guaranteed solution, so the pairs are given matching faces in that order.
// `on` marks the places to fill, `pairs` lists one kind per pair to hand out.
function dealSolvable(B, on, pairs, rng) {
  for (let attempt = 0; attempt < 400; attempt++) {
    const live = on.slice(), order = []; let left = live.filter(Boolean).length, ok = true;
    while (left > 0) {
      const f = freeList(B, live);
      if (f.length < 2) { ok = false; break; }
      // prefer taking tiles that are covering others, so tall stacks don't strand a lone tile at the end
      const w = f.map(i => 1 + 2 * B.P[i].z);
      const pick = ex => { let tot = 0; for (let k = 0; k < f.length; k++) if (f[k] !== ex) tot += w[k]; let r = rng() * tot; for (let k = 0; k < f.length; k++) { if (f[k] === ex) continue; r -= w[k]; if (r <= 0) return f[k]; } for (let k = f.length - 1; k >= 0; k--) if (f[k] !== ex) return f[k]; };
      const a = pick(-1), b = pick(a);
      live[a] = live[b] = false; order.push([a, b]); left -= 2;
    }
    if (!ok) continue;
    const ps = pairs.slice();
    for (let i = ps.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [ps[i], ps[j]] = [ps[j], ps[i]]; }
    const kind = new Array(B.n).fill(-1);
    order.forEach(([a, b], k) => { kind[a] = kind[b] = ps[k]; });
    return kind;
  }
  return null;
}
function newDeal(B, seed) {
  const rng = mulberry32(seed), pairCount = B.n / 2, kinds = Math.ceil(pairCount / 2), pairs = [];
  for (let k = 0; k < kinds; k++) { pairs.push(k); if (pairs.length < pairCount) pairs.push(k); }
  return dealSolvable(B, new Array(B.n).fill(true), pairs, rng);
}
// Shuffle what is left into a layout that can still be cleared (same result for the same seed and shuffle number)
function reshuffle(B, on, kind, seed, nth) {
  const rng = mulberry32((seed ^ Math.imul(nth + 1, 0x9E3779B1)) >>> 0), count = {}, pairs = [];
  for (let i = 0; i < B.n; i++) if (on[i]) count[kind[i]] = (count[kind[i]] || 0) + 1;
  for (const k in count) for (let p = 0; p < count[k] / 2; p++) pairs.push(+k);
  return dealSolvable(B, on, pairs, rng);
}
// Is there still a way to clear the board from here? Depth-first with a budget; null = ran out of budget.
// Safe moves are taken without branching: when every tile left of a kind is free, taking them can never hurt.
function canClear(B, on, kind, budget) {
  const seen = new Set(); let nodes = 0;
  // how much a tile is in the way: tiles it sits on, plus tiles beside it on its layer
  const weight = B.weight || (B.weight = B.P.map((p, i) => 3 * p.z + B.left[i].length + B.right[i].length + 4 * B.P.filter((q, j) => B.above[j].includes(i)).length));
  function go(s, left) {
    if (left === 0) return true;
    if (++nodes > budget) throw 0;
    const k = s.map(v => v ? 1 : 0).join(''); if (seen.has(k)) return false; seen.add(k);
    const f = freeList(B, s), by = {}, total = {};
    for (let i = 0; i < B.n; i++) if (s[i]) total[kind[i]] = (total[kind[i]] || 0) + 1;
    for (const i of f) (by[kind[i]] = by[kind[i]] || []).push(i);
    for (const k2 in by) {
      const g = by[k2];
      if (g.length >= 2 && g.length === total[k2]) { for (const i of g) s[i] = false; const r = go(s, left - g.length); for (const i of g) s[i] = true; return r; }
    }
    const moves = [];
    for (const k2 in by) { const g = by[k2]; for (let a = 0; a < g.length; a++) for (let b = a + 1; b < g.length; b++) moves.push([g[a], g[b], weight[g[a]] + weight[g[b]]]); }
    moves.sort((x, y) => y[2] - x[2]);
    for (const [a, b] of moves) { s[a] = s[b] = false; const r = go(s, left - 2); s[a] = s[b] = true; if (r) return true; }
    return false;
  }
  try { return go(on.slice(), on.filter(Boolean).length); } catch (e) { return null; }
}
function freePairs(B, on, kind) {
  const by = {}, out = [];
  for (const i of freeList(B, on)) (by[kind[i]] = by[kind[i]] || []).push(i);
  for (const k in by) { const g = by[k]; for (let a = 0; a < g.length; a++) for (let b = a + 1; b < g.length; b++) out.push([g[a], g[b]]); }
  return out;
}
// A hint that keeps the board clearable when we can tell
function bestHint(B, on, kind) {
  const ps = freePairs(B, on, kind); if (!ps.length) return null;
  // quick look first; if that can't tell for any pair, look harder at the ones it couldn't rule out
  const unsure = [];
  for (const [a, b] of ps) { const s = on.slice(); s[a] = s[b] = false; const r = canClear(B, s, kind, 3000); if (r === true) return [a, b]; if (r === null) unsure.push([a, b]); }
  // the harder look is kept short so a hint never makes the phone wait
  const until = Date.now() + 350;
  for (const [a, b] of unsure) { if (Date.now() > until) break; const s = on.slice(); s[a] = s[b] = false; if (canClear(B, s, kind, 12000) === true) return [a, b]; }
  return (unsure[0] || ps[0]);
}
if (typeof module !== 'undefined') module.exports = { mulberry32, KINDS, BOARDS, buildBoard, isFree, freeList, dealSolvable, newDeal, reshuffle, canClear, freePairs, bestHint };
