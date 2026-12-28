const { ouvrir } = require('./lib.js');
(async () => { const { b, p, err } = await ouvrir();
  await require('./lib.js').oui(p);
  await p.evaluate(() => {
    const L = allExercisesForUI();
    const h = []; for (let i = 0; i < 8; i++) { const exs = [0, 3, 8, 15].map(k => { const e = L[(k + i) % 40]; return { exId: e.id, nom: e.nom, groupe: e.groupe, sets: [{ poids: 40 + i, reps: 10 }, { poids: 40 + i, reps: 9 }, { poids: 40, reps: 8 }] }; }); h.push({ id: 's' + i, nom: 'Séance 1 — A', date: Date.now() - i * 86400000, dureeMs: 3000000, reposMs: 400000, nbSeries: 12, volume: 4000, exercises: exs, structure: exs.map(e => e.exId) }); }
    localStorage.setItem(STORAGE_KEYS.history, JSON.stringify(h));
    registerGeneratedProgram(generateProgram({ prenom: 'T', objectif: 'masse', niveau: 'debutant', jours: 3, materiel: 'salle', priorite: null, split: 'fullbody' }));
    activateView('suivi'); renderSuivi();
  });
  await p.waitForTimeout(800);
  await p.screenshot({ path: 'mg-suivi.png', fullPage: true });
  await p.evaluate(() => { const d = loadJSON(STORAGE_KEYS.program).days[0]; startSession('Séance 1 — ' + d.titre, exercicesDuJour(d)); activateView('seance'); expandedIndex = 0; renderLiveExercises(); });
  await p.waitForTimeout(700); await p.screenshot({ path: 'mg-seance.png' });
  console.log('débordement', await p.evaluate(() => document.documentElement.scrollWidth > innerWidth), JSON.stringify(err)); await b.close(); })();
