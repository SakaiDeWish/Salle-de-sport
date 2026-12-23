/* La pierre sur des années : durées réelles, bonus de série, série cassée, vacances, objectif changé, séance oubliée. */
const { ouvrir } = require('./lib.js');
(async () => {
  const { b, p, err } = await ouvrir(); const pb = [], verif = (c, m) => { if (!c) pb.push(m); };
  const R = await p.evaluate(() => {
    const L0 = weekKey(Date.now()), lundi = k => { let c = L0; for (; k > 0; k--) c = semainePrecedente(c); return c; };
    /* n semaines finissant la semaine dernière ; `fait(i)` : séances de la semaine i ; un progrès une fois sur deux. */
    const vie = (n, fait) => { const h = []; let kg = 40; for (let i = 0; i < n; i++) for (let j = 0; j < fait(i); j++) { if (h.length % 2) kg += .5; h.push({ id: `${i}-${j}`, date: lundi(n - i) + (j * 2 * 24 + 18) * 36e5, exercises: [{ exId: 'x', nom: 'X', sets: [{ poids: kg, reps: 8 }] }] }); } return h; };
    const mois = fait => { const h = vie(330, fait), o = {}; let c = 0; for (const [id, g] of caratsParSeance(h)) { c += g.carats; const e = etatPierre(c); if (!(e.nom in o)) o[e.nom] = +((+id.split('-')[0] + 1) / 4.345).toFixed(1); } return o; };
    const o = { regulier: mois(() => 3), irregulier: mois(i => i % 7 === 6 ? 1 : 3) };
    const bonus = h => [...caratsParSeance(h).values()].filter(g => g.bonus).map(g => g.bonus), total = h => maPierre(h).carats;
    o.serie = bonus(vie(7, () => 3)); o.cassee = bonus(vie(7, i => i === 4 ? 1 : 3)); o.long = [5, 12, 26, 52].map(bonusSerie);
    o.jamaisMoins = total(vie(7, i => i === 6 ? 0 : 3)) >= total(vie(7, () => 3).filter(r => !r.id.startsWith('6-')));
    // paliers : jamais plus de 6 semaines d'attente à 3 séances par semaine
    { let c = 0, rang = 0, der = 0, pire = 0; for (const [id, g] of caratsParSeance(vie(200, () => 3))) { c += g.carats; const e = etatPierre(c), s = +id.split('-')[0]; if (e.rang > rang) { pire = Math.max(pire, s - der); der = s; rang = e.rang; } } o.attente = pire; o.paliers = rang; }
    // vacances : la semaine vide en pause garde la série
    const h = vie(7, i => i === 4 ? 0 : 3); vacancesEnregistrer([{ debut: lundi(3), fin: lundi(3) + 6 * 864e5 }]); o.vacances = bonus(h); saveJSON(STORAGE_KEYS.history, h); o.accord = [goalStatus().streak, bonusSerie(goalStatus().streak) === o.vacances.at(-1)]; vacancesEnregistrer([]);
    // relever l'objectif ne casse rien, le baisser vaut tout de suite
    const t = vie(6, () => 3); saveJSON(STORAGE_KEYS.history, t); saveJSON(STORAGE_KEYS.weeklyGoal, 3); const a = maPierre().carats, s = goalStatus().streak; saveJSON(STORAGE_KEYS.weeklyGoal, 5); o.releve = [maPierre().carats === a, goalStatus().streak === s, goalStatus().goal, objectifSemaine(L0), objectifSemaine(semaineSuivante(L0))]; saveJSON(STORAGE_KEYS.weeklyGoal, 2); o.baisse = [maPierre().carats === a, objectifSemaine(L0)];
    localStorage.setItem('gymcoach.objectifs', '{"x"'); o.abime = goalStatus().streak >= 0 && maPierre().carats > 0; localStorage.setItem('gymcoach.paliersPayes', 'zz'); o.payes = encaissePaliers() > 0 && encaissePaliers() === 0;
    return o; });
  console.log(JSON.stringify(R));
  const d = R.regulier; verif(d['Dégrossie'] > 1 && d['Dégrossie'] < 2 && d['Taillée'] > 3 && d['Taillée'] < 5 && d.Polie > 9.5 && d.Polie < 13 && d['Éclatante'] > 19 && d['Éclatante'] < 26 && d.Parfaite > 32 && d.Parfaite < 39, 'durées à 3 séances par semaine');
  verif(R.irregulier.Parfaite > d.Parfaite * 1.15, 'la régularité doit compter'); verif(R.serie.join() === '1,2,3,4,5,5,5' && R.cassee.join() === '1,2,3,4,1,2' && R.long.join() === '5,6,7,8' && R.jamaisMoins, 'bonus de série');
  verif(R.attente <= 6 && R.paliers >= 45, 'paliers trop espacés'); verif(R.vacances.join() === '1,2,3,4,5,5' && R.accord.join() === '6,true', 'vacances');
  verif(R.releve.join() === 'true,true,5,3,5' && R.baisse.join() === 'true,2', 'changement d\'objectif'); verif(R.abime && R.payes, 'données abîmées');
  // séance oubliée : close à l'ouverture, avec sa pierre
  await p.evaluate(() => { registerGeneratedProgram(generateProgram({ prenom: 'T', objectif: 'masse', niveau: 'debutant', jours: 3, materiel: 'salle', priorite: null, split: 'fullbody' })); startSession('T', exercicesDuJour(loadJSON(STORAGE_KEYS.program).days[0])); live.exercises[0].sets.push({ poids: 20, reps: 10, doneAt: Date.now() - 5 * 36e5 }); live.startedAt = Date.now() - 6 * 36e5; saveLive(); });
  await p.reload(); await p.waitForTimeout(1500); verif(await p.evaluate(() => !live && /^\+\d+ carat/.test(document.querySelector('.pierre-gain')?.textContent || '')), 'séance oubliée');
  if (process.env.CAPTURES) for (const [i, [n, t]] of [[4, 'opale'], [30, 'opale'], [70, 'gamifie'], [170, 'opale'], [115, 'epure']].entries()) {
    await p.evaluate(([n, t]) => { const h = []; let kg = 40, c = weekKey(Date.now()); for (let i = 0; i <= n; i++) { for (let j = 0; j < (i ? 3 : 2); j++) { kg -= j % 2 ? .1 : 0; h.push({ id: `${i}-${j}`, nom: 'Push', date: Math.min(Date.now() - 1e3 * (j + 1), c + (j * 24 + 1) * 36e5), dureeMs: 3e6, reposMs: 9e5, nbSeries: 1, volume: 480, exercises: [{ exId: 'squat-barre', nom: 'Squat', groupe: 'quadriceps', sets: [{ poids: 60 + kg, reps: 8 }] }] }); } c = semainePrecedente(c); } saveJSON(STORAGE_KEYS.history, h); localStorage.removeItem('gymcoach.objectifs'); saveJSON(STORAGE_KEYS.weeklyGoal, 3); localStorage.setItem('gymcoach.badgesPayes', JSON.stringify(computeBadges().map(b => b.id))); localStorage.setItem('gymcoach.theme', t); }, [n, t]);
    await p.reload(); await p.waitForTimeout(1700); await p.evaluate(() => activateView('accueil')); await p.waitForTimeout(800); await p.screenshot({ path: `${process.env.CAPTURES}/an-${i}.png` });
    if (i === 1) { await p.evaluate(() => { activateView('suivi'); renderDashboard(); document.querySelector('.xp-card').scrollIntoView({ block: 'center' }); }); await p.waitForTimeout(600); await p.screenshot({ path: `${process.env.CAPTURES}/an-suivi.png` }); await p.evaluate(() => document.querySelector('.seg[data-panel="calendrier"]').click()); await p.waitForTimeout(500); await p.screenshot({ path: `${process.env.CAPTURES}/an-cal.png` }); }
  }
  console.log('PROBLÈMES', pb.length, pb.join(' | ')); console.log('ERR', JSON.stringify(err)); await b.close();
})();
