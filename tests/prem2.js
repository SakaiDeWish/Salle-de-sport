/* Premium : étape du parcours de bienvenue, essai de 7 jours, formules (remise annuelle),
   offre de bienvenue au 1er abonnement puis prix normal. Verrou actif pour tester les vrais états. */
const { ouvrir } = require('./lib.js');
(async () => {
  const { b, p, err } = await ouvrir();
  const pb = []; const verif = (c, m) => { if (!c) pb.push(m); };
  /* Stockage vidé une seule fois, verrou posé avant chaque chargement (un simple setItem avant reload se perdait parfois). */
  await p.addInitScript(() => { if (!sessionStorage.getItem('t-vide')) { localStorage.clear(); sessionStorage.setItem('t-vide', '1'); } localStorage.setItem('gymcoach.verrou', '1'); });
  await p.reload(); await p.waitForTimeout(1300);
  verif(await p.evaluate(() => PREMIUM_VERROUILLE), 'verrou non actif');
  await p.evaluate(() => { if (document.getElementById('parcours').classList.contains('hidden')) ouvrirParcours(0); }); await p.waitForTimeout(700);
  const page = () => p.evaluate(() => document.querySelector('.of-page.actif')?.getAttribute('aria-label'));
  for (let k = 0; k < 20 && (await page()) !== 'Va plus loin avec Premium'; k++) { await p.evaluate(() => document.querySelector('.of-suite').click()); await p.waitForTimeout(650); }
  verif((await page()) === 'Va plus loin avec Premium', 'étape premium absente du parcours');
  const vue = () => p.evaluate(() => { const z = document.querySelector('.of-page.actif .po'); return z ? {
    bienvenue: !!z.querySelector('.po-bienvenue'), barre: z.querySelectorAll('.po-plan-prix s').length, essai: !!z.querySelector('[data-po="essai"]'),
    achat: z.querySelector('[data-po="achat"]')?.innerText || null, apres: z.querySelector('.po-apres')?.innerText || '', lignes: z.querySelectorAll('.po-comp tbody tr').length,
    suite: document.querySelector('.of-suite').textContent } : null; });
  const v1 = await vue(); console.log('étape premium', JSON.stringify(v1));
  verif(v1 && v1.bienvenue && v1.barre === 2 && v1.essai && v1.lignes >= 5, 'offre incomplète (bienvenue, prix barrés, essai, comparatif)');
  verif(/23,99 € la 1re année, puis 39,99 €\/an/.test(v1.apres), 'prix annuel de bienvenue absent : ' + v1.apres);
  verif(v1.suite === 'Continuer sans premium', 'bouton du bas');
  // formule mensuelle
  await p.evaluate(() => { const r = document.querySelector('.of-page.actif [data-po-plan][value="mensuel"]'); r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true })); }); await p.waitForTimeout(200);
  const v2 = await vue(); console.log('mensuel', v2.apres); verif(/2,99 € le 1er mois, puis 4,99 €\/mois/.test(v2.apres), 'prix mensuel de bienvenue');
  // essai
  await p.evaluate(() => document.querySelector('.of-page.actif [data-po="essai"]').click()); await p.waitForTimeout(300);
  const v3 = await vue(); console.log('après essai', JSON.stringify(v3), 'premium :', await p.evaluate(() => estPremium()));
  verif(await p.evaluate(() => estPremium() && premiumEtat().source === 'essai' && premiumEtat().plan === 'mensuel'), 'essai non activé');
  verif(await p.evaluate(() => Math.round((premiumEtat().jusqua - Date.now()) / 86400000)) === 7, 'essai différent de 7 jours');
  verif(v3.suite === 'Continuer' && /S'abonner/i.test(v3.achat || ''), 'après essai : bouton ou abonnement');
  // fin du parcours : l'essai reste actif
  for (let k = 0; k < 4 && !(await p.evaluate(() => document.getElementById('parcours').classList.contains('hidden'))); k++) { await p.evaluate(() => (document.querySelector('.of-second:not([hidden])') || document.querySelector('.of-suite')).click()); await p.waitForTimeout(800); }
  verif(await p.evaluate(() => document.getElementById('parcours').classList.contains('hidden') && estPremium()), 'parcours non terminé ou essai perdu');
  // essai échu -> plus premium ; l'essai ne se reprend pas ; on peut s'abonner au prix de bienvenue
  await p.evaluate(() => { const e = premiumEtat(); e.jusqua = Date.now() - 1000; localStorage.setItem('gymcoach.premium', JSON.stringify(e)); ouvrirPremium(); }); await p.waitForTimeout(300);
  const f = () => p.evaluate(() => ({ prem: estPremium(), essai: !!document.getElementById('prem-go'), achat: document.getElementById('prem-achat')?.innerText || null, barre: document.querySelectorAll('#modal-content .po-plan-prix s').length, bienvenue: !!document.querySelector('#modal-content .po-bienvenue') }));
  const f1 = await f(); console.log('essai échu', JSON.stringify(f1));
  verif(!f1.prem && !f1.essai && f1.achat && f1.bienvenue, 'essai échu : état');
  await p.evaluate(() => document.getElementById('prem-achat').click()); await p.waitForTimeout(300);
  const etat = await p.evaluate(() => premiumEtat()); console.log('abonné', JSON.stringify(etat));
  verif(await p.evaluate(() => estPremium()) && etat.prix === 2.99, 'abonnement au prix de bienvenue');
  // abonnement échu -> prix normal, sans offre de bienvenue
  await p.evaluate(() => { const e = premiumEtat(); e.jusqua = Date.now() - 1000; localStorage.setItem('gymcoach.premium', JSON.stringify(e)); ouvrirPremium(); }); await p.waitForTimeout(300);
  const f2 = await f(); console.log('réabonnement', JSON.stringify(f2));
  verif(!f2.bienvenue && f2.barre === 0 && /4,99 €\/MOIS/i.test(f2.achat || ''), 'réabonnement : l\'offre de bienvenue revient');
  // largeur : rien ne déborde
  verif(!(await p.evaluate(() => [...document.querySelectorAll('#modal-content .po *')].some(e => e.getBoundingClientRect().right > innerWidth + 1))), 'débordement de la fenêtre premium');
  // ---- options réservées au premium (compte gratuit à ce stade : abonnement échu) ----
  await p.evaluate(() => closeSheet()); await p.waitForTimeout(300);
  verif(!(await p.evaluate(() => estPremium())), 'devrait être gratuit ici');
  const feuille = () => p.evaluate(() => !document.getElementById('modal').classList.contains('hidden') ? document.querySelector('#modal-content .day-focus')?.innerText || '' : null);
  // voix
  await p.evaluate(() => openSettings()); await p.waitForTimeout(300);
  const voix = await p.evaluate(() => document.getElementById('set-voice').checked);
  await p.evaluate(() => { const c = document.getElementById('set-voice'); c.checked = true; c.dispatchEvent(new Event('change', { bubbles: true })); }); await p.waitForTimeout(300);
  const fv = await feuille(); console.log('voix gratuite : cochée', voix, '| page premium :', fv);
  verif(!voix && /voix/i.test(fv || ''), 'voix : pas réservée au premium');
  const parle = await p.evaluate(async () => { let n = 0; const o = AudioBufferSourceNode.prototype.start; AudioBufferSourceNode.prototype.start = () => { n++; }; annonce(3); await new Promise(ok => setTimeout(ok, 500)); AudioBufferSourceNode.prototype.start = o; return n; });
  verif(parle === 0, 'voix : le décompte parle sans premium');
  await p.evaluate(() => closeSheet()); await p.waitForTimeout(300);
  // accueil personnalisé
  await p.evaluate(() => { localStorage.setItem(STORAGE_KEYS.homeCards, JSON.stringify(HOME_CARDS_DEFAULT.map(c => ({ ...c, on: false })))); });
  verif(await p.evaluate(() => getHomeCards().some(c => c.on)), 'accueil : la personnalisation s\'applique sans premium');
  await p.evaluate(() => openSettings()); await p.waitForTimeout(300);
  verif(await p.evaluate(() => ![...document.querySelectorAll('.hc-list')].some(l => !l.closest('[inert]')) && !!document.querySelector('[data-premium-pour="accueil"]')), 'accueil : panneau de personnalisation ouvert');
  await p.evaluate(() => closeSheet()); await p.waitForTimeout(300);
  // mensurations
  await p.evaluate(() => { activateView('suivi'); }); await p.waitForTimeout(500);
  verif(await p.evaluate(() => { const c = [...document.querySelectorAll('#mens-form input')]; return c.length === 1 && c[0].name === 'poids' && !!document.querySelector('[data-premium-pour="mensurations"]'); }), 'mensurations : pas verrouillées');   // le poids reste gratuit, pas les tours
  // photos : aperçu verrouillé (rien d'actif, aucune photo ajoutable), la fenêtre Premium le remontre, les photos déjà rangées restent
  await p.evaluate(() => document.querySelector('.seg[data-panel="photos"]').click()); await p.waitForTimeout(500);
  const phz = () => p.evaluate(() => { const z = document.getElementById('panel-photos'); return { champ: !!z.querySelector('#ph-file, #ph-ajout, #ph-cut, .ph-suppr'), bouton: !!z.querySelector('[data-premium-pour="photos"]'),
    inertes: [...z.querySelectorAll('.prem-ap-vu, .prem-ap-cache')].every(e => e.inert && e.getAttribute('aria-hidden') === 'true'), exemple: /Exemple/.test(z.textContent), note: /reste sur cet appareil/.test(z.textContent) }; });
  const ph0 = await phz(); console.log('photos gratuites', JSON.stringify(ph0));
  verif(!ph0.champ && ph0.bouton && ph0.inertes && ph0.exemple && !ph0.note, 'photos : pas verrouillées');
  await p.evaluate(() => document.querySelector('#panel-photos [data-premium-pour="photos"]').click()); await p.waitForTimeout(300);
  verif(await p.evaluate(() => !!document.querySelector('#modal-content .ph-ex') && /photos de progression/i.test(document.querySelector('#modal-content .day-focus')?.innerText || '')), 'photos : la fenêtre Premium ne remontre pas l\'aperçu');
  await p.evaluate(() => closeSheet()); await p.waitForTimeout(300);
  await p.evaluate(async () => { await photoAjout({ date: Date.now(), blob: new Blob(['x'], { type: 'image/jpeg' }) }); await renderPhotos(); });
  const ph1 = await phz(); verif(ph1.note && !ph1.champ, 'photos : une photo déjà rangée disparaît ou rouvre l\'interface');
  verif(await p.evaluate(async () => (await photosTout()).length) === 1, 'photos : la photo rangée a été effacée');
  // à l'abonnement, l'onglet ouvert se rouvre tout seul avec la vraie interface ; la photo rangée est toujours là
  await p.evaluate(() => premiumSet({ actif: true, plan: 'mensuel', jusqua: Date.now() + 864e5 })); await p.waitForTimeout(600);
  verif(await p.evaluate(() => estPremium() && !!document.getElementById('ph-ajout') && document.querySelectorAll('#panel-photos .ph-grille li').length === 1 && !document.querySelector('#panel-photos [data-premium-pour="photos"]')), 'photos : l\'onglet ne s\'ouvre pas à l\'abonnement');
  await p.evaluate(() => { premiumSet(null); }); await p.waitForTimeout(300);
  verif(await p.evaluate(() => !estPremium()), 'photos : retour au gratuit');
  // plein écran : le bouton porte le diamant, l'ouverture mène à la page premium avec son aperçu
  await p.evaluate(() => { const d = loadJSON(STORAGE_KEYS.program).days[0]; startSession('S — ' + d.titre, exercicesDuJour(d)); activateView('seance'); live.exercises[0].exId = 'curl-incline'; live.exercises[1].exId = 'squat-barre'; expandedIndex = 0; renderLiveExercises(); });
  await p.waitForTimeout(400);
  verif(await p.evaluate(() => !!document.querySelector('.ex-plein .ex-plein-gem')), 'plein écran : pas de diamant sur le bouton');
  await p.evaluate(() => document.querySelector('.ex-plein').click()); await p.waitForTimeout(400);
  const fpe = await feuille(); console.log('plein écran gratuit -> ', fpe);
  verif(/plein écran/i.test(fpe || '') && !!(await p.evaluate(() => document.querySelector('#modal-content .prem-ap-pe'))), 'plein écran : page premium ou aperçu absent');
  verif(await p.evaluate(() => !pe.open && document.getElementById('plein-ecran').classList.contains('hidden')), 'plein écran : ouvert sans premium');
  await p.evaluate(() => { closeSheet(); clearLive(); activateView('accueil'); }); await p.waitForTimeout(300);
  // vue 3D : 10 exercices gratuits, les autres montrent un exemple ; le dernier choix « 3D » ne force pas l'écran premium
  const vue3 = () => p.evaluate(() => { const b = document.querySelector('[data-v3-vue="3d"]'), s = document.querySelector('.v3-scene'), i = s.querySelector('.v3-exemple img');
    return { gem: !!b.querySelector('svg'), label: b.getAttribute('aria-label'), schema: !document.querySelector('.v3-schema').classList.contains('hidden'), toile: !!s.querySelector('.v3-toile'), flou: s.querySelector('.v3-flou .v3-toile') ? getComputedStyle(s.querySelector('.v3-flou .v3-toile')).filter : '', inerte: !!s.querySelector('.v3-flou')?.closest('[inert]'), exemple: !!i && i.complete && i.naturalWidth > 0, bouton: !!s.querySelector('[data-premium-pour="vue3d"]'), deborde: [...s.querySelectorAll('*')].some(e => e.getBoundingClientRect().right > innerWidth + 1) }; });
  verif(await p.evaluate(() => VUE3D_GRATUITS.length === 10 && VUE3D_GRATUITS.every(id => VUE3D_EXERCICES.includes(id) && vue3dOuverte(id)) && VUE3D_EXERCICES.filter(id => !vue3dOuverte(id)).length === VUE3D_EXERCICES.length - 10), 'vue 3D : liste des exercices gratuits');
  await p.evaluate(() => { localStorage.setItem('gymcoach.vueExercice', '3d'); openExercise('squat-barre'); }); await p.waitForTimeout(400);
  const v3g = await vue3(); verif(!v3g.gem && !v3g.label && v3g.toile && !v3g.bouton, 'vue 3D : un exercice gratuit est verrouillé ' + JSON.stringify(v3g));
  await p.evaluate(() => openExercise('hip-thrust')); await p.waitForTimeout(400);
  const v3a = await vue3(); verif(v3a.gem && /premium/.test(v3a.label) && v3a.schema && !v3a.toile, 'vue 3D : exercice réservé mal ouvert ' + JSON.stringify(v3a));
  const charge = () => p.waitForFunction(() => vue3dActive && vue3dActive.etat().triangles > 0, null, { timeout: 45000 }), demandes = []; p.on('request', q => { if (/3d\/ex\//.test(q.url())) demandes.push(q.url().split('/').pop()); });
  await p.evaluate(() => document.querySelector('[data-v3-vue="3d"]').click()); await charge();
  const v3b = await vue3(); console.log('3D réservée', JSON.stringify(v3b)); verif(!v3b.schema && /blur/.test(v3b.flou) && v3b.inerte && !v3b.exemple && demandes[0] === 'hip-thrust.glb' && v3b.bouton && !v3b.deborde, 'vue 3D : exemple absent ' + JSON.stringify(v3b));
  if (process.env.CAPTURES) await p.screenshot({ path: process.env.CAPTURES + '/3d-reserve.png' });
  await p.evaluate(() => document.querySelector('.v3-scene [data-premium-pour="vue3d"]').click()); await p.waitForTimeout(400);
  verif(/3D/.test((await feuille()) || '') && await p.evaluate(() => !!document.querySelector('#modal-content .prem-ap .v3-flou canvas') && !!vue3dActive && !document.querySelector('#modal-content .v3-exemple')), 'vue 3D : page premium sans le mannequin de l\'exercice');
  await p.evaluate(() => closeSheet()); await p.waitForTimeout(400); verif(await p.evaluate(() => vue3dActive === null), 'vue 3D : aperçu non libéré');
  // chaque exercice réservé montre le sien ; sans réseau, l'image d'exemple
  await p.evaluate(() => { openExercise('curl-incline'); document.querySelector('[data-v3-vue="3d"]').click(); }); await charge(); verif(demandes.at(-1) === 'curl-incline.glb', 'vue 3D : même modèle pour tous ' + demandes);
  if (process.env.CAPTURES) await p.screenshot({ path: process.env.CAPTURES + '/3d-reserve2.png' });
  await p.route('**/3d/ex/**', q => q.abort()); await p.evaluate(() => { openExercise('leg-curl'); document.querySelector('[data-v3-vue="3d"]').click(); }); await p.waitForSelector('.v3-flou .v3-exemple img', { timeout: 20000 }).catch(() => pb.push('vue 3D : rien hors ligne')); await p.unroute('**/3d/ex/**');
  if (process.env.CAPTURES) await p.screenshot({ path: process.env.CAPTURES + '/3d-premium.png' });
  verif(await p.evaluate(() => { premiumSet({ actif: true, plan: 'mensuel', jusqua: Date.now() + 864e5 }); openExercise('hip-thrust'); const ok = !document.querySelector('[data-v3-vue="3d"] svg') && !!document.querySelector('.v3-toile'); premiumSet(null); return ok; }), 'vue 3D : toujours verrouillée avec le premium');
  await p.evaluate(() => { localStorage.removeItem('gymcoach.vueExercice'); closeSheet(); }); await p.waitForTimeout(300);
  // vacances : proposition -> page premium, rien d'activé ; menu + et Réglages aussi
  await p.evaluate(() => { const h = []; for (let i = 0; i < 6; i++) h.push({ id: 'v' + i, nom: 'S', date: Date.now() - (9 + i * 2) * 86400000, dureeMs: 3e6, nbSeries: 10, volume: 3000, exercises: [] });
    localStorage.setItem(STORAGE_KEYS.history, JSON.stringify(h)); localStorage.removeItem('gymcoach.vacancesRefus'); activateView('accueil'); renderHome(); });
  await p.waitForTimeout(300);
  await p.evaluate(() => document.getElementById('vac-oui').click()); await p.waitForTimeout(300);
  const fva = await feuille(); console.log('vacances gratuites -> ', fva);
  verif(/vacances/i.test(fva || '') && !(await p.evaluate(() => !!vacancesEnCours())), 'vacances : activées sans premium');
  await p.evaluate(() => closeSheet()); await p.waitForTimeout(300);
  await p.evaluate(() => { document.getElementById('opale-plus').click(); }); await p.waitForTimeout(200);
  await p.evaluate(() => document.querySelector('[data-go-opale="vacances"]').click()); await p.waitForTimeout(300);
  verif(/vacances/i.test((await feuille()) || '') && !(await p.evaluate(() => !!vacancesEnCours())), 'vacances (menu +) : activées sans premium');
  await p.evaluate(() => closeSheet()); await p.waitForTimeout(300);
  await p.evaluate(() => openSettings()); await p.waitForTimeout(300);
  await p.evaluate(() => document.getElementById('set-vacances').click()); await p.waitForTimeout(300);
  verif(/vacances/i.test((await feuille()) || '') && !(await p.evaluate(() => !!vacancesEnCours())), 'vacances (Réglages) : activées sans premium');
  console.log('PROBLÈMES', pb.length, pb.join(' | '));
  console.log('ERR', JSON.stringify(err));
  await b.close();
})();
