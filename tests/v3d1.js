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
  verif(await p.evaluate(() => !/class="v3"/.test(vue3dBloc({ ...allExercisesForUI()[0], id: 'exercice-perso' })) && allExercisesForUI().every(x => x.custom || VUE3D_EXERCICES.includes(x.id))), 'choix 3D sur un exercice personnel, ou exercice du catalogue sans 3D');
  await p.evaluate(() => openExercise('curl-barre')); await p.waitForTimeout(400);
  verif(await p.evaluate(() => !!document.querySelector('.v3-schema .motion-dedie') && document.querySelector('.v3-scene').classList.contains('hidden')), 'le schéma 2D doit rester la vue par défaut');
  verif(demandes.length === 0, 'téléchargement 3D avant d\'ouvrir l\'onglet : ' + demandes);
  // tous les exercices : geste, durée du schéma, matériel et muscles présents dans le modèle
  const lire = f => { const g = fs.readFileSync(f); return JSON.parse(g.subarray(20, 20 + g.readUInt32LE(12)).toString()); }, os = new Set(lire(`${R}/3d/mannequin.glb`).nodes.map(n => n.name));
  const liste = await p.evaluate(() => VUE3D_EXERCICES.map(id => [id, EXERCISE_MOTIONS[id]?.dur, !!allExercisesForUI().find(x => x.id === id)])); console.log('exercices 3D', liste.length);
  verif(new Set(liste.map(x => x[0])).size === liste.length && liste.length === fs.readdirSync(`${R}/3d/ex`).length, 'liste des exercices 3D différente des fichiers 3d/ex');
  for (const [id, dur, connu] of liste) { const f = `${R}/3d/ex/${id}.glb`, modele = fs.existsSync(f) ? lire(f) : { nodes: [], scenes: [{}] }, e = modele.scenes[0].extras, an = modele.animations?.[0], noms = modele.nodes.map(n => n.name), fin = an && Math.max(...an.samplers.map(x => modele.accessors[x.input].max[0]));
    verif(connu && e && an && Math.abs(e.duree - (dur ?? e.duree)) < .01 && Math.abs(fin - e.duree) < .01 && Object.keys(e.muscles).length && e.decor.every(d => noms.includes(d)) && an.channels.every(c => os.has(noms[c.target.node]) || e.decor.includes(noms[c.target.node])), id + ' : modèle 3D incomplet ou durée différente du schéma'); }
  for (const id of ['curl-barre', 'souleve-de-terre', 'developpe-couche-barre', 'tirage-vertical', 'ecarte-poulie-vis-a-vis', 'curl-poulie-incline', 'crunch-poulie', 'squat-barre', 'clean-and-press', 'developpe-arnold', 'curl-marteau-triche', 'farmer-walk', 'presse-a-cuisses', 'pec-deck', 'leg-curl', 'pompes', 'burpees', 'tractions', 'clamshell']) {
    await p.evaluate(id => { localStorage.setItem('gymcoach.vueExercice', '3d'); openExercise(id); }, id); await pret();
    const e = await p.evaluate(() => vue3dActive.etat()); console.log(id, JSON.stringify(e)); verif(e.triangles > (['pompes', 'burpees', 'clamshell'].includes(id) ? 54000 : 56000), id + ' : mannequin ou matériel incomplet, ' + e.triangles);   // corps seul, avec son ombre : 54 120 ; ces trois-là n'ont pas de matériel
    verif(await p.evaluate(() => { const c = document.querySelector('.v3-toile'); return c.getBoundingClientRect().height > 200 && document.querySelector('.v3-etat').classList.contains('hidden'); }), id + ' : toile absente');
    if (shots) for (const [i, t] of (id[0] === 's' ? [0, .7, 1.7] : id[0] === 'c' ? [0, .5, 1.3] : [0, .9, 2.2]).entries()) { await p.evaluate(t => vue3dActive.figer(t), t); await p.waitForTimeout(500); await p.locator('.v3-cadre').screenshot({ path: `v3-${id}-${i}.png` }); }
  }
  // scène foncée dans les thèmes sombres, claire dans les clairs
  for (const [th, fonce] of [['gamifie', true], ['epure', false], ['figma', false], ['mono', true], ['opale', true]]) { await p.evaluate(th => { applyTheme(th); openExercise('curl-barre'); }, th); await pret();
    const lum = await p.evaluate(() => { const s = getComputedStyle(document.querySelector('.v3-cadre')), l = (s.backgroundImage === 'none' ? s.backgroundColor : s.backgroundImage).match(/rgba?\([^)]*\)/g).map(c => { const [r, g, b] = c.match(/[\d.]+/g).map(Number); return .2126 * r + .7152 * g + .0722 * b; }); return [Math.min(...l), Math.max(...l)]; });
    verif(fonce ? lum[1] < 95 : lum[0] > 200, 'fond de la vue 3D dans le thème ' + th + ' ' + lum); }
  await p.evaluate(() => { applyTheme('gamifie'); openExercise('developpe-couche-barre'); }); await pret();
  // geste : glisser à l'horizontale tourne le mannequin ; le bouton d'angle le ramène de profil
  const z0 = await p.evaluate(() => { const c = document.querySelector('.v3-toile'); c.scrollIntoView({ block: 'center' }); const r = c.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
  const a0 = (await p.evaluate(() => vue3dActive.etat())).az; await p.mouse.move(...z0); await p.mouse.down(); await p.mouse.move(z0[0] + 90, z0[1], { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(300);
  const a1 = (await p.evaluate(() => vue3dActive.etat())).az; verif(Math.abs(a1 - a0) > .5, 'le geste ne tourne pas le mannequin');
  await act('angle'); await act('angle'); await p.waitForFunction(() => Math.abs(Math.sin(vue3dActive.etat().az - Math.PI / 2)) < .05 && document.querySelector('.v3-angle').textContent === 'Profil', null, { timeout: 20000 }).catch(() => pb.push('angle « Profil »'));
  verif(await p.evaluate(() => !document.querySelector('[data-v3-act="replay"]') && !!document.querySelector('.v3-regle [role="slider"]')), 'la molette remplace « Rejouer »');
  await act('play'); verif(!(await p.evaluate(() => vue3dActive.etat().joue)), 'pause'); await act('speed'); verif((await p.evaluate(() => vue3dActive.etat().k)) === .75, 'vitesse');
  verif(demandes.filter(x => x === 'mannequin.glb').length === 1, 'mannequin téléchargé plusieurs fois');
  // plein écran : la même vue remplit l'écran, on tourne et on lit toujours, Échap ne ferme que lui, la fiche fermée l'emporte
  const plein = () => p.evaluate(() => { const c = document.querySelector('.v3-toile'), r = c.getBoundingClientRect(); return { ouvert: !!document.getElementById('v3-plein'), w: r.width / innerWidth, h: r.height / innerHeight, fiche: !!document.querySelector('.v3-scene .v3-fig'), aria: document.querySelector('.v3-agrandir').getAttribute('aria-label'), haut: document.elementFromPoint(innerWidth / 2, innerHeight / 2) === c, triangles: vue3dActive?.etat().triangles }; });
  await act('plein'); await p.waitForTimeout(500); let f = await plein(); console.log('plein écran', JSON.stringify(f)); verif(f.ouvert && f.w > .99 && f.h > .65 && f.haut && f.triangles > 0 && /Quitter/.test(f.aria), 'plein écran incomplet'); if (shots) await p.screenshot({ path: 'v3-plein.png' });
  const b0 = (await p.evaluate(() => vue3dActive.etat())).az; await p.mouse.move(195, 400); await p.mouse.down(); await p.mouse.move(110, 400, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(300); verif(Math.abs((await p.evaluate(() => vue3dActive.etat())).az - b0) > .3, 'plein écran : le geste ne tourne pas');
  await act('play'); verif((await p.evaluate(() => vue3dActive.etat().joue)) === true && await p.evaluate(() => document.querySelector('[data-v3-act="play"]').getAttribute('aria-label') === 'Mettre en pause'), 'plein écran : lecture');
  await p.keyboard.press('Escape'); await p.waitForTimeout(400); f = await plein(); verif(!f.ouvert && f.fiche && f.h < .6 && f.triangles > 0 && await p.evaluate(() => document.getElementById('modal').classList.contains('sheet-in')), 'retour du plein écran ' + JSON.stringify(f));
  await act('plein'); await p.evaluate(() => openExercise('squat-barre')); verif(await p.evaluate(() => !document.getElementById('v3-plein')), 'plein écran resté ouvert'); await act('plein'); await pret(); verif((await plein()).ouvert && await p.evaluate(() => document.querySelector('.v3-etat').classList.contains('hidden')), 'plein écran pendant le chargement'); await act('plein');
  // vidéo, puis fermeture : tout est libéré
  const videos = await p.evaluate(() => VUE3D_VIDEOS); console.log('vidéos', videos.join(', ') || 'aucune');
  verif(videos.every(id => ['mp4', 'jpg'].every(x => fs.existsSync(`${R}/3d/${id}.${x}`))), 'fichier vidéo ou affiche manquant');
  verif((await p.evaluate(() => !!document.querySelector('[data-v3-vue="video"]'))) === videos.includes('developpe-couche-barre'), 'onglet Vidéo sans vidéo, ou vidéo sans onglet');
  if (videos.length) { await p.evaluate(id => openExercise(id), videos[0]); await vue('video'); await p.waitForTimeout(600);
    verif(await p.evaluate(id => { const v = document.querySelector('video.v3-video'); return v && v.getAttribute('src') === `3d/${id}.mp4` && v.muted && v.loop; }, videos[0]), 'vidéo absente ou sonore'); }
  await p.evaluate(() => closeSheet()); await p.waitForTimeout(400); verif(await p.evaluate(() => vue3dActive === null), 'vue non libérée à la fermeture');
  // modèle indisponible : message, pas d'écran vide
  verif(await p.evaluate(async () => !!(await caches.match('3d/mannequin.glb')) && !!(await caches.match('3d/ex/curl-barre.glb')) && !!(await caches.match('js/geste.js'))), 'mannequin ou molette non gardés pour le hors ligne');
  await p.reload(); await p.waitForTimeout(800); await p.evaluate(() => { const f = window.fetch; window.fetch = (u, o) => /glb/.test(u) ? Promise.reject(new Error('coupé')) : f(u, o); localStorage.setItem('gymcoach.vueExercice', '3d'); openExercise('curl-barre'); });
  await p.waitForFunction(() => /ne peut pas|connexion/.test(document.querySelector('.v3-etat')?.textContent || ''), null, { timeout: 20000 }).catch(() => pb.push('panne réseau sans message'));
  console.log('PROBLÈMES', pb.length, pb.join(' | ')); console.log('ERR', JSON.stringify(err)); await b.close(); srv.close();
})().catch(e => { console.log('TypeError?', e); process.exit(1); });
