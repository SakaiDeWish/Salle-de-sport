/* Plein écran de la séance : modèle 3D par défaut, bascule vers le schéma, gestes, repos, panne, une seule vue à la fois. */
const { ouvrir } = require('./lib.js');
(async () => {
  const { b, p, err } = await ouvrir(), pb = [], verif = (c, m) => { if (!c) pb.push(m); };
  await p.evaluate(() => { const L = allExercisesForUI(), ids = ['curl-barre', 'squat-barre'], perso = { ...L[0], id: 'perso-1', nom: 'Perso', custom: true };
    startSession('T', [...ids.map(id => newLiveExercise(L.find(x => x.id === id), '3 × 10', 60)), newLiveExercise(perso, '3 × 10', 60)]); activateView('seance'); peOuvrir(0); });
  const pret = () => p.waitForFunction(() => vue3dActive && vue3dActive.etat().triangles > 0, null, { timeout: 45000 });
  const et = () => p.evaluate(() => ({ toiles: document.querySelectorAll('.v3-toile').length, svg: document.querySelectorAll('.pe-pane .motion-dedie svg').length, on: pe.pane.querySelector('.pe-vue.on')?.dataset.vue, detail: pe.detail, index: pe.index, actif: !!vue3dActive, az: vue3dActive?.etat().az }));
  await pret(); await p.waitForTimeout(500); let e = await et(); verif(e.toiles === 1 && !e.svg && e.on === '3d', '3D par défaut ' + JSON.stringify(e)); await p.screenshot({ path: 'pe3d-3d.png' });
  const place = await p.evaluate(() => { const r = s => document.querySelector(s).getBoundingClientRect(), v = r('.pe-vues'), t = r('.pe-tete'), c = r('.v3-toile'), l = r('.pe-lire'); return { sous: v.top >= t.bottom, bord: v.right <= innerWidth, h: c.height > 200, chiffres: c.bottom <= l.top + 30 }; }); verif(Object.values(place).every(Boolean), 'placement ' + JSON.stringify(place));
  // glisser sur le mannequin le tourne, sans changer d'exercice ni ouvrir le détail ; un simple appui ouvre le détail
  const r = await p.evaluate(() => { const c = document.querySelector('.v3-toile').getBoundingClientRect(); return [c.x + c.width / 2, c.y + c.height / 2]; }), az = e.az;
  await p.mouse.move(...r); await p.mouse.down(); await p.mouse.move(r[0] + 110, r[1], { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(500); e = await et(); verif(Math.abs(e.az - az) > .5 && e.index === 0 && !e.detail, 'le geste tourne le mannequin ' + JSON.stringify(e));
  await p.mouse.click(...r); await p.waitForTimeout(700); e = await et(); verif(e.detail && e.toiles === 1, 'un appui ouvre le détail'); await p.screenshot({ path: 'pe3d-detail.png' });
  verif(await p.evaluate(() => !!document.querySelector('.pe-scene [data-v3-act="angle"]').offsetParent && !document.querySelector('.pe-scene .v3-agrandir') && !!document.querySelector('.pe-scene .v3-regle').offsetParent), 'commandes du détail');
  /* la molette du détail se tire sans changer d'exercice ; pendant la série, elle est cachée */
  const m0 = await p.evaluate(() => { const r = document.querySelector('.pe-scene .v3-regle').getBoundingClientRect(); return [r.x + r.width / 2, r.y + 22]; }); await p.mouse.move(m0[0] + 60, m0[1]); await p.mouse.down(); await p.mouse.move(m0[0] - 100, m0[1], { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(500);
  e = await et(); verif(e.index === 0 && e.detail && await p.evaluate(() => !vue3dActive.joue()), 'molette tirée dans le détail ' + JSON.stringify(e)); await p.evaluate(() => vue3dActive.lecture(true));
  const dansEcran = () => p.evaluate(() => { const v = document.querySelector('.pe-vues').getBoundingClientRect(); return v.left >= 0 && v.right <= innerWidth && v.top >= 0 && !document.querySelector('.pe-pane').scrollLeft && getComputedStyle(document.querySelector('.pe-vues')).visibility === 'visible'; }); verif(await dansEcran(), 'choix hors écran dans le détail');
  await p.click('.pe-vue[data-vue="schema"]'); await p.waitForTimeout(500); e = await et(); verif(e.detail && !e.toiles && e.svg && !e.actif && e.on === 'schema', 'schéma dans le détail ' + JSON.stringify(e)); await p.screenshot({ path: 'pe3d-detail-schema.png' });
  await p.click('.pe-loupe'); await p.waitForTimeout(500); await p.screenshot({ path: 'pe3d-schema.png' }); verif(await p.evaluate(() => !document.querySelector('.pe-scene .v3-regle')?.offsetParent), 'molette visible pendant la série');
  // le choix est gardé d'un exercice à l'autre et après fermeture
  await p.click('#pe-next'); await p.waitForTimeout(700); e = await et(); verif(e.on === 'schema' && !e.toiles && e.svg, 'choix gardé ' + JSON.stringify(e));
  await p.evaluate(() => { peFermer(); peOuvrir(1); }); verif((await et()).on === 'schema', 'choix gardé après fermeture');
  await p.click('.pe-vue[data-vue="3d"]'); await pret(); verif((await et()).toiles === 1, 'retour en 3D');
  // une série validée ne recharge pas le modèle ; le repos l'arrête, puis il repart
  await p.evaluate(() => { window.__t = document.querySelector('.v3-toile'); lancerRepos(1, live.exercises[1], -1, 90, Date.now(), 'x'); peRefresh(); }); const attend = f => p.waitForFunction(f, null, { timeout: 8000 }).then(() => true, () => false);   // rendu logiciel : l'horloge du test est irrégulière
  verif(await attend(() => !vue3dActive.joue()), 'arrêt pendant le repos'); verif(await p.evaluate(() => window.__t === document.querySelector('.v3-toile')), 'modèle rechargé');
  await p.evaluate(() => endRest()); verif(await attend(() => vue3dActive.joue()), 'reprise après le repos');
  // exercice personnel : pas de 3D, donc pas de choix ; retour : la 3D revient
  await p.click('#pe-next'); await p.waitForTimeout(800); verif(await p.evaluate(() => !pe.pane.querySelector('.pe-vues') && !document.querySelector('.v3-toile') && !vue3dActive && pe.pane.querySelector('.pe-fig svg')), 'exercice personnel');
  await p.click('#pe-prev'); await p.waitForTimeout(500); await pret();
  await p.evaluate(() => peFermer()); verif(await p.evaluate(() => !vue3dActive), 'vue libérée à la fermeture');
  // panne : le schéma prend la place, et toucher « 3D » réessaie
  await p.route('**/3d/ex/**', r => r.abort()); await p.evaluate(() => { live.exercises[0].exId = 'tractions'; peOuvrir(0); }); await p.waitForFunction(() => pe.panne3d, null, { timeout: 20000 }); await p.waitForTimeout(300); e = await et(); verif(e.on === 'schema' && !e.toiles && e.svg, 'panne ' + JSON.stringify(e));
  await p.unroute('**/3d/ex/**'); await p.click('.pe-vue[data-vue="3d"]'); await pret(); verif((await et()).on === '3d', 'nouvel essai');
  // petit écran, thème clair
  await p.setViewportSize({ width: 375, height: 667 }); await p.waitForTimeout(600); await p.screenshot({ path: 'pe3d-667.png' });
  await p.evaluate(() => { peFermer(); applyTheme('epure'); peOuvrir(0); }); await pret(); await p.waitForTimeout(500); await p.screenshot({ path: 'pe3d-clair.png' });
  console.log('PROBLÈMES', pb.length, pb.join(' | ')); console.log('ERR', JSON.stringify(err)); await b.close();
})();
