const { ouvrir } = require('./lib.js');
(async () => { const { b, p, err } = await ouvrir();
  await p.evaluate(() => { registerGeneratedProgram(generateProgram({ prenom: 'T', objectif: 'masse', niveau: 'debutant', jours: 3, materiel: 'salle', priorite: null, split: 'fullbody' })); const prog = loadJSON(STORAGE_KEYS.program); prog.days[0].exercices[1].superset = true; setActiveProgram(prog); const d = loadJSON(STORAGE_KEYS.program).days[0]; startSession('Séance 1 — ' + d.titre, exercicesDuJour(d)); activateView('seance'); });
  await p.waitForTimeout(600);
  for (const t of ['epure', 'opale', 'mono']) { await p.evaluate(t => { applyTheme(t); peOuvrir(1); }, t); await p.waitForTimeout(900); await p.screenshot({ path: 'pe-' + t + '.png' }); await p.evaluate(() => peFermer()); await p.waitForTimeout(300); }
  await b.close(); })();
