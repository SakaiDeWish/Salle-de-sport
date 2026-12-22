/* Badges : chaque badge obtenu rapporte ses étoiles une seule fois, y compris ceux déjà obtenus (rattrapage). */
const { ouvrir } = require('./lib.js');
(async () => { const { b, p, err } = await ouvrir();
  let echecs = 0; const ok = (c, m) => { if (!c) { echecs++; console.log('ÉCHEC', m); } else console.log('ok', m); };

  const bad = await p.evaluate(() => { const B = computeBadges(); const ids = B.map(x => x.id);
    return { n: B.length, uniques: new Set(ids).size, sansGain: B.filter(x => !(x.etoiles > 0)).map(x => x.id), total: B.reduce((s, x) => s + x.etoiles, 0) }; });
  ok(bad.n === 30 && bad.uniques === 30, `30 badges aux identifiants uniques (${bad.n}, ${bad.uniques})`);
  ok(bad.sansGain.length === 0, 'chaque badge rapporte des étoiles');

  /* 5 séances : le rattrapage paie les badges déjà obtenus, une seule fois. */
  await p.evaluate(() => {
    const e0 = allExercisesForUI()[0];
    const h = Array.from({ length: 5 }, (_, i) => ({ id: 's' + i, nom: 'Séance ' + i, date: Date.now() - (i + 1) * 8 * 86400000, dureeMs: 3000000, reposMs: 0, nbSeries: 2, volume: 1200,
      exercises: [{ exId: e0.id, nom: e0.nom, groupe: e0.groupe, sets: [{ poids: 60, reps: 10 }, { poids: 60, reps: 10 }] }] }));
    localStorage.setItem(STORAGE_KEYS.history, JSON.stringify(h));
    localStorage.removeItem('gymcoach.badgesPayes'); localStorage.setItem('gymcoach.etoiles', '0');
  });
  const attendu = await p.evaluate(() => computeBadges().filter(x => x.ok).reduce((s, x) => s + x.etoiles, 0));
  await p.evaluate(() => encaisseBadges());
  const apres1 = await p.evaluate(() => nbEtoiles());
  ok(attendu > 0 && apres1 === attendu, `rattrapage : ${apres1} étoiles pour ${attendu} attendues`);
  await p.evaluate(() => { encaisseBadges(); encaisseBadges(); });
  ok(await p.evaluate(() => nbEtoiles()) === apres1, 'un second passage ne repaie rien');
  ok(await p.evaluate(() => JSON.parse(localStorage.getItem('gymcoach.badgesPayes')).length) === await p.evaluate(() => computeBadges().filter(x => x.ok).length), 'les badges payés sont mémorisés');

  /* Un nouveau badge obtenu plus tard rapporte seulement le sien. */
  const payesAvant = await p.evaluate(() => JSON.parse(localStorage.getItem('gymcoach.badgesPayes')));
  await p.evaluate(() => { const h = getHistory(); const e = h[0]; setHistory(h.concat(Array.from({ length: 5 }, (_, i) => ({ ...e, id: 'n' + i, date: Date.now() - i * 3600000 })))); });
  await p.waitForTimeout(300);
  const dus = await p.evaluate(av => computeBadges().filter(x => x.ok && !av.includes(x.id)).map(x => ({ id: x.id, e: x.etoiles })), payesAvant);
  const gagne = dus.reduce((s, x) => s + x.e, 0);
  ok(dus.some(x => x.id === 'habitue') && await p.evaluate(() => nbEtoiles()) === apres1 + gagne, `10 séances : ${dus.map(x => x.id).join(', ')} rapportent ${gagne} étoiles`);

  /* Clé abîmée : pas d'erreur, rattrapage. Stockage plein : pas d'étoiles gratuites. */
  await p.evaluate(() => { localStorage.setItem('gymcoach.badgesPayes', '{pas du json'); localStorage.setItem('gymcoach.etoiles', '0'); encaisseBadges(); });
  ok(await p.evaluate(() => nbEtoiles()) > 0, 'clé abîmée : rattrapage sans erreur');

  /* L'affichage : une récompense par tuile. */
  await p.evaluate(() => applyTheme('opale')); await p.waitForTimeout(500);
  await p.evaluate(() => activateView('suivi')); await p.waitForTimeout(500);
  await p.evaluate(() => { const bt = [...document.querySelectorAll('#view-suivi button')].find(x => /Badges/.test(x.textContent)); if (bt) bt.click(); }); await p.waitForTimeout(400);
  ok(await p.evaluate(() => document.querySelectorAll('.badge-tile .badge-gain').length) === 30, '30 tuiles affichent leur récompense');
  await p.evaluate(() => document.querySelector('.badge-tile[data-badge="1"]').scrollIntoView({ block: 'center' }));
  await p.screenshot({ path: 'bd1-tuiles.png' });
  await p.evaluate(() => document.querySelector('.badge-tile[data-badge="1"]').click()); await p.waitForTimeout(700);
  ok(/étoile/.test(await p.evaluate(() => document.getElementById('oj-gain')?.textContent || '')), 'le jalon dit combien d\'étoiles le badge rapporte');
  await p.screenshot({ path: 'bd1-jalon.png' });

  console.log('erreurs :', err.length ? err.join(' | ') : 'aucune');
  console.log('ÉCHECS', echecs);
  await b.close(); process.exit(echecs ? 1 : 0);
})();
