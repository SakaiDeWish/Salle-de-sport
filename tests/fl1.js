/* La continuité : une fenêtre naît de ce qu'on touche et y retourne, se rattrape en plein vol, se tire depuis le bord gauche ;
   la barre du bas se balaie ; une page inchangée n'est pas redessinée ; sur iPhone, un toucher ne donne qu'un clic. */
const { ouvrir } = require('./lib.js');
(async () => {
  const { b, p, err } = await ouvrir(), pb = [], verif = (c, m) => { if (!c) pb.push(m); }, att = n => p.waitForTimeout(n);
  const d = await p.context().newCDPSession(p), doigt = (type, x, y) => d.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const tire = async (x, y, dx, dy, lent = 12) => { await doigt('touchStart', x, y); for (let i = 1; i <= 10; i++) { await doigt('touchMove', x + dx * i / 10, y + dy * i / 10); await att(lent); } await doigt('touchEnd'); };
  const tape = async (x, y) => { await doigt('touchStart', x, y); await att(30); await doigt('touchEnd'); };
  const cadre = s => p.evaluate(s => { const e = document.querySelector(s), r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height, cache: e.closest('.sheet')?.classList.contains('hidden'), style: e.getAttribute('style') || '' }; }, s);
  const calme = async s => { for (let i = 0; i < 14; i++) { await att(150); if (await p.evaluate(s => !document.querySelector(s)._vie?.enVol(), s)) return; } };

  /* Le ressort : part d'où on veut, à la vitesse qu'on veut, arrive, et ne dépasse pas quand il est amorti. */
  const r = await p.evaluate(() => { const w = 2 * Math.PI / .42, x = t => ressortLit(100, 0, w, 1, t), z = t => ressortLit(0, 300, w, .8, t), n = 1e-5; return { de: x(0), fin: Math.abs(x(1)[0]), sous: Math.min(...Array.from({ length: 100 }, (_, i) => x(i / 100)[0])), v0: z(0)[1], pente: (z(.1 + n)[0] - z(.1 - n)[0]) / (2 * n) - z(.1)[1], el: [elastique(0, 400), elastique(4000, 400), elastique(-50, 400)] }; });
  verif(r.de[0] === 100 && r.fin < .01 && r.sous >= 0 && Math.abs(r.v0 - 300) < 1e-6 && Math.abs(r.pente) < .01 && r.el[0] === 0 && r.el[1] < 400 && r.el[2] < 0 && r.el[2] > -50, 'ressort ' + JSON.stringify(r));

  /* La carte devient la page. */
  await p.evaluate(() => activateView('bibliotheque')); await calme('#panel-box'); await att(400);
  const carte = '#view-bibliotheque .ex-card:nth-of-type(4)', c = await cadre(carte); await p.click(carte);
  const vol = await p.evaluate(() => new Promise(ok => { const x = document.getElementById('sheet-box'), a = x.getAnimations().find(a => a.effect.getKeyframes()[0].clipPath); if (!a) return ok(null); a.pause(); a.currentTime = 0; const r = x.getBoundingClientRect(), k = r.width / x.offsetWidth, bas = parseFloat(/inset\(0px 0px ([\d.]+)px/.exec(getComputedStyle(x).clipPath)?.[1] || 0); a.play(); ok({ x: r.left, y: r.top, w: r.width, h: (x.offsetHeight - bas) * k }); }));
  verif(vol && ['x', 'y', 'w', 'h'].every(k => Math.abs(vol[k] - c[k]) < 3), 'départ de la carte ' + JSON.stringify([vol, c]));
  await calme('#sheet-box'); let o = await cadre('#sheet-box'); verif(o.y === 0 && o.x === 0 && !/transform|clip|opacity/.test(o.style), 'arrivée ' + JSON.stringify(o));
  verif(await p.evaluate(s => getComputedStyle(document.querySelector(s)).opacity === '1' && !document.querySelector(s).getAnimations().length, carte), 'carte pas rendue');
  /* Sous le doigt, puis lâchée trop tôt. */
  await doigt('touchStart', 190, 42); for (const y of [60, 80, 100, 112]) { await doigt('touchMove', 196, y); await att(20); } o = await cadre('#sheet-box'); verif(o.y > 40 && o.w < 390 && o.w > 340, 'suit le doigt ' + JSON.stringify(o)); await att(150); await doigt('touchEnd'); await calme('#sheet-box'); o = await cadre('#sheet-box'); verif(o.y === 0 && o.w === 390 && !o.cache && !/transform/.test(o.style), 'revient ' + JSON.stringify(o));
  /* Depuis le bord gauche : retour dans la carte, la page dessous répond tout de suite. */
  await tire(8, 400, 240, 20); const avant = await p.evaluate(() => getComputedStyle(document.getElementById('sheet-box')).pointerEvents); await calme('#sheet-box'); o = await cadre('#sheet-box'); verif(o.cache && avant === 'none' && !/transform|clip|pointer/.test(o.style), 'bord gauche ' + avant + JSON.stringify(o));
  verif(await p.evaluate(s => getComputedStyle(document.querySelector(s)).opacity === '1', carte), 'carte restée vide');
  /* Rattrapée en plein vol : elle s'arrête sous le doigt, puis repart. */
  await p.click(carte); await p.evaluate(() => new Promise(ok => { const x = document.getElementById('sheet-box'), f = () => x._vie.enVol() && x.contains(document.elementFromPoint(190, 330)) ? ok() : requestAnimationFrame(f); f(); setTimeout(ok, 3000); })); await doigt('touchStart', 190, 330); const v1 = await cadre('#sheet-box'); await att(120); const v2 = await cadre('#sheet-box'); verif(Math.abs(v1.y - v2.y) < 1 && !await p.evaluate(() => document.getElementById('sheet-box')._vie.enVol()), 'pas arrêtée ' + JSON.stringify([v1.y, v2.y])); await doigt('touchEnd'); await calme('#sheet-box'); o = await cadre('#sheet-box'); verif(o.y === 0 && !o.cache, 'pas repartie ' + JSON.stringify(o));
  /* Fermée puis rouverte aussitôt : jamais cachée par la première fermeture. */
  await p.evaluate(() => { closeSheet(); setTimeout(() => openExercise('tractions'), 80); }); await att(1500); o = await cadre('#sheet-box'); verif(!o.cache && o.y === 0, 'rouverte ' + JSON.stringify(o)); await p.evaluate(() => { closeSheet(); closeViewPanel(); }); await calme('#sheet-box'); await calme('#panel-box');
  /* La carte a disparu entre-temps : la fenêtre descend, sans erreur. */
  await p.evaluate(() => activateView('bibliotheque')); await calme('#panel-box'); await p.click(carte); await calme('#sheet-box'); await p.evaluate(s => { document.querySelector(s).remove(); closeSheet(); }, carte); await calme('#sheet-box'); verif((await cadre('#sheet-box')).cache, 'sans carte'); await p.evaluate(() => { closeViewPanel(); renderLibrary(); }); await calme('#panel-box');
  /* Dans les réglages, le bord gauche revient à la page précédente avant de fermer. */
  await p.evaluate(() => openSettings('sons')); await calme('#panel-box'); await tire(8, 400, 200, 5); await att(700); let rg = await p.evaluate(() => [document.getElementById('panel-title').textContent, document.getElementById('panel').classList.contains('hidden'), document.getElementById('panel-host').style.transform]); verif(rg[0] === 'Réglages' && !rg[1] && !rg[2], 'retour réglages ' + rg); await tire(8, 400, 200, 5); await calme('#panel-box'); verif(await p.evaluate(() => document.getElementById('panel').classList.contains('hidden')), 'réglages fermés au bord');

  /* La barre du bas : balayer mène là où on lâche, sortir par le haut annule, un simple toucher marche toujours. */
  const tab = v => p.evaluate(v => { const r = document.querySelector(`.bottom-nav .tab[data-view=${v}]`).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, v), vue = () => p.evaluate(() => document.querySelector('.view.active').id.slice(5));
  await p.evaluate(() => activateView('accueil')); await att(700); const A = await tab('suivi'), B = await tab('club'), C = await tab('programme');
  await tire(A.x, A.y, B.x - A.x, 0, 20); await att(900); verif(await vue() === 'club' && await p.evaluate(() => !document.querySelector('[data-vise], .balaie')), 'balayée : ' + await vue());
  await tire(B.x, B.y, A.x - B.x, -200, 20); await att(500); verif(await vue() === 'club', 'annulée : ' + await vue()); await tape(C.x, C.y); await att(900); verif(await vue() === 'programme', 'toucher : ' + await vue());

  /* Une page inchangée n'est pas redessinée ; une page changée l'est. */
  await p.evaluate(() => { const ex = allExercisesForUI().slice(0, 4); saveJSON(STORAGE_KEYS.history, Array.from({ length: 12 }, (_, s) => ({ id: 'f' + s, nom: 'Séance', date: Date.now() - (s * 2 + .5) * 864e5, dureeMs: 3e6, nbSeries: 8, volume: 3000, exercises: ex.map(x => ({ exId: x.id, nom: x.nom, groupe: x.groupe, sets: [{ poids: 50, reps: 8, rir: 2 }] })) }))); });
  const passe = async v => { await p.evaluate(v => activateView(v), v); await att(500); }; await passe('suivi'); await p.evaluate(() => { document.getElementById('sv-graph').__meme = 1; }); await passe('accueil'); await passe('suivi'); verif(await p.evaluate(() => document.getElementById('sv-graph').__meme === 1), 'suivi redessiné pour rien');
  await p.click('[data-sv-mes=volume]'); await passe('accueil'); await passe('suivi'); verif(await p.evaluate(() => svEtat.mesure === 'seances' && document.querySelector('[data-sv-mes=seances]').classList.contains('active')), 'suivi pas remis au départ');
  await passe('accueil'); await p.evaluate(() => { const h = getHistory(); h.unshift({ ...h[0], id: 'neuf', date: Date.now() }); setHistory(h); }); await passe('suivi'); verif(await p.evaluate(() => Number(document.getElementById('sv-n').textContent) === 13), 'suivi pas à jour : ' + await p.evaluate(() => document.getElementById('sv-n').textContent));
  verif(await p.evaluate(() => { const a = getHistory(); a.length = 0; return getHistory().length === 13 && getHistory()[0].id === 'neuf'; }), 'historique partagé');
  await passe('club'); await p.evaluate(() => { document.querySelector('.cl-mini').__meme = 1; }); await passe('accueil'); await passe('club'); verif(await p.evaluate(() => document.querySelector('.cl-mini').__meme === 1), 'club redessiné pour rien'); await p.click('[data-cl=onglet][data-k=classement]'); await att(300); await passe('accueil'); await passe('club'); verif(await p.evaluate(() => (clubVue.onglet === 'classement') === !!document.querySelector('.cl-onglet.active[data-k=classement]')), 'club : onglet');

  /* Pendant le trajet d'une fenêtre, la pierre et le ciel attendent ; sous le doigt et après, ils repartent. */
  await p.evaluate(() => { activateView('accueil'); window.dessins = { pierre: 0, ciel: 0 }; const f = CanvasRenderingContext2D.prototype.clearRect; CanvasRenderingContext2D.prototype.clearRect = function (...a) { this.canvas.closest('.op-gem-hero') ? dessins.pierre++ : this.canvas.closest('.op-gem') || dessins.ciel++; return f.apply(this, a); }; }); await att(1200);
  const compte = (ms, geste) => p.evaluate(([ms, geste]) => new Promise(ok => { if (geste) eval(geste); requestAnimationFrame(() => { const a = { ...dessins }, t0 = performance.now(), v0 = feuillesVole.length; const f = () => { if (performance.now() - t0 < ms) return requestAnimationFrame(f); ok({ pierre: dessins.pierre - a.pierre, ciel: dessins.ciel - a.ciel, vol: v0 && feuillesVole.length }); }; f(); }); }), [ms, geste]);
  let q = await compte(500); verif(q.pierre > 3 && q.ciel > 3 && !q.vol, 'pierre et ciel au repos ' + JSON.stringify(q));
  q = await compte(260, 'openSettings()'); verif(q.vol && !q.pierre && !q.ciel, 'pierre ou ciel dessinés pendant le trajet ' + JSON.stringify(q));
  await calme('#panel-box'); await att(500); q = await compte(400); verif(!q.ciel, 'ciel dessiné sous une fenêtre entière ' + JSON.stringify(q));
  await p.evaluate(() => closeViewPanel()); await calme('#panel-box'); await att(900); q = await compte(500); verif(q.pierre > 3 && q.ciel > 3 && !q.vol, 'pierre et ciel ne repartent pas ' + JSON.stringify(q));

  /* La 3D se prépare une fois la fenêtre posée, et passer d'une fiche à l'autre ne la fait pas bouger. */
  const trajet = id => p.evaluate(id => new Promise(ok => {
    const box = document.getElementById('sheet-box'), ys = [], t0 = performance.now(); window.__monte = null; vue3dChargerMoteur = () => Promise.resolve();
    window.Vue3D = { monter: async () => { __monte = { enVol: box.getAnimations().some(a => a.playState === 'running'), ms: Math.round(performance.now() - t0), y: Math.round(box.getBoundingClientRect().top) }; return null; } };
    localStorage.setItem('gymcoach.vueExercice', '3d'); openExercise(id);
    const f = () => { ys.push(Math.round(box.getBoundingClientRect().top)); performance.now() - t0 < 1500 ? requestAnimationFrame(f) : ok({ monte: __monte, haut: Math.max(...ys), fin: ys.at(-1), plein: box.classList.contains('plein') }); }; requestAnimationFrame(f);
  }), id);
  await p.evaluate(() => closeSheet()); await calme('#sheet-box'); await att(500);
  const t1 = await trajet('curl-barre'); verif(t1.monte && !t1.monte.enVol && t1.monte.y === 0 && t1.fin === 0 && t1.plein, '3D préparée en plein vol ' + JSON.stringify(t1));
  const t2 = await trajet('developpe-couche-barre'); verif(t2.monte && t2.haut === 0 && t2.plein, "d'une fiche à l'autre, la fenêtre bouge " + JSON.stringify(t2));
  await p.evaluate(() => { localStorage.removeItem('gymcoach.vueExercice'); closeSheet(); }); await calme('#sheet-box'); await att(500);

  /* iPhone : l'étiquette du tic ne double pas le clic, garde la cible, et s'en va. */
  await p.evaluate(() => { activateView('accueil'); window.__hapPont = true; Object.defineProperty(navigator, 'vibrate', { configurable: true, value: undefined }); const z = document.createElement('div'); z.id = 'essai'; z.style.cssText = 'position:fixed;inset:200px 40px auto;z-index:9999'; z.innerHTML = '<button type="button" class="btn" style="width:200px;height:60px"><b>Oui</b></button>'; document.body.append(z); window.clics = []; window.tics = 0; z.addEventListener('click', e => clics.push(e.target.tagName)); document.addEventListener('change', e => { if (e.target.hasAttribute('switch')) tics++; }, true); });
  await att(400); const e = await cadre('#essai b'); await tape(e.x + 4, e.y + 4); await att(80); await tape(60, 212); await att(600); const h = await p.evaluate(() => ({ clics, tics, reste: document.querySelectorAll('label input[switch]').length - (typeof ioHap !== 'undefined' && ioHap ? 1 : 0) }));
  verif(h.clics.join() === 'B,BUTTON' && h.tics === 2 && !h.reste, 'tic ' + JSON.stringify(h));
  await p.evaluate(() => { document.getElementById('essai').remove(); }); await tape(A.x, A.y); await att(700); verif(await vue() === 'suivi', 'onglet avec le tic : ' + await vue());

  /* Mouvements réduits : pas de vol, mais tout s'ouvre et se ferme. */
  await p.emulateMedia({ reducedMotion: 'reduce' }); await p.evaluate(() => openSettings()); await att(300); o = await cadre('#panel-box'); verif(!o.cache && o.y === 0, 'réduit : ouvre'); await p.evaluate(() => closeViewPanel()); await att(350); verif((await cadre('#panel-box')).cache, 'réduit : ferme');
  console.log('PROBLÈMES', pb.length, pb.join(' | ')); console.log('ERR', JSON.stringify(err)); await b.close(); process.exit(pb.length || err.length ? 1 : 0);
})();
