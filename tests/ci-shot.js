/* Captures du Suivi avec les nouvelles cartes, thèmes sombre et clair. Usage : node ci-shot.js (écrit dans sortie/). */
const { ouvrir } = require('./lib.js'); const D = __dirname + '/sortie/';
(async () => {
  const { b, p, err } = await ouvrir();
  await p.evaluate(() => {
    const now = Date.now(), j = 86400000;
    const mk = (i, nom, g, exId, exNom) => ({ id: 's' + i, nom, date: now - i * j, dureeMs: 3600000, nbSeries: 4, volume: 3000, exercises: [{ exId, nom: exNom, groupe: g, sets: [1, 2, 3, 4].map(() => ({ poids: 60, reps: 8, rir: 2, secondes: null, doneAt: now, restAfter: null, note: '' })) }] });
    saveJSON(STORAGE_KEYS.history, [mk(1, 'Push', 'pectoraux', 'developpe-couche-barre', 'Développé couché'), mk(2, 'Jambes', 'quadriceps', 'squat-barre', 'Squat'), mk(5, 'Pull', 'dos', 'tractions', 'Tractions')]);
    saveJSON(STORAGE_KEYS.mensurations, [{ date: now - 40 * j, v: { bras: 36, taille: 84, cuisse: 57 } }, { date: now - 20 * j, v: { bras: 36.5, taille: 83 } }, { date: now - j, v: { bras: 37.5, taille: 82, cuisse: 58.5 } }]);
    activateView('suivi'); renderDashboard();
    for (const k of ['dash.recup', 'dash.mens']) { const d = document.querySelector('[data-disc="' + k + '"]'); d && d.classList.add('disc-open'); }
  });
  await p.waitForTimeout(500);
  for (const [nom, th] of [['sombre', 'gamifie'], ['clair', 'epure']]) {
    await p.evaluate(t => applyTheme(t), th); await p.waitForTimeout(300);
    for (const k of ['recup', 'mens']) {
      const el = p.locator('[data-disc="dash.' + k + '"]').locator('xpath=ancestor::div[contains(@class,"card")][1]');
      await el.scrollIntoViewIfNeeded(); await p.waitForTimeout(200);
      await el.screenshot({ path: D + 'ci-' + k + '-' + nom + '.png' });
    }
  }
  console.log('erreurs :', err.length ? err.join(' | ') : 'aucune');
  await b.close();
})();
