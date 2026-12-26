/* Fenêtres sur téléphone : tout l'écran dès qu'il y a de quoi le remplir, une petite fenêtre à la taille du contenu sinon. */
const { ouvrir } = require('./lib.js');
(async () => {
  const { b, p, err } = await ouvrir(), pb = [], verif = (c, m) => { if (!c) pb.push(m); }, att = n => p.waitForTimeout(n);
  await p.evaluate(() => { registerGeneratedProgram(generateProgram({ prenom: 'T', objectif: 'masse', niveau: 'debutant', jours: 3, materiel: 'salle', priorite: null, split: 'fullbody' })); activateView('accueil'); });
  const etat = () => p.evaluate(() => { const e = document.querySelector('#modal:not(.hidden)') || document.querySelector('#panel:not(.hidden)'); if (!e) return null; const x = e.querySelector('.sheet-box'), r = x.getBoundingClientRect(), c = x.querySelector('.modal-close').getBoundingClientRect(), s = x.querySelector('.sheet-scroll');
    return { haut: Math.round(r.top), bas: Math.round(innerHeight - r.bottom), plein: x.classList.contains('plein'), croix: !!document.elementFromPoint(c.x + c.width / 2, c.y + c.height / 2)?.closest('.modal-close'), defile: s.scrollHeight - s.clientHeight, large: s.scrollWidth - s.clientWidth, plus: getComputedStyle(document.getElementById('opale-plus')).visibility }; });
  const ferme = async () => { await p.evaluate(() => { closeSheet(); closeViewPanel(); }); await att(650); };
  const court = '<div class="modal-header"><h2>Court</h2></div><p>Deux choix</p><button class="btn btn-primary">Oui</button>';
  for (const [w, h] of [[390, 844], [320, 568]]) { await p.setViewportSize({ width: w, height: h });
    for (const [n, f] of [['découvrir', () => ouvrirDecouvrir()], ['premium', () => ouvrirPremium()], ['signaler', () => ouvrirSignaler()], ['réglages', () => openSettings()], ['bibliothèque', () => activateView('bibliotheque')], ['nutrition', () => activateView('nutrition')], ['fiche', () => openExercise('tractions')], ['aperçu', () => apercuProgramme()], ['compte', () => compteOuvrir()]]) {
      await p.evaluate(f); await att(850); const e = await etat(); verif(e && e.plein && e.haut === 0 && e.bas === 0 && e.croix && e.large <= 0 && e.plus === 'hidden', `${w} ${n} ` + JSON.stringify(e)); await ferme(); }
    await p.evaluate(c => { document.getElementById('modal-content').innerHTML = c; openSheet(); }, court); await att(850); const e = await etat(); verif(e && !e.plein && e.bas === 0 && e.haut > h * .38 && e.defile <= 0 && e.croix, `${w} court ` + JSON.stringify(e)); 
    /* le contenu grandit : la fenêtre suit, puis prend tout l'écran */
    await p.evaluate(() => document.getElementById('modal-content').insertAdjacentHTML('beforeend', '<div style="height:60px"></div>')); await att(700); const g = await etat(); verif(!g.plein && Math.abs(e.haut - g.haut - 60) <= 2 && g.defile <= 0, `${w} suit ` + JSON.stringify(g));
    await p.evaluate(() => document.getElementById('modal-content').insertAdjacentHTML('beforeend', '<div style="height:900px"></div>')); await att(700); verif((await etat()).plein, `${w} pas agrandie`); await ferme(); verif(await p.evaluate(() => !document.body.classList.contains('fenetre-pleine') && getComputedStyle(document.getElementById('opale-plus')).visibility === 'visible'), `${w} « + » pas rendu`);
  }
  /* la poignée : tirer un peu réduit, tirer beaucoup ferme, pour la fiche comme pour le panneau */
  await p.setViewportSize({ width: 390, height: 844 });
  const tire = async (id, dy) => { const r = await p.evaluate(id => { const r = document.querySelector('#' + id + ' .sheet-grip').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, id); await p.mouse.move(...r); await p.mouse.down(); await p.mouse.move(r[0], r[1] + dy / 2, { steps: 4 }); await p.mouse.move(r[0], r[1] + dy, { steps: 4 }); await p.mouse.up(); await att(750); };
  for (const [id, f] of [['sheet-box', () => ouvrirDecouvrir()], ['panel-box', () => openSettings()]]) { await p.evaluate(f); await att(800); await tire(id, 230); let e = await etat(); verif(e && !e.plein && Math.abs(e.haut - 253) < 6, id + ' réduite ' + JSON.stringify(e)); await tire(id, -200); e = await etat(); verif(e && e.plein && e.haut === 0, id + ' agrandie ' + JSON.stringify(e)); await tire(id, 620); await att(400); verif(!await etat(), id + ' pas fermée ' + JSON.stringify(await etat())); }
  await p.evaluate(c => { document.getElementById('modal-content').innerHTML = c; openSheet(); }, court); await att(800); await tire('sheet-box', 90); await att(300); verif(!await etat(), 'petite fenêtre pas fermée');
  /* une fiche par-dessus les réglages : la fermer laisse les réglages en plein écran */
  await p.evaluate(() => { openSettings(); openExercise('tractions'); }); await att(900); await p.click('#modal .modal-close'); await att(700); const r = await etat(); verif(r && r.plein && r.croix && r.plus === 'hidden', 'réglages dessous ' + JSON.stringify(r)); await ferme();
  await p.setViewportSize({ width: 1200, height: 800 }); await p.evaluate(() => ouvrirDecouvrir()); await att(800); verif(await p.evaluate(() => { const x = document.getElementById('sheet-box'), r = x.getBoundingClientRect(); return !x.classList.contains('plein') && r.width < 520 && Math.round(r.top) === 66; }), 'ordinateur');
  console.log('PROBLÈMES', pb.length, pb.join(' | ')); console.log('ERR', JSON.stringify(err)); await b.close(); process.exit(pb.length || err.length ? 1 : 0);
})();
