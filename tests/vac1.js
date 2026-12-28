/* Mode vacances : série conservée, proposition après 2 séances manquées (objectif 3/sem.), refus, retour,
   et série intacte au passage à l'heure d'hiver (fuseau de Paris). */
const { chromium, EXE, servir } = require('./lib.js');
(async () => {
  const b = await chromium.launch({ executablePath: EXE, args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Europe/Paris' });
  const p = await ctx.newPage();
  const err = []; p.on('pageerror', e => err.push(String(e)));
  await p.addInitScript(() => { try { sessionStorage.setItem('gymcoach.intro', '1'); } catch (e) {} });
  await p.goto(await servir()); await p.waitForTimeout(700);
  if (await p.locator('#ob-skip').count()) { await p.evaluate(s => document.querySelector(s).click(), '#ob-skip'); await p.waitForTimeout(250); }
  const pb = [];
  const verif = (cond, msg) => { if (!cond) pb.push(msg); };
  /* Historique : 3 séances par semaine pendant `n` semaines, la dernière il y a `decal` semaines. */
  const remplir = (n, decal, jourDerniere) => p.evaluate(([n, decal, jourDerniere]) => {
    localStorage.removeItem('gymcoach.vacances'); localStorage.removeItem('gymcoach.vacancesRefus');
    saveJSON(STORAGE_KEYS.weeklyGoal, 3);
    const h = []; let k = weekKey(Date.now());
    for (let i = 0; i < decal; i++) k = semainePrecedente(k);
    for (let w = 0; w < n; w++) {
      for (const j of [0, 2, 4]) { const d = new Date(k); d.setDate(d.getDate() + j); d.setHours(18); if (d.getTime() < Date.now()) h.push({ id: 'w' + w + j, nom: 'S', date: d.getTime(), dureeMs: 3e6, nbSeries: 10, volume: 3000, exercises: [] }); }
      k = semainePrecedente(k);
    }
    if (jourDerniere != null) { h.sort((a, b) => b.date - a.date); const der = Date.now() - jourDerniere * 86400000; h.forEach((r, i) => { if (r.date > der) r.date = der - i * 60000; }); h[0].date = der; }   // un lundi, celle du mercredi serait plus récente que « il y a 5 jours »
    localStorage.setItem(STORAGE_KEYS.history, JSON.stringify(h)); activateView('accueil'); renderHome();
  }, [n, decal, jourDerniere]);
  const etat = () => p.evaluate(() => { const g = goalStatus(); return { streak: g.streak, longest: g.longest, vac: g.vacances, propose: !!document.getElementById('vac-oui'), actif: !!document.getElementById('vac-fin'), pauses: (serieCardHtml(g).match(/serie-cell pause/g) || []).length }; });

  // 1) 12 semaines d'affilée jusqu'à cette semaine : le passage à l'heure d'hiver (25 oct.) ne casse pas la série
  await remplir(14, 0); const e0 = await etat(); console.log('14 semaines continues', JSON.stringify(e0));
  verif(e0.streak >= 13, 'série cassée par le changement d\'heure (' + e0.streak + ')');
  verif(!e0.propose, 'proposition alors qu\'on s\'entraîne');

  // 2) objectif 3/sem. : dernière séance il y a 4 jours -> rien ; 5 jours -> proposition
  await remplir(4, 1, 4); const e1 = await etat(); console.log('4 jours sans séance', JSON.stringify(e1)); verif(!e1.propose, 'proposé trop tôt (4 jours)');
  await remplir(4, 1, 5); const e2 = await etat(); console.log('5 jours sans séance', JSON.stringify(e2)); verif(e2.propose, 'pas de proposition après 2 séances manquées');
  console.log('texte :', await p.evaluate(() => document.querySelector('.vac-propose')?.innerText.replace(/\s+/g, ' ')));

  // 3) trois semaines sans séance : série perdue... puis rendue par le mode vacances (rétroactif)
  await remplir(4, 3); const e3 = await etat(); console.log('3 semaines d\'absence', JSON.stringify(e3));
  verif(e3.streak === 0 && e3.propose, 'absence longue : série attendue à 0 avec proposition');
  const t3 = await p.evaluate(() => document.querySelector('.vac-propose').innerText);
  verif(/série de 4 semaines/.test(t3), 'la proposition n\'annonce pas la série récupérée : ' + t3.replace(/\s+/g, ' '));
  await p.evaluate(s => document.querySelector(s).click(), '#vac-oui'); await p.waitForTimeout(300);
  const e4 = await etat(); console.log('vacances acceptées', JSON.stringify(e4));
  verif(e4.streak === 4 && e4.vac && e4.actif && !e4.propose, 'série non conservée par le mode vacances');
  verif(e4.pauses >= 3, 'semaines en pause non marquées dans le bandeau');
  await p.screenshot({ path: 'vac1-actif.png' });

  // 4) une séance démarre : fin des vacances, série toujours là
  await p.evaluate(() => { startSession('Retour', []); });
  const e5 = await etat(); console.log('retour en séance', JSON.stringify(e5));
  verif(!e5.vac && e5.streak === 4, 'retour : vacances non terminées ou série perdue');
  await p.evaluate(() => { live = null; try { localStorage.removeItem(STORAGE_KEYS.live); } catch (e) {} });

  // 5) refus : plus de relance pour la même absence
  await remplir(4, 2); verif((await etat()).propose, 'pas de proposition (refus)');
  await p.evaluate(s => document.querySelector(s).click(), '#vac-non'); await p.waitForTimeout(300);
  const e6 = await etat(); console.log('après refus', JSON.stringify(e6)); verif(!e6.propose && !e6.vac, 'proposition revenue après refus');
  await p.evaluate(() => renderHome()); verif(!(await etat()).propose, 'proposition revenue au rendu suivant');

  // 6) réglages : marche / arrêt manuels ; une période de quelques minutes est oubliée
  await p.evaluate(() => openSettings('entrainement')); await p.waitForTimeout(300);
  // dernière séance il y a plus de 2 semaines : on demande d'où partir
  await p.evaluate(s => document.querySelector(s).click(), '#set-vacances'); await p.waitForTimeout(300);
  const choix = await p.evaluate(() => { const c = document.getElementById('set-vac-choix'); return c && !c.classList.contains('hidden') ? c.innerText.replace(/\s+/g, ' ') : null; });
  console.log('choix du départ :', choix); verif(choix && !(await etat()).vac, 'réglages : pas de choix du départ');
  await p.evaluate(() => document.querySelector('[data-vac-debut="maintenant"]').click()); await p.waitForTimeout(300);
  const e7 = await etat(); verif(e7.vac && e7.streak === 0, 'réglages : activation « aujourd\'hui »');
  await p.evaluate(s => document.querySelector(s).click(), '#set-vacances'); await p.waitForTimeout(300);
  verif(!(await etat()).vac && (await p.evaluate(() => vacancesPeriodes().length)) === 0, 'réglages : arrêt ou période parasite');
  await p.evaluate(s => document.querySelector(s).click(), '#set-vacances'); await p.waitForTimeout(200);
  await p.evaluate(() => document.querySelector('[data-vac-debut]:not([data-vac-debut="maintenant"])').click()); await p.waitForTimeout(300);
  const e8 = await etat(); console.log('réglages « depuis la dernière séance »', JSON.stringify(e8));
  verif(e8.vac && e8.streak === 4, 'réglages : « depuis » ne récupère pas la série');
  await p.evaluate(() => vacancesTerminer());
  // dernière séance aujourd'hui : activation directe, sans question
  await remplir(4, 1, 0); await p.evaluate(() => openSettings('entrainement')); await p.waitForTimeout(300);
  await p.evaluate(s => document.querySelector(s).click(), '#set-vacances'); await p.waitForTimeout(300);
  verif((await etat()).vac, 'réglages : activation directe');
  await p.evaluate(() => closeSheet());

  // 7) calendrier : semaines en pause marquées, et stockage abîmé sans effet
  await remplir(4, 3); await p.evaluate(s => document.querySelector(s).click(), '#vac-oui'); await p.waitForTimeout(200);
  await p.evaluate(() => { activateView('suivi'); document.querySelector('.seg[data-panel="calendrier"]')?.click(); }); await p.waitForTimeout(400);
  console.log('calendrier, semaines en pause :', await p.evaluate(() => document.querySelectorAll('.cal-week-status.goal-pause').length));
  for (const v of ['{{', 'null', '[{"debut":"x"}]', '[{"debut":5,"fin":2}]']) {
    await p.evaluate(v => { localStorage.setItem('gymcoach.vacances', v); renderHome(); goalStatus(); }, v);
  }
  // 8) menu « + » : libellé selon l'état, choix du départ, arrêt
  await p.evaluate(() => { localStorage.removeItem('gymcoach.vacances'); activateView('accueil'); });
  await remplir(4, 2);
  const menu = () => p.evaluate(() => [...document.querySelectorAll('#opale-menu button')].map(b => b.innerText.trim()));
  await p.evaluate(() => document.getElementById('opale-plus').click()); await p.waitForTimeout(200);
  const m1 = await menu(); console.log('menu +', JSON.stringify(m1)); verif(m1.includes('Mode vacances'), 'menu + : entrée absente');
  await p.evaluate(() => document.querySelector('[data-go-opale="vacances"]').click()); await p.waitForTimeout(200);
  const m2 = await menu(); console.log('menu + choix', JSON.stringify(m2));
  verif(m2.some(t => /^Depuis le/.test(t)) && !(await p.evaluate(() => document.getElementById('opale-menu').classList.contains('hidden'))), 'menu + : pas de choix du départ');
  await p.evaluate(() => document.querySelector('[data-vac-menu]:not([data-vac-menu="maintenant"]):not([data-vac-menu="retour"])').click()); await p.waitForTimeout(300);
  const e9 = await etat(); verif(e9.vac && e9.streak === 4 && e9.actif, 'menu + : activation « depuis »');
  verif(await p.evaluate(() => document.getElementById('opale-menu').classList.contains('hidden')), 'menu + : reste ouvert après le choix');
  await p.evaluate(() => document.getElementById('opale-plus').click()); await p.waitForTimeout(200);
  verif((await menu()).includes('Terminer les vacances'), 'menu + : libellé « Terminer » absent');
  await p.evaluate(() => document.querySelector('[data-go-opale="vacances"]').click()); await p.waitForTimeout(300);
  verif(!(await etat()).vac, 'menu + : arrêt');
  console.log('PROBLÈMES', pb.length, pb.join(' | '));
  console.log('ERR', JSON.stringify(err));
  await b.close();
})();
