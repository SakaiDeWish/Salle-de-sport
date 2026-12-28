/* Unité de poids : en livres, on saisit et on lit des lb, mais tout reste stocké en kg. */
const { ouvrir } = require('./lib.js');
let ko = 0;
const verifie = (nom, ok, detail) => { if (!ok) ko++; console.log((ok ? '  ok   ' : '  ÉCHEC ') + nom + (detail !== undefined ? ' : ' + JSON.stringify(detail) : '')); };

(async () => {
  const { b, p, err } = await ouvrir();
  await require('./lib.js').oui(p);

  /* le réglage : un choix kg / lb dans Réglages */
  await p.evaluate(() => openSettings());
  await p.waitForTimeout(300);
  verifie('Réglages : choix de l\'unité, kg par défaut', await p.evaluate(() => { const s = document.getElementById('set-unite'); return !!s && s.value === 'kg'; }));
  await p.evaluate(() => { const s = document.getElementById('set-unite'); s.value = 'lb'; s.dispatchEvent(new Event('change', { bubbles: true })); });
  verifie('Le choix est gardé', await p.evaluate(() => loadJSON(STORAGE_KEYS.unite) === 'lb'));

  /* conversions : aller-retour sans dérive */
  const c = await p.evaluate(() => ({ kg: versKg(135), aff: versAff(versKg(135)), txt: fmtPoids(100), vide: versKg(''), nul: versAff(null) }));
  verifie('135 lb = 61,2 kg stockés, relus 135 lb', Math.abs(c.kg - 61.235) < 0.001 && c.aff === 135, c);
  verifie('100 kg s\'affichent « 220,5 lb »', c.txt === '220,5 lb', c.txt);
  verifie('Vide et null passent tels quels', c.vide === '' && c.nul === null, c);

  /* matériel en livres : barre de 45, disques de 45 */
  const m = await p.evaluate(() => ({ cote: disquesParCote(135).pris, monte: peMontee(225).map(l => l.poids) }));
  verifie('135 lb à la barre : un 45 par côté', JSON.stringify(m.cote) === '[45]', m.cote);
  verifie('Montée vers 225 lb : barre de 45, paliers ronds à 5 lb', m.monte[0] === 45 && m.monte.every(x => x % 5 === 0), m.monte);

  /* une séance : on tape 135, on valide */
  await p.evaluate(() => {
    registerGeneratedProgram(generateProgram({ prenom: 'T', objectif: 'masse', niveau: 'debutant', jours: 3, materiel: 'salle', priorite: null, split: 'fullbody' }));
    const d = loadJSON(STORAGE_KEYS.program).days[0];
    startSession('Séance 1 — ' + d.titre, exercicesDuJour(d)); activateView('seance'); expandedIndex = 0; renderLiveExercises();
  });
  await p.waitForTimeout(500);
  /* le programme tire ses exercices au sort : au poids du corps, le champ dit « Lest », ce n'est pas ce qu'on vérifie ici */
  const i = await p.evaluate(() => live.exercises.findIndex(e => !estStatique(e) && (allExercisesForUI().find(x => x.id === e.exId) || {}).materiel !== 'poids-du-corps'));
  await p.evaluate(k => { openNext = k; renderLiveExercises(); }, i);
  verifie('Champ poids libellé en lb', await p.evaluate(k => { const c = document.getElementById('poids-' + k); return c.getAttribute('aria-label') + ' | ' + c.nextElementSibling.textContent; }, i) === 'Poids en livres | lb');
  await p.evaluate(k => {
    const f = (c, v) => { const el = document.getElementById(c + '-' + k); el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); };
    f('poids', '135'); f('reps', '5'); derniereValidation = 0; validateSet(k);
  }, i);
  const s = await p.evaluate(k => ({ poids: live.exercises[k].sets[0].poids, ligne: document.querySelector(`.cb-main[data-open-i="${k}"][data-open-j="0"] .cb-sum`).textContent, pre: document.getElementById('poids-' + k).value }), i);
  verifie('Série stockée en kg', Math.abs(s.poids - 61.235) < 0.001, s.poids);
  verifie('Série affichée « 135 lb × 5 »', s.ligne.includes('135 lb × 5'), s.ligne);
  verifie('Série suivante préremplie à 135', s.pre === '135', s.pre);

  /* pavé : l'unité suit */
  await p.evaluate(k => ouvrirPave(document.getElementById('poids-' + k)), i);
  verifie('Pavé en lb', await p.evaluate(() => document.getElementById('pave-unite').textContent) === 'lb');

  /* retour au kg : rien n'a bougé dans les données */
  await p.evaluate(() => saveJSON(STORAGE_KEYS.unite, 'kg'));
  await p.evaluate(() => renderLiveExercises());
  const k2 = await p.evaluate(k => document.querySelector(`.cb-main[data-open-i="${k}"][data-open-j="0"] .cb-sum`).textContent, i);
  verifie('En kg, la même série se lit « 61,2x kg × 5 »', /61,2\d kg × 5/.test(k2), k2);

  verifie('Aucune erreur de page', err.length === 0, err);
  console.log(ko ? `ÉCHECS ${ko}` : 'tout bon');
  await b.close();
  process.exit(ko ? 1 : 0);
})();
