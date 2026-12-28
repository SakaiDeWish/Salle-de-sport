/* Bouton « + » de l'accueil : un second appui referme le menu, ou la petite fenêtre ouverte. En plein écran, la fenêtre a sa propre croix et le bouton s'efface (fe1). */
const { ouvrir } = require('./lib.js');
(async () => {
  const { b, p, err } = await ouvrir(), pb = [], verif = (c, m) => { if (!c) pb.push(m); };
  for (const theme of ['opale', 'gamifie']) {
    await p.evaluate(t => applyTheme(t), theme); await p.waitForTimeout(300);
    const plus = async () => { await p.click('#opale-plus'); await p.waitForTimeout(700); }, menu = () => p.evaluate(() => !document.getElementById('opale-menu').classList.contains('hidden')), fiches = () => p.evaluate(() => ['modal', 'panel'].filter(id => !document.getElementById(id).classList.contains('hidden')).join()), nom = () => p.getAttribute('#opale-plus', 'aria-label');
    await plus(); verif(await menu(), theme + ' : menu pas ouvert'); await plus(); verif(!(await menu()), theme + ' : menu pas refermé');
    for (const v of ['bibliotheque', 'nutrition', 'sport', 'decouvrir']) {
      await plus(); await p.click(`[data-go-opale="${v}"]`); await p.waitForTimeout(700); const f = await fiches(); verif(!!f, `${theme} : ${v} sans fenêtre`);
      const libre = await p.evaluate(() => { const r = document.getElementById('opale-plus').getBoundingClientRect(); return !!document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest('#opale-plus'); });
      if (process.env.IMAGES && theme === 'opale') await p.screenshot({ path: `${process.env.IMAGES}/pl-${v}.png` });
      if (!libre) { console.log(theme, v, 'recouvre le bouton'); await p.evaluate(() => { closeSheet(); closeViewPanel(); }); await p.waitForTimeout(600); continue; }
      verif(await nom() === 'Fermer la fenêtre', `${theme} : ${v} : libellé ${await nom()}`); await plus(); verif(!(await fiches()) && !(await menu()), `${theme} : ${v} pas refermée (${await fiches()})`); verif(await nom() === 'Plus d\'écrans', `${theme} : libellé pas rendu`);
    }
    for (const [d, v] of [['accueil', 'ajouter'], ['programme', 'ajouter'], ['suivi', 'defis']]) { await p.evaluate(d => activateView(d), d); await p.waitForTimeout(500); await plus(); await p.click(`[data-go-opale="${v}"]`); await p.waitForTimeout(700); verif(await nom() === 'Fermer la fenêtre', `${theme} : ${v} sans croix`); await plus(); verif(await p.evaluate(d => document.getElementById('view-' + d).classList.contains('active'), d) && !(await menu()) && await nom() === 'Plus d\'écrans', `${theme} : ${v} ne revient pas à ${d}`); }
    await p.evaluate(() => { activateView('accueil'); openSettings(); }); await p.waitForTimeout(500); await p.evaluate(() => { document.getElementById('modal-content').innerHTML = '<p>Fiche</p>'; openSheet(); }); await p.waitForTimeout(500);
    verif(await p.evaluate(() => getComputedStyle(document.getElementById('opale-plus')).visibility === 'hidden'), theme + ' : bouton sur le plein écran'); const croix = async s => { await p.click(s + ' .modal-close'); await p.waitForTimeout(700); }; await croix('#modal'); verif(await fiches() === 'panel', theme + ' : la fiche du dessus d\'abord : ' + await fiches()); await croix('#panel'); verif(!(await fiches()), theme + ' : réglages pas refermés');
    await p.evaluate(() => { document.getElementById('modal-content').innerHTML = '<p>Fiche</p>'; openSheet(); }); await p.waitForTimeout(700); verif(await nom() === 'Fermer la fenêtre', theme + ' : petite fenêtre sans croix'); await plus(); verif(!(await fiches()), theme + ' : petite fenêtre pas refermée'); await plus(); verif(await menu(), theme + ' : menu perdu ensuite'); await plus();
  }
  console.log('PROBLÈMES', pb.length, pb.join(' | ')); console.log('ERR', JSON.stringify(err)); await b.close();
})();
