/* Voix du décompte : réveil silencieux au premier toucher, puis « 3, 2, 1 » à 3 s de la reprise. */
const { ouvrir } = require('./lib.js');
(async () => {
  const { b, p, err } = await ouvrir();
  await p.evaluate(() => {
    window.__dits = [];
    const vrai = window.speechSynthesis;
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { speak: u => window.__dits.push(u.text + '@' + u.volume), cancel() {}, getVoices: () => [] } });
    window.SpeechSynthesisUtterance = function (t) { this.text = t; this.volume = 1; };
    registerGeneratedProgram(generateProgram({ prenom: 'T', objectif: 'masse', niveau: 'debutant', jours: 3, materiel: 'salle', priorite: null, split: 'fullbody' }));
    const d = loadJSON(STORAGE_KEYS.program).days[0]; startSession('Séance 1 — ' + d.titre, exercicesDuJour(d)); activateView('seance');
    voixReveillee = false;
  });
  await p.mouse.click(200, 300); await p.waitForTimeout(200);                    // un toucher réveille la voix (volume 0)
  console.log('réveil silencieux :', await p.evaluate(() => JSON.stringify(window.__dits)));
  await p.evaluate(() => { window.__dits = []; const ex = live.exercises[0]; ex.restSec = 6; ex.sets.push({ poids: 0, reps: 10 }); document.getElementById('reps-0') && (document.getElementById('reps-0').value = 10); validateSet(0); });
  await p.waitForTimeout(500);
  await p.evaluate(() => { window.__dits = []; });
  await p.waitForTimeout(7000);
  console.log('annonces pendant le repos :', await p.evaluate(() => JSON.stringify(window.__dits)));
  console.log('ERR', JSON.stringify(err)); await b.close();
})();
