/* Vues 3D (prototype) : choix Schéma / 3D / Vidéo, mannequin en direct, gestes, contrôles, libération.
   Le navigateur interdit fetch() sur file:// : on sert le dépôt par un petit serveur local. */
const { ouvrir, chromium } = require('./lib.js'); const http = require('http'), fs = require('fs'), path = require('path');
const R = path.resolve(__dirname, '..'), T = { html: 'text/html', js: 'text/javascript', css: 'text/css', glb: 'model/gltf-binary', mp4: 'video/mp4', jpg: 'image/jpeg', svg: 'image/svg+xml', png: 'image/png' };
const srv = http.createServer((q, r) => { const f = path.join(R, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
  if (!f.startsWith(R) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  const b = fs.readFileSync(f), h = { 'content-type': T[f.split('.').pop()] || 'application/octet-stream', 'accept-ranges': 'bytes' }, m = /bytes=(\d+)-(\d*)/.exec(q.headers.range || '');
  if (m) { const a = +m[1], z = m[2] ? +m[2] : b.length - 1; r.writeHead(206, { ...h, 'content-range': `bytes ${a}-${z}/${b.length}` }); r.end(b.subarray(a, z + 1)); } else { r.writeHead(200, h); r.end(b); } });
(async () => {
  await new Promise(ok => srv.listen(0, ok));
  const { b, p, err } = await ouvrir(`http://localhost:${srv.address().port}/`);
  const pb = [], verif = (c, m) => { if (!c) pb.push(m); }, shots = process.env.CAPTURES;
  const demandes = []; p.on('request', r => { if (/vue3d-moteur|\.glb|\.mp4/.test(r.url())) demandes.push(r.url().split('/').pop()); });
  const vue = k => p.evaluate(k => document.querySelector(`[data-v3-vue="${k}"]`).click(), k), act = a => p.evaluate(a => document.querySelector(`[data-v3-act="${a}"]`).click(), a);
  const pret = () => p.waitForFunction(() => vue3dActive && vue3dActive.etat && vue3dActive.etat().triangles > 0, null, { timeout: 60000 });
  await p.evaluate(() => openExercise('squat-barre')); verif(!(await p.$('.v3')), 'choix 3D sur un exercice qui ne l\'a pas');
  await p.evaluate(() => openExercise('curl-barre')); await p.waitForTimeout(400);
  verif(await p.evaluate(() => !!document.querySelector('.v3-schema .motion-dedie') && document.querySelector('.v3-scene').classList.contains('hidden')), 'le schéma 2D doit rester la vue par défaut');
  verif(demandes.length === 0, 'téléchargement 3D avant d\'ouvrir l\'onglet : ' + demandes);
  for (const id of ['curl-barre', 'souleve-de-terre', 'developpe-couche-barre']) {
    await p.evaluate(id => { localStorage.setItem('gymcoach.vueExercice', '3d'); openExercise(id); }, id); await pret();
    const e = await p.evaluate(() => vue3dActive.etat()); console.log(id, JSON.stringify(e)); verif(e.triangles > 20000, id + ' : mannequin incomplet');
    verif(await p.evaluate(() => { const c = document.querySelector('.v3-toile'); return c.getBoundingClientRect().height > 200 && document.querySelector('.v3-etat').classList.contains('hidden'); }), id + ' : toile absente');
    if (shots) for (const [i, t] of (id[0] === 's' ? [0, .7, 1.7] : id[0] === 'c' ? [0, .5, 1.3] : [0, .9, 2.2]).entries()) { await p.evaluate(t => vue3dActive.figer(t), t); await p.waitForTimeout(500); await p.locator('.v3-cadre').screenshot({ path: `v3-${id}-${i}.png` }); }
  }
  // deux styles : la bascule recharge le mannequin, le choix est gardé
  for (const st of ['anatomie', 'lisse']) { await p.evaluate(st => { const b = document.querySelector(`[data-v3-style="${st}"]`); if (b.getAttribute('aria-pressed') !== 'true') b.click(); }, st); await pret();
    verif(await p.evaluate(st => localStorage.getItem('gymcoach.vue3dStyle') === st && document.querySelector(`[data-v3-style="${st}"]`).getAttribute('aria-pressed') === 'true' && document.querySelector('.v3-cadre').classList.contains('v3-sombre') === (st === 'lisse'), st), 'style ' + st);
    if (shots) { await p.waitForTimeout(500); await p.screenshot({ path: `v3-style-${st}.png` }); } }
  // geste : glisser à l'horizontale tourne le mannequin ; le bouton d'angle le ramène de profil
  const z0 = await p.evaluate(() => { const c = document.querySelector('.v3-toile'); c.scrollIntoView({ block: 'center' }); const r = c.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
  const a0 = (await p.evaluate(() => vue3dActive.etat())).az; await p.mouse.move(...z0); await p.mouse.down(); await p.mouse.move(z0[0] + 90, z0[1], { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(300);
  const a1 = (await p.evaluate(() => vue3dActive.etat())).az; verif(Math.abs(a1 - a0) > .5, 'le geste ne tourne pas le mannequin');
  await act('angle'); await act('angle'); await p.waitForFunction(() => Math.abs(Math.sin(vue3dActive.etat().az - Math.PI / 2)) < .05 && document.querySelector('.v3-angle').textContent === 'Profil', null, { timeout: 20000 }).catch(() => pb.push('angle « Profil »'));
  await act('replay'); await act('play'); verif(!(await p.evaluate(() => vue3dActive.etat().joue)), 'pause'); await act('speed'); verif((await p.evaluate(() => vue3dActive.etat().k)) === .75, 'vitesse');
  verif(demandes.filter(x => x.endsWith('.glb')).length === 1, 'mannequin téléchargé plusieurs fois');
  // vidéo, puis fermeture : tout est libéré
  const videos = await p.evaluate(() => VUE3D_VIDEOS); console.log('vidéos', videos.join(', ') || 'aucune');
  verif(videos.every(id => ['mp4', 'jpg'].every(x => fs.existsSync(`${R}/3d/${id}.${x}`))), 'fichier vidéo ou affiche manquant');
  verif((await p.evaluate(() => !!document.querySelector('[data-v3-vue="video"]'))) === videos.includes('developpe-couche-barre'), 'onglet Vidéo sans vidéo, ou vidéo sans onglet');
  if (videos.length) { await p.evaluate(id => openExercise(id), videos[0]); await vue('video'); await p.waitForTimeout(600);
    verif(await p.evaluate(id => { const v = document.querySelector('video.v3-video'); return v && v.getAttribute('src') === `3d/${id}.mp4` && v.muted && v.loop; }, videos[0]), 'vidéo absente ou sonore'); }
  await p.evaluate(() => closeSheet()); await p.waitForTimeout(400); verif(await p.evaluate(() => vue3dActive === null), 'vue non libérée à la fermeture');
  // modèle indisponible : message, pas d'écran vide
  verif(await p.evaluate(async () => !!(await caches.match('3d/mannequin.glb'))), 'mannequin non gardé pour le hors ligne');
  await p.reload(); await p.waitForTimeout(800); await p.evaluate(() => { const f = window.fetch; window.fetch = (u, o) => /glb/.test(u) ? Promise.reject(new Error('coupé')) : f(u, o); localStorage.setItem('gymcoach.vueExercice', '3d'); openExercise('curl-barre'); });
  await p.waitForFunction(() => /ne peut pas|connexion/.test(document.querySelector('.v3-etat')?.textContent || ''), null, { timeout: 20000 }).catch(() => pb.push('panne réseau sans message'));
  console.log('PROBLÈMES', pb.length, pb.join(' | ')); console.log('ERR', JSON.stringify(err)); await b.close(); srv.close();
})().catch(e => { console.log('TypeError?', e); process.exit(1); });
