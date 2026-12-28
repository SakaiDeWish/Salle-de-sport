/* Conseils du programme : jamais vides (généré, importé, construit à la main, vide) et justes pour ce programme. */
const { ouvrir } = require('./lib.js');
(async () => {
  const { b, p, err } = await ouvrir(), pb = [], verif = (c, m) => { if (!c) pb.push(m); };
  const montrer = pr => p.evaluate(pr => { discSet('prog.conseils', true); setActiveProgram(pr); renderProgram(pr); activateView('programme'); document.querySelector('[data-ppanel="actuel"]').click(); document.querySelector('.conseils-card').scrollIntoView({ block: 'start' }); }, pr);
  const L = (id, series, reps) => p.evaluate(([id, series, reps]) => ({ exercice: allExercisesForUI().find(e => e.id === id), series, reps, repos: '2 min' }), [id, series, reps]);
  // construit à la main, sans conseil enregistré : le cas de la fenêtre vide
  const main = { id: 'm1', nom: 'Mon programme', source: 'perso', objectif: 'masse', jours: 2, conseils: [], days: [
    { numero: 1, titre: 'Haut <b>', focus: '', exercices: [await L('ecarte-poulie-vis-a-vis', 3, '12-15'), await L('developpe-couche-barre', 6, '8-12'), await L('developpe-incline-barre', 5, '8-12')] },
    { numero: 2, titre: 'Dos', focus: '', exercices: [await L('rowing-barre', 3, '8-12')] }] };
  await montrer(main); await p.waitForTimeout(600); await p.screenshot({ path: 'cs1-main.png' });
  const t = await p.evaluate(() => document.querySelector('.conseils-card').innerText.replace(/\s/g, ' ')); console.log(t);
  verif(/à améliorer/.test(t) && /aucune série par semaine/.test(t) && /tombent le même jour/.test(t) && /Tu pousses plus que tu ne tires/.test(t) && /passe .*avant/.test(t) && /quand tu fais 12 répétitions sur tes 6 séries, ajoute 2,5 kg/.test(t) && /Avec 2 séances/.test(t), 'conseils du programme à la main'); verif(!/calori/i.test(t), 'calories sans objectif connu');
  verif(await p.evaluate(() => !document.querySelector('.cs-liste b') && document.querySelector('.conseils-card').scrollWidth <= document.querySelector('.conseils-card').clientWidth + 1), 'nom non échappé ou trop large');
  await p.click('.cs-liste .ex-link'); await p.waitForTimeout(500); verif(await p.evaluate(() => document.getElementById('modal').classList.contains('sheet-in')), 'exercice proposé non ouvert'); await p.evaluate(() => closeSheet()); await p.waitForTimeout(400);
  await p.click('.conseils-card .prog-edit'); await p.waitForTimeout(500); verif(await p.evaluate(() => !document.getElementById('builder').classList.contains('hidden')), 'modifier'); await p.reload(); await p.waitForTimeout(900); verif(await p.evaluate(() => /à améliorer/.test(document.querySelector('.conseils-card')?.textContent || '')), 'conseils perdus au rechargement');
  // vide, importé avec un objectif au profil, puis tous les programmes générés : aucun « undefined », jamais vide, exercices proposés du bon muscle
  await montrer({ ...main, id: 'm2', days: [{ numero: 1, titre: 'S', focus: '', exercices: [] }] }); verif(/Ajoute des exercices/.test(await p.innerText('.conseils-card')), 'programme vide');
  await p.evaluate(() => saveJSON(STORAGE_KEYS.profil, { objectif: 'seche' })); await montrer({ ...main, id: 'm3', source: undefined, importe: true }); verif(/Sèche/.test(await p.innerText('.conseils-card')), 'objectif du profil');
  const g = await p.evaluate(() => { const out = []; for (const objectif of ['masse', 'force', 'seche', 'forme']) for (const niveau of ['debutant', 'avance']) for (const jours of [2, 3, 4, 6]) for (const materiel of ['salle', 'halteres', 'corps']) { const pr = generateProgram({ prenom: '', objectif, niveau, jours, materiel, priorite: null }), c = conseilsProgramme(pr), h = conseilsHtml(pr); out.push([objectif, niveau, jours, materiel, c.voir.length, c.bien.length, /undefined|NaN|null/.test(h), c.sections.length]); } return out; });
  verif(g.every(x => !x[6] && x[4] + x[5] > 0 && x[7] === 3), 'généré ' + JSON.stringify(g.filter(x => x[6] || !(x[4] + x[5]) || x[7] !== 3).slice(0, 3))); console.log('points par programme généré', g.map(x => x[4]).join(' '));
  await p.evaluate(() => { localStorage.removeItem(STORAGE_KEYS.profil); const pr = generateProgram({ prenom: '', objectif: 'masse', niveau: 'debutant', jours: 3, materiel: 'salle', priorite: null }); registerGeneratedProgram(pr); }); const pr = await p.evaluate(() => loadJSON(STORAGE_KEYS.program)); await montrer(pr); await p.waitForTimeout(500); await p.screenshot({ path: 'cs1-genere.png' });
  console.log('PROBLÈMES', pb.length, pb.join(' | ')); console.log('ERR', JSON.stringify(err)); await b.close();
})();
