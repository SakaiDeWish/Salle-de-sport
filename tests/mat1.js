/* Le matériel en 3D : chaque exercice du catalogue a son modèle, celui qu'on affiche se pose dans la salle, la vitrine y ramène. */
const { chromium, EXE, servir } = require('./lib.js');
(async () => {
  const b = await chromium.launch({ executablePath: EXE, args: ['--no-sandbox'] }), err = [], pb = [], verif = (c, m) => { if (!c) pb.push(m); }, CAP = process.env.CAPTURES;
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', hasTouch: true }), p = await c.newPage(), pause = ms => p.waitForTimeout(ms); p.setDefaultTimeout(30000); p.on('pageerror', e => err.push(String(e)));
  await p.addInitScript(coque => { sessionStorage.setItem('gymcoach.intro', '1'); localStorage.setItem('gymcoach.onboarded', '1'); if (coque) localStorage.setItem('gymcoach.coque', '1'); }, !!process.env.COQUE);
  await p.goto(await servir()); await pause(400);
  await p.evaluate(() => {
    const d = exempleCree(); for (const k in d) localStorage.setItem(k, d[k]); const h = JSON.parse(localStorage.getItem('gymcoach.history')), r = h[h.length - 1].date > h[0].date ? h[h.length - 1] : h[0], T = allExercisesForUI();
    for (const [id, poids, reps] of [['souleve-de-terre-barre-hexagonale', 150, 5], ['presse-a-cuisses', 180, 10], ['pec-deck', 55, 12], ['kettlebell-swing', 24, 15], ['tractions', 0, 9], ['roulette-abdos', 0, 14]]) r.exercises.push({ exId: id, nom: T.find(e => e.id === id).nom, sets: [{ poids, reps }] });
    localStorage.setItem('gymcoach.history', JSON.stringify(h));
  });
  await p.reload(); await pause(600); await p.evaluate(() => activateView('suivi')); await p.evaluate(() => document.querySelector('.seg[data-panel="salle"]').click()); await p.waitForSelector('.sa-scene.prete', { timeout: 45000 }); await pause(900);
  /* Aucun exercice sans modèle ; le bon pour ceux qu'on reconnaît d'un coup d'œil. */
  const r = await p.evaluate(() => {
    const K = window.materiel3d(TROIS, new Proxy({}, { get: (o, k) => o[k] ??= new TROIS.MeshStandardMaterial() }), new Map(), new Map(), { 20: [.22, .05] }), T = allExercisesForUI(), m = id => salleModele(id, sallePoste(T.find(e => e.id === id)));
    const lourd = K.types.map(t => { const R = K.cree(t); let n = 0; R.g.traverse(o => { if (o.isMesh) n += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; }); const h = R.haut; K.jette(R); return [t, n, h]; });
    return { sans: T.filter(e => !K.types.includes(salleModele(e.id, sallePoste(e)))).map(e => e.id), lourd: lourd.filter(x => x[1] > 16000 || !(x[2] > 0 && x[2] < 2.55)), n: T.length,
      dits: Object.entries({ 'souleve-de-terre-barre-hexagonale': 'hexagonale', 'souleve-de-terre': 'droite', 'rack-pull': 'cales', 'hack-squat': 'hack', 'presse-a-cuisses': 'presse', 'leg-extension': 'leg-extension', 'leg-curl': 'leg-curl', 'mollets-smith': 'smith', 'developpe-militaire-guide': 'smith', 'rowing-t-bar': 't-bar', 'pec-deck': 'pec-deck', 'extension-corde-poulie-haute': 'poulie-corde', 'squat-gobelet': 'gobelet', 'kettlebell-swing': 'kettlebell', tractions: 'traction', 'dips-pectoraux': 'dips', 'dips-banc': 'dips-banc', 'dips-machine': 'dips-machine', 'roulette-abdos': 'roulette', 'hip-thrust': 'banc-hanches', 'hip-thrust-machine': 'hip-machine', 'tirage-horizontal-poulie': 'tirage-bas' }).filter(([id, t]) => m(id) !== t).map(([id]) => id + ' ' + m(id)) };
  });
  verif(!r.sans.length && !r.lourd.length && !r.dits.length && r.n > 150, 'modèles ' + JSON.stringify(r));
  /* Choisir un exercice pose son matériel à la place, chargé. */
  const poses = () => p.evaluate(() => salle.vue.infos().postes), choisit = async (k, id) => { await p.evaluate(k => salle.vue.choisir(k), k); await pause(500); await p.locator(`.sa-exos [data-exo="${id}"]`).scrollIntoViewIfNeeded(); await p.tap(`.sa-exos [data-exo="${id}"]`); await pause(900); };
  for (const [k, id, t] of [['terre', 'souleve-de-terre-barre-hexagonale', 'hexagonale'], ['tirage', 'presse-a-cuisses', 'presse'], ['tirage', 'pec-deck', 'pec-deck'], ['halteres', 'kettlebell-swing', 'kettlebell'], ['ardoise', 'roulette-abdos', 'roulette']]) {
    await choisit(k, id); const o = await poses(), v = await p.evaluate(id => { const b = document.querySelector(`.sa-exos [data-exo="${id}"]`), c = b.querySelector('canvas'); if (!c) return 0; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 20) n++; return n / (d.length / 4); }, id);
    verif(o[k] === t && v > .04 && v < .8, `${id} ${o[k]} ${v}`); if (CAP) await p.screenshot({ path: `${CAP}/mat1-${t}.png` });
  }
  /* La vitrine : tous les exercices qui ont un record, et un toucher ramène à la salle. */
  await p.evaluate(() => salle.vue.choisir(null)); await pause(500); const G = await p.evaluate(() => ({ n: document.querySelectorAll('.sa-grille button').length, vides: [...document.querySelectorAll('.sa-grille button')].filter(b => !b.querySelector('canvas') || !b.lastChild.textContent.match(/\d/)).length, exos: document.querySelector('.sa-exos').hidden }));
  verif(G.n >= 8 && !G.vides && G.exos, 'vitrine ' + JSON.stringify(G)); await p.locator('.sa-grille [data-vit=souleve-de-terre-barre-hexagonale]').scrollIntoViewIfNeeded(); await p.tap('.sa-grille [data-vit=presse-a-cuisses]'); await pause(1400);
  const F = await p.evaluate(() => { const s = document.querySelector('.sa-scene').getBoundingClientRect(); return [salle.vue.choix(), salle.vue.infos().postes.tirage, document.querySelector('.sa-fiche h3').textContent, s.top > -60 && s.top < innerHeight - 200]; }); verif(F[0] === 'tirage' && F[1] === 'presse' && /Presse/.test(F[2]) && F[3], 'vers la salle ' + JSON.stringify(F));
  console.log('PROBLÈMES', pb.length, pb.join('\n')); console.log('ERR', JSON.stringify(err)); await b.close(); process.exit(pb.length || err.length ? 1 : 0);
})().catch(e => { console.log('ÉCHEC', e.stack.slice(0, 600)); process.exit(1); });
