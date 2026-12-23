/* Application native (Capacitor simulé) : le coffre garde une copie des données et des photos dans les fichiers,
   et les remet en place si le système a vidé le stockage. Vérifie aussi que le paquet natif contient toute l'app. */
const { ouvrir, servir } = require('./lib.js'); const fs = require('fs'), path = require('path'), { execSync } = require('child_process');
(async () => {
  const { b, p, err } = await ouvrir(); const pb = [], verif = (c, m) => { if (!c) pb.push(m); };
  verif(await p.evaluate(() => Coffre.actif === false && !/coffre/.test(Storage.prototype.setItem.toString())), 'coffre actif dans un navigateur');
  // faux disque, hors de la page : il survit aux rechargements et à la vidange du stockage
  const disque = new Map(); let panne = null; const ecrits = [];
  await p.context().exposeFunction('__fs', (op, o) => {
    if (panne === op) return { ko: 'panne' };
    if (op === 'writeFile') { disque.set(o.path, o.data); ecrits.push(o); return { ok: { uri: o.path } }; }
    if (op === 'readFile') return disque.has(o.path) ? { ok: { data: disque.get(o.path) } } : { ko: 'absent' };
    if (op === 'deleteFile') return disque.delete(o.path) ? { ok: {} } : { ko: 'absent' };
    const f = [...disque.keys()].filter(k => k.startsWith(o.path + '/')).map(k => ({ name: k.slice(o.path.length + 1), type: 'file' }));
    return f.length ? { ok: { files: f } } : { ko: 'absent' };
  });
  await p.context().addInitScript(() => {
    const f = op => async o => { const r = await window.__fs(op, o); if (r.ko) throw new Error(r.ko); return r.ok; };
    window.Capacitor = { isNativePlatform: () => true, Plugins: { Filesystem: { writeFile: f('writeFile'), readFile: f('readFile'), readdir: f('readdir'), deleteFile: f('deleteFile') } } };
  });
  const donnees = () => [...disque.keys()].filter(k => k.startsWith('coffre/donnees')).sort(), photos = () => [...disque.keys()].filter(k => k.startsWith('coffre/photos/'));
  const visible = () => p.evaluate(() => getComputedStyle(document.documentElement).visibility === 'visible' && !document.documentElement.style.visibility);
  const vider = async () => { await p.evaluate(async () => { (await photosDb()).close(); await new Promise(ok => { const r = indexedDB.deleteDatabase(PHOTOS_DB); r.onsuccess = r.onerror = r.onblocked = ok; }); });
    await p.goto(await servir() + 'confidentialite.html'); await p.evaluate(() => { localStorage.clear(); sessionStorage.clear(); }); };
  // premier lancement : rien à retrouver, l'app s'affiche et une première copie est faite
  await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(3200);
  verif(await visible() && donnees().length === 1, 'premier lancement : app cachée ou aucune copie ' + donnees());
  // une séance et une pesée sont copiées ; plusieurs changements rapprochés = une seule écriture ; les deux fichiers alternent
  const n0 = ecrits.length;
  await p.evaluate(() => { for (let i = 0; i < 20; i++) saveJSON(STORAGE_KEYS.weights, [{ date: 1, kg: 70 + i }]); saveJSON(STORAGE_KEYS.history, [{ id: 'h1', nom: 'Push', date: Date.now(), dureeMs: 3e6, nbSeries: 4, volume: 900, exercises: [] }]); });
  await p.waitForTimeout(2600); verif(ecrits.length === n0 + 1, 'écritures non regroupées : ' + (ecrits.length - n0)); verif(donnees().length === 2, 'une seule copie');
  await p.evaluate(async () => { const c = document.createElement('canvas'); c.width = c.height = 40; c.getContext('2d').fillRect(0, 0, 20, 20); const blob = await new Promise(ok => c.toBlob(ok, 'image/jpeg'));
    window.taille = blob.size; await photoAjout({ date: 1700000000000, blob }); await photoAjout({ date: 1710000000000, blob }); await Coffre.photos(); });
  const taille = await p.evaluate(() => window.taille); console.log('photos copiées', photos()); verif(photos().length === 2, 'photos non copiées');
  // suppression voulue : le fichier part, et la photo ne revient pas au démarrage suivant
  await p.evaluate(async () => { await photoSuppr((await photosTout())[0].id); await Coffre.photos(); }); verif(photos().length === 1, 'photo supprimée encore dans le coffre');
  // suppression pendant une panne du disque : reprise au démarrage suivant
  await p.evaluate(async () => { await photoAjout({ date: 1720000000000, blob: (await photosTout())[0].blob }); await Coffre.photos(); }); panne = 'deleteFile';
  await p.evaluate(async () => { const t = await photosTout(); await photoSuppr(t[t.length - 1].id); await Coffre.photos(); }); verif(photos().length === 2, 'panne simulée sans effet'); panne = null;
  await p.reload(); await p.waitForTimeout(3000); verif(photos().length === 1 && await p.evaluate(async () => (await photosTout()).length) === 1, 'suppression oubliée après une panne : ' + photos());
  // le système vide le stockage : tout revient, sans repasser par le parcours de bienvenue
  await p.evaluate(() => { localStorage.setItem('gymcoach.theme', 'opale'); }); await p.waitForTimeout(2600);
  await vider(); await p.goto(await servir()); await p.waitForTimeout(3500);
  const r = await p.evaluate(async () => ({ poids: loadJSON(STORAGE_KEYS.weights, []), seances: getHistory().length, theme: currentTheme(), photos: (await photosTout()).map(x => [x.id, x.date, x.blob.size, x.blob.type]), toast: document.body.innerText.includes('Tes données ont été retrouvées') }));
  console.log('retrouvé', JSON.stringify(r)); verif(await visible() && r.poids[0]?.kg === 89 && r.seances === 1 && r.theme === 'opale' && r.toast, 'données non retrouvées');
  verif(r.photos.length === 1 && r.photos[0][1] === 1710000000000 && r.photos[0][2] === taille && r.photos[0][3] === 'image/jpeg', 'photo non retrouvée ou abîmée');
  // copie la plus récente coupée en pleine écriture : l'autre sert
  const recent = donnees().sort((x, y) => JSON.parse(disque.get(y)).date - JSON.parse(disque.get(x)).date)[0]; disque.set(recent, disque.get(recent).slice(0, 300));
  await vider(); await p.goto(await servir()); await p.waitForTimeout(3500);
  verif(await p.evaluate(() => getHistory().length === 1), 'copie coupée : l\'autre n\'a pas servi');
  // les deux illisibles, puis disque en panne : l'app démarre quand même
  for (const k of donnees()) disque.set(k, '{'); await vider(); await p.goto(await servir()); await p.waitForTimeout(1500); verif(await visible(), 'copies illisibles : app cachée');
  panne = 'writeFile'; await p.evaluate(() => { saveJSON(STORAGE_KEYS.weights, [{ date: 1, kg: 60 }]); }); await p.waitForTimeout(2500); panne = null;
  await p.evaluate(async () => { saveJSON(STORAGE_KEYS.weights, [{ date: 1, kg: 61 }]); await Coffre.ecrire(); }); verif(donnees().some(k => /61/.test(disque.get(k).slice(0, 1e6)) && JSON.parse(disque.get(k)).donnees['gymcoach.weights'].includes('61')), 'pas de reprise après un disque plein');
  await b.close();
  // paquet natif : fabriqué par le vrai script, qui s'arrête s'il manque un fichier
  const R = path.resolve(__dirname, '..'); let paquet = ''; try { paquet = execSync('bash native/scripts/build-web.sh', { cwd: R, stdio: 'pipe' }).toString(); } catch (e) { pb.push('paquet natif incomplet : ' + String(e.stderr).slice(0, 200)); } console.log(paquet.trim());
  const plist = fs.readFileSync(`${R}/native/ios/App/App/Info.plist`, 'utf8'); verif(/NSCameraUsageDescription/.test(plist), 'autorisation de l\'appareil photo absente');
  console.log('PROBLÈMES', pb.length, pb.join(' | ')); console.log('ERR', JSON.stringify(err));
})();
