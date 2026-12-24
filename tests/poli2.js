/* Fin de séance qui fait changer la pierre d'état : elle se polit à l'écran, puis l'app fait la fête. Sans changement d'état, pas de fête. */
const { ouvrir } = require('./lib.js');
(async () => {
  const { b, p, err } = await ouvrir(); const pb = [];
  const joue = (but, poids) => p.evaluate(async ([but, poids]) => {   // but : état, palier ou rien, à franchir par la dernière séance
    const S = (id, date, kg) => ({ id, nom: 'Push', date, dureeMs: 3e6, reposMs: 1e6, nbSeries: 1, volume: kg * 8, exercises: [{ exId: 'squat-barre', nom: 'Squat', groupe: 'quadriceps', sets: [{ poids: kg, reps: 8 }] }] });
    const r = S('fin', Date.now(), poids), fait = (n, g) => Array.from({ length: n }, (_, i) => S('h' + i, Date.now() - (n - i + g) * 864e5, 60));
    let n = 1, g = 0; cherche: for (; n < 90; n++) for (g = 0; g < 7; g++) {   // g : jours de repos avant la dernière, pour trouver quel que soit le jour du test
      const a = maPierre(fait(n, g)), b = maPierre([r, ...fait(n, g)]), quoi = b.etape > a.etape ? 'etat' : b.rang > a.rang ? 'palier' : 'rien'; if (quoi === but) break cherche; }
    const h = fait(n, g); localStorage.setItem('gymcoach.paliersPayes', '0'); encaissePaliers(maPierre(h)); const avant = nbEtoiles(); saveJSON(STORAGE_KEYS.history, [r, ...h]); localStorage.setItem('gymcoach.badgesPayes', JSON.stringify(computeBadges().map(b => b.id)));
    let fete = 0; const vieux = window.__aurore || aurore; window.__aurore = vieux; window.aurore = () => { fete++; vieux(); };
    activateView('seance'); showSummary(r); await new Promise(f => setTimeout(f, 2500)); return { fete, etoiles: nbEtoiles() - avant, encore: encaissePaliers(), texte: document.querySelector('.pierre-gain').innerText.replace(/\s+/g, ' ') };
  }, [but, poids]);
  const etat = await joue('etat', 70); if (process.env.CAPTURES) await p.screenshot({ path: process.env.CAPTURES + '/poli-fete.png' });
  const palier = await joue('palier', 60), rien = await joue('rien', 60); console.log(JSON.stringify([etat, palier, rien]));
  if (etat.fete !== 1 || etat.etoiles !== 15 || !/maintenant dégrossie · \+15 ★/.test(etat.texte)) pb.push('changement d\'état'); if (palier.fete || palier.etoiles !== 3 || !/Palier \d sur \d+ atteint · \+3 ★/.test(palier.texte)) pb.push('palier'); if (rien.fete || rien.etoiles || /★/.test(rien.texte)) pb.push('récompense de trop');
  if (etat.encore || palier.encore || rien.encore) pb.push('palier payé deux fois');
  console.log('PROBLÈMES', pb.length, pb.join(' | ')); console.log('ERR', JSON.stringify(err)); await b.close();
})();
