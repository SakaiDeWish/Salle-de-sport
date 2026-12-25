/* Astuces du repos : une carte lisible qui ne déplace pas les boutons, sans répétition, avec conseils du muscle et constats personnels ; réglage pour couper. */
const { ouvrir } = require('./lib.js');
(async () => {
  const { b, p, err } = await ouvrir(), pb = [], verif = (c, m) => { if (!c) pb.push(m); };
  await p.evaluate(() => { registerGeneratedProgram(generateProgram({ prenom: 'T', objectif: 'masse', niveau: 'debutant', jours: 3, materiel: 'salle', priorite: null, split: 'fullbody' }));
    saveJSON(STORAGE_KEYS.history, Array.from({ length: 8 }, (_, i) => ({ id: 'h' + i, nom: 'Push', date: Date.now() - (i * 2.3 + 1) * 864e5, dureeMs: 3e6, nbSeries: 3, volume: 1500, exercises: [{ exId: 'squat-barre', nom: 'Squat', groupe: 'quadriceps', sets: [{ poids: 60, reps: 8, rir: 0 }, { poids: 60, reps: 8, rir: 0 }] }, { exId: 'curl-barre', nom: 'Curl', groupe: 'biceps', sets: [{ poids: 20, reps: 8, rir: 0 }] }] })));
    startSession('T', exercicesDuJour(loadJSON(STORAGE_KEYS.program).days[0]).slice(0, 2)); activateView('seance'); });
  /* Dans la liste, l'astuce se lit sous la série et change au toucher ; le grand minuteur la montre en carte. */
  await p.evaluate(() => { lancerRepos(0, live.exercises[0], -1, 90, Date.now(), 'Squat — série 1 terminée'); tick(); }); await p.waitForTimeout(500);
  const ici = () => p.evaluate(() => (document.querySelector('.ri-astuce .rt-txt') || {}).textContent); const i1 = await ici(), g1 = await p.getAttribute('.ri-astuce', 'data-genre'); await p.click('.ri-astuce'); verif(i1 && await ici() !== i1 && g1 === 'geste', 'astuce sous la série ' + g1);
  await p.click('.ri-temps'); await p.waitForTimeout(1600); await p.screenshot({ path: 'as1-844.png' });
  const lit = () => p.evaluate(() => { const c = document.getElementById('rest-tip'), t = c.querySelector('.rt-txt'); return { g: c.dataset.genre, t: t.textContent, tient: t.getBoundingClientRect().bottom <= c.getBoundingClientRect().bottom - 4, y: document.getElementById('rest-resume').getBoundingClientRect().top }; });
  const vus = []; for (let k = 0; k < 14; k++) { vus.push(await lit()); await p.click('#rest-tip'); }
  console.log(vus.map(v => v.g).join(' ')); console.log(vus.filter(v => v.g === 'toi').map(v => v.t).join(' | '));
  verif(vus.some(v => v.g === 'toi') && new Set(vus.map(v => v.g)).size >= 5, 'genres variés'); verif(new Set(vus.map(v => v.t)).size === vus.length, 'astuce répétée'); verif(new Set(vus.map(v => v.y)).size === 1, 'les boutons bougent');
  // toutes les phrases tiennent dans la carte, sur trois tailles d'iPhone, et tout reste à l'écran
  for (const [w, h] of [[390, 844], [375, 667], [320, 568]]) { await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(250);
    const r = await p.evaluate(() => { const c = document.getElementById('rest-tip'), t = c.querySelector('.rt-txt'), garde = t.textContent, longues = []; for (const x of [...ASTUCES_SUITE.map(a => a.t), ...Object.values(ASTUCES_GESTE).flat(), ...ASTUCES_TOI.map(f => f()).filter(Boolean)]) { t.textContent = x; if (t.getBoundingClientRect().bottom > c.getBoundingClientRect().bottom - 4) longues.push(x); } t.textContent = garde; const l = document.querySelector('.rest-label').getBoundingClientRect(), f = document.getElementById('rest-resume').getBoundingClientRect(); return { longues, ok: l.top >= 0 && f.bottom <= innerHeight }; });
    verif(!r.longues.length && r.ok, `${w}×${h} : ${JSON.stringify(r)}`); await p.screenshot({ path: `as1-${h}.png` }); }
  await p.setViewportSize({ width: 390, height: 844 });
  // un tour complet : tout est vu avant de recommencer
  const tour = await p.evaluate(() => { const n = ASTUCES_SUITE.length; saveJSON(ASTUCES_CLE, { i: 0 }); const l = []; for (let k = 0; l.length < n; k++) { const a = astuceSuivante(null); if (a.g !== 'toi') l.push(a.t); } return { n, uniques: new Set(l).size, suite: ASTUCES_SUITE.some((a, i) => i > 2 && [1, 2, 3].every(d => ASTUCES_SUITE[i - d].g === a.g)), muscles: Object.keys(VOLUME_REPERES).every(g => ASTUCES_GESTE[g]) }; });
  console.log(JSON.stringify(tour)); verif(tour.uniques === tour.n && !tour.suite && tour.muscles, 'tour complet');
  // rechargement en plein repos : la carte revient ; réglage coupé : plus rien
  await p.evaluate(() => { lancerRepos(0, live.exercises[0], -1, 90, Date.now(), 'x'); document.querySelector('.ri-temps').click(); saveLive(); }); await p.waitForTimeout(700); await p.reload(); await p.waitForTimeout(1300);
  verif(await p.evaluate(() => !document.getElementById('rest-overlay').classList.contains('hidden') && document.querySelector('#rest-tip .rt-txt')?.offsetHeight > 0), 'après rechargement');
  await p.evaluate(() => { endRest(); openSettings(); document.getElementById('set-astuces').click(); closeSheet(); lancerRepos(0, live.exercises[0], -1, 90, Date.now(), 'x'); }); await p.waitForTimeout(600); verif(await p.evaluate(() => !document.querySelector('.ri-astuce') && !!document.querySelector('.ri')), 'réglage sans effet');
  await p.evaluate(() => { endRest(); openSettings(); document.getElementById('set-astuces').click(); closeSheet(); lancerRepos(0, live.exercises[0], -1, 90, Date.now(), 'x'); }); await p.waitForTimeout(600); verif(await p.evaluate(() => !!document.querySelector('.ri-astuce')), 'réglage remis');
  console.log('PROBLÈMES', pb.length, pb.join(' | ')); console.log('ERR', JSON.stringify(err)); await b.close();
})();
