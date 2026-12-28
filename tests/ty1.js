/* Écriture de l'app : ni tiret long, ni « A · B · C », ni petites capitales espacées, ni trait coloré à gauche d'un texte.
   Les séances et programmes enregistrés avant la v205 portent encore l'ancienne écriture : ils doivent s'afficher proprement, sans être modifiés. */
const fs = require('fs'), path = require('path'), { ouvrir } = require('./lib.js'), R = path.resolve(__dirname, '..'), pb = [];
/* 1. Le code : hors commentaires et expressions de lecture (elles acceptent ces signes dans ce qu'on importe). */
const PERMIS = { 'app.js': /const (nomSeance|titreSeul|listeMuscles) =/, 'club.js': /···/, 'conseils.js': /fourchette =/, 'depuis-seances.js': /listeMuscles\(/, 'programs.js': /listeMuscles\(/, 'workout.js': /listeMuscles\(|\.match\(/, 'plein-ecran.js': /\.exec\(/, 'import-programme.js': /_RE\b|_MOTIF|_NU|SPLIT_MOTS|\.replace\(|\.match\(/ };
const blanc = m => m.replace(/[^\n]/g, ' ');
for (const f of [...fs.readdirSync(R + '/js').filter(f => f.endsWith('.js') && f !== 'vue3d-moteur.js').map(f => 'js/' + f), 'sw.js', 'index.html', 'confidentialite.html', 'assistance.html']) {
  const s = fs.readFileSync(path.join(R, f), 'utf8').replace(/<!--[\s\S]*?-->/g, blanc).replace(/^[ \t]*\/\*[\s\S]*?\*\//gm, blanc).replace(/\/\*(?:(?!\*\/)[^\n`])*\*\//g, blanc);
  s.split('\n').forEach((l, i) => { const x = l.replace(/(^|\s)\/\/.*$/, ''); if (/[—–·]/.test(x) && !(PERMIS[path.basename(f)] || /^$/).test(x)) pb.push(`${f}:${i + 1} ${x.trim().slice(0, 90)}`); if (/\bOpales?\b|(?:l'|d'|ton |une |la )opale/.test(x)) pb.push(`${f}:${i + 1} ancien nom du thème : ${x.trim().slice(0, 90)}`); });
}
fs.readFileSync(R + '/css/style.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/([^{}]*)\{([^{}]*)\}/g, (m, q, c) => { const e = /letter-spacing\s*:\s*([\d.]+)em/.exec(c); if (/text-transform\s*:\s*uppercase/.test(c) && e && +e[1] >= .04) pb.push('capitales espacées : ' + q.trim().slice(0, 60)); });
/* 2. L'app, avec un historique à l'ancienne écriture. */
(async () => { const { b, p, err } = await ouvrir();
  const avant = await p.evaluate(() => { const d = exempleCree(); for (const k in d) localStorage.setItem(k, d[k]);
    registerGeneratedProgram(generateProgram({ prenom: 'T', objectif: 'masse', niveau: 'debutant', jours: 3, materiel: 'salle', priorite: null, split: 'split' }));
    const prog = loadJSON(STORAGE_KEYS.program); prog.days.forEach(j => { j.focus = 'Pectoraux · Épaules · Triceps'; }); localStorage.setItem(STORAGE_KEYS.program, JSON.stringify(prog));
    const h = getHistory(); h.forEach((r, i) => { if (!r.sport) r.nom = `Séance ${1 + i % 3} — ${['Push', 'Pull', 'Jambes'][i % 3]}`; }); const t = JSON.stringify(h); localStorage.setItem(STORAGE_KEYS.history, t); return t; });
  await p.reload(); await p.waitForTimeout(900);
  const lit = nom => p.evaluate(() => { const o = [], w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) { const e = w.currentNode.parentElement, x = w.currentNode.textContent.trim(); if (x && !/^(SCRIPT|STYLE)$/.test(e.tagName) && x !== '···' && /[—–·]/.test(x)) o.push(x.slice(0, 70)); }
    document.querySelectorAll('[aria-label],[title],[placeholder],[alt]').forEach(e => { for (const a of ['aria-label', 'title', 'placeholder', 'alt']) if (/[—–·]/.test(e.getAttribute(a) || '')) o.push(a + ' ' + e.getAttribute(a).slice(0, 70)); });
    document.querySelectorAll('p, .disc-what, .motion-cap-warn').forEach(e => { const s = getComputedStyle(e); if (e.offsetWidth && parseFloat(s.borderLeftWidth) >= 1.5 && !parseFloat(s.borderRightWidth)) o.push('trait à gauche : ' + e.className); }); return [...new Set(o)]; }).then(o => o.forEach(x => pb.push(nom + ' : ' + x)));
  for (const v of ['accueil', 'seance', 'programme', 'suivi', 'bibliotheque', 'nutrition', 'club', 'ajouter']) { await p.evaluate(v => { activateView(v); if (v === 'accueil') renderHome(); }, v); await p.waitForTimeout(300); await lit(v); }
  await p.evaluate(() => { try { closeViewPanel(true); } catch (e) {} activateView('suivi'); });
  for (const s of ['dashboard', 'seances', 'calendrier']) { await p.evaluate(s => document.querySelector(`.seg[data-panel="${s}"]`).click(), s); await p.waitForTimeout(300); await lit('suivi ' + s); }
  for (const [n, f] of [['réglages', () => openSettings()], ['réglages compte', () => openSettings('compte')], ['réglages entraînement', () => openSettings('entrainement')], ['réglages séance', () => openSettings('seance')], ['réglages sons', () => openSettings('sons')], ['réglages apparence', () => openSettings('apparence')], ['réglages à propos', () => openSettings('apropos')], ['fiche', () => openExercise('tractions')], ['aperçu', () => apercuProgramme()], ['premium', () => ouvrirPremium()], ['éditeur', () => openBuilder(getActiveId())], ['détail', () => openSessionModal(getHistory().find(r => !r.sport).id)], ['depuis mes séances', () => ouvrirSeancesVersProgramme()]]) {
    await p.evaluate(f); await p.waitForTimeout(400); await lit(n);
    if (n === 'détail' && !/Séance \d : (Push|Pull|Jambes)/.test((await p.evaluate(() => document.body.innerText)).replace(/\u00a0/g, ' '))) pb.push('ancien nom de séance mal affiché');
    await p.evaluate(() => { try { closeSheet(); } catch (e) {} try { closeBuilder(); } catch (e) {} document.querySelectorAll('.modal').forEach(m => m.classList.add('hidden')); document.body.style.overflow = ''; }); }
  if (await p.evaluate(() => localStorage.getItem(STORAGE_KEYS.history)) !== avant) pb.push('l\'historique enregistré a été modifié');
  const t = await p.evaluate(() => [titreSeance(1, 'Push'), titreSeance(2, 'Séance 2'), titreSeance(3, 'Séance 1 — Haut'), nomSeance('Séance 4 — Dos'), nomSeance('Séance 4 : Dos'), nomSeance('Ma – séance'), titreSeance(1, 'Séance 1')].map(x => x.replace(/\u00a0/g, ' ')).join('|'));
  if (t !== 'Séance 1 : Push|Séance 2|Séance 3 : Haut|Séance 4 : Dos|Séance 4 : Dos|Ma – séance|Séance 1') pb.push('noms : ' + t);
  console.log('PROBLÈMES', pb.length); pb.slice(0, 40).forEach(x => console.log(' -', x)); console.log('ERR', err); await b.close(); })();
