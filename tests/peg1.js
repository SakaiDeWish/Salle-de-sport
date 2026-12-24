/* Plein écran d'un compte gratuit : offert (et signalé) sur les exercices à 3D gratuite, aperçu verrouillé sur les autres, rien pour un premium. */
const { ouvrir } = require('./lib.js');
(async () => {
  const { b, p, err } = await ouvrir(), pb = [], verif = (c, m) => { if (!c) pb.push(m); };
  await p.evaluate(() => localStorage.setItem('gymcoach.verrou', '1')); await p.reload(); await p.waitForTimeout(900);
  await p.evaluate(() => { const L = allExercisesForUI(); startSession('T', ['squat-barre', 'curl-incline', 'tractions'].map(id => newLiveExercise(L.find(x => x.id === id), '3 × 10', 60))); activateView('seance'); expandedIndex = 0; renderLiveExercises(); }); await p.waitForTimeout(500);
  const bouton = () => p.evaluate(() => { const x = document.querySelector('.ex-plein'), l = x.parentElement; return { txt: x.textContent.trim(), gem: !!x.querySelector('.ex-plein-gem'), aria: x.getAttribute('aria-label'), ligne: new Set([...l.children].map(e => e.offsetTop)).size === 1 }; });
  for (const w of [390, 320]) { await p.setViewportSize({ width: w, height: 844 }); await p.waitForTimeout(200); const o = await bouton(); verif(o.txt === 'Gratuit' && !o.gem && /gratuit/.test(o.aria) && o.ligne, `bouton offert ${w} ` + JSON.stringify(o)); }
  await p.setViewportSize({ width: 390, height: 844 }); await p.screenshot({ path: 'peg-offert.png' });
  verif(await p.evaluate(() => VUE3D_EXERCICES.filter(id => pleinEcranOuvert(id)).length === VUE3D_GRATUITS.length), 'liste gratuite');
  // séance en cours rouverte (mise à jour, rechargement) : la liste se redessine sans erreur
  await p.evaluate(() => saveLive()); await p.reload(); await p.waitForTimeout(1200); verif((await bouton().catch(() => ({}))).txt === 'Gratuit' && !err.length, 'séance rouverte ' + err);
  // le gratuit s'ouvre et se valide ; l'exercice réservé montre un aperçu sans commande ; le suivant, gratuit, reste atteignable
  await p.click('.ex-plein'); await p.waitForTimeout(700); verif(await p.evaluate(() => pe.open && !!document.querySelector('.pe-vues') && !!document.querySelector('[data-act="valider"]')), 'ouverture gratuite');
  await p.click('#pe-next'); await p.waitForTimeout(700); const r = await p.evaluate(() => ({ nom: document.querySelector('.pe-name').textContent, carte: !!document.querySelector('.pe-reserve'), cmd: document.querySelectorAll('.pe-pane .pe-lecture, .pe-pane .pe-loupe, .pe-vues, [data-act="valider"], .v3-toile').length, feuille: !document.getElementById('sheet')?.classList.contains('hidden') && !!document.querySelector('#modal-content .po-phares')?.offsetHeight }));
  verif(r.nom && r.carte && !r.cmd && !r.feuille, 'aperçu réservé ' + JSON.stringify(r)); await p.screenshot({ path: 'peg-reserve.png' });
  await p.evaluate(() => peRefresh()); await p.mouse.click(195, 520); await p.waitForTimeout(300); verif(await p.evaluate(() => !pe.detail && !!document.querySelector('.pe-reserve')), 'aperçu contourné');
  await p.click('#pe-next'); await p.waitForTimeout(700); verif(await p.evaluate(() => !document.querySelector('.pe-reserve') && !!document.querySelector('[data-act="valider"]')), 'exercice gratuit suivant');
  await p.click('#pe-prev'); await p.waitForTimeout(700); await p.click('[data-act="debloquer"]'); await p.waitForTimeout(700); verif(await p.evaluate(() => !pe.open && /10 plus connus/.test(document.getElementById('modal-content').innerText)), 'débloquer'); await p.screenshot({ path: 'peg-offre.png' });
  await p.evaluate(() => { closeSheet(); live.currentIndex = 1; expandedIndex = 1; renderLiveExercises(); }); await p.waitForTimeout(500); const v = await bouton(); verif(v.gem && !v.txt && /premium/.test(v.aria), 'bouton réservé ' + JSON.stringify(v)); await p.screenshot({ path: 'peg-gemme.png' });
  await p.click('.ex-plein'); await p.waitForTimeout(500); verif(await p.evaluate(() => !pe.open), 'réservé ouvert');
  await p.evaluate(() => { closeSheet(); premiumSet({ actif: true, plan: 'mensuel', jusqua: Date.now() + 864e5 }); renderLiveExercises(); }); await p.waitForTimeout(300); const q = await bouton(); verif(!q.gem && !q.txt, 'premium sans étiquette'); await p.click('.ex-plein'); await p.waitForTimeout(600); verif(await p.evaluate(() => pe.open && pe.index === 1 && !document.querySelector('.pe-reserve')), 'premium');
  console.log('PROBLÈMES', pb.length, pb.join(' | ')); console.log('ERR', JSON.stringify(err)); await b.close();
})();
