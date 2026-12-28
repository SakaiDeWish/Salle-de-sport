/* Captures pour la fiche App Store : la vraie app, avec des données d'exemple, dans un cadre titré.
   Usage : node outils/captures-store.js [iphone|ipad]   → docs/captures/<appareil>-N.jpg
   iPhone 6,9 pouces : 1320 × 2868. iPad 13 pouces : 2064 × 2752 (demandé seulement si l'app accepte l'iPad). */
const { ouvrir } = require('../tests/lib.js'); const path = require('path');
const FORMATS = {
  iphone: { l: 440, h: 956, k: 3, app: { width: 402, height: 874 }, cadre: 364, titre: 37, haut: 40, rayon: 46 },
  ipad: { l: 1032, h: 1376, k: 2, app: { width: 820, height: 1093 }, cadre: 836, titre: 60, haut: 56, rayon: 34 }
};
const nom = process.argv[2] || 'iphone', F = FORMATS[nom];

/* Dix mois de séances d'exemple ; la progression se voit sur les dix dernières semaines. */
function exemple() {
  const j = 86400000, now = Date.now(); let g = 7; const alea = () => (g = (g * 16807) % 2147483647) / 2147483647;
  const plan = [['Poussée', [['developpe-couche-barre', 70, 8], ['developpe-militaire', 42.5, 8], ['elevations-laterales', 10, 14], ['extension-poulie', 25, 12]]],
    ['Tirage', [['tractions', 0, 8], ['rowing-barre', 60, 9], ['tirage-horizontal-poulie', 55, 11], ['curl-barre', 30, 10]]],
    ['Jambes', [['squat-barre', 90, 7], ['souleve-terre-roumain', 80, 9], ['presse-a-cuisses', 140, 12], ['leg-curl', 40, 12]]]];
  const tous = allExercisesForUI(), h = [];
  for (let s = 90; s >= 0; s--) plan.forEach(([titre, exos], i) => {
    if (s > 3 && s < 28 && i === (s % 3)) return;                                // trois séances par semaine, un creux de six mois, puis trois le dernier mois
    const date = now - (s * 7 + 6 - i * 2) * j; if (date > now - j / 2) return;
    const exercises = exos.map(([id, kg, r]) => { const x = tous.find(e => e.id === id), p = kg ? Math.round((kg * (1 + Math.max(0, 10 - s) * .018)) / 2.5) * 2.5 : 0;
      return { exId: id, nom: x.nom, groupe: x.groupe, sets: [0, 1, 2, 3].map(n => ({ poids: p, reps: r - (n > 2 ? 1 : 0) + (alea() > .6 ? 1 : 0), rir: 2, secondes: null, doneAt: date + n * 2e5, restAfter: 110, note: '' })) }; });
    h.push({ id: 'x' + s + i, nom: titre, date, dureeMs: (54 + Math.round(alea() * 14)) * 6e4, nbSeries: 16, volume: exercises.reduce((v, e) => v + e.sets.reduce((a, t) => a + t.poids * t.reps, 0), 0), exercises });
  });
  saveJSON(STORAGE_KEYS.history, h.sort((a, b) => b.date - a.date));
  saveJSON(STORAGE_KEYS.weights, Array.from({ length: 11 }, (_, i) => ({ date: now - (10 - i) * 7 * j, kg: +(76.4 + i * .22 + (alea() - .5) * .4).toFixed(1) })));
  registerGeneratedProgram(generateProgram({ prenom: 'Alex', objectif: 'masse', niveau: 'intermediaire', jours: 3, materiel: 'salle', priorite: null, split: null }));
  /* Le programme reprend les séances de l'historique : les charges de la dernière fois sont déjà remplies. */
  const prog = loadJSON(STORAGE_KEYS.program), modele = prog.days[0].exercices[0];
  prog.nom = 'Poussée, tirage, jambes';
  prog.days = plan.map(([titre, exos], i) => ({ numero: i + 1, titre, focus: '', exercices: exos.map(([id]) => ({ ...modele, exercice: tous.find(e => e.id === id) })) }));
  setActiveProgram(prog);
  const g3 = loadJSON(STORAGE_KEYS.programs, []); g3.forEach(x => { if (x.id === prog.id) Object.assign(x, prog); }); saveJSON(STORAGE_KEYS.programs, g3);
  localStorage.setItem('gymcoach.badgesPayes', JSON.stringify(computeBadges().map(b => b.id))); localStorage.setItem('gymcoach.homeEpure', '1');
}
const pause = (p, ms) => p.waitForTimeout(ms);
const seance = p => p.evaluate(() => { const d = loadJSON(STORAGE_KEYS.program).days[0]; startSession(d.titre, exercicesDuJour(d)); activateView('seance'); peOuvrir(0);
  for (const [c, v] of [['poids-0', 82.5], ['reps-0', 9]]) { const f = document.getElementById(c); if (f) { f.value = v; f.dispatchEvent(new Event('input', { bubbles: true })); f.dispatchEvent(new Event('change', { bubbles: true })); } } peRefresh(); });
