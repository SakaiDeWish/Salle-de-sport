/* Le geste sous le pouce : la table des 182 exercices (js/geste.js), puis la molette sous le mannequin.
   Parties : table, doigt, tenir (ici) ; clavier, seance, panne (tests/ge2.js). PARTIES=doigt,table pour n'en lancer que certaines. */
const { servir, chromium, EXE } = require('./lib.js'), fs = require('fs'), path = require('path');
const R = path.resolve(__dirname, '..'), pb = [], err = [], verif = (c, m) => { if (!c) pb.push(m); }, voulues = (process.env.PARTIES || 'table,doigt,tenir').split(',');
const P = {
  async table() {                                                    // sans navigateur : une ligne par exercice en 3D, bien formée, des consignes courtes
    const { GESTES, GESTE_ETAPES } = new Function(fs.readFileSync(R + '/js/geste.js', 'utf8').split('window.gesteMonter =')[0] + ';return { GESTES, GESTE_ETAPES }')();
    const ids = eval(fs.readFileSync(R + '/js/vue3d.js', 'utf8').match(/const VUE3D_EXERCICES = (\[[\s\S]*?\]);/)[1]), noms = Object.keys(GESTES); verif(ids.length === 182 && ids.every(i => GESTES[i]) && noms.length === ids.length, 'exercices sans repères : ' + ids.filter(i => !GESTES[i]) + ' ; en trop : ' + noms.filter(i => !ids.includes(i)));
    for (const id of noms) {
      const [quoi, et, ...dits] = GESTES[id].split('|'), textes = et === '*' ? dits.map(x => x.split(':')[2]) : dits;
      verif(/^[ghcebuvdtlkis][GD]?$/.test(quoi), id + ' : mesure inconnue ' + quoi); verif(et === '=' ? dits.length === 1 : et === '*' ? dits.length >= 2 : dits.length === 4, id + ' : nombre de consignes ' + dits.length);
      if (et !== '=' && et !== '*') verif((GESTE_ETAPES[et] || et).split('/').length === 3, id + ' : étapes ' + et); if (et === '*') { const d = dits.map(x => +x.split(':')[0]); verif(d[0] === 0 && d.every((x, i) => !i || (x > d[i - 1] && x < 100)), id + ' : moments mal rangés ' + d); }
      for (const t of textes) verif(t && t.length <= 36 && t === t.trim() && !/[—·]|\.$|\d+ ?°/.test(t), id + ' : consigne à revoir « ' + t + ' »'); verif(new Set(textes).size === textes.length, id + ' : consigne en double');
    }
  },
  async doigt(o) {
    const { p, doigt, fiche, G, molette } = await o(); await fiche('squat-barre');
    verif(await p.evaluate(() => sheetSnap === 'full' && !document.querySelector('[data-v3-act="replay"]')), 'la fiche ne s\'ouvre pas en grand, ou « Rejouer » est resté'); const vu = await p.evaluate(() => { const r = document.querySelector('.v3-regle').getBoundingClientRect(); return r.bottom <= innerHeight; }); verif(vu, 'molette sous le bas de l\'écran');
    const a = await G(); await p.waitForFunction(m => Math.abs(vue3dActive.geste().molette - m) > 3, a.molette, { timeout: 20000 }).catch(() => pb.push('la molette ne tourne pas pendant la lecture'));
    // le doigt posé arrête le mouvement ; il la fait tourner ; le bouton propose « Lancer »
    const [x, y] = await molette(); await doigt('touchStart', x + 120, y); verif(!(await p.evaluate(() => vue3dActive.etat().joue)), 'le doigt posé n\'arrête pas le mouvement'); const m0 = (await G()).molette;
    for (let i = 1; i <= 20; i++) { await doigt('touchMove', x + 120 - i * 12, y); await p.waitForTimeout(16); } await p.waitForTimeout(80); await doigt('touchEnd'); await p.waitForTimeout(900); const c = await G(); console.log('doigt', m0, JSON.stringify(c));
    verif(Math.abs(c.molette - m0) > 8 && !(await p.evaluate(() => vue3dActive.joue() || vue3dActive.etat().joue)) && await p.evaluate(() => document.querySelector('[data-v3-act="play"]').getAttribute('aria-label') === 'Lancer'), 'molette tirée : ' + JSON.stringify(c));
    // chaque étape du squat, et l'angle qui va avec (genou : 159° debout, 66° en bas)
    const a4 = []; for (const q of [0, .2, .47, .7]) { await p.evaluate(q => vue3dActive.figer(q * vue3dActive.duree), q); await p.waitForFunction(q => Math.abs(vue3dActive.etat().t / vue3dActive.duree - q) < .01, q); await p.waitForTimeout(400); a4.push(await G()); } console.log(a4.map(x => x.etape + ' ' + x.valeur + ' ' + x.dit).join(' | '));
    verif(a4.map(x => x.etape).join() === 'Départ,Descente,En bas,Poussée' && a4[0].valeur > 150 && a4[2].valeur < 72 && new Set(a4.map(x => x.dit)).size === 4, 'étapes du squat ' + JSON.stringify(a4));
    // l'angle est dessiné sur le genou, chiffre dans le cadre
    verif(await p.evaluate(() => { const c = document.querySelector('.v3-cadre').getBoundingClientRect(), t = document.querySelector('.g-nb').getBoundingClientRect(), r = document.querySelector('.g-pt').getBoundingClientRect(); return t.left >= c.left && t.right <= c.right && t.top >= c.top && t.bottom <= c.bottom && r.left > c.left && Math.abs(r.top - t.top) < 130 && document.querySelector('.g-arc').getAttribute('d').length > 20; }), 'chiffre hors du cadre ou loin du genou');
    // l'étiquette reste entière dans le cadre et ne couvre ni le genou ni le bouton « agrandir »
    verif(await p.evaluate(() => { const B = s => document.querySelector(s).getBoundingClientRect(), c = B('.v3-cadre'), e = B('.g-fond'), croise = x => e.left < x.right && e.right > x.left && e.top < x.bottom && e.bottom > x.top; return e.left >= c.left && e.right <= c.right && e.top >= c.top && e.bottom <= c.bottom && !croise(B('.g-pt')) && !croise(B('[data-v3-act="plein"]')); }), 'étiquette mal posée');
    // plein écran puis retour : la molette garde sa place, sans relancer ni bouger le mouvement
    await p.evaluate(() => vue3dActive.replacer()); const av = (await G()).molette; await p.evaluate(() => document.querySelector('[data-v3-act="plein"]').click()); await p.waitForTimeout(500); const s = () => p.evaluate(() => { const v = document.querySelector('.regle-vue'); return (v.scrollLeft / 9) % 96; });
    verif(Math.abs((await G()).molette - av) < .6 && Math.abs(await s() - av) < 1, 'plein écran : la molette a bougé ' + av + ' ' + await s()); await p.evaluate(() => document.querySelector('[data-v3-act="plein"]').click()); await p.waitForTimeout(500); verif(Math.abs((await G()).molette - av) < .6 && Math.abs(await s() - av) < 1, 'retour du plein écran : la molette a bougé ' + av + ' ' + await s());
    // elle tourne sans fin : après plusieurs tours, elle est revenue au milieu de la bande
    const [x2, y2] = await molette(); for (let k = 0; k < 6; k++) { await doigt('touchStart', x2 + 170, y2); for (let i = 1; i <= 12; i++) { await doigt('touchMove', x2 + 170 - i * 28, y2); await p.waitForTimeout(12); } await doigt('touchEnd'); await p.waitForTimeout(60); } await p.waitForTimeout(1500);
    const pos = await p.evaluate(() => { const v = document.querySelector('.regle-vue'); return Math.floor(v.scrollLeft / 9 / 96); }); verif(pos === 3, 'la bande n\'est pas revenue au milieu : tour ' + pos);
  },
  async tenir(o) {
    const { p, doigt, fiche, molette } = await o({ theme: 'epure', w: 375, h: 667 }); await fiche('curl-barre'); const [x, y] = await molette();
    // un simple appui arrête le temps de l'appui, puis le mouvement reprend
    await doigt('touchStart', x, y); verif(!(await p.evaluate(() => vue3dActive.etat().joue)), 'appui : le mouvement continue'); await p.waitForTimeout(120); await doigt('touchEnd'); await p.waitForTimeout(500); verif(await p.evaluate(() => vue3dActive.etat().joue && vue3dActive.joue()), 'appui relâché : le mouvement ne reprend pas');
    verif(await p.evaluate(() => { const r = document.querySelector('.v3-regle').getBoundingClientRect(), e = document.querySelector('.fav-fiche').getBoundingClientRect(), c = document.querySelector('#modal .modal-close').getBoundingClientRect(), t = [...document.querySelectorAll('#modal .ex-tags > *, #modal h2')].map(x => x.getBoundingClientRect()); return r.bottom <= innerHeight && e.top >= c.bottom - 1 && t.every(k => k.right <= e.left + 6 || k.bottom <= e.top || k.top >= e.bottom); }), '375 × 667 : molette hors de l\'écran, ou étoile sur les étiquettes');
    // un maintien : l'angle et une consigne, ni molette, ni lecture, ni vitesse
    await fiche('planche'); verif(await p.evaluate(() => !document.querySelector('.v3-regle').offsetParent && !document.querySelector('[data-v3-act="play"], [data-v3-act="speed"]') && !!document.querySelector('[data-v3-act="angle"]') && document.querySelector('.v3-repere').textContent === 'Une ligne des talons à la tête' && /17\d°/.test(document.querySelector('.g-nb').textContent)), 'maintien mal affiché');
    // les bras qui passent derrière : l'angle continue au-delà de 180°, dessiné du même côté
    await fiche('ecarte-halteres'); const L = []; for (let i = 0; i <= 10; i++) { const q = i / 20; await p.evaluate(q => vue3dActive.figer(q * vue3dActive.duree), q); await p.waitForTimeout(260); L.push(await p.evaluate(() => vue3dActive.geste().valeur)); } console.log('écarté', L.join(' ')); verif(L.every((v, i) => !i || v >= L[i - 1] - 1) && L.at(-1) > 180, 'écarté : l\'angle ne grandit pas jusqu\'en bas ' + L);
    // un mouvement composé : chaque moment a son mot
    await fiche('burpees'); const B = []; for (const q of [.05, .2, .4, .6, .85]) { await p.evaluate(q => vue3dActive.figer(q * vue3dActive.duree), q); await p.waitForTimeout(350); B.push(await p.evaluate(() => vue3dActive.geste().etape)); } verif(B.join() === 'Squat,Planche,Pompe,Retour,Saut', 'burpee : ' + B);
  },
  async clavier(o) {
    const { p, fiche, G } = await o({ theme: 'mono', calme: true }); await fiche('souleve-de-terre'); verif(!(await p.evaluate(() => vue3dActive.etat().joue)) && (await G()).etape === 'Départ', 'mouvement réduit : la lecture part toute seule');
    await p.evaluate(() => document.querySelector('.regle-vue').focus()); const lit = () => p.evaluate(() => { const v = document.querySelector('.regle-vue'); return [+v.getAttribute('aria-valuenow'), v.getAttribute('aria-valuetext'), v.getAttribute('aria-label')]; });
    for (let i = 0; i < 40; i++) await p.keyboard.press('ArrowRight'); await p.waitForTimeout(900); const [n, t, nom] = await lit(), g = await G(); console.log('clavier', n, t, JSON.stringify(g)); verif(n === 40 && nom === 'Avancée du mouvement' && /^Debout\. Hanche : 16\d degrés\. Hanches verrouillées$/.test(t) && g.etape === 'Debout' && g.valeur >= 155, 'flèches du clavier ' + t);
    await p.keyboard.press('Home'); await p.waitForTimeout(700); verif((await lit())[0] === 0 && (await G()).valeur < 60, 'touche Début'); await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(500); verif((await lit())[0] === 95, 'la molette ne passe pas du début à la fin ' + (await lit())[0]);
    // en plein écran, Tab passe par la croix, la molette et les boutons, sans en sortir
    await p.evaluate(() => document.querySelector('[data-v3-act="plein"]').click()); await p.waitForTimeout(400); const vus = []; for (let i = 0; i < 6; i++) { vus.push(await p.evaluate(() => document.activeElement.getAttribute('role') || document.activeElement.dataset.v3Act || '?')); await p.keyboard.press('Tab'); } console.log('Tab', vus.join(' ')); verif(vus.includes('slider') && vus.includes('plein') && vus.includes('angle') && !vus.includes('?'), 'tabulation du plein écran : ' + vus);
  },
  async seance(o) {
    const { p, doigt, molette, G } = await o(); await p.evaluate(() => { const L = allExercisesForUI(); startSession('T', ['squat-barre', 'curl-barre'].map(id => newLiveExercise(L.find(x => x.id === id), '3 × 10', 60))); activateView('seance'); peOuvrir(0); });
    await p.waitForFunction(() => vue3dActive?.geste?.(), null, { timeout: 45000 }); await p.waitForTimeout(500); verif(await p.evaluate(() => getComputedStyle(document.querySelector('.v3-calque')).visibility === 'hidden' && !document.querySelector('.v3-regle').offsetParent), 'pendant la série, l\'angle ou la molette se voient');
    await p.evaluate(() => peDetail(true)); await p.waitForTimeout(800); verif(await p.evaluate(() => getComputedStyle(document.querySelector('.v3-calque')).visibility === 'visible' && !!document.querySelector('.v3-regle').offsetParent), 'détail : ni angle ni molette');
    const m0 = (await G()).molette, [x, y] = await molette(); await doigt('touchStart', x + 120, y); for (let i = 1; i <= 20; i++) { await doigt('touchMove', x + 120 - i * 12, y); await p.waitForTimeout(16); } await p.waitForTimeout(80); await doigt('touchEnd'); await p.waitForTimeout(800); verif(await p.evaluate(() => pe.index === 0 && pe.detail && !vue3dActive.joue()) && Math.abs((await G()).molette - m0) > 8, 'séance : la molette change d\'exercice, ou ne tourne pas');
  },
  async panne(o) {                                                    // la molette absente ne prive pas du mannequin, et l'aperçu premium n'en a pas
    const { p, fiche } = await o({ sans: '**/js/geste.js' }); await fiche('squat-barre', true); verif(await p.evaluate(() => vue3dActive.etat().triangles > 0 && !document.querySelector('.v3-geste, .v3-calque') && vue3dActive.geste() === null && document.querySelector('.v3-etat').classList.contains('hidden')), 'sans js/geste.js, la vue 3D ne marche pas');
    await p.unroute('**/js/geste.js'); await p.evaluate(() => { localStorage.setItem('gymcoach.verrou', '1'); }); await p.reload(); await p.waitForTimeout(900); await p.evaluate(() => { openExercise('hip-thrust'); document.querySelector('[data-v3-vue="3d"]').click(); }); await p.waitForFunction(() => vue3dActive?.etat().triangles > 0, null, { timeout: 45000 }); verif(await p.evaluate(() => !!document.querySelector('.v3-flou canvas') && !document.querySelector('.v3-regle, .v3-calque')), 'aperçu premium : la molette ne devrait pas y être');
  }
};
(async () => {
  const b = await chromium.launch({ executablePath: EXE, args: ['--no-sandbox'] }), url = await servir();
  const o = async ({ theme = 'opale', w = 390, h = 844, calme = false, sans } = {}) => {
    const c = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block', hasTouch: true, reducedMotion: calme ? 'reduce' : 'no-preference' }), p = await c.newPage(); p.setDefaultTimeout(30000); p.on('pageerror', e => err.push(String(e))); if (sans) await p.route(sans, r => r.abort());
    await p.addInitScript(([t, q]) => { try { localStorage.setItem('gymcoach.onboarded', '1'); sessionStorage.setItem('gymcoach.intro', '1'); localStorage.setItem('gymcoach.theme', t); localStorage.setItem('gymcoach.vueExercice', '3d'); if (q) localStorage.setItem('gymcoach.coque', '1'); } catch (e) {} }, [theme, process.env.COQUE]); await p.goto(url); await p.waitForTimeout(700);
    const cdp = await c.newCDPSession(p), doigt = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
    const fiche = async (id, nu) => { await p.evaluate(id => openExercise(id), id); await p.waitForFunction(nu => vue3dActive && vue3dActive.etat().triangles > 0 && (nu || vue3dActive.geste()?.dit), nu, { timeout: 45000 }); await p.waitForTimeout(500); };
    return { p, c, doigt, fiche, G: () => p.evaluate(() => vue3dActive.geste()), molette: () => p.evaluate(() => { const r = document.querySelector('.v3-regle').getBoundingClientRect(); return [r.x + r.width / 2, r.y + 22]; }) };
  };
  await Promise.all(voulues.map(k => P[k](o).catch(e => pb.push(k + ' : ' + String(e).split('\n')[0])))); console.log('PROBLÈMES', pb.length, pb.join(' | ')); console.log('ERR', JSON.stringify(err)); await b.close(); process.exit(0);
})();
