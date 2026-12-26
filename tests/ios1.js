const { ouvrir } = require('./lib.js');
(async () => { const { b, p, err } = await ouvrir();
  await p.evaluate(() => { registerGeneratedProgram(generateProgram({ prenom: 'T', objectif: 'masse', niveau: 'debutant', jours: 3, materiel: 'salle', priorite: null, split: 'fullbody' })); });
  const petits = new Set();
  const scan = async nom => { const r = await p.evaluate(() => [...document.querySelectorAll('input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file]), select, textarea')].filter(e => e.offsetParent !== null).filter(e => parseFloat(getComputedStyle(e).fontSize) < 16).map(e => (e.id || e.className || e.tagName) + ' ' + getComputedStyle(e).fontSize)); r.forEach(x => petits.add(nom + ': ' + x)); };
  for (const v of ['programme', 'seance', 'suivi', 'bibliotheque', 'nutrition', 'ajouter']) { await p.evaluate(v => activateView(v), v); await p.waitForTimeout(500); await scan(v); }
  await p.evaluate(() => document.querySelector('[data-ppanel="importer"]')?.click()); await p.waitForTimeout(300); await scan('importer');
  await p.evaluate(() => openSettings()); await p.waitForTimeout(600); await scan('réglages'); for (const k of ['compte', 'entrainement', 'seance', 'sons', 'apparence', 'apropos']) { await p.evaluate(k => rgVa(k), k); await p.waitForTimeout(350); await scan('réglages ' + k); }
  await p.evaluate(() => { closeViewPanel(true); openBuilder(getActiveId()); }); await p.waitForTimeout(500); await scan('éditeur');
  console.log('champs < 16 px (zoom automatique sur iPhone) :', petits.size); if (petits.size) console.log('PROBLÈMES', petits.size); [...petits].slice(0, 20).forEach(x => console.log(' -', x));
  console.log('ERR', err); await b.close(); })();