const VUES = [
  ['Tu es ta propre pierre.\nPolis-la.', 'opale', async p => { await p.evaluate(() => activateView('accueil')); }],
  ['Ta séance,\nen grand', 'opale', seance],
  ['Le geste en 3D,\nsous tous les angles', 'opale', async p => { await p.evaluate(() => { localStorage.setItem('gymcoach.vueExercice', '3d'); openExercise('squat-barre'); });
    await p.waitForFunction(() => vue3dActive?.etat?.().triangles > 0, null, { timeout: 60000 }); await p.evaluate(() => vue3dActive.figer(EXERCISE_MOTIONS['squat-barre'].dur * .45)); }],
  ['Le repos,\nà la seconde près', 'opale', async p => { await seance(p); await pause(p, 900); await p.evaluate(() => peValider()); await pause(p, 9000); }],
  ['Vois ta force\nmonter', 'opale', async p => { await p.evaluate(() => { activateView('suivi'); document.querySelector('.an-carte, #an-exo, [data-an]')?.scrollIntoView({ block: 'start' }); }); }],
  ['Ton programme,\ntes règles', 'opale', async p => { await p.evaluate(() => activateView('programme')); }],
  ['205 exercices\ndans ta poche', 'epure', async p => { await p.evaluate(() => activateView('bibliotheque')); }]
];
(async () => {
  const { b, p } = await ouvrir(); await p.close();
  const c = await b.newContext({ viewport: F.app, deviceScaleFactor: F.k, serviceWorkers: 'block', locale: 'fr-FR', timezoneId: 'Europe/Paris', isMobile: true, hasTouch: true });
  await c.addInitScript(() => { window.PIERRE_FINE = true; try { localStorage.setItem('gymcoach.onboarded', '1'); sessionStorage.setItem('gymcoach.intro', '1'); } catch (e) { /* page vide */ } });
  const a = await c.newPage(), url = await require('../tests/lib.js').servir(); await a.goto(url); await pause(a, 800); await a.evaluate(exemple);
  const m = await (await b.newContext({ viewport: { width: F.l, height: F.h }, deviceScaleFactor: F.k })).newPage();
  for (const [i, [titre, theme, aller]] of VUES.entries()) {
    await a.evaluate(t => { localStorage.setItem('gymcoach.theme', t); localStorage.removeItem('gymcoach.liveSession'); }, theme); await a.goto(url); await pause(a, 900);
    await aller(a); await pause(a, 2200);
    const img = (await a.screenshot()).toString('base64'), clair = theme === 'epure';
    await m.goto(url + 'fonts/polices.css');
    await m.setContent(`<link rel="stylesheet" href="${url}fonts/polices.css"><style>*{margin:0;box-sizing:border-box}body{width:${F.l}px;height:${F.h}px;overflow:hidden;background:${clair ? '#dbe6ee' : '#0c0f14'};color:${clair ? '#14181d' : '#f4f6f8'};text-align:center}
      h1{font:400 ${F.titre}px/1.12 Anton,sans-serif;text-transform:uppercase;white-space:pre-line;padding:${F.haut}px 20px ${F.haut * .7}px}
      img{display:block;width:${F.cadre}px;margin:0 auto;border-radius:${F.rayon}px;box-shadow:0 0 0 ${F.k * 2}px ${clair ? '#fff' : '#1f252e'},0 24px 60px rgba(0,0,0,.35)}</style><h1>${titre}</h1><img src="data:image/png;base64,${img}">`);
    await m.evaluate(() => document.fonts.ready); await pause(m, 300);
    await m.screenshot({ path: path.join(__dirname, '../docs/captures', `${nom}-${i + 1}.jpg`), type: 'jpeg', quality: 90 });
  }
  await b.close();
})();
