const { ouvrir } = require('./lib.js');
(async () => { const { b, p, err } = await ouvrir();
  await p.evaluate(() => { registerGeneratedProgram(generateProgram({ prenom: 'T', objectif: 'masse', niveau: 'debutant', jours: 3, materiel: 'salle', priorite: null, split: 'fullbody' })); const d = loadJSON(STORAGE_KEYS.program).days[0]; startSession('Séance 1 — ' + d.titre, exercicesDuJour(d)); activateView('seance'); const ex = live.exercises[0]; ex.sets.push({ poids: 0, reps: 12 }, { poids: 0, reps: 10 }); saveLive(); peOuvrir(0); });
  await p.waitForTimeout(900);
  const pt = await p.evaluate(() => { const r = document.querySelector('.pe-pt.pe-modifiable').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
  await p.mouse.click(pt[0] + 6, pt[1]);          // un peu à côté de la pastille : la zone de toucher la couvre
  await p.waitForTimeout(600);
  console.log('édition ouverte par un toucher décalé :', await p.evaluate(() => !!pe.edition && pe.edition.j));
  await p.screenshot({ path: 'pe-edition.png' }); console.log(err); await b.close(); })();
