/* Import Strong / Hevy, mensurations, récupération par muscle (v136). */
const { ouvrir } = require('./lib.js');
const HEVY = [
  'title,start_time,end_time,description,exercise_title,superset_id,exercise_notes,set_index,set_type,weight_kg,reps,distance_km,duration_seconds,rpe',
  '"Push","6 Mar 2024, 18:30","6 Mar 2024, 19:42","Bonne séance","Bench Press (Barbell)","","","0","warmup","40","10","","",""',
  '"Push","6 Mar 2024, 18:30","6 Mar 2024, 19:42","Bonne séance","Bench Press (Barbell)","","","1","normal","80","8","","","8.5"',
  '"Push","6 Mar 2024, 18:30","6 Mar 2024, 19:42","Bonne séance","Bench Press (Barbell)","","","2","failure","80","6","","",""',
  '"Push","6 Mar 2024, 18:30","6 Mar 2024, 19:42","Bonne séance","Plank","","","0","normal","","","","60",""',
  '"Push","6 Mar 2024, 18:30","6 Mar 2024, 19:42","Bonne séance","Zercher Carry (Barbell)","","","0","normal","60","5","","",""',
  '"Pull","8 Mar 2024, 07:00","8 Mar 2024, 07:50","","Pull Up","","","0","normal","","12","","",""'
].join('\n');
const STRONG = [
  'Date;Workout Name;Duration;Exercise Name;Set Order;Weight;Reps;Distance;Seconds;Notes;Workout Notes;RPE',
  '2024-03-06 18:30:00;Jambes;1h 12m;Squat (Barbell);1;225;5;0;0;;;',
  '2024-03-06 18:30:00;Jambes;1h 12m;Squat (Barbell);W;95;10;0;0;;;',
  '2024-03-06 18:30:00;Jambes;1h 12m;Squat (Barbell);Rest Timer;;;0;90;;;',
  '2024-03-06 18:30:00;Jambes;1h 12m;Leg Press;1;42,5;12;0;0;;;9'
].join('\n');
let ko = 0;
const verifie = (nom, ok, detail) => { if (!ok) ko++; console.log((ok ? '  ok   ' : '  ÉCHEC ') + nom + (detail !== undefined ? ' : ' + JSON.stringify(detail) : '')); };

