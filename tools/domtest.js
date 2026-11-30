// node tools/domtest.js <path to node_modules>: runs the page in jsdom (canvas drawing stubbed) and clicks through every button and sheet.
const NM = process.argv[2];
const { JSDOM } = require(NM + '/jsdom');
const fs = require('fs'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
function run(hash) {
  const errs = [];
  const dom = new JSDOM(html, { runScripts: 'dangerously', pretendToBeVisual: true, url: 'https://spacejong.stooplight.com/' + (hash || ''),
    beforeParse(w) {
      const noop = () => {}, grad = { addColorStop: noop };
      w.HTMLCanvasElement.prototype.getContext = () => new Proxy({}, { get: (t, k) => k === 'createLinearGradient' ? () => grad : (k in t ? t[k] : noop), set: (t, k, v) => (t[k] = v, true) });
      w.HTMLCanvasElement.prototype.toDataURL = () => 'data:,';
      w.addEventListener('error', e => errs.push(e.message));
    } });
  dom.virtualConsole.on('jsdomError', e => errs.push(String(e.message || e)));
  return { w: dom.window, errs };
}
const ev = (w, s) => w.eval(s);
const { w, errs } = run('');
setTimeout(() => {
  const $ = id => w.document.getElementById(id), click = id => $(id).click();
  const log = [];
  log.push('start sheet shown: ' + !$('startSheet').hidden + ', boards: ' + $('boards').children.length);
  $('boards').children[4].click(); log.push('picked Galaxy: ' + $('boards').children[4].className);
  click('startGo'); log.push('after Play: mode=' + ev(w, 'G.mode') + ' board=' + ev(w, 'G.board') + ' tiles=' + ev(w, 'G.B.n') + ' left label=' + $('left').textContent);
  click('hintBtn'); log.push('hint: ' + JSON.stringify(ev(w, 'G.hint')) + ' hints=' + ev(w, 'G.hints'));
  ev(w, 'tapTile(G.hint[0]); tapTile(G.hint[1])'); log.push('after taking the hinted pair: ' + $('left').textContent + ', undo disabled=' + $('undoBtn').disabled);
  click('undoBtn'); log.push('undo: ' + $('left').textContent + ' undos=' + ev(w, 'G.undos'));
  click('shufBtn'); log.push('shuffle: shuffles=' + ev(w, 'G.shuffles') + ' clock=' + $('clock').textContent);
  click('aboutBtn'); log.push('about open: ' + !$('aboutSheet').hidden + ', legend items: ' + $('legend').children.length);
  click('aboutDone');
  // clear the board
  ev(w, 'for (let k = 0; k < 200 && !G.done; k++) { const h = bestHint(G.B, G.on, G.kind); if (!h) break; tapTile(h[0]); tapTile(h[1]); }');
  log.push('done=' + ev(w, 'G.done'));
  setTimeout(() => {
    log.push('over sheet: ' + !$('overSheet').hidden + ' title=' + $('overTitle').textContent + ' time=' + $('oTime').textContent + ' calc=' + $('oCalc').textContent + ' best=' + $('overBest').textContent);
    click('challengeBtn'); log.push('challenge with no name shows name box: ' + !$('nameBox').hidden);
    $('nameIn').value = 'Troy'; click('nameGo');
    setTimeout(() => {
      log.push('share note: ' + $('shareNote').textContent + ' | link box: ' + $('linkBox').value);
      const link = ev(w, "challengeUrl('Troy')"), seed = ev(w, 'G.seed');
      // friend opens the link
      const f = run('#' + link.split('#')[1]);
      setTimeout(() => {
        const F = id => f.w.document.getElementById(id);
        log.push('friend start: ' + F('vsIntro').textContent.trim() + ' | button: ' + F('startGo').textContent + ' | boards listed: ' + F('boards').children.length);
        F('startGo').click();
        log.push('friend same deal: ' + (f.w.eval('G.seed') === seed && f.w.eval('G.board') === w.eval('G.board')) + ', same faces: ' + (JSON.stringify(f.w.eval('G.kind')) === JSON.stringify(w.eval('newDeal(boardOf(G.board), G.seed)'))));
        f.w.eval('G.ms = 5000; for (let k = 0; k < 200 && !G.done; k++) { const h = bestHint(G.B, G.on, G.kind); tapTile(h[0]); tapTile(h[1]); }');
        setTimeout(() => {
          log.push('friend result: ' + F('overTitle').textContent + ' | ' + F('vsMeTime').textContent + ' vs ' + F('vsThemTime').textContent + ' ' + F('vsThemName').textContent + ' | ' + F('overLine').textContent + ' | tags ' + F('vsMeTag').textContent + '/' + F('vsThemTag').textContent);
          F('again').click(); log.push('new deal after challenge: VS cleared=' + (f.w.eval('VS') === null) + ' seed changed=' + (f.w.eval('G.seed') !== seed));
          console.log(log.join('\n')); console.log('errors:', [...errs, ...f.errs].length ? [...errs, ...f.errs] : 'none');
          process.exit(0);
        }, 2200);
      }, 300);
    }, 300);
  }, 2000);
}, 300);
