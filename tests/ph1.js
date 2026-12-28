/* Photos de progression : rangées dans IndexedDB, réduites à 1600 px, comparées avant/après au curseur. */
const { ouvrir } = require('./lib.js');
let ko = 0;
const verifie = (nom, ok, detail) => { if (!ok) ko++; console.log((ok ? '  ok   ' : '  ÉCHEC ') + nom + (detail !== undefined ? ' : ' + JSON.stringify(detail) : '')); };

(async () => {
  const { b, p, err } = await ouvrir();
  await require('./lib.js').oui(p);

  await p.evaluate(() => activateView('suivi'));
  await p.click('.seg[data-panel="photos"]');
  await p.waitForTimeout(300);
  verifie('Onglet Photos : le cadre éteint invite à prendre la première', await p.evaluate(() => document.getElementById('ph-vide').classList.contains('fant') && /encore vide.*deux photos/.test(document.getElementById('ph-vide').getAttribute('aria-label'))));

  /* une photo de téléphone (3000 × 4000) passe par le bouton */
  const png = await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 3000; c.height = 4000; const g = c.getContext('2d'); g.fillStyle = '#486'; g.fillRect(0, 0, 3000, 4000); return c.toDataURL('image/png').split(',')[1]; });
  await p.setInputFiles('#ph-file', { name: 'face.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
  await p.waitForTimeout(1500);
  const r = await p.evaluate(async () => { const t = await photosTout(); const bmp = await createImageBitmap(t[0].blob); return { n: t.length, w: bmp.width, h: bmp.height, type: t[0].blob.type }; });
  verifie('Rangée dans IndexedDB, réduite à 1200 × 1600 en JPEG', r.n === 1 && r.w === 1200 && r.h === 1600 && r.type === 'image/jpeg', r);
  verifie('Une seule photo : invite à en ajouter une deuxième', await p.evaluate(() => /deuxième photo/.test(document.getElementById('panel-photos').textContent)));

  await p.evaluate(() => closeSheet()); await p.waitForTimeout(400);
  /* une photo plus ancienne, avec deux pesées autour */
  await p.evaluate(async () => {
    const il = Date.now() - 30 * 864e5;
    const c = document.createElement('canvas'); c.width = 300; c.height = 400;
    const blob = await new Promise(ok => c.toBlob(ok, 'image/jpeg'));
    await photoAjout({ date: il, blob });
    saveJSON(STORAGE_KEYS.weights, [{ date: il + 864e5, kg: 80 }, { date: Date.now(), kg: 77.5 }]);
    await renderPhotos();
  });
  await p.waitForTimeout(300);
  const e = await p.evaluate(() => document.getElementById('ph-ecart')?.textContent);
  verifie('Comparaison : écart en jours et en poids', /30 jours d'écart/.test(e) && /Poids\s*80\skg\s*77,5\skg\s*−2,5\skg/.test(await p.evaluate(() => document.getElementById('ph-chiffres').innerText)), e);
  verifie('Avant = la plus ancienne, après = la plus récente', await p.evaluate(() => document.getElementById('ph-avant').selectedIndex === 0 && document.getElementById('ph-apres').selectedIndex === 1));

  /* le curseur, au clavier comme au doigt */
  await p.evaluate(() => { const c = document.getElementById('ph-cut'); c.value = 20; c.dispatchEvent(new Event('input')); });
  verifie('Curseur à 20 : la coupe suit', await p.evaluate(() => document.getElementById('ph-scene').style.getPropertyValue('--cut')) === '20%');
  const box = await p.locator('#ph-scene').boundingBox();
  await p.mouse.move(box.x + box.width * 0.2, box.y + box.height / 2);
  await p.mouse.down(); await p.mouse.move(box.x + box.width * 0.8, box.y + box.height / 2, { steps: 5 }); await p.mouse.up();
  verifie('Glisser sur la photo déplace la coupe', await p.evaluate(() => document.getElementById('ph-cut').value) === '80');

  /* changer de date : l'image se fond puis revient */
  await p.evaluate(() => { const s = document.getElementById('ph-avant'); s.selectedIndex = 1; s.dispatchEvent(new Event('change')); });
  const fond = await p.evaluate(() => document.getElementById('ph-img-avant').classList.contains('ph-fond'));
  await p.waitForTimeout(500);
  const apres = await p.evaluate(() => ({ fond: document.getElementById('ph-img-avant').classList.contains('ph-fond'), meme: document.getElementById('ph-img-avant').src === document.getElementById('ph-img-apres').src }));
  verifie('Changement de date en fondu, sans saut', fond && !apres.fond && apres.meme, { fond, ...apres });

  /* elles survivent au rechargement, et se suppriment */
  await p.reload(); await p.waitForTimeout(600);
  verifie('Gardées après rechargement', await p.evaluate(async () => (await photosTout()).length) === 2);
  await p.evaluate(() => activateView('suivi'));
  await p.click('.seg[data-panel="photos"]'); await p.waitForTimeout(400);
  await p.click('.ph-suppr >> nth=0'); await p.waitForTimeout(400);
  verifie('Supprimer en retire une', await p.evaluate(async () => (await photosTout()).length) === 1);

  verifie('Aucune erreur de page', err.length === 0, err);
  console.log(ko ? `ÉCHECS ${ko}` : 'tout bon');
  await b.close();
  process.exit(ko ? 1 : 0);
})();
