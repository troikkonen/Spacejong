// node tools/phone.js OUTDIR: opens index.html in a phone-sized browser, takes screenshots and plays a game.
const { chromium } = require('playwright');
const path = require('path'), out = process.argv[2] || '/tmp';
(async () => {
  const b = await chromium.launch(); const errs = [];
  const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  p.on('pageerror', e => errs.push('pageerror ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  const url = 'file://' + path.resolve(__dirname, '../index.html');
  await p.goto(url); await p.waitForTimeout(1200);
  await p.screenshot({ path: out + '/1-start.png' });
  await p.click('#startGo'); await p.waitForTimeout(500);
  await p.screenshot({ path: out + '/2-board.png' });
  // pick a free tile, then show a hint
  const pos = await p.evaluate(() => { const f = G.B.P.map((_, i) => i).filter(i => G.freeSet[i]); const [x, y, w, h] = faceRect(f[0]); return [x + w / 2, y + h / 2]; });
  await p.mouse.click(pos[0], pos[1]); await p.waitForTimeout(300);
  await p.screenshot({ path: out + '/3-picked.png' });
  await p.click('#hintBtn'); await p.waitForTimeout(400);
  await p.screenshot({ path: out + '/4-hint.png' });
  // play it out by tapping hinted pairs like a person would
  for (let k = 0; k < 80; k++) {
    const pr = await p.evaluate(() => { if (G.done) return null; const h = bestHint(G.B, G.on, G.kind); if (!h) return 'stuck'; return h.map(i => { const [x, y, w, h2] = faceRect(i); return [x + w / 2, y + h2 / 2]; }); });
    if (!pr || pr === 'stuck') break;
    for (const [x, y] of pr) await p.mouse.click(x, y);
    if (k === 10) await p.screenshot({ path: out + '/5-midgame.png' });
  }
  await p.waitForTimeout(2600);
  await p.screenshot({ path: out + '/6-won.png' });
  const st = await p.evaluate(() => ({ done: G.done, left: G.on.filter(Boolean).length, over: !$('overSheet').hidden, time: $('oTime').textContent }));
  console.log(JSON.stringify(st));
  await p.click('#aboutBtn').catch(() => {}); await p.evaluate(() => { $('overSheet').hidden = true; $('aboutBtn').click(); document.querySelector('#aboutSheet details').open = true; });
  await p.waitForTimeout(300); await p.screenshot({ path: out + '/7-about.png', fullPage: false });
  await p.evaluate(() => document.querySelector('#aboutSheet .card').scrollTop = 400); await p.waitForTimeout(200); await p.screenshot({ path: out + '/8-legend.png' });
  // challenge link round trip
  const link = await p.evaluate(() => { store.set('name', 'Troy'); return challengeUrl('Troy'); });
  const hash = link.split('#')[1]; console.log('link', link);
  const p2 = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  p2.on('pageerror', e => errs.push('p2 ' + e.message));
  await p2.goto(url + '#' + hash); await p2.waitForTimeout(900); await p2.screenshot({ path: out + '/9-challenge.png' });
  const same = await p2.evaluate(() => ({ board: G.board, seed: G.seed }));
  const orig = await p.evaluate(() => ({ board: G.board, seed: G.seed }));
  console.log('same deal', JSON.stringify(same) === JSON.stringify(orig), JSON.stringify(same));
  console.log('errors', errs.length ? errs : 'none');
  await b.close();
})();
