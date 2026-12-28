/* Échauffement validé : on le corrige comme une série (poids, reps), sans toucher aux séries de travail. */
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
  const choisir = t => p.evaluate(t => { document.querySelector('.live-ex-open .cb-row.next .cb-plus').click(); document.querySelector(`.mi:not(.sort) .mi-boite [data-act="${t}"]`).click(); }, t);
  await p.evaluate(k => { openNext = k; renderLiveExercises(); }, i);

  /* deux échauffements puis une série de travail */
  /* réglage à 0 : aucun repos après un échauffement */
  await p.evaluate(() => saveJSON(STORAGE_KEYS.restEchauffement, 0));
  await choisir('echauffement'); await saisir('poids', '40'); await saisir('reps', '10'); await valider();
  verifie("Repos d'échauffement à 0 : aucun minuteur", await p.evaluate(() => rest === null));
  await p.evaluate(() => { saveJSON(STORAGE_KEYS.restEchauffement, 30); });
  await choisir('echauffement'); await saisir('poids', '60'); await saisir('reps', '5'); await valider();
  await saisir('poids', '80'); await saisir('reps', '8'); await valider();
  await p.evaluate(() => endRest());

  /* ouvrir le 2e échauffement : l'éditeur s'affiche, la série de rang 2 n'est pas ouverte */
  await p.evaluate(() => document.querySelector('.cb-main[data-open-w-k="1"]').click());
  let e = await p.evaluate(() => ({ champs: !!document.getElementById('ed-poids') && !!document.getElementById('ed-reps'), rir: !!document.getElementById('ed-rir'), poids: document.getElementById('ed-poids').value, reps: document.getElementById('ed-reps').value, w: editingSet && editingSet.w }));
  verifie('Édition : poids et reps de l\'échauffement 2 affichés, pas de RIR', e.champs && !e.rir && e.poids === '60' && e.reps === '5' && e.w === true, e);

  const corrige = v => p.evaluate(v => { for (const [c, x] of Object.entries(v)) { const f = document.getElementById('ed-' + c); f.value = x; f.dispatchEvent(new Event('input', { bubbles: true })); } document.querySelector('.set-edit-ok').click(); }, v);
  await corrige({ poids: '55', reps: '6' });
  e = await p.evaluate(k => ({ warm: live.exercises[k].echauffements.map(w => [w.poids, w.reps]), sets: live.exercises[k].sets.map(s => [s.poids, s.reps]), ouvert: !!document.getElementById('ed-poids') }), i);
  verifie('Enregistrer : seul l\'échauffement 2 change, séries intactes, éditeur fermé', JSON.stringify(e.warm) === '[[40,10],[55,6]]' && JSON.stringify(e.sets) === '[[80,8]]' && !e.ouvert, e);

  /* une valeur invalide n'écrase rien */
  await p.evaluate(() => document.querySelector('.cb-main[data-open-w-k="0"]').click());
  await corrige({ reps: '' });
  e = await p.evaluate(k => live.exercises[k].echauffements[0].reps, i);
  verifie('Reps vides refusées : l\'échauffement garde ses reps', e === 10, e);

  /* « Annuler » en bas remet la valeur d'avant ; l'édition d'une série n'ouvre pas celle d'un échauffement de même rang */
  await p.evaluate(() => document.querySelector('.cb-main[data-open-w-k="0"]').click()); await corrige({ poids: '45' }); const c45 = await p.evaluate(k => live.exercises[k].echauffements[0].poids, i); await p.evaluate(() => document.querySelector('#bas [data-bas="1"]').click());
  e = await p.evaluate(k => live.exercises[k].echauffements[0].poids, i); verifie('Annuler : la correction est défaite', c45 === 45 && e === 40, [c45, e]);
  await p.evaluate(() => document.querySelector('.cb-main[data-open-i][data-open-j="0"]').click());
  e = await p.evaluate(() => ({ lignes: document.querySelectorAll('.cb-edit #ed-poids').length, titre: document.querySelector('.cb-row.done.open .cb-lab').textContent, rir: !!document.getElementById('ed-rir') }));
  verifie('Série 1 : son propre éditeur, un seul, avec RIR', e.lignes === 1 && e.titre === 'Série 1' && e.rir, e);

  /* fin de séance : l'échauffement corrigé est dans l'historique et dans le détail */
  await p.evaluate(() => { editingSet = null; finishSession(false); });
  await p.waitForTimeout(500);
  const r = await p.evaluate(() => { const h = loadJSON(STORAGE_KEYS.history, [])[0]; const ex = h.exercises[0]; return { warm: ex.echauffements.map(w => [w.poids, w.reps]), detail: renderSessionDetail(h).includes('Échauffement : ') && renderSessionDetail(h).includes('55 kg × 6') }; });
  verifie('Historique : échauffement corrigé conservé et affiché dans le détail', JSON.stringify(r.warm) === '[[40,10],[55,6]]' && r.detail, r);

  verifie('Aucune erreur JavaScript', err.length === 0, err);
  await b.close();
  console.log(ko ? 'ÉCHECS ' + ko : 'tout est ok');
  process.exit(ko ? 1 : 0);
})();