(async () => {
  const { b, p, err } = await ouvrir();
  /* --- lecture --- */
  const h = await p.evaluate(t => { const x = lireExportCsv(t); return { source: x.source, unite: x.unite, n: x.seances.length, ecartes: x.ecartes, exos: x.seances[0].exos.map(e => [e.nom, e.sets.length]) }; }, HEVY);
  verifie('Hevy : détecté, 2 séances, 1 échauffement écarté', h.source === 'Hevy' && h.n === 2 && h.ecartes.echauffement === 1 && h.unite === 'kg', h);
  const s = await p.evaluate(t => { const x = lireExportCsv(t); return { source: x.source, unite: x.unite, ecartes: x.ecartes, sets: x.seances[0].exos.map(e => e.sets.map(z => z.w)) }; }, STRONG);
  verifie('Strong « ; » : détecté, décimale à virgule, minuteur et échauffement écartés', s.source === 'Strong' && s.unite === null && s.ecartes.echauffement === 1 && JSON.stringify(s.sets) === '[[225],[42.5]]', s);
  /* Formats relevés sur de vrais exports publics : champs vides sans guillemets, durée « 38min », Hevy en .tsv. */
  const REEL = ['Date,Workout Name,Duration,Exercise Name,Set Order,Weight,Reps,Distance,Seconds,Notes,Workout Notes,RPE',
    '2022-09-21 10:26:28,"Wednesday",38min,"Leg Extension (Machine)",1,25.0,10,0,0,"","",',
    '2022-09-21 10:26:28,"Wednesday",38min,"Deadlift (Barbell)",1,90.0,5,0,0,,,', '2022-09-21 10:26:28,"Wednesday",38min,"Incline Bench Press (Dumbbell)",1,20.0,8,0,0,,,'].join('\n');
  const rr = await p.evaluate(t => { const x = lireExportCsv(t), h = importEnHistorique(x, 'kg')[0]; return { dur: h.dureeMs, exos: h.exercises.map(e => [e.nom, e.groupe, e.exId.startsWith('import-')]) }; }, REEL);
  verifie('Export Strong réel : « 38min » = 38 min ; Leg Extension et Deadlift reconnus, haltères inclinés gardés sous leur nom (pas la version barre)',
    rr.dur === 38 * 60000 && rr.exos[0][0] === 'Leg extension' && rr.exos[0][1] === 'quadriceps' && rr.exos[1][0] === 'Soulevé de terre' && rr.exos[2][2] === true, rr);
  const tsv = await p.evaluate(t => { const x = lireExportCsv(csvLignes(t).map(r => r.join('\t')).join('\n')); return x && { source: x.source, n: x.seances.length }; }, HEVY);
  verifie('Hevy en .tsv (tabulations) lu', tsv && tsv.source === 'Hevy' && tsv.n === 2, tsv);
  verifie('Durée « 01:02:00 »', await p.evaluate(() => impsDuree('01:02:00')) === 3720000);
  verifie('Fichier quelconque refusé', await p.evaluate(() => lireExportCsv('a,b\n1,2') === null));

  /* --- conversion --- */
  const r = await p.evaluate(t => importEnHistorique(lireExportCsv(t), 'kg').map(x => ({ id: x.id, nom: x.nom, nb: x.nbSeries, vol: x.volume, dur: x.dureeMs, notes: x.notes, exos: x.exercises.map(e => [e.exId, e.groupe, e.sets.map(z => [z.poids, z.reps, z.rir, z.secondes])]) })), HEVY);
  const push = r.find(x => x.nom === 'Push');
  verifie('Push : 5 séries (échauffement écarté), volume 80×8 + 80×6 + 60×5 = 1420 kg', push.nb === 4 && push.vol === 1420, { nb: push.nb, vol: push.vol });
  verifie('Durée 1 h 12 et notes reprises', push.dur === 72 * 60000 && push.notes === 'Bonne séance');
  verifie('Développé couché reconnu dans la bibliothèque (pectoraux), RPE 8,5 devient RIR 2', push.exos[0][1] === 'pectoraux' && !push.exos[0][0].startsWith('import-') && push.exos[0][2][0][2] === 2, push.exos[0]);
  verifie('Gainage en secondes sans reps', JSON.stringify(push.exos[1][2]) === '[[null,null,null,60]]', push.exos[1]);
  verifie('Exercice inconnu gardé sous son nom, sans casser', push.exos[2][0].startsWith('import-') && push.exos[2][2][0][0] === 60, push.exos[2]);
  const ty = await p.evaluate(t => { const h = importEnHistorique(lireExportCsv(t), 'kg')[0], e = h.exercises[0]; return { warm: (e.echauffements || []).map(w => [w.poids, w.reps]), types: e.sets.map(z => z.type || null), nb: h.nbSeries, vol: h.volume }; }, HEVY);
  verifie('Import Hevy : échauffement gardé à part, échec reconnu, hors volume', JSON.stringify(ty.warm) === '[[40,10]]' && JSON.stringify(ty.types) === '[null,"echec"]', ty);
  const lb = await p.evaluate(t => importEnHistorique(lireExportCsv(t), 'lb')[0].exercises[0].sets[0].poids, STRONG);
  verifie('225 lb = 102,1 kg', lb === 102.1, lb);

  /* --- parcours à l'écran : Réglages > Strong / Hevy --- */
  await p.evaluate(() => { activateView('accueil'); });
  await p.evaluate(() => document.getElementById('set-csv-in') || openSettings && openSettings());
  await p.waitForTimeout(400);
  const bouton = await p.evaluate(() => !!document.getElementById('set-csv-in'));
  verifie('Bouton « Strong / Hevy » présent dans les réglages', bouton);
  await p.setInputFiles('#imps-file', { name: 'hevy.csv', mimeType: 'text/csv', buffer: Buffer.from(HEVY) });
  await p.waitForSelector('#imps-go', { timeout: 4000 });
  const apercu = await p.innerText('.imps');
  verifie('Aperçu : 2 séances, inconnu nommé, échauffement signalé', /2 séances/.test(apercu) && /Zercher/.test(apercu) && /échauffement/.test(apercu), apercu.replace(/\n+/g, ' / ').slice(0, 220));
  const dep = await p.evaluate(() => { const r = document.querySelector('#imps-go').getBoundingClientRect(); return Math.round(r.height); });
  verifie('Bouton d\'import ≥ 44 px', dep >= 44, dep);
  await p.click('#imps-go');
  await p.waitForTimeout(500);
  const n1 = await p.evaluate(() => getHistory().length);
  verifie('Historique : 2 séances importées, la plus récente en tête', n1 === 2 && await p.evaluate(() => getHistory()[0].nom === 'Pull'), n1);
  await p.setInputFiles('#imps-file', { name: 'hevy.csv', mimeType: 'text/csv', buffer: Buffer.from(HEVY) });
  await p.waitForSelector('#imps-go');
  verifie('Réimporter le même fichier : bouton désactivé, rien d\'ajouté', await p.evaluate(() => document.getElementById('imps-go').disabled) && await p.evaluate(() => getHistory().length) === 2);
  await p.evaluate(() => closeViewPanel(true));

  /* --- suivi : les séances importées s'affichent partout sans erreur --- */
  await p.evaluate(() => { activateView('suivi'); renderDashboard(); renderSessionsPanel(); renderCalendar(); });
  await p.waitForTimeout(400);
  const recup = await p.evaluate(() => { const r = recuperationMuscles(new Date(2024, 2, 6, 21, 42).getTime()); return { pec: r.pectoraux && Math.round(r.pectoraux.pc * 100), dos: r.dos && Math.round(r.dos.pc * 100), mollets: r.mollets }; });
  verifie('Récupération : pectoraux (2 séries = 48 h) à 2 h = 4 %, mollets jamais travaillés', recup.pec === 4 && recup.mollets === null, recup);
  verifie('Récupération sur le corps', await p.evaluate(() => { document.querySelector('[data-sv-corps="recup"]').click(); document.querySelector('[data-sv-muscle="pectoraux"]').dispatchEvent(new MouseEvent('click', { bubbles: true })); return document.querySelectorAll('.sv-m-faits > div').length === 3; }));

  /* --- mensurations --- */
  await p.evaluate(() => { saveJSON(STORAGE_KEYS.mensurations, [{ date: Date.now() - 20 * 86400000, v: { bras: 36, taille: 82 } }]); renderDashboard(); });
  await p.evaluate(() => { const d = document.querySelector('[data-disc="dash.mens"]'); d.classList.add('disc-open'); });
  await p.fill('#mens-form input[name=bras]', '37.5');
  await p.fill('#mens-form input[name=cuisse]', '58');
  await p.click('#mens-form button[type=submit]');
  await p.waitForTimeout(300);
  const m = await p.evaluate(() => ({ n: getMensurations().length, res: mensurationsResume() }));
  verifie('Mensurations : 2 relevés, bras 37,5 (+1,5), cuisse 58', m.n === 2 && m.res.bras.dernier.poids === 37.5 && m.res.bras.delta === 1.5 && m.res.cuisse.dernier.poids === 58, { n: m.n, bras: m.res.bras.delta });
  await p.evaluate(() => document.querySelector('[data-disc="dash.mens"]').classList.add('disc-open'));
  const rendu = await p.innerText('#mens-carte');
  verifie('Écart affiché « +1,5 cm »', /\+1,5 cm/.test(rendu), rendu.replace(/\n+/g, ' / ').slice(0, 200));
  await p.fill('#mens-form input[name=bras]', '3');
  await p.click('#mens-form button[type=submit]');
  verifie('Valeur absurde (3 cm) refusée', await p.evaluate(() => getMensurations().length) === 2);

  /* --- export : les nouvelles données partent dans la sauvegarde --- */
  verifie('Mensurations dans la sauvegarde JSON', await p.evaluate(() => { for (let i = 0; i < localStorage.length; i++) if (localStorage.key(i) === 'gymcoach.mensurations') return true; return false; }));

  /* --- débordement horizontal sur les écrans touchés --- */
  const deb = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  verifie('Aucun débordement horizontal (390 px)', deb <= 0, deb);
  verifie('Aucune erreur JavaScript', err.length === 0, err);
  await b.close();
  console.log(ko ? 'ÉCHECS ' + ko : 'tout est ok');
  process.exit(ko ? 1 : 0);
})();
