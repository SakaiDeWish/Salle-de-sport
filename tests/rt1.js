/* Retrouver un programme (js/retrouver.js) : d'après les séances faites, un fichier de sauvegarde, ou les versions gardées. Rien n'est jamais remplacé. */
const { chromium, EXE, servir } = require('./lib.js'), fs = require('fs'), path = require('path');
(async () => {
  const b = await chromium.launch({ executablePath: EXE, args: ['--no-sandbox'] }), pb = [], err = [], verif = (c, m) => { if (!c) pb.push(m); }, CAP = process.env.CAPTURES; if (CAP) fs.mkdirSync(CAP, { recursive: true });
  try {
    const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' })).newPage(); p.setDefaultTimeout(15000); p.on('pageerror', e => err.push(String(e))); const cap = async n => { if (CAP) { await p.waitForTimeout(500); await p.screenshot({ path: path.join(CAP, n + '.png') }); } };
    await p.addInitScript(c => { sessionStorage.setItem('gymcoach.intro', '1'); for (const [k, v] of Object.entries({ onboarded: '1', paliersPayes: '999', cycle: '{"vu":true}', completer: '{"vu":true,"non":true}' })) if (!localStorage.getItem('gymcoach.' + k)) localStorage.setItem('gymcoach.' + k, v); if (c) localStorage.setItem('gymcoach.coque', '1'); }, !!process.env.COQUE);
    await p.goto(await servir()); await p.waitForTimeout(600);
    /* Le cas réel : « Epilog » a été écrasé par des séances générées, sous le même identifiant ; seules les séances faites s'en souviennent. */
    const plan = () => p.evaluate(() => JSON.stringify(loadJSON(STORAGE_KEYS.program).days.map(d => d.exercices.map(l => l.exercice.id))));
    const vrai = await p.evaluate(() => {
      const L = allExercisesForUI(), jour = (t, i) => ({ titre: t, focus: '', exercices: L.slice(i, i + 5).map(e => builderLine(e)) }), prog = { ...newEmptyProgram(), id: 'prog-1', nom: 'Epilog', days: [jour('Haut du corps 1', 0), jour('Bas du corps 1', 10), jour('Haut du corps 2', 20), jour('Bas du corps 2', 30)].map((d, i) => ({ numero: i + 1, ...d })) };
      setActiveProgram(prog); const J = 86400000, H = [];
      prog.days.forEach((d, i) => [0, 7].forEach(s => { const ids = d.exercices.map(l => l.exercice), faits = i === 0 && !s ? ids.slice(0, 4) : ids;
        H.push({ id: `s${i}${s}`, nom: `Séance ${i + 1}\u00a0: ${d.titre}`, date: Date.now() - (s + 4 - i) * J, programId: 'prog-1', programNom: 'Epilog', structure: ids.map(e => e.id), dureeMs: 3e6, nbSeries: 8, volume: 1000,
          exercises: faits.map(e => ({ exId: e.id, nom: e.nom, groupe: e.groupe, sets: [{ poids: 40, reps: 10 }, { poids: 40, reps: 8 }] })) }); }));
      const r = H.find(x => x.id === 's10'), a = L[50]; r.remplacements = [[r.structure[2], a.id]]; r.exercises[2] = { ...r.exercises[2], exId: a.id, nom: a.nom }; r.structure[2] = a.id;      // banc pris ce jour-là : un autre exercice
      saveJSON(STORAGE_KEYS.history, H.sort((x, y) => y.date - x.date)); const bon = localStorage.getItem('gymcoach.program');
      const gen = generateProgram({ prenom: 'T', objectif: 'masse', niveau: 'debutant', jours: 4, materiel: 'salle', priorite: null, split: 'auto' }); saveJSON(STORAGE_KEYS.program, { ...gen, id: 'prog-1', nom: 'Epilog' }); savePrograms([{ ...gen, id: 'prog-1', nom: 'Epilog' }]); return bon; });
    const bonPlan = JSON.stringify(JSON.parse(vrai).days.map(d => d.exercices.map(l => l.exercice.id)));
    await p.reload(); await p.waitForTimeout(700); verif(await plan() !== bonPlan, 'mise en place'); await p.evaluate(() => activateView('programme')); await p.waitForTimeout(600);
    verif(!await p.locator('#btn-regen').count(), 'le bouton est encore là'); await p.click('#pp-plus'); await cap('1menu'); await p.click('#pp-menu [data-retrouver]'); await p.waitForTimeout(500); await cap('2liste');
    verif(/Epilog, 4 séances/.test(await p.locator('[data-rt="0"]').innerText()), 'liste ' + await p.locator('#modal-content').innerText()); await p.click('[data-rt="0"]'); await p.locator('.part-jour summary').first().click(); await cap('3apercu'); await p.click('[data-rt="prendre"]'); await p.waitForTimeout(500);
    verif(await plan() === bonPlan, 'séances différentes ' + await plan()); verif(await p.evaluate(() => { const L = getPrograms(), a = loadJSON(STORAGE_KEYS.program); return L.length === 2 && a.nom === 'Epilog (retrouvé)' && a.id !== 'prog-1' && getActiveId() === a.id && a.days[1].exercices[2].alternatives.length === 1 && a.days[0].exercices[0].series === 2 && a.days[0].exercices[0].reps === '8-10' && a.days[0].exercices.length === 5; }), 'contenu'); await cap('4repris');
    /* le fichier de sauvegarde : le programme d'origine, sans toucher au reste */
    const hist = await p.evaluate(() => localStorage.getItem('gymcoach.history')); await p.evaluate(() => ouvrirRetrouver()); await p.waitForTimeout(400);
    const envoie = o => p.setInputFiles('#retrouver-fichier', { name: 'carat.json', mimeType: 'application/json', buffer: Buffer.from(o) });
    await envoie('pas du json'); await p.waitForTimeout(300); verif(/Aucun programme/.test(await p.locator('body').innerText()), 'fichier faux'); await envoie('{"gymcoach.programs":"[{\\"nom\\":3}]","gymcoach.program":"null"}'); await p.waitForTimeout(200); verif(!await p.locator('[data-rt="prendre"]').count(), 'fichier abîmé');
    await envoie(JSON.stringify({ 'gymcoach.program': vrai, 'gymcoach.programs': '[' + vrai + ',' + vrai.replace('"prog-1"', '"prog-9"').replace('Epilog', 'Autre') + ']', 'gymcoach.history': '[]' })); await p.waitForSelector('[data-rt] >> text=Autre'); await cap('5fichier'); await p.locator('[data-rt]').first().click(); await p.click('[data-rt="prendre"]'); await p.waitForTimeout(400);
    verif(await plan() === bonPlan && await p.evaluate(h => localStorage.getItem('gymcoach.history') === h && getPrograms().length === 3, hist), 'depuis le fichier');
    /* supprimé, puis retrouvé longtemps après */
    await p.evaluate(() => supprimerProgramme(getActiveId())); verif(await p.evaluate(() => loadJSON(PROGRAMMES_AVANT).filter(x => x.supprime).length) === 1, 'pas gardé'); await p.evaluate(() => basFerme(true)); verif(await p.evaluate(() => getPrograms().length === 3 && !loadJSON(PROGRAMMES_AVANT).some(x => x.supprime)), 'annuler');
    await p.evaluate(() => supprimerProgramme(getActiveId())); await p.evaluate(() => { basFerme(false); ouvrirRetrouver(); }); await p.waitForTimeout(400); verif(/Supprimé/.test(await p.locator('[data-rt="0"]').innerText()), 'supprimé pas proposé'); await p.click('[data-rt="0"]'); await p.click('[data-rt="prendre"]'); verif(await plan() === bonPlan, 'supprimé pas repris');
    /* une modification garde la version d'avant, une seule par jour, cinq en tout */
    verif(await p.evaluate(() => { saveJSON(PROGRAMMES_AVANT, []); const a = loadJSON(STORAGE_KEYS.program), n = a.days[0].exercices.length; a.days[0].exercices.pop(); setActiveProgram(a); a.days[0].exercices.pop(); setActiveProgram(a); const g = loadJSON(PROGRAMMES_AVANT); if (g.length !== 1 || g[0].p.days[0].exercices.length !== n) return false; for (let i = 0; i < 8; i++) programmeGarder({ ...a, id: 'x' + i }, true); return loadJSON(PROGRAMMES_AVANT).length === 5; }), 'versions');
    /* « Générer » ajoute, il ne remplace pas */
    verif(await p.evaluate(() => { const n = getPrograms().length; registerGeneratedProgram(generateProgram({ prenom: 'T', objectif: 'masse', niveau: 'debutant', jours: 3, materiel: 'salle', priorite: null, split: 'auto' })); return getPrograms().length === n + 1; }), 'générer remplace');
    await p.evaluate(() => { localStorage.removeItem('gymcoach.history'); localStorage.removeItem('gymcoach.programmesAvant'); ouvrirRetrouver(); }); await p.waitForTimeout(300); verif(await p.locator('[data-rt]').count() === 1, 'vide');
    await p.setViewportSize({ width: 320, height: 640 }); verif(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'largeur');
  } catch (e) { pb.push(e.message.split('\n').slice(0, 3).join(' ')); }
  await b.close(); console.log(pb.length || err.length ? `PROBLÈMES ${pb.length + err.length} : ${[...pb, ...err].join(' | ')}` : 'OK'); process.exit(pb.length || err.length ? 1 : 0);
})();
