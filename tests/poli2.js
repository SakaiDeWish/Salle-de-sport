/* Fin de séance qui fait changer la pierre d'état : elle se polit à l'écran, puis l'app fait la fête. Sans changement d'état, pas de fête. */
const { ouvrir } = require('./lib.js');
(async () => {
  const { b, p, err } = await ouvrir(); const pb = [];
  const joue = (n, poids) => p.evaluate(async ([n, poids]) => {
    const S = (id, date, kg) => ({ id, nom: 'Push', date, dureeMs: 3e6, reposMs: 1e6, nbSeries: 1, volume: kg * 8, exercises: [{ exId: 'squat-barre', nom: 'Squat', groupe: 'quadriceps', sets: [{ poids: kg, reps: 8 }] }] });
    const h = Array.from({ length: n }, (_, i) => S('h' + i, Date.now() - (n - i) * 864e5, 60)), r = S('fin', Date.now(), poids); saveJSON(STORAGE_KEYS.history, [r, ...h]); localStorage.setItem('gymcoach.badgesPayes', JSON.stringify(computeBadges().map(b => b.id)));
    let fete = 0; const vieux = window.__aurore || aurore; window.__aurore = vieux; window.aurore = () => { fete++; vieux(); };
    activateView('seance'); showSummary(r); await new Promise(f => setTimeout(f, 2500)); return { fete, texte: document.querySelector('.pierre-gain').innerText.replace(/\s+/g, ' ') };
  }, [n, poids]);
  const oui = await joue(19, 70); if (process.env.CAPTURES) await p.screenshot({ path: process.env.CAPTURES + '/poli-fete.png' });
  const non = await joue(10, 60); console.log(JSON.stringify([oui, non]));
  if (oui.fete !== 1 || !/maintenant taillée/.test(oui.texte)) pb.push('pas de fête au changement d\'état'); if (non.fete || non.texte !== '+1 carat Encore 9 carats avant « Taillée »') pb.push('fête ou texte de trop');
  console.log('PROBLÈMES', pb.length, pb.join(' | ')); console.log('ERR', JSON.stringify(err)); await b.close();
})();
