/* Types de série (v137) : échauffement à part (hors volume, séries et records), dégressive et échec étiquetées. */
const { ouvrir } = require('./lib.js');
let ko = 0;
const verifie = (nom, ok, detail) => { if (!ok) ko++; console.log((ok ? '  ok   ' : '  ÉCHEC ') + nom + (detail !== undefined ? ' : ' + JSON.stringify(detail) : '')); };

(async () => {
  const { b, p, err } = await ouvrir();
  await require('./lib.js').oui(p);
  await p.evaluate(() => {
    registerGeneratedProgram(generateProgram({ prenom: 'T', objectif: 'masse', niveau: 'debutant', jours: 3, materiel: 'salle', priorite: null, split: 'fullbody' }));
    const d = loadJSON(STORAGE_KEYS.program).days[0];
    startSession('Séance 1 — ' + d.titre, exercicesDuJour(d)); activateView('seance'); expandedIndex = 0; renderLiveExercises();
  });
  await p.waitForTimeout(600);
  const i = await p.evaluate(() => live.exercises.findIndex(e => !estStatique(e)));
  const saisir = (champ, v) => p.evaluate(([c, k, x]) => { const f = document.getElementById(c + '-' + k); f.value = x; f.dispatchEvent(new Event('input', { bubbles: true })); }, [champ, i, v]);
  const valider = () => p.evaluate(k => { derniereValidation = 0; validateSet(k); }, i);
  /* Le type se choisit dans le menu « ••• » de la ligne. */
  const choisir = t => p.evaluate(t => { document.querySelector('.live-ex-open .cb-row.next .cb-plus').click(); document.querySelector(`.mi:not(.sort) [data-act="${t}"]`).click(); }, t);
  await p.evaluate(k => { openNext = k; renderLiveExercises(); }, i);

  /* échauffement : rangé à part */
  await choisir('echauffement');
  await saisir('poids', '40'); await saisir('reps', '10'); await valider();
  let e = await p.evaluate(k => ({ sets: live.exercises[k].sets.length, warm: live.exercises[k].echauffements, type: live.exercises[k].typeProchaine, rest: rest && { cible: rest.targetSec, idx: rest.setRef.setIndex } }), i);
  verifie('Échauffement : hors des séries, rangé à part, repos de 45 s', e.sets === 0 && e.warm.length === 1 && e.warm[0].poids === 40 && e.warm[0].reps === 10 && !e.type && e.rest && e.rest.cible === 45 && e.rest.idx === -1, e);
  verifie('Échauffement : la ligne s\'affiche', await p.evaluate(() => !!document.querySelector('.cb-row.warm')));
  verifie('Échauffement : les champs ne gardent pas ses valeurs', await p.evaluate(k => document.getElementById('poids-' + k).value !== '40', i));

  /* série de travail, puis dégressive, puis à l'échec */
  await saisir('poids', '80'); await saisir('reps', '8'); await valider();
  await p.evaluate(() => endRest());
  await choisir('degressive'); await saisir('poids', '60'); await saisir('reps', '10'); await valider();
  await p.evaluate(() => endRest());
  await choisir('echec'); await saisir('poids', '60'); await saisir('reps', '6'); await valider();
  await p.evaluate(() => endRest());
  e = await p.evaluate(k => live.exercises[k].sets.map(s => [s.poids, s.reps, s.type || null]), i);
  verifie('Types enregistrés : normale, dégressive, échec', JSON.stringify(e) === '[[80,8,null],[60,10,"degressive"],[60,6,"echec"]]', e);

  /* correction du type d'une série validée */
  await p.evaluate(() => { document.querySelector('.cb-row.done[data-j="0"]:not(.warm) .cb-plus').click(); document.querySelector('.mi:not(.sort) [data-act="echec"]').click(); });
  e = await p.evaluate(k => live.exercises[k].sets[0].type, i);
  verifie('Édition : le type d\'une série validée change', e === 'echec', e);

  /* plein écran : le bouton de type défile, l'échauffement se valide sans repos */
  await p.evaluate(k => peOuvrir(k), i); await p.waitForTimeout(700);
  await p.evaluate(() => document.querySelector('[data-act="type"]').click()); await p.waitForTimeout(200);
  e = await p.evaluate(() => ({ t: live.exercises[pe.index].typeProchaine, bouton: document.querySelector('[data-act="valider"]').innerText, sous: document.querySelector('.pe-line') && document.querySelector('.pe-line').innerText }));
  verifie('Plein écran : le bouton passe en échauffement', e.t === 'echauffement' && /échauffement/i.test(e.bouton), e);
  await p.evaluate(k => { const f = document.getElementById('reps-' + k); f.value = '5'; f.dispatchEvent(new Event('input', { bubbles: true })); const w = document.getElementById('poids-' + k); w.value = '50'; w.dispatchEvent(new Event('input', { bubbles: true })); }, i);
  await p.evaluate(() => document.querySelector('[data-act="valider"]').click()); await p.waitForTimeout(500);
  e = await p.evaluate(k => ({ warm: live.exercises[k].echauffements.length, sets: live.exercises[k].sets.length }), i);
  verifie('Plein écran : 2e échauffement ajouté, séries inchangées', e.warm === 2 && e.sets === 3, e);
  await p.evaluate(() => peFermer()); await p.waitForTimeout(300);

  /* fin de séance : volume et séries ne comptent pas l'échauffement */
  await p.evaluate(() => { finishSession(false); });
  await p.waitForTimeout(500);
  const r = await p.evaluate(() => { const h = loadJSON(STORAGE_KEYS.history, [])[0]; const ex = h.exercises[0]; return { vol: h.volume, nb: h.nbSeries, warm: (ex.echauffements || []).length, attendu: ex.sets.reduce((v, s) => v + s.poids * s.reps, 0) }; });
  verifie('Historique : volume sans échauffement, échauffements conservés', r.vol === r.attendu && r.nb === 3 && r.warm === 2, r);
  const pr = await p.evaluate(() => { const l = computePRs().find(x => x.best); return l ? l.best.poids : null; });
  verifie('Records : l\'échauffement n\'y est pas (80 kg, pas 50)', pr === 80, pr);

  verifie('Aucune erreur JavaScript', err.length === 0, err);
  await b.close();
  console.log(ko ? 'ÉCHECS ' + ko : 'tout est ok');
  process.exit(ko ? 1 : 0);
})();
