/* Rappel de sauvegarde : quand il s'affiche, « Plus tard », rythme, partage iPhone (réussi, annulé, refusé), aller-retour export → import. */
const { ouvrir } = require('./lib.js'), fs = require('fs'), path = require('path'), os = require('os');
(async () => {
  const { b, p, err } = await ouvrir(), pb = [], verif = (c, m) => { if (!c) pb.push(m); }, J = 86400000;
  const poser = (n, vieux = 0) => p.evaluate(([n, v, J]) => { saveJSON(STORAGE_KEYS.history, Array.from({ length: n }, (_, i) => ({ id: 's' + i, nom: 'Séance ' + i, date: Date.now() - (v + n - i) * J + 1000, dureeMs: 3e6, nbSeries: 4, volume: 900, exercises: [] }))); if (v) vacancesRefuser(Math.max(...getHistory().map(r => r.date))); renderHome(); }, [n, vieux, J]);
  const carte = () => p.evaluate(() => { renderHome(); return document.querySelector('.sauv-carte')?.innerText.replace(/\s+/g, ' ') || ''; }), etat = o => p.evaluate(o => localStorage.setItem('gymcoach.sauvegarde', JSON.stringify(o)), o);
  await poser(2); verif(!(await carte()), 'proposée dès 2 séances'); await poser(3); verif(/3 séances à mettre à l'abri/.test(await carte()), 'pas proposée à 3 séances : ' + await carte());
  await p.evaluate(() => activateView('accueil')); await p.waitForTimeout(400); await p.evaluate(() => { document.getElementById('toast')?.remove(); document.querySelector('.sauv-carte').scrollIntoView({ block: 'center' }); }); await p.waitForTimeout(300); await p.screenshot({ path: 'sauv1-carte.png' });
  verif(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'débordement');
  await p.click('#sauv-non'); verif(!(await carte()), '« Plus tard » ne cache pas'); const r = await p.evaluate(() => sauvLire().report); verif(Math.abs(r - Date.now() - 7 * J) < 60000, 'report ' + r);
  // téléchargement : la carte part, l'état est à jour, le fichier est complet
  await etat({}); await carte(); const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#sauv-oui')]); const f = path.join(os.tmpdir(), 'sauv1-' + process.pid + '.json'); await dl.saveAs(f); await p.waitForTimeout(200);
  const D = JSON.parse(fs.readFileSync(f)); verif(JSON.parse(D['gymcoach.history']).length === 3 && JSON.parse(D['gymcoach.sauvegarde']).n === 3, 'fichier incomplet'); verif(!(await carte()) && await p.evaluate(() => sauvEtat().neuves === 0 && sauvEtat().depuis === 0), 'état après sauvegarde');
  // rythme : 14 jours par défaut, seulement s'il y a du nouveau, jamais = jamais ; séances anciennes importées comptées
  await etat({ date: Date.now() - 13 * J, n: 0 }); verif(!(await carte()), 'trop tôt'); await etat({ date: Date.now() - 14 * J, n: 0 }); verif(/il y a 14 jours/.test(await carte()), 'pas de rappel à 14 jours');
  await etat({ date: Date.now() - 14 * J, n: 0, jours: 30 }); verif(!(await carte()), 'rythme 1 mois ignoré'); await etat({ date: Date.now() - 90 * J, n: 0, jours: 0 }); verif(!(await carte()), '« Jamais » ignoré');
  await poser(3, 40); await etat({ date: Date.now() - 20 * J, n: 3 }); verif(!(await carte()), 'rappel sans rien de nouveau'); await etat({ date: Date.now() - 20 * J, n: 1 }); verif(/2 séances/.test(await carte()), 'séances importées oubliées'); await etat('abc'); verif(await carte(), 'état abîmé');
  // une seule demande à la fois
  await etat({}); await p.evaluate(() => localStorage.removeItem('gymcoach.vacancesRefus')); await carte(); verif(await p.evaluate(() => document.querySelectorAll('.vac-carte').length === 1 && !!document.querySelector('.vac-propose')), 'deux demandes à la fois');
  // réglages
  await poser(3); await p.evaluate(() => openSettings()); await p.waitForTimeout(400); verif(await p.evaluate(() => /Aucune sauvegarde/.test(document.getElementById('sauv-etat').textContent) && document.querySelector('[data-sauv="14"]').classList.contains('active')), 'réglages');
  await p.evaluate(() => document.querySelector('[data-sauv="7"]').scrollIntoView({ block: 'center' })); await p.click('[data-sauv="7"]'); await p.waitForTimeout(200); await p.evaluate(() => document.getElementById('toast')?.remove()); await p.screenshot({ path: 'sauv1-reglages.png' }); verif(await p.evaluate(() => sauvLire().jours === 7), 'rythme non gardé');
  // import : la copie restaurée compte comme sauvegardée, un ancien fichier aussi
  p.on('dialog', d => d.accept()); const importer = async g => { await p.setInputFiles('#import-file', g); await p.waitForTimeout(1200); };
  await p.evaluate(() => { localStorage.removeItem('gymcoach.history'); localStorage.removeItem('gymcoach.sauvegarde'); }); await importer(f); verif(await p.evaluate(() => getHistory().length === 3 && sauvLire().date > 0) && !(await carte()), 'restauration');
  delete D['gymcoach.sauvegarde']; fs.writeFileSync(f, JSON.stringify(D)); await p.evaluate(() => localStorage.removeItem('gymcoach.sauvegarde')); await importer(f); verif(await p.evaluate(() => sauvLire().n === 3) && !(await carte()), 'ancien fichier'); fs.unlinkSync(f); await b.close();
  // iPhone : menu de partage
  const { chromium, EXE, servir } = require('./lib.js'), b2 = await chromium.launch({ executablePath: EXE, args: ['--no-sandbox'] }), q = await b2.newPage({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148' }); q.on('pageerror', e => err.push(String(e)));
  await q.addInitScript(() => { localStorage.setItem('gymcoach.onboarded', '1'); sessionStorage.setItem('gymcoach.intro', '1'); window.parts = []; navigator.canShare = () => true; navigator.share = async o => { parts.push(o.files[0].name); if (window.refus) throw new DOMException('x', window.refus); }; });
  await q.goto(await servir()); await q.waitForTimeout(700); const fait = () => q.evaluate(async () => { await exportData(); return sauvLire().date > 0; });
  await q.evaluate(() => { window.refus = 'AbortError'; }); verif(!(await fait()), 'annulé compté comme fait'); const [d2] = await Promise.all([q.waitForEvent('download', { timeout: 4000 }).catch(() => null), q.evaluate(() => { window.refus = 'NotAllowedError'; return exportData(); })]); verif(d2, 'refus du système : pas de téléchargement');
  await q.evaluate(() => { localStorage.removeItem('gymcoach.sauvegarde'); window.refus = null; }); verif(await fait() && await q.evaluate(() => /^carat-sauvegarde-.*json$/.test(parts[2])), 'partage'); await b2.close();
  console.log('PROBLÈMES', pb.length, pb.join(' | ')); console.log('ERR', JSON.stringify(err));
})();
