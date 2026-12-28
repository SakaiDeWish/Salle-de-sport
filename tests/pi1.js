/* Les pierres : formes fermées, une matière et une taille par thème, bloc brut puis taillé, Atelier, pierre ouverte. */
const { chromium, EXE, servir } = require('./lib.js');
(async () => {
  const pb = [], err = [], verif = (c, m) => { if (!c) pb.push(m); }, url = await servir(), b = await chromium.launch({ executablePath: EXE, args: ['--no-sandbox'] });
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', hasTouch: true, isMobile: true }), p = await c.newPage();
  p.setDefaultTimeout(15000); p.on('pageerror', e => err.push(String(e))); p.on('console', m => m.type() === 'error' && /shader|webgl|gl/i.test(m.text()) && err.push(m.text().slice(0, 200)));
  await p.addInitScript(coque => { sessionStorage.setItem('gymcoach.intro', '1'); for (const [k, v] of Object.entries({ onboarded: '1', paliersPayes: '999', cycle: '{"vu":true}', completer: '{"vu":true,"non":true}' })) if (!localStorage.getItem('gymcoach.' + k)) localStorage.setItem('gymcoach.' + k, v); if (coque) localStorage.setItem('gymcoach.coque', '1'); }, !!process.env.COQUE);
  await p.goto(url); await p.waitForTimeout(800);

  /* La géométrie : volume fermé (chaque arête sert à deux facettes, la somme des surfaces orientées est nulle), convexe, et assez peu de plans pour le téléphone. */
  const G = await p.evaluate(() => { const R = []; for (let f = 0; f < 16; f++) for (const poli of [0, .2, .42, .66, .86, 1]) {
    const P = Taille.etat(f, poli), F = Taille.solide(P), s = [0, 0, 0]; let vol = 0, hors = 0;
    for (const { p } of F) for (let i = 1; i + 1 < p.length; i++) { const [a, b, c] = [p[0], p[i], p[i + 1]], u = b.map((v, k) => v - a[k]), w = c.map((v, k) => v - a[k]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; n.forEach((v, k) => { s[k] += v / 2; }); vol += (a[0] * n[0] + a[1] * n[1] + a[2] * n[2]) / 6; }
    for (const { p } of F) for (const q of p) for (const x of P) if (x.n[0] * q[0] + x.n[1] * q[1] + x.n[2] * q[2] > x.d + 1e-3) hors++;
    R.push({ f, poli, n: F.length, fuite: Math.hypot(...s), vol: Math.abs(vol), hors, plans: P.filter(x => !x.rond).length, eclat: P.reduce((t, x) => t + x.eclat, 0) / P.length });
  } return { R, N: Taille.nombre, tri: Array.from({ length: 16 }, (_, f) => Taille.triangles(f).length) }; });
  for (const g of G.R) verif(g.n > 12 && g.fuite < .01 && g.vol > .2 && !g.hors && g.plans <= 96, `forme ${g.f} à ${g.poli} ${JSON.stringify(g)}`);
  for (let f = 0; f < 16; f++) { const L = G.R.filter(g => g.f === f).map(g => g.eclat); verif(L[0] < .1 && L.every((v, i) => !i || v >= L[i - 1] - 1e-6) && L[5] > .99, `forme ${f} : la taille n'avance pas ${L.map(v => v.toFixed(2))}`); }
  verif(G.N === 16 && G.tri.every(n => n > 40), 'triangles ' + JSON.stringify(G.tri));

  /* Chaque thème pose sa pierre : matière, taille, et une image qui n'est ni vide ni unie. */
  const vues = {};
  for (const [id, mat, forme] of [['opale', 1, 0], ['gamifie', 3, 12], ['epure', 0, 13], ['figma', 0, 14], ['mono', 2, 15]]) {
    await p.evaluate(id => { localStorage.setItem('gymcoach.theme', id); }, id); await p.reload(); await p.waitForFunction(() => { const v = document.querySelector('.op-gem-hero canvas.pierre'); return v && v.width === v.height; }).catch(() => pb.push(id + ' : pas de pierre')); await p.waitForTimeout(700);
    const r = await p.evaluate(() => { const v = document.querySelector('.op-gem-hero canvas.pierre'), d = v.getContext('2d').getImageData(0, 0, v.width, v.height).data, m = [0, 0, 0], S = new Set(); let n = 0; for (let i = 0; i < d.length; i += 16) if (d[i + 3] > 200) { n++; for (let k = 0; k < 3; k++) m[k] += d[i + k]; S.add((d[i] >> 4) * 256 + (d[i + 1] >> 4) * 16 + (d[i + 2] >> 4)); } const q = palettePierre(document.querySelector('.op-gem-hero')); return { part: n * 4 * 4 / d.length, moy: m.map(x => Math.round(x / n)), tons: S.size, mat: q.matiere, forme: q.forme }; });
    vues[id] = r; verif(r.mat === mat && r.forme === forme && r.part > .12 && r.tons > 25, id + ' ' + JSON.stringify(r));
  }
  const dom = v => v.indexOf(Math.max(...v)); verif(dom(vues.gamifie.moy) === 1 && dom(vues.epure.moy) === 2 && dom(vues.figma.moy) === 0, 'couleurs ' + JSON.stringify(vues)); verif(Math.max(...vues.mono.moy) - Math.min(...vues.mono.moy) < 14, 'onyx coloré ' + vues.mono.moy);

  /* L'Atelier nomme la taille du thème ; une teinte la remplace, revenir à Classique la rend. */
  await p.evaluate(() => { localStorage.setItem('gymcoach.theme', 'epure'); }); await p.reload(); await p.waitForTimeout(700); await p.evaluate(() => ouvrirAtelier()); await p.waitForSelector('#at-taille'); await p.waitForTimeout(500);
  const nom = await p.textContent('#at-taille'), police = await p.evaluate(() => { const f = e => getComputedStyle(document.querySelector(e)).fontFamily; return f('.at-sw') === f('body'); }); verif(/^Taille coussin carré/.test(nom) && police, 'Atelier ' + nom + ' ' + police);
  const t = await p.evaluate(() => { const e = document.createElement('div'); document.body.append(e); const l = id => { colore(e, TEINTES.find(t => t.id === id)); const q = palettePierre(e); return [q.forme, q.matiere]; }; const r = [l('emeraude'), l('rubis'), l('diamant'), l('opale')]; e.remove(); return JSON.stringify(r); }); verif(t === '[[4,3],[2,0],[8,4],[13,0]]', 'teintes ' + t);
  /* Sous une fenêtre, la grande pierre ne coûte plus rien ; elle reprend dès qu'on la revoit. La finesse suit la machine, sauf pour les captures. */
  const copies = ms => p.evaluate(async ms => { const v = document.querySelector('.op-gem-hero canvas.pierre'), P = CanvasRenderingContext2D.prototype, o = P.drawImage; let n = 0; P.drawImage = function (...a) { if (this.canvas === v) n++; return o.apply(this, a); }; await new Promise(f => setTimeout(f, ms)); P.drawImage = o; return n; }, ms);
  await p.reload(); await p.waitForFunction(() => { const v = document.querySelector('.op-gem-hero canvas.pierre'); return v && v.width === v.height; }); const libre = await copies(900); await p.evaluate(() => ouvrirDecouvrir()); await p.waitForTimeout(1300); const sous = await copies(900); await p.evaluate(() => closeSheet()); await p.waitForTimeout(1300); const rend = await copies(900);
  verif(libre > 4 && sous === 0 && rend > 4, `pierre recouverte : ${libre}, ${sous}, ${rend} images`);
  const auto = await p.evaluate(() => lumierePierre.finesse()); await p.addInitScript(() => { window.PIERRE_FINE = true; }); await p.reload(); await p.waitForFunction(() => { const v = document.querySelector('.op-gem-hero canvas.pierre'); return v && v.width === v.height; }); const fine = await p.evaluate(() => lumierePierre.finesse()); verif(auto >= .2 && auto <= 1.35 && fine === 1.35, `finesse ${auto} ${fine}`);
  console.log('PROBLÈMES', pb.length, pb.join('\n  ')); console.log('ERR', err); await b.close(); process.exit(pb.length || err.length ? 1 : 0);
})().catch(e => { console.log('PROBLÈMES 1', String(e).slice(0, 400)); process.exit(1); });
