/* Plein écran de l'exercice en cours : ouverture, navigation, validation (avec poids demandé), super sets, thèmes. */
const { ouvrir } = require('./lib.js');
(async () => {
  const { b, p, err } = await ouvrir();
  await require('./lib.js').oui(p);
  await p.evaluate(() => {
    registerGeneratedProgram(generateProgram({ prenom: 'T', objectif: 'masse', niveau: 'debutant', jours: 3, materiel: 'salle', priorite: null, split: 'fullbody' }));
    const prog = loadJSON(STORAGE_KEYS.program); prog.days[0].exercices[1].superset = true; setActiveProgram(prog);   // un super set entre 2 exercices
    const d = loadJSON(STORAGE_KEYS.program).days[0];
    startSession('Séance 1 — ' + d.titre, exercicesDuJour(d)); activateView('seance'); expandedIndex = 0; renderLiveExercises();
  });
  await p.waitForTimeout(700);
  const ouvert = () => p.evaluate(() => !document.getElementById('plein-ecran').classList.contains('hidden'));
  await p.evaluate(() => peOuvrir(0)); await p.waitForTimeout(700);
  console.log('ouvert :', await ouvert(), '| position :', await p.evaluate(() => document.getElementById('pe-pos').innerText.replace(/\s+/g, ' ')));
  // navigation
  await p.click('#pe-next'); await p.waitForTimeout(700);
  console.log('suivant ->', await p.evaluate(() => document.getElementById('pe-pos').innerText.replace(/\s+/g, ' ')));
  await p.click('#pe-prev'); await p.waitForTimeout(700);
  // validation : exercice à poids du corps (0) puis exercice chargé -> le poids est demandé
  const premierCharge = await p.evaluate(() => live.exercises.findIndex(e => { const d = allExercisesForUI().find(x => x.id === e.exId); return d && ['barre', 'halteres', 'machine', 'poulie'].includes(d.materiel) && !estStatique(e); }));
  await p.evaluate(i => { peAller ? peAller(i, 1) : peOuvrir(i); }, premierCharge); await p.waitForTimeout(800);
  await p.evaluate(() => document.querySelector('[data-act="valider"]').click()); await p.waitForTimeout(500);
  console.log('poids demandé par le pavé :', await p.evaluate(() => !document.getElementById('pave').classList.contains('hidden')), '| séries :', await p.evaluate(i => live.exercises[i].sets.length, premierCharge));
  await p.evaluate(() => { document.querySelector('.pave-k[data-k="5"]').click(); document.querySelector('.pave-ok').click(); }); await p.waitForTimeout(900);
  console.log('après OK -> série validée :', await p.evaluate(i => JSON.stringify(live.exercises[i].sets.map(s => [s.poids, s.reps])), premierCharge));
  // modifier une série déjà validée en touchant sa pastille
  await p.evaluate(i => { peOuvrir(i); }, premierCharge); await p.waitForTimeout(800);
  console.log('pastilles modifiables :', await p.evaluate(() => document.querySelectorAll('.pe-pt.pe-modifiable').length));
  await p.evaluate(() => document.querySelector('.pe-pt.pe-modifiable').click()); await p.waitForTimeout(500);
  console.log('mode modification :', await p.evaluate(() => ({ sous: document.querySelector('.pe-line').innerText, bouton: document.querySelector('[data-act="valider"]').innerText, poids: document.getElementById('poids-' + pe.index).value })));
  await p.evaluate(() => { const i = pe.index; const f = document.getElementById('poids-' + i); f.value = '12.5'; f.dispatchEvent(new Event('input', { bubbles: true })); const r = document.getElementById('reps-' + i); r.value = '11'; r.dispatchEvent(new Event('input', { bubbles: true })); });
  await p.evaluate(() => document.querySelector('[data-act="valider"]').click()); await p.waitForTimeout(600);
  console.log('série modifiée :', await p.evaluate(i => JSON.stringify(live.exercises[i].sets.map(s => [s.poids, s.reps, !!s.editedAt])), premierCharge), '| mode quitté :', await p.evaluate(() => !pe.edition));
  console.log('prochaine série intacte :', await p.evaluate(i => document.getElementById('poids-' + i).value + ' / ' + document.getElementById('reps-' + i).value, premierCharge));
  // annuler une modification
  await p.evaluate(() => document.querySelector('.pe-pt.pe-modifiable').click()); await p.waitForTimeout(300);
  await p.evaluate(() => document.querySelector('[data-act="annuler-edition"]').click()); await p.waitForTimeout(400);
  console.log('annulation -> série inchangée :', await p.evaluate(i => JSON.stringify(live.exercises[i].sets.map(s => [s.poids, s.reps])), premierCharge), '| mode quitté :', await p.evaluate(() => !pe.edition));
  await p.evaluate(() => peFermer());
  // fermeture
  await p.evaluate(() => peFermer()); await p.waitForTimeout(500);
  console.log('fermé :', !(await ouvert()));
  // thèmes : pas de débordement, plein écran lisible
  for (const t of ['epure', 'figma', 'mono', 'opale', 'gamifie']) {
    await p.evaluate(t => { applyTheme(t); peOuvrir(0); }, t); await p.waitForTimeout(700);
    const r = await p.evaluate(() => ({ x: document.documentElement.scrollWidth > innerWidth, pos: !!document.getElementById('pe-pos').innerText }));
    if (r.x || !r.pos) console.log('PROBLÈMES thème', t, JSON.stringify(r));
    await p.evaluate(() => peFermer()); await p.waitForTimeout(300);
  }
  console.log('ERR', JSON.stringify(err));
  await b.close();
})();
