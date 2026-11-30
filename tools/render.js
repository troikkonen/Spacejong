// Renders real frames of the game's canvas with @napi-rs/canvas (no browser; HTML sheets are not drawn) and plays games:
// node render.js <index.html> <outdir> <path to node_modules/@napi-rs/canvas> [width height]
const fs = require('fs'), vm = require('vm'), path = require('path');
const NC = require(process.argv[4]);
const [htmlPath, out] = [process.argv[2], process.argv[3]];
fs.mkdirSync(out, { recursive: true });
const Wd = +(process.argv[5] || 390), Hd = +(process.argv[6] || 844), DPR = 2;
const html = fs.readFileSync(htmlPath, 'utf8');
const code = html.slice(html.lastIndexOf('<script>') + 8, html.lastIndexOf('</script>'));
const main = NC.createCanvas(Wd * DPR, Hd * DPR);
main.addEventListener = () => {};
const els = {};
function stub(id) {
  return { id, hidden: /Sheet$/.test(id), textContent: '', innerHTML: '', value: '', style: {}, checked: false, disabled: false, childElementCount: 0,
    classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {}, appendChild() { this.childElementCount++; }, remove() {}, focus() {}, select() {},
    getBoundingClientRect: () => ({ left: 100, top: 700, width: 80, height: 50 }), closest() { return null; }, querySelector: () => stub('q') };
}
function el(id) { if (id === 'c') return main; return els[id] || (els[id] = stub(id)); }
const timers = [];
let now = 0;
const sb = {
  document: { getElementById: el, createElement: t => { if (t === 'canvas') { const c = NC.createCanvas(1, 1); c.style = {}; c.remove = () => {}; return c; } return stub(t); },
    addEventListener() {}, hidden: false, body: stub('body'), querySelector: () => stub('q') },
  localStorage: { _d: {}, getItem(k) { return k in this._d ? this._d[k] : null; }, setItem(k, v) { this._d[k] = v; } },
  location: { hash: process.env.HASH || '', pathname: '/', search: '' }, history: { replaceState() {} }, navigator: {}, innerWidth: Wd, innerHeight: Hd, devicePixelRatio: DPR,
  addEventListener() {}, requestAnimationFrame() {}, setTimeout: (f, ms) => { timers.push([f, ms || 0]); return 0; }, clearTimeout() {},
  performance: { now: () => now * 1000 }, Image: NC.Image, console, URL: { createObjectURL: () => '' }, Blob: class {},
};
sb.window = sb; vm.createContext(sb);
vm.runInContext(code, sb);
const R = s => vm.runInContext(s, sb);
function tick(sec) {
  for (let t = 0; t < sec; t += 1 / 60) {
    now += 1 / 60;
    for (let i = timers.length - 1; i >= 0; i--) { timers[i][1] -= 1000 / 60; if (timers[i][1] <= 0) { const f = timers[i][0]; timers.splice(i, 1); f(); } }
    R('step(1/60)');
  }
}
function shot(name) { R(`draw(${now * 1000})`); fs.writeFileSync(path.join(out, name + '.png'), main.toBuffer('image/png')); }
function tapIdx(i) { R(`tapTile(${i})`); }
module.exports = { R, tick, shot, tapIdx, sb, els };
if (require.main === module) (async () => {
  await new Promise(r => setTimeout(r, 400));
  R("faceCache = {}");
  for (const b of R('Object.keys(BOARDS)')) {
    R(`$('startSheet').hidden = true; startGame('${b}', 12345)`); tick(0.2); shot(`board-${b}`);
  }
  R(`startGame('r', 777)`); tick(0.1);
  const free = R('G.B.P.map((_, i) => i).filter(i => G.freeSet[i])');
  tapIdx(free[0]); tick(0.2); shot('picked');
  R('doHint()'); tick(0.3); shot('hint');
  // blocked tap shakes
  const blocked = R('G.B.P.map((_, i) => i).filter(i => !G.freeSet[i])'); tapIdx(blocked[0]); tick(0.1); shot('blocked-shake');
  // play to the end with hints taken as taps
  let n = 0;
  while (!R('G.done') && n++ < 200) { const h = R('bestHint(G.B, G.on, G.kind)'); if (!h) break; tapIdx(h[0]); tapIdx(h[1]); tick(0.4); if (n === 15) shot('midgame'); if (n === 16) { R('doShuffle()'); tick(0.1); shot('shuffle-flash'); tick(0.6); } }
  tick(0.8); shot('won-confetti'); tick(2);
  console.log(JSON.stringify(R('({done: G.done, left: G.on.filter(Boolean).length, shuffles: G.shuffles, hints: G.hints, total: Math.round(total()), over: !$("overSheet").hidden, time: $("oTime").textContent, calc: $("oCalc").textContent, title: $("overTitle").textContent})')));
  console.log('link', R("challengeUrl('Troy')"));
})().catch(e => { console.error(e); process.exit(1); });
