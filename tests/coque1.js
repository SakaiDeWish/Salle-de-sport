/* Coque de l'app installée : le document ne défile jamais, <body> défile ; la barre du bas reste en bas. */
process.env.COQUE = '1';
const { ouvrir } = require('./lib.js');
(async () => {
  const { b, p, err } = await ouvrir();
  const pb = [];
  const etat = () => p.evaluate(() => {
    const nav = document.querySelector('.bottom-nav').getBoundingClientRect();
    return { coque: document.documentElement.hasAttribute('data-coque'), docTop: document.documentElement.scrollTop, corps: document.body.scrollTop,
      sy: window.scrollY, navBas: Math.round(nav.bottom), h: innerHeight, docDeborde: document.documentElement.scrollHeight > innerHeight + 1 };
  });
  await p.evaluate(() => {
    registerGeneratedProgram(generateProgram({ prenom: 'T', objectif: 'masse', niveau: 'debutant', jours: 3, materiel: 'salle', priorite: null, split: 'fullbody' }));
    const d = loadJSON(STORAGE_KEYS.program).days[0];
    startSession('Séance 1 — ' + d.titre, exercicesDuJour(d)); activateView('seance'); renderLiveExercises();
  });
  await p.waitForTimeout(600);
  const e0 = await etat();
  console.log('départ', JSON.stringify(e0));
  if (!e0.coque) pb.push('coque inactive');
  if (e0.docDeborde) pb.push('le document déborde encore');
  // défilement par le code (window.scrollTo redirigé) + évènement scroll de window
  await p.evaluate(() => { window.__nbScroll = 0; window.addEventListener('scroll', () => window.__nbScroll++); window.scrollTo({ top: 600, behavior: 'instant' }); });
  await p.waitForTimeout(400);
  const e1 = await etat(); const nb = await p.evaluate(() => window.__nbScroll);
  console.log('après scrollTo', JSON.stringify(e1), 'évènements', nb);
  if (e1.corps < 300 || e1.sy !== e1.corps) pb.push('scrollTo / scrollY non redirigés');
  if (e1.docTop !== 0) pb.push('document défilé');
  if (!nb) pb.push('pas d\'évènement scroll sur window');
  if (Math.abs(e1.navBas - e0.navBas) > 1) pb.push('barre déplacée par le défilement');
  // défilement à la molette / au doigt
  await p.mouse.move(200, 400); await p.mouse.wheel(0, 900); await p.waitForTimeout(500);
  const e2 = await etat(); console.log('molette', JSON.stringify(e2));
  if (e2.corps <= e1.corps) pb.push('la molette ne fait pas défiler <body>');
  if (Math.abs(e2.navBas - e0.navBas) > 1) pb.push('barre déplacée (molette)');
  // en-tête de séance réduit en descendant
  console.log('en-tête réduit :', await p.evaluate(() => typeof headerMinimized === 'function' ? headerMinimized() : 'n/a'));
  // iOS pousse le document (focus d'un champ) : il est remis à 0 au départ du focus
  await p.evaluate(() => { const i = document.createElement('input'); i.id = 'x-champ'; document.body.appendChild(i); i.focus(); document.documentElement.scrollTop = 0; });
  await p.evaluate(() => { document.documentElement.style.overflow = 'visible'; document.body.style.height = 'auto'; window.__vrai = Object.getOwnPropertyDescriptor(Window.prototype, 'scrollY'); });
  await p.evaluate(() => { document.getElementById('x-champ').blur(); });
  await p.waitForTimeout(900);
  await p.evaluate(() => { document.documentElement.style.overflow = ''; document.body.style.height = ''; document.getElementById('x-champ').remove(); });
  // changement de vue : retour en haut
  await p.evaluate(() => activateView('suivi')); await p.waitForTimeout(500);
  const e3 = await etat(); console.log('vue suivi', JSON.stringify(e3));
  if (e3.corps > 2) pb.push('changement de vue sans retour en haut');
  // feuille ouverte : défilement bloqué puis rendu
  await p.evaluate(() => { activateView('accueil'); openSettings(); }); await p.waitForTimeout(500);
  console.log('réglages ouverts, débordement horizontal :', await p.evaluate(() => document.body.scrollWidth > innerWidth));
  await p.evaluate(() => closeSheet());
  console.log('PROBLÈMES', pb.length, pb.join(' | '));
  console.log('ERR', JSON.stringify(err));
  await b.close();
})();
