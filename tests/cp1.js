/* Compte facultatif (js/compte.js), contre un faux Supabase en mémoire et deux téléphones : caché sans réglage, code par e-mail, retour de Google,
   envoi, reprise sur un autre téléphone, réunion, suppressions, séance en cours, hors ligne, serveur en panne, connexion expirée, photos, sortie, suppression. */
const { servir, chromium, EXE } = require('./lib.js'), crypto = require('crypto');
const API = 'https://carat-test.supabase.co', CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
const S = { gens: {}, donnees: {}, photos: {}, jetons: {}, n: 0, code: '123456', panne: 0, expire: false, vus: [], defi: '' };
const heure = () => new Date(Date.UTC(2026, 11, 1) + ++S.n * 1000).toISOString();
const jeton = mail => { const u = S.gens[mail] ||= { id: crypto.randomUUID(), email: mail }; S.donnees[u.id] ||= {}; S.photos[u.id] ||= {}; const t = { access_token: 'a' + ++S.n, refresh_token: 'r' + ++S.n, expires_in: 3600, user: u }; S.jetons[t.access_token] = u; S.jetons[t.refresh_token] = u; return t; };
async function serveur(route) {
  if (S.coupe) return route.abort();
  const q = route.request(), u = new URL(q.url()), m = q.method(), c = u.pathname, dit = (v, status = 200) => route.fulfill({ status, headers: CORS, contentType: 'application/json', body: v === undefined ? '' : JSON.stringify(v) });
  if (m === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS }); S.vus.push(m + ' ' + c);
  if (S.panne) return dit({ message: 'panne' }, 503);
  const h = q.headers(), corps = () => { try { return q.postDataJSON() || {}; } catch { return {}; } }; if (h.apikey !== 'cle-publique') return dit({ error_code: 'no_api_key' }, 401);
  if (c === '/auth/v1/otp') return dit({}); if (c === '/auth/v1/verify') return corps().token === S.code ? dit(jeton(corps().email)) : dit({ error_code: 'otp_expired' }, 403);
  if (c === '/auth/v1/token') { const b = corps(); if (u.searchParams.get('grant_type') === 'pkce') return b.auth_code === 'bon' && crypto.createHash('sha256').update(b.code_verifier).digest('base64url') === S.defi ? dit(jeton('g@exemple.fr')) : dit({ error_code: 'bad_code_verifier' }, 400); return !S.expire && S.jetons[b.refresh_token] ? dit(jeton(S.jetons[b.refresh_token].email)) : dit({ error_code: 'refresh_token_not_found' }, 400); }
  const moi = S.jetons[(h.authorization || '').slice(7)]; if (!moi || S.expire) return dit({ code: 'PGRST301' }, 401); if (c === '/auth/v1/logout') return dit(undefined, 200);
  const D = S.donnees[moi.id], P = S.photos[moi.id];
  if (c === '/rest/v1/donnees') {
    if (m === 'GET') { const f = u.searchParams.get('cle'), l = f && JSON.parse('[' + f.slice(4, -1) + ']'); return dit(Object.entries(D).filter(([k]) => !l || l.includes(k)).map(([cle, x]) => ({ cle, ...x }))); }
    if (m === 'POST') return dit(corps().filter(x => !(x.cle in D)).map(x => { D[x.cle] = { valeur: x.valeur, maj: heure() }; return { cle: x.cle, maj: D[x.cle].maj }; }), 201);
    if (m === 'PATCH') { const k = u.searchParams.get('cle').slice(3); if (!D[k] || D[k].maj !== u.searchParams.get('maj').slice(3)) return dit([]); D[k] = { valeur: corps().valeur, maj: heure() }; return dit([{ cle: k, maj: D[k].maj }]); }
  }
  if (c === '/rest/v1/rpc/supprimer_mon_compte') { delete S.gens[moi.email]; delete S.donnees[moi.id]; for (const k in S.jetons) if (S.jetons[k] === moi) delete S.jetons[k]; return route.fulfill({ status: 204, headers: CORS }); }
  if (c === '/storage/v1/object/list/photos') return dit(corps().offset ? [] : Object.keys(P).sort().map(name => ({ name })));
  if (c === '/storage/v1/object/photos') { for (const n of corps().prefixes) delete P[n.split('/')[1]]; return dit([]); }
  const f = /^\/storage\/v1\/object\/(authenticated\/)?photos\/([^/]+)\/(.+)$/.exec(c); if (f && f[2] === moi.id) { if (m === 'POST') { P[f[3]] = q.postDataBuffer(); return dit({}); } return route.fulfill({ status: 200, headers: CORS, contentType: 'image/jpeg', body: P[f[3]] }); }
  return dit({ message: 'inconnu ' + c }, 404);
}
(async () => {
  const url = await servir(), b = await chromium.launch({ executablePath: EXE, args: ['--no-sandbox'] }), pb = [], err = [], verif = (c, m) => { if (!c) pb.push(m); };
  const tel = async ({ pret = true, neuf = false } = {}) => {
    const cx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await cx.addInitScript(([neuf, coque]) => { try { if (!neuf) localStorage.setItem('gymcoach.onboarded', '1'); if (coque) localStorage.setItem('gymcoach.coque', '1'); sessionStorage.setItem('gymcoach.intro', '1'); } catch (e) {} }, [neuf, !!process.env.COQUE]);
    await cx.route('**/js/compte.js', async r => { const x = await r.fetch(); await r.fulfill({ response: x, body: (await x.text()).replace(/COMPTE_URL = "[^"]*"/, `COMPTE_URL = "${pret ? API : ''}"`).replace(/COMPTE_CLE = "[^"]*"/, 'COMPTE_CLE = "cle-publique"').replace('COMPTE_MAIL = false', 'COMPTE_MAIL = true') }); });
    await cx.route(API + '/**', r => { const u = new URL(r.request().url()); if (u.pathname !== '/auth/v1/authorize') return serveur(r); S.defi = u.searchParams.get('code_challenge'); return r.fulfill({ status: 302, headers: { location: u.searchParams.get('redirect_to') + '?code=bon' } }); });
    const p = await cx.newPage(); p.on('pageerror', e => err.push(String(e))); await p.goto(url); await p.waitForTimeout(900); return p;
  };
  const seances = (p, ids) => p.evaluate(ids => setHistory([...ids.map(([id, j]) => ({ id, nom: id, date: Date.now() - j * 864e5, dureeMs: 3e6, statut: 'Terminée', exercises: [] })), ...getHistory()]), ids);
  const ids = p => p.evaluate(() => getHistory().map(x => x.id).join()), sync = p => p.evaluate(async () => { await compteSync(); return compteEtat; }), calme = p => p.waitForFunction(() => typeof compteCours !== 'undefined' && !compteCours);
  /* L'app se recharge seule quand elle reçoit du nouveau : on attend 1,2 s sans rechargement, passage fini. */
  const rouvre = async p => { await p.reload(); for (let n = 0, t = Date.now(); n < 6 && Date.now() - t < 20000;) { const ok = await p.evaluate(t => document.readyState === 'complete' && performance.now() > 1200 && !compteCours && (!compteSession() || (compteLire('base') || {}).date > t), t).catch(() => false); n = ok ? n + 1 : 0; await p.waitForTimeout(100); } };
  const dire = async (p, oui) => { await p.waitForSelector('#bas.question.on'); const t = await p.textContent('#bas-texte'); await p.click(`#bas [data-bas="${oui ? 1 : 0}"]`); return t; };
  const entrer = async (p, mail) => { await p.evaluate(() => compteOuvrir()); await p.waitForTimeout(500); await p.fill('#cp-mail input', mail); await p.click('#cp-mail [data-compte="parcode"]'); await p.waitForSelector('#cp-code'); await p.fill('#cp-code input', S.code); await p.click('#cp-code [type="submit"]'); };
  const enLigne = (mail, k) => { const u = S.gens[mail], x = u && S.donnees[u.id]['gymcoach.' + k]; return x ? x.valeur : undefined; };

  // sans réglage : rien à l'écran, rien d'envoyé
  let p = await tel({ pret: false }); await p.evaluate(() => openSettings('compte')); verif(await p.evaluate(() => !document.getElementById('set-compte') && !/Me connecter/.test(document.body.innerText)), 'visible sans réglage'); verif(!S.vus.length, 'envoi sans réglage'); await p.context().close();

  // téléphone A : adresse fausse, mauvais code, bon code
  const A = await tel(); await seances(A, [['s2', 1], ['s1', 3]]); await A.evaluate(() => { saveJSON(STORAGE_KEYS.weights, [{ date: 1e12, kg: 80 }]); localStorage.setItem('gymcoach.premium', '{"x":1}'); localStorage.setItem('gymcoach.liveHeaderMin', '1'); });
  await A.waitForTimeout(800); verif(!S.vus.length, 'envoi sans connexion'); await A.evaluate(() => openSettings('compte')); await A.waitForTimeout(400); await A.evaluate(() => document.querySelector('#set-compte').scrollIntoView({ block: 'center' })); await A.click('#set-compte [data-compte="ouvrir"]'); await A.waitForTimeout(700);
  if (process.env.IMAGES) await A.screenshot({ path: process.env.IMAGES + '/connexion.png' });
  await A.fill('#cp-mail input', 'pas une adresse'); await A.evaluate(() => { document.querySelector('#cp-mail').noValidate = true; }); await A.click('#cp-mail [data-compte="parcode"]'); verif(/Vérifie/.test(await A.textContent('#cp-etat')), 'adresse fausse acceptée');
  await A.fill('#cp-mail input', 'a@exemple.fr'); await A.click('#cp-mail [data-compte="parcode"]'); await A.waitForSelector('#cp-code'); if (process.env.IMAGES) await A.screenshot({ path: process.env.IMAGES + '/code.png' });
  await A.fill('#cp-code input', '000000'); await A.click('#cp-code [type="submit"]'); await A.waitForTimeout(300); verif(/pas bon/.test(await A.textContent('#cp-etat')), 'mauvais code : ' + await A.textContent('#cp-etat'));
  await A.fill('#cp-code input', '123 456'); await A.click('#cp-code [type="submit"]'); await A.waitForTimeout(900); await calme(A);
  verif(JSON.parse(enLigne('a@exemple.fr', 'history') || '[]').length === 2, 'séances pas envoyées'); verif(enLigne('a@exemple.fr', 'premium') === undefined && enLigne('a@exemple.fr', 'liveHeaderMin') === undefined, 'clé propre à l\'appareil envoyée');
  verif(await A.evaluate(() => !document.getElementById('cp-fenetre')?.offsetParent && !!compteSession()), 'fenêtre restée ouverte'); verif(await A.evaluate(() => { saveJSON('gymcoach.sauvegarde', {}); return !sauvAProposer(); }), 'rappel de fichier malgré le compte');
  await A.evaluate(() => openSettings('compte')); await A.waitForTimeout(500); verif(await A.evaluate(() => /a@exemple\.fr/.test(document.getElementById('set-compte').innerText) && /Tout est enregistré/.test(document.getElementById('cp-quand').textContent)), 'état des réglages'); await A.evaluate(() => document.querySelector('#set-compte').scrollIntoView({ block: 'center' }));
  if (process.env.IMAGES) { await A.waitForTimeout(400); await A.screenshot({ path: process.env.IMAGES + '/reglages.png' }); } verif(await A.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'débordement'); await A.evaluate(() => closeViewPanel());
  await sync(A); const avant = S.vus.length; await sync(A); verif(S.vus.length === avant + 1, 'passage sans changement : ' + (S.vus.length - avant) + ' appels');

  // téléphone B, neuf, depuis le parcours de bienvenue
  const B = await tel({ neuf: true }); verif(/déjà un compte/.test(await B.textContent('.of-second')), 'pas de « J\'ai déjà un compte »'); if (process.env.IMAGES) await B.screenshot({ path: process.env.IMAGES + '/bienvenue.png' });
  await B.click('.of-second'); await B.waitForTimeout(700); await B.fill('#cp-mail input', 'a@exemple.fr'); await B.click('#cp-mail [data-compte="parcode"]'); await B.waitForSelector('#cp-code'); await B.fill('#cp-code input', S.code); await B.click('#cp-code [type="submit"]'); await B.waitForTimeout(2500); await calme(B);
  verif(await ids(B) === 's2,s1', 'reprise sur un téléphone neuf : ' + await ids(B)); verif(await B.evaluate(() => document.getElementById('parcours').classList.contains('hidden')), 'parcours encore là après la reprise'); verif(await B.evaluate(() => !localStorage.getItem('gymcoach.premium')), 'premium recopié');

  // chacun ajoute une séance hors ligne, puis tout se réunit ; une suppression ne revient pas
  S.coupe = 1; await seances(A, [['a3', 0.5]]); verif(await sync(A) === 'reseau', 'hors ligne pas dit'); await A.evaluate(() => openSettings('compte')); verif(await A.evaluate(() => /Pas de réseau/.test(document.getElementById('cp-quand').textContent)), 'texte hors ligne'); await A.evaluate(() => closeViewPanel());
  S.coupe = 0; await seances(B, [['b3', 0.2]]); await sync(B); await rouvre(A); verif(await ids(A) === 'b3,a3,s2,s1', 'réunion sur A : ' + await ids(A)); await rouvre(B); await rouvre(B); verif(await ids(B) === 'b3,a3,s2,s1', 'réunion sur B : ' + await ids(B));
  await A.evaluate(() => setHistory(getHistory().filter(x => x.id !== 's1'))); await sync(A); await seances(B, [['b4', 0.1]]); await rouvre(B); await rouvre(A); verif(await ids(B) === 'b4,b3,a3,s2' && await ids(A) === 'b4,b3,a3,s2', 'suppression : ' + await ids(A) + ' / ' + await ids(B));
  // réglage changé des deux côtés : la version de l'appareil qui passe, et rien d'autre ne bouge
  await A.evaluate(() => saveJSON(STORAGE_KEYS.weeklyGoal, 5)); await sync(A); await rouvre(B); verif(await B.evaluate(() => loadJSON(STORAGE_KEYS.weeklyGoal, 0)) === 5, 'réglage pas repris');
  // séance en cours, ou saisie : rien ne change sous les yeux
  await seances(A, [['a5', 0.05]]); await sync(A); await B.evaluate(() => { live = { exercises: [], startedAt: Date.now() }; }); await B.evaluate(() => compteSync({ appliquer: true })); verif(!/a5/.test(await ids(B)) && await B.evaluate(() => compteAttend), 'changé pendant une séance'); await B.evaluate(() => { live = null; }); await rouvre(B); verif(/a5/.test(await ids(B)), 'pas repris après la séance');
  // modification pendant l'envoi : gardée, envoyée au passage suivant
  await A.evaluate(() => { const v = window.fetch; window.fetch = async (...x) => { const r = await v(...x); if (x[1]?.method === 'PATCH' && !window._f) { window._f = 1; setHistory([{ id: 'vite', nom: 'v', date: Date.now(), dureeMs: 1, statut: 'Terminée', exercises: [] }, ...getHistory()]); } return r; }; saveJSON(STORAGE_KEYS.weeklyGoal, 4); }); await sync(A); await sync(A); verif(/vite/.test(enLigne('a@exemple.fr', 'history')) && /vite/.test(await ids(A)), 'changement pendant l\'envoi perdu');
  // donnée abîmée en ligne : rien ne casse
  S.donnees[S.gens['a@exemple.fr'].id]['gymcoach.weights'] = { valeur: '{abîmé', maj: heure() }; await A.evaluate(() => saveJSON(STORAGE_KEYS.weights, [{ date: 1e12, kg: 81 }])); await rouvre(A); verif(await A.evaluate(() => loadJSON(STORAGE_KEYS.weights, [])[0]?.kg) === 81, 'donnée abîmée reprise');
  // serveur en panne
  S.panne = 1; verif(await sync(A) === 'serveur' && await A.evaluate(() => !!compteSession()), 'panne : ' + await A.evaluate(() => compteEtat)); S.panne = 0; verif(await sync(A) === '', 'pas de retour après la panne');

  // photos : seulement si on le demande, reprises ailleurs, supprimées partout
  await A.evaluate(async () => { for (const d of [1.7e12, 1.71e12]) await photoAjout({ date: d, blob: new Blob(['photo' + d], { type: 'image/jpeg' }) }); }); await sync(A); const P = () => Object.keys(S.photos[S.gens['a@exemple.fr'].id]); verif(!P().length, 'photos envoyées sans accord');
  await A.evaluate(() => openSettings('compte')); await A.waitForTimeout(400); await A.evaluate(() => document.querySelector('#set-compte').scrollIntoView({ block: 'center' })); await A.click('#cp-photos'); await A.waitForTimeout(500); await calme(A); await sync(A); verif(P().length === 2, 'photos pas envoyées ' + P().length); await A.evaluate(() => closeViewPanel());
  const nb = p => p.evaluate(async () => (await photosTout()).length); await rouvre(B); await sync(B); verif(await nb(B) === 2, 'photos pas reprises ' + await nb(B)); await B.evaluate(async () => { const x = (await photosTout())[0]; comptePhotoOtee(x, true); await photoSuppr(x.id); }); await sync(B); await rouvre(A); await sync(A); verif(P().length === 1 && await nb(A) === 1, 'photo supprimée revenue ' + P().length + ' ' + await nb(A));

  // connexion expirée : rien de perdu, on peut revenir
  S.expire = true; await B.evaluate(() => { const s = compteLire('session'); s.fin = 0; compteEcrire('session', s); }); await sync(B); S.expire = false; verif(await B.evaluate(() => compteEtat === 'perdu' && !compteSession() && getHistory().length > 3), 'expiration'); await B.reload(); await B.waitForTimeout(700); await B.evaluate(() => openSettings('compte')); verif(/Me reconnecter/.test(await B.textContent('#set-compte')), 'pas de « Me reconnecter »'); await B.evaluate(() => closeViewPanel());
  // autre compte sur le même téléphone : on demande
  await entrer(B, 'b@exemple.fr'); verif(/autre compte/.test(await dire(B, false)), 'autre compte sans question'); await B.waitForTimeout(400); verif(await B.evaluate(() => !compteSession()) && enLigne('b@exemple.fr', 'history') === undefined, 'refus ignoré');

  // Google : aller, retour, code retiré de l'adresse
  const G = await tel(); await seances(G, [['g1', 1]]); await G.evaluate(() => compteOuvrir()); await G.waitForTimeout(500); await G.click('[data-compte="google"]'); await G.waitForTimeout(2200); await calme(G); verif(await G.evaluate(() => compteSession()?.mail) === 'g@exemple.fr' && /g1/.test(enLigne('g@exemple.fr', 'history')), 'retour de Google'); verif(!/code=/.test(G.url()), 'code resté dans l\'adresse');
  await G.goto(url + '?error=access_denied&error_description=User+denied#error=access_denied&sb='); await G.waitForTimeout(700); verif(!/error/.test(G.url()) && await G.evaluate(() => !!compteSession()), 'refus chez Google');
  // sortir, puis supprimer
  await G.evaluate(() => { compteSortir(); }); await dire(G, true); await G.waitForTimeout(300); verif(await G.evaluate(() => !compteSession() && getHistory().length === 1), 'sortie');
  await A.evaluate(() => { compteSupprimer(); }); verif(/définitif/.test(await dire(A, true)), 'suppression sans question'); await A.waitForTimeout(800); verif(!S.gens['a@exemple.fr'] && !Object.values(S.photos).some(x => Object.keys(x).length), 'compte ou photos encore en ligne'); verif(await A.evaluate(() => !compteSession() && getHistory().length > 3), 'données de l\'appareil perdues');
  console.log('PROBLÈMES', pb.length, pb.join(' | ')); console.log('ERR', JSON.stringify(err)); await b.close();
})();
