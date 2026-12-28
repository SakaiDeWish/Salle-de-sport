/* Fermer une fenêtre en la tirant vers le bas, avec un vrai doigt : fiche, réglages, bibliothèque, détail de séance. */
const { ouvrir } = require('./lib.js');
(async () => {
  const { b, p, err } = await ouvrir(), pb = [], verif = (c, m) => { if (!c) pb.push(m); }, att = n => p.waitForTimeout(n); p.on('framenavigated', f => pb.push('page rechargée ' + f.url()));
  const ferme = async () => { if (await ouverte() === null) return; await p.evaluate(() => { closeSheet(); closeViewPanel(); }); await att(600); };
  const court = '<div class="modal-header"><h2>Court</h2></div><p>Deux choix</p><button class="btn btn-primary">Oui</button>';
  /* tirer vers le bas ferme, au doigt : depuis la barre, le titre ou la page tout en haut ; un petit geste revient en place */
  const d = await p.context().newCDPSession(p), doigt = (type, x, y) => d.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const tire = async (x, y, dx, dy, lent = 16) => { await doigt('touchStart', x, y); for (let i = 1; i <= 10; i++) { await doigt('touchMove', x + dx * i / 10, y + dy * i / 10); await att(lent); } await att(lent > 16 ? 120 : 0); await doigt('touchEnd'); await att(850); };
  const ouverte = () => p.evaluate(() => { const e = [...document.querySelectorAll('#modal, #panel, #session-modal, #picker')].find(x => !x.classList.contains('hidden')); return e ? Math.round(e.querySelector('.sheet-box, .modal-box').getBoundingClientRect().top) : null; });
  const fiches = [['réglages', () => openSettings()], ['fiche', () => openExercise('tractions')], ['bibliothèque', () => activateView('bibliotheque')]];
  for (const [n, f] of fiches) for (const [ou, y] of [['barre', 13], ['titre', 42], ['page', 130]]) { await p.evaluate(f); await att(750); await tire(110, y, 6, 330); const o = await ouverte(); verif(o === null, `${n} depuis ${ou} : ${o}`); await ferme(); }
  await p.evaluate(() => openSettings()); await att(750); await tire(110, 42, 0, 60, 40); verif(await ouverte() === 0 && await p.evaluate(() => !document.querySelector('.tire') && !document.getElementById('panel-box').style.transform), 'petit geste : ' + await ouverte()); await tire(330, 200, -220, 40); verif(await ouverte() === 0, 'geste de côté'); await tire(110, 600, 0, -200); verif(await ouverte() === 0, 'vers le haut'); await doigt('touchStart', 110, 42); await doigt('touchMove', 110, 84); await doigt('touchMove', 110, 132); await doigt('touchEnd'); await att(850); verif(await ouverte() === null, 'geste vif'); await ferme();
  await p.evaluate(() => ouvrirPremium()); await att(750); await p.evaluate(() => { document.querySelector('#modal .sheet-scroll').scrollTop = 300; }); await tire(110, 400, 0, 200); verif(await ouverte() === 0, 'page défilée : fermée par erreur'); await ferme();
  await p.evaluate(() => ouvrirSignaler()); await att(750); await p.fill('#sg-texte', 'Le chrono saute'); await tire(110, 640, 0, 180); verif(await ouverte() === 0, 'texte commencé perdu'); await tire(110, 42, 0, 300); verif(await ouverte() === null, 'texte commencé : titre'); await ferme();
  await p.evaluate(() => { openSettings('sons'); }); await att(750); const v = await p.locator('#set-vol').boundingBox(); await tire(v.x + 60, v.y + v.height / 2, 0, 250); verif(await ouverte() === 0, 'curseur'); await ferme();
  await p.evaluate(c => { document.getElementById('modal-content').innerHTML = c; openSheet(); }, court); await att(750); await tire(110, await ouverte() + 13, 0, 125); verif(await ouverte() === null, 'petite fenêtre'); await ferme();
  await p.evaluate(() => { document.getElementById('session-modal').classList.remove('hidden'); }); await att(500); await tire(110, 60, 0, 300); await att(200); verif(await ouverte() === null, 'détail de séance : ' + await ouverte());
  await p.evaluate(() => openSettings()); await att(750); await p.evaluate(() => document.getElementById('panel-grip').click()); await att(700); verif(await ouverte() === null, 'appui sur la barre'); await ferme();
  console.log('PROBLÈMES', pb.length, pb.join(' | ')); console.log('ERR', JSON.stringify(err)); await b.close(); process.exit(pb.length || err.length ? 1 : 0);
})();
