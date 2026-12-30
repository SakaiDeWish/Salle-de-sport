/* Premier lancement et compte : la porte, « J'ai déjà un compte » par Google (compte rempli, compte vide, refus), la proposition de compte à la fin,
   « Rester anonyme », questions passées, départ chez Google sans rien perdre, éditeur ouvert au retour, sans réseau, sans serveur. */
const { servir, chromium, EXE } = require('./lib.js');
const API = 'https://carat-test.supabase.co', CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
(async () => {
  const url = await servir(), b = await chromium.launch({ executablePath: EXE, args: ['--no-sandbox'] }), pb = [], err = [], verif = (c, m) => { if (!c) pb.push(m); }, I = process.env.IMAGES;
  const tel = async ({ mail = false, pret = true, enLigne = {}, refus = false, lent = 0 } = {}) => {
    const cx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' }), D = Object.fromEntries(Object.entries(enLigne).map(([k, v], i) => ['gymcoach.' + k, { valeur: v, maj: new Date(1.79e12 + i).toISOString() }])); let n = 9;
    await cx.addInitScript(c => { try { if (c) localStorage.setItem('gymcoach.coque', '1'); sessionStorage.setItem('gymcoach.intro', '1'); } catch (e) {} }, !!process.env.COQUE);
    await cx.route('**/js/compte.js', async r => { const x = await r.fetch(); await r.fulfill({ response: x, body: (await x.text()).replace(/COMPTE_URL = "[^"]*"/, `COMPTE_URL = "${pret ? API : ''}"`).replace(/COMPTE_MAIL = \w+/, 'COMPTE_MAIL = ' + mail) }); });
    await cx.route(API + '/**', async r => {
      const q = r.request(), u = new URL(q.url()), m = q.method(), dit = v => r.fulfill({ status: 200, headers: CORS, contentType: 'application/json', body: JSON.stringify(v) });
      if (u.pathname === '/auth/v1/authorize') return r.fulfill({ status: 302, headers: { location: u.searchParams.get('redirect_to') + (refus ? '?error=access_denied' : '?code=bon') } }); if (m === 'OPTIONS') return r.fulfill({ status: 204, headers: CORS });
      if (u.pathname === '/auth/v1/otp') return /panne/.test(q.postData()) ? r.fulfill({ status: 500, headers: CORS, contentType: 'application/json', body: '{"code":500,"error_code":"unexpected_failure"}' }) : dit({});
      if (/^\/auth\/v1\/(token|verify)$/.test(u.pathname)) { if (lent) await new Promise(ok => setTimeout(ok, lent)); return dit({ access_token: 'a', refresh_token: 'r', expires_in: 3600, user: { id: 'u1', email: 'g@exemple.fr' } }); }
      if (m === 'GET') { const f = u.searchParams.get('cle'), l = f && JSON.parse('[' + f.slice(4, -1) + ']'); return dit(Object.entries(D).filter(([k]) => !l || l.includes(k)).map(([cle, x]) => ({ cle, ...x }))); }
      const k = u.searchParams.get('cle')?.slice(3), pose = (cle, valeur) => { D[cle] = { valeur, maj: new Date(1.79e12 + ++n).toISOString() }; return { cle, maj: D[cle].maj }; };
      return dit(m === 'POST' ? q.postDataJSON().filter(x => !D[x.cle]).map(x => pose(x.cle, x.valeur)) : [pose(k, q.postDataJSON().valeur)]);
    });
    const p = await cx.newPage(); p.on('pageerror', e => err.push(String(e))); await p.goto(url); await p.waitForTimeout(1000); return Object.assign(p, { D });
  };
  const titre = p => p.evaluate(() => document.querySelector('#parcours:not(.hidden) .of-page.actif .of-titre')?.innerText || ''), suite = async (p, n = 1) => { for (let k = 0; k < n; k++) { await p.evaluate(() => document.querySelector('.of-suite').click()); await p.waitForTimeout(80); } }, bas = p => p.evaluate(() => [...document.querySelectorAll('.of-bas .btn')].filter(x => !x.hidden).map(x => x.innerText.trim()).join('|'));
  const att = async (p, f, m) => { for (let k = 0; k < 75; k++) { if (await p.evaluate(f).catch(() => false)) return; await p.waitForTimeout(200); } pb.push(m); };      // la page peut se recharger pendant l'attente
  const jusqua = async (p, re) => { for (let k = 0; k < 20 && !re.test(await titre(p)); k++) await suite(p); await p.waitForTimeout(900); };
  const google = async p => { await p.click('.of-second'); await p.waitForTimeout(600); await p.click('#cp-fenetre [data-compte="google"]'); }, photo = (p, n) => I && p.screenshot({ path: `${I}/cp2-${n}.png` });

  // compte rempli : ses séances, sans présentation ni question
  const s1 = async () => { let p;
    p = await tel({ lent: 3000, enLigne: { history: '[{"id":"s1","nom":"S","date":1790000000000,"dureeMs":3000000,"statut":"Terminée","exercises":[]}]', weeklyGoal: '5' } });
    await p.waitForTimeout(900); verif(/Bienvenue/.test(await titre(p)) && await bas(p) === 'Je découvre Cisele|J\'ai déjà un compte', 'porte : ' + await titre(p) + ' ' + await bas(p)); verif(await p.evaluate(() => ['.of-retour', '.of-passer'].every(s => getComputedStyle(document.querySelector(s)).visibility === 'hidden')), 'porte : boutons du haut'); await photo(p, 'porte');
    await google(p); await att(p, () => /cherche/.test(document.getElementById('of-porte-etat')?.textContent) && document.querySelector('.of-suite').disabled, 'pas d\'attente au retour'); await photo(p, 'attente');
    await att(p, () => document.getElementById('parcours').classList.contains('hidden') && getHistory().length === 1 && loadJSON(STORAGE_KEYS.weeklyGoal, 0) === 5, 'compte rempli : présentation encore là, ou données absentes'); await p.context().close();
  };
  // choix du thème : après la présentation, appliqué tout de suite, gardé
  const s2 = async () => { let p;
    p = await tel(); await suite(p); await p.waitForTimeout(500); await p.click('.of-passer'); await p.waitForTimeout(1300); verif(/style/.test(await titre(p)) && await p.locator('.oth').count() === 5, 'thèmes : ' + await titre(p)); await photo(p, 'style'); await p.click('.oth:has([value="epure"])'); await p.waitForTimeout(400); verif(await p.evaluate(() => currentTheme() === 'epure' && document.documentElement.classList.contains('theme-epure')), 'thème pas appliqué'); await photo(p, 'style-clair');
    await p.evaluate(() => { window.estPremium = () => false; }); await p.click('.oth:has([value="mono"])'); await p.waitForTimeout(300); verif(await p.evaluate(() => currentTheme() === 'epure' && document.querySelector('.oth [value="epure"]').checked), 'thème premium donné'); await p.context().close();
  };
  // compte vide : on fait connaissance, sans reproposer de compte à la fin
  const s3 = async () => { let p;
    p = await tel(); await google(p); await p.waitForFunction(() => /pierre brute/.test(document.querySelector('#parcours:not(.hidden) .of-page.actif')?.innerText || ''), null, { timeout: 15000 }).catch(() => {}); await p.waitForTimeout(800); verif(/pierre brute/.test(await titre(p)), 'compte vide : ' + await titre(p)); await jusqua(p, /prêt/); verif(await bas(p) === 'Entrer dans Cisele', 'compte vide, fin : ' + await bas(p)); await suite(p); await p.waitForTimeout(900); await p.evaluate(() => compteSync()); verif(!!p.D['gymcoach.program'] && !!p.D['gymcoach.onboarded'], 'compte vide : programme pas envoyé'); await p.context().close();
  };
  // refus chez Google : la porte se rouvre
  const s4 = async () => { let p;
    p = await tel({ refus: true }); await google(p); await p.waitForTimeout(1500); verif(/Bienvenue/.test(await titre(p)) && await p.evaluate(() => !document.querySelector('.of-suite').disabled && !compteSession()), 'refus : porte bloquée');
    // puis anonyme : tout le parcours, la proposition, « Rester anonyme »
    await suite(p); await p.waitForTimeout(700); verif(/pierre brute/.test(await titre(p)), 'après la porte : ' + await titre(p)); await jusqua(p, /prêt/); const prog = await p.evaluate(() => document.getElementById('of-recap').innerText); verif(await bas(p) === 'Continuer', 'avant la proposition : ' + await bas(p));
    await suite(p); await p.waitForTimeout(1000); verif(/abri/.test(await titre(p)) && await bas(p) === 'Continuer avec Google|Rester anonyme', 'proposition : ' + await bas(p)); await photo(p, 'compte'); await p.click('.of-retour'); await p.waitForTimeout(900); verif(await p.evaluate(() => document.getElementById('of-recap').innerText) === prog, 'le programme montré a changé en revenant'); await suite(p); await p.waitForTimeout(900);
    await p.context().setOffline(true); await suite(p); await p.waitForTimeout(300); verif(/abri/.test(await titre(p)) && await p.evaluate(() => /réseau/.test(document.getElementById('toast')?.textContent || '')), 'sans réseau : parti quand même'); await p.context().setOffline(false);
    await p.click('.of-second'); await p.waitForTimeout(900); verif(await p.evaluate(() => document.getElementById('parcours').classList.contains('hidden') && !!loadJSON(STORAGE_KEYS.program, null) && !compteSession()), 'anonyme : programme perdu'); await p.evaluate(() => ouvrirParcours(PARCOURS_PREMIERE_QUESTION)); await p.waitForTimeout(500); verif(/appelles/.test(await titre(p)), 'première question : ' + await titre(p)); await jusqua(p, /prêt/); verif(await bas(p) === 'Entrer dans Cisele', 'compte reproposé plus tard'); await p.context().close();
  };
  // compte créé à la fin, semaine à construire : rien de perdu, l'éditeur s'ouvre au retour
  const s5 = async () => { let p;
    p = await tel(); await suite(p); await jusqua(p, /déjà un programme/); await p.evaluate(() => document.querySelector('input[name="of-voie"][value="construire"]').click()); await jusqua(p, /posée/); await jusqua(p, /abri/); await suite(p);
    await att(p, () => !!compteSession() && document.getElementById('parcours').classList.contains('hidden') && !document.getElementById('builder').classList.contains('hidden') && !compteLire('apres'), 'éditeur pas ouvert au retour de Google'); await p.context().close();
  };
  // par e-mail à la fin : les réponses sont gardées, le code connecte, l'éditeur attend que la fenêtre se referme
  const s6 = async () => { let p;
    p = await tel({ mail: true }); await suite(p); await jusqua(p, /déjà un programme/); await p.evaluate(() => document.querySelector('input[name="of-voie"][value="construire"]').click()); await jusqua(p, /posée/); await jusqua(p, /abri/); await photo(p, 'mail'); await p.click('[data-of="mail"]'); await p.waitForTimeout(900); await photo(p, 'mail-fenetre'); verif(await p.evaluate(() => document.getElementById('parcours').classList.contains('hidden') && localStorage.getItem('gymcoach.onboarded') === '1' && document.getElementById('builder').classList.contains('hidden')), 'e-mail : parcours ou éditeur mal placés');
    await p.fill('#cp-mail input', 'panne@exemple.fr'); await p.click('#cp-mail [data-compte="parcode"]'); await att(p, () => /pas pu partir/.test(document.getElementById('cp-etat').textContent) && !document.querySelector('#cp-mail [data-compte="parcode"]').disabled, 'e-mail : panne d\'envoi mal dite');
    await p.fill('#cp-mail input', 'a@exemple.fr'); await p.click('#cp-mail [data-compte="parcode"]'); await p.waitForSelector('#cp-code');
    // renvoyer : fermé une minute, puis un nouveau code ; revenir et redonner la même adresse n'en envoie pas un de trop
    await att(p, () => { const b = document.getElementById('cp-renvoi'); return b.disabled && /dans \d+ s$/.test(b.textContent); }, 'renvoi : pas de compte à rebours'); await photo(p, 'code'); const t0 = await p.evaluate(() => compteEnvoi.t);
    await p.click('#cp-code [data-compte="ouvrir"]'); await p.waitForSelector('#cp-mail'); await p.click('#cp-mail [data-compte="parcode"]'); await p.waitForSelector('#cp-code'); verif(await p.evaluate(t => compteEnvoi.t === t, t0), 'renvoi : un code de trop');
    await p.fill('#cp-code input', '99'); await p.evaluate(() => { compteEnvoi.t -= 61000; }); await att(p, () => { const b = document.getElementById('cp-renvoi'); return !b.disabled && b.textContent === 'Renvoyer le code'; }, 'renvoi : bouton jamais ouvert'); await p.click('#cp-renvoi');
    await att(p, () => /nouveau code/.test(document.getElementById('cp-etat').textContent) && document.querySelector('#cp-code input').value === '' && document.getElementById('cp-renvoi').disabled, 'renvoi : rien de neuf'); await p.fill('#cp-code input', '123456'); await p.click('#cp-code [type="submit"]'); await att(p, () => !!compteSession() && document.getElementById('modal').classList.contains('hidden') && !document.getElementById('builder').classList.contains('hidden'), 'e-mail : éditeur pas ouvert après le code'); await p.context().close();
  };
  // questions passées : proposition, puis anonyme
  const s7 = async () => { let p;
    p = await tel(); await suite(p); await p.waitForTimeout(600); await p.click('.of-passer'); await p.waitForTimeout(700); await p.click('.of-passer'); await p.waitForTimeout(900); verif(/abri/.test(await titre(p)), 'questions passées : ' + await titre(p)); await p.click('.of-second'); await p.waitForTimeout(800); verif(await p.evaluate(() => document.getElementById('parcours').classList.contains('hidden') && !loadJSON(STORAGE_KEYS.program, null) && localStorage.getItem('gymcoach.onboarded') === '1'), 'questions passées : pas fermé');
    await p.context().close();
  };
  // sans serveur : ni porte ni proposition
  const s8 = async () => { let p;
    p = await tel({ pret: false }); verif(/pierre brute/.test(await titre(p)) && await p.evaluate(() => getComputedStyle(document.querySelector('.of-retour')).visibility === 'hidden'), 'sans serveur : ' + await titre(p)); await jusqua(p, /prêt/); verif(await bas(p) === 'Entrer dans Cisele', 'sans serveur, fin : ' + await bas(p));
  };
  // petit écran : tout tient, ou défile
  const s9 = async () => { let p;
    p = await tel(); await p.setViewportSize({ width: 320, height: 568 }); await p.waitForTimeout(400); verif(await p.evaluate(() => { const g = document.querySelector('.of-page.actif'); return g.scrollHeight <= g.clientHeight + 1 && document.documentElement.scrollWidth <= innerWidth; }), 'petit écran : porte trop haute'); await photo(p, 'petit');
  };
  const file = [s1, s2, s3, s4, s5, s6, s7, s8, s9]; await Promise.all([1, 2, 3].map(async () => { while (file.length) await file.shift()(); }));      // trois à la fois
  console.log('PROBLÈMES', pb.length, pb.join(' | ')); console.log('ERR', JSON.stringify(err)); await b.close();
})();
