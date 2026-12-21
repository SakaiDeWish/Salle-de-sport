/* Score de force : 1RM estimé / poids de corps, placé dans les déciles de van den Hoek et al. 2024. */
const { ouvrir } = require('./lib.js');
let ko = 0;
const verifie = (nom, ok, detail) => { if (!ok) ko++; console.log((ok ? '  ok   ' : '  ÉCHEC ') + nom + (detail !== undefined ? ' : ' + JSON.stringify(detail) : '')); };

(async () => {
  const { b, p, err } = await ouvrir();
  const sf = (exId, best, rm) => p.evaluate(([e, bs, r]) => scoreForce(e, { best: bs, rm: r }), [exId, best, rm]);
  const profil = (n, pesees) => p.evaluate(([n, w]) => { saveJSON(STORAGE_KEYS.nutrition, n); saveJSON(STORAGE_KEYS.weights, w); }, [n, pesees]);

  await profil(null, []);
  verifie('Sans profil : demande le sexe', (await sf('squat-barre', { poids: 100, reps: 5 }, 117))?.manque === 'ton sexe');
  verifie('Exercice sans barème : rien', (await sf('curl-biceps', { poids: 10, reps: 5 }, 12)) === null);

  /* homme de 25 ans, nutrition dit 90 kg mais la dernière pesée dit 80 kg */
  await profil({ sexe: 'h', age: 25, poids: 90 }, [{ date: 1, kg: 85 }, { date: 3, kg: 80 }, { date: 2, kg: 82 }]);
  const sq = await sf('squat-barre', { poids: 120, reps: 5 }, 140);
  verifie('Squat 140 / 80 kg = 1,75, pile au 10e percentile homme 18-35', sq.ratio === 1.75 && sq.rang === 'entre le 10e et le 20e percentile' && sq.age === '18 à 35 ans', sq);
  const dc = await sf('developpe-couche-barre', { poids: 100, reps: 3 }, 110);
  verifie('Développé couché 110 / 80 = 1,38 : entre 20e et 30e', dc.rang === 'entre le 20e et le 30e percentile', dc);
  verifie('Au-dessus du 90e', (await sf('souleve-de-terre', { poids: 260, reps: 1 }, 270)).rang === 'au-dessus du 90e percentile');
  verifie('Sous le 10e', (await sf('souleve-de-terre', { poids: 100, reps: 1 }, 103)).rang === 'sous le 10e percentile');
  verifie('Plus de 10 répétitions : pas de score', /10 répétitions ou moins/.test((await sf('squat-barre', { poids: 60, reps: 15 }, 90)).manque));

  /* femme de 40 ans, poids pris dans nutrition faute de pesée */
  await profil({ sexe: 'f', age: 40, poids: 60 }, []);
  const sdt = await sf('souleve-de-terre', { poids: 100, reps: 1 }, 103);
  verifie('Soulevé 103 / 60 = 1,72, femme 36-59 : entre 30e et 40e', sdt.ratio === 1.72 && sdt.rang === 'entre le 30e et le 40e percentile' && sdt.age === '36 à 59 ans' && sdt.qui === 'compétitrices', sdt);

  /* âge absent : tranche 18-35, et l'écran le dit */
  await profil({ sexe: 'h', poids: 80 }, []);
  verifie('Âge absent : tranche 18-35 signalée', (await sf('squat-barre', { poids: 120, reps: 5 }, 140)).ageDevine === true);

  /* rendu dans le bloc de stats, avec un vrai historique */
  await p.evaluate(() => {
    saveJSON(STORAGE_KEYS.nutrition, { sexe: 'h', age: 25, poids: 80 });
    setHistory([{ date: Date.now(), exercises: [{ exId: 'squat-barre', sets: [{ poids: 120, reps: 5 }] }] }]);
  });
  const html = await p.evaluate(() => exerciseStatsBlock({ id: 'squat-barre' }));
  verifie('Bloc de stats : score et source affichés', /1,75 × ton poids/.test(html) && /van den Hoek et al\. 2024/.test(html) && /CC BY/.test(html));
  verifie('Bloc d\'un exercice sans barème : pas de case', !/Score de force/.test(await p.evaluate(() => {
    setHistory([{ date: Date.now(), exercises: [{ exId: 'curl-biceps', sets: [{ poids: 10, reps: 8 }] }] }]);
    return exerciseStatsBlock({ id: 'curl-biceps' });
  })));

  verifie('Aucune erreur de page', err.length === 0, err);
  console.log(ko ? `ÉCHECS ${ko}` : 'tout bon');
  await b.close();
  process.exit(ko ? 1 : 0);
})();
