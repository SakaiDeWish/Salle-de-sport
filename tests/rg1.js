/* Réglages : une liste courte de rubriques, une page par rubrique, retour, et aucun réglage perdu en route. */
const { ouvrir } = require('./lib.js');
const IDS = { compte: 'set-export set-import set-csv-in set-csv sauv-etat', entrainement: 'set-goal set-unite set-cycle set-cycle-voir set-vacances', seance: 'set-echauffement set-rest-w set-rest set-astuces set-debord set-autostop',
  sons: 'set-sound set-vol set-vibrate set-voice set-vol-voix set-notif set-test-son set-sons set-vol-sons set-haptique', apparence: 'set-douces set-tilt hc-mount', apropos: 'set-version set-gratuit' };
(async () => {
  const { b, p, err } = await ouvrir(), pb = [], verif = (c, m) => { if (!c) pb.push(m); }, att = n => p.waitForTimeout(n);
  const titre = () => p.textContent('#panel-title'), page = () => p.evaluate(() => [...document.querySelectorAll('#panel-host > *')].filter(x => x.offsetParent).map(x => x.dataset.rgPage || x.id).join());
  for (const th of ['opale', 'epure']) for (const [w, h] of [[390, 844], [320, 568]]) {
    await p.setViewportSize({ width: w, height: h }); await p.evaluate(t => { applyTheme(t); activateView('accueil'); }, th); await att(300); await p.click('#settings-fab'); await att(600); const ou = `${th} ${w} : `;
    verif(await titre() === 'Réglages' && await page() === 'rg-accueil' && !await p.isVisible('#panel-retour'), ou + 'ouverture ' + await page());
    const l = await p.evaluate(() => { const s = document.querySelector('#panel .sheet-scroll'); return { trop: s.scrollHeight - s.clientHeight, n: document.querySelectorAll('.rg-ligne').length, petit: [...document.querySelectorAll('.rg-ligne')].filter(x => x.offsetHeight < 44 || x.offsetHeight > 66).map(x => x.innerText + x.offsetHeight).join() }; });
    verif(l.n <= 10 && !l.petit && (w < 390 || l.trop <= 0), ou + 'liste ' + JSON.stringify(l));
    for (const [k, ids] of Object.entries(IDS)) {
      await p.click(`[data-rg="${k}"]`); await att(380); verif(await page() === k && await p.isVisible('#panel-retour'), ou + k + ' pas ouverte');
      const r = await p.evaluate(ids => { const s = document.querySelector('#panel .sheet-scroll'); return { perdus: ids.split(' ').filter(i => !document.getElementById(i)?.offsetParent), large: s.scrollWidth - s.clientWidth, haut: s.scrollTop, double: ids.split(' ').filter(i => document.querySelectorAll('#' + i).length !== 1) }; }, ids);
      verif(!r.perdus.length && !r.double.length && r.large <= 0 && r.haut === 0, ou + k + ' ' + JSON.stringify(r)); await p.click('#panel-retour'); await att(320); verif(await page() === 'rg-accueil' && await titre() === 'Réglages' && await p.evaluate(k => document.activeElement?.dataset.rg === k, k), ou + 'retour de ' + k);
    }
    await p.click('#panel-close'); await att(500);
  }
  await p.setViewportSize({ width: 390, height: 844 }); await p.evaluate(() => applyTheme('opale'));
  /* la valeur affichée suit le réglage, et une page redessinée reste ouverte */
  await p.click('#settings-fab'); await att(500); await p.click('[data-rg="entrainement"]'); await att(350); await p.fill('#set-goal', '5'); await p.dispatchEvent('#set-goal', 'change'); await p.click('#set-cycle'); await att(400);
  verif(await page() === 'entrainement' && await titre() === 'Entraînement', 'page perdue au redessin : ' + await page()); await p.keyboard.press('Escape'); await att(350); verif(await page() === 'rg-accueil' && /5 séances/.test(await p.textContent('[data-rg="entrainement"]')), 'valeur ou Échap'); await p.keyboard.press('Escape'); await att(500); verif(!await p.isVisible('#panel'), 'Échap ne ferme pas la liste');
  await p.evaluate(() => openSettings('sons')); await att(400); verif(await page() === 'sons', 'ouverture directe'); await p.click('#panel-close'); await p.evaluate(() => openSettings()); await att(500); verif(await page() === 'rg-accueil', 'pas repartie de la liste : ' + await page());
  /* le même panneau sert à la bibliothèque : pas de flèche de retour ailleurs */
  await p.evaluate(() => { rgVa('sons'); activateView('bibliotheque'); }); await att(700); verif(!await p.isVisible('#panel-retour') && await titre() !== 'Sons et vibrations', 'flèche restée sur la bibliothèque'); await p.keyboard.press('Escape'); await att(500); verif(!await p.isVisible('#panel'), 'Échap sur la bibliothèque');
  /* « Découvrir Cisele » mène au bon réglage */
  for (const [c, k] of [['#set-voice', 'sons'], ['#set-vacances', 'entrainement'], ['[data-theme]', 'apparence'], ['#set-csv', 'compte'], ['#hc-mount', 'apparence'], ['#set-astuces', 'seance']]) { await p.evaluate(c => reglageMontrer(c), c); await att(200); verif(await page() === k && await p.evaluate(c => { const r = document.querySelector('#panel-host ' + c).getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; }, c), 'découvrir ' + c + ' : ' + await page()); }
  console.log('PROBLÈMES', pb.length, pb.join(' | ')); console.log('ERR', JSON.stringify(err)); await b.close(); process.exit(pb.length || err.length ? 1 : 0);
})();
