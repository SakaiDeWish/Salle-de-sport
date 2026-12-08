/* Barre du bas : si elle se retrouve décalée (simulation par une translation), elle est ramenée au bas de l'écran. */
const { ouvrir } = require('./lib.js');
(async () => { const { b, p, err } = await ouvrir();
  const etat = () => p.evaluate(() => { const n = document.querySelector('.bottom-nav'); const r = n.getBoundingClientRect(); return { barreBas: Math.round(r.bottom), ecranBas: Math.round(visualViewport.height + visualViewport.offsetTop), vvBas: getComputedStyle(document.documentElement).getPropertyValue('--vv-bas') || '0px' }; });
  await p.waitForTimeout(900);
  console.log('normal        ', JSON.stringify(await etat()));
  await p.evaluate(() => { const s = document.createElement('style'); s.id = 'sim'; s.textContent = '.bottom-nav { transform: translateY(-320px) !important; }'; document.head.appendChild(s); });
  await p.waitForTimeout(1600);
  console.log('décalée -320px', JSON.stringify(await etat()), '| anomalies notées :', await p.evaluate(() => (JSON.parse(localStorage.getItem('gymcoach.diag')) || []).length));
  await p.evaluate(() => document.getElementById('sim').remove()); await p.waitForTimeout(1600);
  console.log('retour normal ', JSON.stringify(await etat()));
  // le clavier ne doit pas faire remonter la barre : champ éditable focalisé + zone visible réduite (non simulable ici) -> au moins pas d'erreur
  console.log('ERR', JSON.stringify(err)); await b.close(); })();
