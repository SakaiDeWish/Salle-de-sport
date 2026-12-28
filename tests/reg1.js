/* Bouton des réglages : visible et touchable sur l'accueil, même quand la vignette de séance (repos, pause) est là ; absent ailleurs. */
const { ouvrir } = require('./lib.js');
(async () => {
  const { b, p, err } = await ouvrir(), pb = [], verif = (c, m) => { if (!c) pb.push(m); };
  const etat = () => p.evaluate(() => { const f = document.getElementById('settings-fab').getBoundingClientRect(), m = document.getElementById('live-minibar').getBoundingClientRect(), n = document.querySelector('.bottom-nav').getBoundingClientRect(), t = f.width ? document.elementFromPoint(f.x + f.width / 2, f.y + f.height / 2) : null;
    return { vu: f.width >= 44 && f.right <= innerWidth && f.top >= 0, dessus: !!t?.closest('#settings-fab'), libre: (!m.height || f.bottom <= m.top + 1) && f.bottom <= n.top + 1, vignette: m.height > 0 }; });
  const accueil = async (nom, vignette) => { for (const [w, h] of [[390, 844], [375, 667]]) { await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(700); const e = await etat(); verif(e.vu && e.dessus && e.libre && e.vignette === vignette, `${nom} ${w} ` + JSON.stringify(e)); } };
  await p.evaluate(() => { registerGeneratedProgram(generateProgram({ prenom: 'T', objectif: 'masse', niveau: 'debutant', jours: 3, materiel: 'salle', priorite: null, split: 'fullbody' })); activateView('accueil'); });
  await accueil('sans séance', false);
  await p.evaluate(() => { startSession('T', [newLiveExercise(allExercisesForUI().find(x => x.id === 'squat-barre'), '3 × 10', 60)]); activateView('accueil'); }); await accueil('séance', true);
  await p.evaluate(() => { activateView('seance'); lancerRepos(0, live.exercises[0], 0, 90, Date.now(), 'Squat'); document.getElementById('rest-minimize').click(); }); await p.waitForTimeout(700);
  verif(await p.evaluate(() => !document.getElementById('settings-fab').offsetWidth), 'visible sur la séance');
  await p.evaluate(() => activateView('accueil')); await accueil('repos', true); await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(400); await p.screenshot({ path: 'reg-fait.png' });
  await p.click('#settings-fab'); await p.waitForTimeout(600); verif(await p.evaluate(() => !!document.querySelector('[data-rg="seance"]')?.offsetParent), 'réglages non ouverts');
  console.log('PROBLÈMES', pb.length, pb.join(' | ')); console.log('ERR', JSON.stringify(err)); await b.close();
})();
