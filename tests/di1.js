/* La séance en direct sur l'iPhone (js/direct.js), avec un faux plugin : chaque moment envoie l'état juste, une seule fois ;
   les gestes de l'écran verrouillé s'appliquent à leur heure ; un raccourci ne remplace jamais une séance ; rien dans le navigateur. */
const { ouvrir } = require('./lib.js');
(async () => {
  const { b, p, err } = await ouvrir(), pb = [], verif = (c, m) => { if (!c) pb.push(m); }, att = n => p.waitForTimeout(n);
  const prog = () => p.evaluate(() => { localStorage.setItem('gymcoach.completer', '{"vu":true,"non":true}'); registerGeneratedProgram(generateProgram({ prenom: 'T', objectif: 'masse', niveau: 'debutant', jours: 3, materiel: 'salle', priorite: null, split: 'fullbody' })); });
  const lance = () => p.evaluate(() => { const d = loadJSON(STORAGE_KEYS.program).days[0]; startSession(titreSeance(d.numero, d.titre), exercicesDuJour(d)); activateView('seance'); });

  /* Le navigateur : aucun appel, aucune erreur, la séance marche comme avant. */
  await prog(); await lance(); await att(300); await p.evaluate(() => { endWarmup(); lancerRepos(0, live.exercises[0], -1, 60, Date.now(), 'x'); pauseSession(); resumeSession(); ajouteRepos(15); document.getElementById('rest-resume').click(); });
  verif(await p.evaluate(() => rest === null && !!live), 'navigateur : le bouton « Passer »'); await p.evaluate(() => { clearLive(); showSetup(); });

  /* L'app : le faux iPhone note ce qu'il reçoit, dans la mémoire de la page qui survit au rechargement. */
  await p.context().addInitScript(() => {
    const lis = k => JSON.parse(sessionStorage.getItem(k) || '[]'), ajoute = (k, v) => sessionStorage.setItem(k, JSON.stringify([...lis(k), v]));
    window.Capacitor = { isNativePlatform: () => true, Plugins: { SeanceDirecte: { montrer: async e => ajoute('recu', e), arreter: async () => ajoute('recu', null), actions: async () => { const actions = lis('mots'); sessionStorage.removeItem('mots'); return { actions }; }, addListener: (n, f) => { window.__reveil = f; } },
      LocalNotifications: { checkPermissions: async () => ({ display: 'granted' }), cancel: async () => ajoute('notif', 'annule'), schedule: async o => ajoute('notif', Math.round((new Date(o.notifications[0].schedule.at) - Date.now()) / 1000)) } } };
    window.recu = () => { const l = lis('recu'); sessionStorage.removeItem('recu'); return l; }; window.notif = () => { const l = lis('notif'); sessionStorage.removeItem('notif'); return l; };
    window.mot = (type, il_y_a = 0) => ajoute('mots', { type, quand: Date.now() - il_y_a });
  });
  const recu = async () => { await att(260); return p.evaluate(() => recu()); };
  await p.evaluate(() => { localStorage.setItem('gymcoach.restNotif', '1'); }); await p.reload(); await att(1200);
  let r = await recu(); verif(r.length === 1 && r[0] === null, 'sans séance, un vieil affichage doit partir ' + JSON.stringify(r));
  await lance(); r = await recu(); verif(r.length === 1 && r[0].exercice === 'Échauffement' && /^Ensuite, /.test(r[0].detail) && r[0].seance && !r[0].reposFin && r[0].couleur === '#a8f0dc', 'échauffement ' + JSON.stringify(r));
  await p.evaluate(() => { document.querySelector('.nait')?.remove(); endWarmup(); }); r = await recu(); verif(r.length === 1 && /^Série 1 sur \d/.test(r[0].detail) && r[0].exercice === await p.evaluate(() => live.exercises[0].nom), 'première série ' + JSON.stringify(r));
  const debut = r[0].debut;
  /* Une série faite, puis le repos : un seul envoi, avec le repos et la série suivante. */
  await p.evaluate(() => { live.exercises[0].sets.push({ poids: 40, reps: 10, doneAt: Date.now() }); lancerRepos(0, live.exercises[0], 0, 90, Date.now(), 'x'); });
  r = await recu(); verif(r.length === 1 && /^Série 2 sur/.test(r[0].detail) && Math.abs(r[0].reposFin - r[0].reposDebut - 90000) < 5 && r[0].debut === debut, 'repos ' + JSON.stringify(r)); await att(600); r = await recu(); verif(!r.length, 'envois pour rien ' + r.length);
  /* Pause : l'affichage se fige, la notification est annulée ; à la reprise, tout est décalé d'autant. */
  await p.evaluate(() => { notif(); pauseSession(); }); r = await recu(); let n = await p.evaluate(() => notif()); verif(r.length === 1 && r[0].enPause && !r[0].reposFin && r[0].ecoule > 0 && n.join() === 'annule', 'pause ' + JSON.stringify([r, n]));
  await p.evaluate(() => ajouteRepos(15)); await att(300); n = await p.evaluate(() => notif()); verif(!n.length, 'pause : une notification repart ' + n); await att(900); await p.evaluate(() => { recu(); resumeSession(); }); r = await recu(); n = await p.evaluate(() => notif());
  verif(r.length === 1 && !r[0].enPause && r[0].debut - debut > 1000 && Math.abs(r[0].reposFin - r[0].reposDebut - 105000) < 5 && n.at(-1) > 95 && n.at(-1) <= 105, 'reprise ' + JSON.stringify([r, n]));
  /* « +15 s » puis « Passer » sur l'écran verrouillé, la page dormait. */
  await p.evaluate(() => { mot('plus15'); return __reveil(); }); r = await recu(); verif(r.length === 1 && Math.abs(r[0].reposFin - r[0].reposDebut - 120000) < 1100, '+15 ' + JSON.stringify(r));
  await p.evaluate(() => { rest.startAt -= 60000; mot('passer', 20000); return __reveil(); }); r = await recu(); const pris = await p.evaluate(() => [rest, live.exercises[0].sets[0].restAfter]); verif(r.length === 1 && !r[0].reposFin && pris[0] === null && pris[1] >= 40 && pris[1] <= 46, '« Passer » à son heure ' + JSON.stringify([r, pris]));
  await p.evaluate(() => { mot('passer'); mot('plus15'); return __reveil(); }); r = await recu(); verif(!r.length && await p.evaluate(() => live.exercises[0].sets[0].restAfter) === pris[1], 'sans repos, ces gestes ne font rien');
  /* Raccourci pendant une séance : on y revient, elle ne repart pas de zéro. Même chose après un redémarrage. */
  await p.evaluate(() => { activateView('accueil'); mot('seance'); return __reveil(); }); verif(await p.evaluate(() => document.getElementById('view-seance').classList.contains('active') && live.exercises[0].sets.length === 1), 'raccourci : séance remplacée');
  await p.evaluate(() => { recu(); mot('suivi'); }); await p.reload(); await att(1400); r = await recu(); verif(r.length === 1 && r[0] && r[0].exercice, 'rechargée ' + JSON.stringify(r)); verif(await p.evaluate(() => document.getElementById('view-suivi').classList.contains('active')), 'raccourci « Mon suivi »');
  /* Fin de séance : l'affichage part. Puis le raccourci en lance une. */
  await p.evaluate(() => { clearLive(); showSetup(); }); r = await recu(); verif(r.length === 1 && r[0] === null, 'fin ' + JSON.stringify(r));
  await p.evaluate(() => { openSettings(); mot('seance'); return __reveil(); }); await att(700); verif(await p.evaluate(() => !!live && document.getElementById('view-seance').classList.contains('active') && document.getElementById('panel').classList.contains('hidden')), 'raccourci : séance pas lancée');
  await p.evaluate(() => { clearLive(); showSetup(); activateView('accueil'); localStorage.removeItem('gymcoach.onboarded'); mot('seance'); return __reveil(); }); verif(await p.evaluate(() => !live), 'raccourci avant la présentation');
  console.log('PROBLÈMES', pb.length, pb.join(' | ')); console.log('ERR', JSON.stringify(err)); await b.close(); process.exit(pb.length || err.length ? 1 : 0);
})();
