/* Import d'un programme collé : le corpus de imp-cas.js passe dans l'analyse et le rapprochement de la
   bibliothèque, puis quelques entrées hostiles (texte énorme, déchets) ne doivent ni planter ni figer. */
const { ouvrir } = require('./lib');
const cas = require('./imp-cas');
(async () => {
  const { b, p, err } = await ouvrir();
  let echecs = 0;
  for (const c of cas) {
    const r = await p.evaluate((t) => {
      try {
        const res = resoudreProgramme(parseProgrammeTexte(t));
        programmeDepuisImport(res, 'x');
        return { jours: res.jours.map(j => j.lignes.map(l => ({ ex: !!l.ex, s: l.series, r: l.reps }))) };
      } catch (e) { return { crash: String(e) }; }
    }, c.t);
    const pb = [];
    if (r.crash) pb.push('plantage ' + r.crash);
    else {
      const got = r.jours.map(j => j.length);
      if (JSON.stringify(got) !== JSON.stringify(c.jours)) pb.push(`jours attendu ${JSON.stringify(c.jours)}, obtenu ${JSON.stringify(got)}`);
      const plat = r.jours.flat();
      if (c.sets && !c.flexreps) c.sets.forEach((s, k) => { const l = plat[k]; if (!l || l.s !== s[0] || String(l.r) !== s[1]) pb.push(`ligne ${k}: attendu ${s}, obtenu ${l && l.s + 'x' + l.r}`); });
      if (plat.some(l => !l.ex)) pb.push('exercice non reconnu');
    }
    if (pb.length) { echecs++; console.log('  ✗ ' + c.nom + ' : ' + pb.join(' ; ')); }
  }
  console.log(`${cas.length} textes essayés`);

  /* Entrées hostiles : durée bornée, aucun plantage. */
  const hostiles = await p.evaluate(() => {
    const essais = { vide: '', nul: null, nombre: 12345, geant: 'Squat 4x6\n'.repeat(200000), uneLigne: 'Squat 4x6 / '.repeat(20000),
      nomLong: 'Développé couché '.repeat(300) + '4x8', chiffres: '1 2 3 4 5 '.repeat(4000), parentheses: '(Squat '.repeat(5000) + ' 4x8', tirets: '- '.repeat(20000) };
    const out = {};
    for (const [k, t] of Object.entries(essais)) {
      const t0 = performance.now();
      try { programmeDepuisImport(resoudreProgramme(parseProgrammeTexte(t)), 'x'); out[k] = Math.round(performance.now() - t0); }
      catch (e) { out[k] = 'PLANTAGE ' + e; }
    }
    return out;
  });
  for (const [k, v] of Object.entries(hostiles)) if (typeof v === 'string' || v > 2000) { echecs++; console.log('  ✗ entrée hostile ' + k + ' : ' + v); }

  if (err.length) { echecs++; console.log('erreurs :', err); }
  console.log('ÉCHECS ' + echecs);
  await b.close();
  process.exit(echecs ? 1 : 0);
})();
