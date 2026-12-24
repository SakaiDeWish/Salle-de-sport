/* Badges : chaque badge obtenu rapporte ses étoiles une seule fois, y compris ceux déjà obtenus (rattrapage). */
const { ouvrir } = require('./lib.js');
(async () => { const { b, p, err } = await ouvrir();
  let echecs = 0; const ok = (c, m) => { if (!c) { echecs++; console.log('ÉCHEC', m); } else console.log('ok', m); };

  const bad = await p.evaluate(() => { const B = computeBadges(); const ids = B.map(x => x.id);
    return { n: B.length, uniques: new Set(ids).size, sansGain: B.filter(x => !(x.etoiles > 0)).map(x => x.id), total: B.reduce((s, x) => s + x.etoiles, 0) }; });
  ok(bad.n >= 80 && bad.uniques === bad.n, `badges aux identifiants uniques (${bad.n}, ${bad.uniques})`);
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

  /* Un badge de série reste acquis quand la série casse ; une séance supprimée ne reprend rien. */
  const serie = await p.evaluate(async () => { const e0 = allExercisesForUI()[0], S = (i, d) => ({ id: 'w' + i, nom: 'S', date: d, dureeMs: 3e6, nbSeries: 1, volume: 600, exercises: [{ exId: e0.id, nom: e0.nom, groupe: e0.groupe, sets: [{ poids: 60, reps: 10 }] }] });
    localStorage.removeItem('gymcoach.badgesPayes'); const L = weekKey(Date.now()), h = []; for (let w = 12; w > 7; w--) for (let k = 0; k < 3; k++) h.push(S(w * 3 + k, L - w * 6048e5 + (k + .6) * 864e5)); saveJSON(STORAGE_KEYS.history, h);
    const o = { cours: goalStatus().streak, ok: computeBadges().find(x => x.id === 'inarretable').ok }; encaisseBadges(); saveJSON(STORAGE_KEYS.history, h.slice(0, 1)); o.apres = computeBadges().find(x => x.id === 'inarretable').ok; o.lance = computeBadges().find(x => x.id === 'lance').ok; saveJSON(STORAGE_KEYS.history, h); return o; });
  ok(serie.cours === 0 && serie.ok && serie.apres && serie.lance, 'un badge gagné reste acquis ' + JSON.stringify(serie));

  /* Les mesures : chaque cas particulier est compté juste. */
  const m = await p.evaluate(() => { const garde = localStorage.getItem(STORAGE_KEYS.history), pay = localStorage.getItem('gymcoach.badgesPayes'); localStorage.setItem('gymcoach.badgesPayes', '[]');
    const S = (id, d, x = {}) => ({ id, nom: 'S', date: +d, dureeMs: 36e5, nbSeries: 1, volume: 0, exercises: [], ...x }), D = (y, mo, j, hh) => new Date(y, mo, j, hh, 30);
    saveJSON(STORAGE_KEYS.history, [S('a', D(2025, 11, 24, 18)), S('b', D(2026, 0, 1, 11)), S('c', D(2026, 1, 13, 8)), S('d', D(2026, 1, 13, 23), { dureeMs: 72e5 }), S('e', D(2026, 1, 15, 2)), S('f', D(2026, 4, 20, 12), { liens: [['a', 'b']], remplacements: [['a', 'b']], exercises: [{ exId: 'developpe-couche-barre', nom: 'x', groupe: 'pectoraux', sets: [{ poids: 60, reps: 1, rir: 1 }] }, { exId: 'planche', nom: 'y', groupe: 'abdos', sets: [{ secondes: 75 }] }] }), S('g', D(2026, 11, 26, 12), { sport: 'football', nom: 'Football', dureeMs: 288e5 })]);
    const B = Object.fromEntries(computeBadges().map(b => [b.id, b])); localStorage.setItem(STORAGE_KEYS.history, garde); localStorage.setItem('gymcoach.badgesPayes', pay);
    return { ok: ['noel', 'nouvel-an', 'vendredi-13', 'double', 'longue', 'noctambule', 'retour', 'un-an', 'banc-60', 'tenue-60', 'autre-terrain'].filter(k => !B[k].ok), non: ['tenue-120', 'banc-100'].filter(k => B[k].ok), tot: B['leve-tot'].val, tard: B['couche-tard'].val, ss: B['superset-20'].val, planb: B['plan-b'].val, vide: computeBadges().every(b => Number.isFinite(b.val) && b.cible > 0) }; });
  ok(!m.ok.length && !m.non.length && m.tot === 1 && m.tard === 1 && m.ss === 1 && m.planb === 1 && m.vide, 'mesures ' + JSON.stringify(m));

  /* L'affichage : familles, secrets cachés, jalon, dates. */
  await p.evaluate(() => { discSet('dash.xp', true); activateView('suivi'); }); await p.waitForTimeout(700);
  const vue = await p.evaluate(() => ({ proches: document.querySelectorAll('.badges-proches li').length, dates: document.querySelectorAll('.badges-zone .badge-tile.badge-ok').length, familles: document.querySelectorAll('[data-bfam]').length, large: document.querySelector('.badges-zone').scrollWidth <= document.querySelector('.badges-zone').clientWidth + 5, metaux: document.querySelector('.badge-metaux').innerText.match(/\/(\d+)/g).reduce((s, x) => s + +x.slice(1), 0), n: computeBadges().length }));
  ok(vue.proches === 3 && vue.familles === 11 && vue.large && vue.metaux === vue.n, 'vue d\'ensemble ' + JSON.stringify(vue));
  await p.evaluate(() => document.querySelector('.xp-card').scrollIntoView()); await p.waitForTimeout(400); await p.screenshot({ path: 'bd1-vue.png' });
  let total = 0; for (const f of await p.evaluate(() => BADGE_FAMILLES.map(x => x[0]))) { await p.evaluate(f => document.querySelector(`[data-bfam="${f}"]`).click(), f); total += await p.locator('.badges-zone .badge-tile').count(); if (f === 'seances') { await p.waitForTimeout(200); await p.screenshot({ path: 'bd1-tuiles.png' }); } }
  ok(total === vue.n, `chaque badge est dans une famille (${total})`);
  ok(await p.evaluate(() => { const t = [...document.querySelectorAll('.badges-zone .badge-tile:not(.badge-ok)')]; return t.length && t.every(x => /Badge secret/.test(x.textContent)); }), 'les secrets restent secrets');
  await p.screenshot({ path: 'bd1-secrets.png' });
  await p.evaluate(() => document.querySelector('[data-bfam="seances"]').click()); await p.evaluate(() => document.querySelector('.badge-tile.badge-ok').click()); await p.waitForTimeout(900);
  ok(/étoile/.test(await p.evaluate(() => document.getElementById('oj-gain')?.textContent || '')) && /^Bronze · obtenu/.test(await p.evaluate(() => document.getElementById('oj-pill').textContent)), 'le jalon dit le métal et la récompense');
  await p.screenshot({ path: 'bd1-jalon.png' }); await p.evaluate(() => document.querySelector('#opale-jalon .oj-close').click());

  /* Fin de séance : le badge gagné est annoncé dans le résumé, avec sa date. */
  const fin = await p.evaluate(async () => { localStorage.removeItem('gymcoach.badgesDates'); saveJSON(STORAGE_KEYS.history, []); localStorage.setItem('gymcoach.badgesPayes', '[]'); const e0 = allExercisesForUI()[0];
    const r = { id: 'fin', nom: 'Push', date: Date.now(), dureeMs: 3e6, reposMs: 0, nbSeries: 1, volume: 600, exercises: [{ exId: e0.id, nom: e0.nom, groupe: e0.groupe, sets: [{ poids: 40, reps: 10 }] }] }; activateView('seance'); setHistory([r]); showSummary(r); await new Promise(f => setTimeout(f, 1900));
    return { txt: document.querySelector('.badges-gagnes')?.innerText || '', date: !!badgesDates().premiere, toast: document.querySelector('.toast.on, #toast.on, .toast-in')?.textContent || '' }; });
  ok(/débloqué/i.test(fin.txt) && /Première séance/.test(fin.txt) && fin.date, 'résumé ' + JSON.stringify(fin)); await p.screenshot({ path: 'bd1-fin.png' });

  console.log('erreurs :', err.length ? err.join(' | ') : 'aucune');
  console.log('ÉCHECS', echecs);
  await b.close(); process.exit(echecs ? 1 : 0);
})();
