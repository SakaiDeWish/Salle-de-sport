/* Mot de passe (js/compte.js), contre un faux Supabase : créer un compte, confirmer par code, se connecter, refus, adresse déjà prise, mot de passe oublié. */
const { servir, chromium, EXE } = require('./lib.js'), path = require('path');
const API = 'https://carat-test.supabase.co', CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
const S = { gens: {}, jetons: {}, donnees: {}, n: 0, code: '123456', vus: [] };
const jeton = u => { const t = { access_token: 'a' + ++S.n, refresh_token: 'r' + S.n, expires_in: 3600, user: { id: u.id, email: u.email } }; S.jetons[t.access_token] = u; return t; };
async function serveur(route) {
  const q = route.request(), u = new URL(q.url()), m = q.method(), c = u.pathname, dit = (v, status = 200) => route.fulfill({ status, headers: CORS, contentType: 'application/json', body: JSON.stringify(v) });
  if (m === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS }); S.vus.push(m + ' ' + c);
  let b = {}; try { b = q.postDataJSON() || {}; } catch { /* sans corps */ }
  const moi = S.gens[b.email];
  if (c === '/auth/v1/signup') { if (moi && moi.confirme) return dit({ id: 'x', identities: [] }); const g = S.gens[b.email] = { id: 'u' + ++S.n, email: b.email, mdp: b.password }; return dit({ id: g.id, email: g.email, identities: [{}] }); }
  if (c === '/auth/v1/token') return !moi || moi.mdp !== b.password ? dit({ error_code: 'invalid_credentials' }, 400) : !moi.confirme ? dit({ error_code: 'email_not_confirmed' }, 400) : dit(jeton(moi));
  if (c === '/auth/v1/verify') { if (!moi || b.token !== S.code) return dit({ error_code: 'otp_expired' }, 403); moi.confirme = true; S.type = b.type; return dit(jeton(moi)); }
  if (['/auth/v1/otp', '/auth/v1/recover', '/auth/v1/resend', '/auth/v1/logout'].includes(c)) return dit({});
  const qui = S.jetons[(q.headers().authorization || '').slice(7)];
  if (c === '/auth/v1/user' && m === 'PUT') { if (!qui) return dit({ error_code: 'bad_jwt' }, 401); if (qui.mdp === b.password) return dit({ error_code: 'same_password' }, 422); qui.mdp = b.password; return dit({ id: qui.id }); }
  if (c === '/rest/v1/donnees' && m === 'POST') return dit(b.map(x => ({ cle: x.cle, maj: new Date(Date.UTC(2026, 11, 1) + ++S.n * 1000).toISOString() })), 201);
  return dit([]);
}
(async () => {
  const url = await servir(), nav = await chromium.launch({ executablePath: EXE, args: ['--no-sandbox'] }), pb = [], err = [], verif = (c, m) => { if (!c) pb.push(m); };
  const cx = await nav.newContext({ viewport: { width: 320, height: 640 }, serviceWorkers: 'block', reducedMotion: 'reduce' });
  await cx.addInitScript(() => { localStorage.setItem('gymcoach.onboarded', '1'); sessionStorage.setItem('gymcoach.intro', '1'); });
  await cx.route('**/js/compte.js', async r => { const x = await r.fetch(); await r.fulfill({ response: x, body: (await x.text()).replace(/COMPTE_URL = "[^"]*"/, `COMPTE_URL = "${API}"`).replace(/COMPTE_CLE = "[^"]*"/, 'COMPTE_CLE = "cle-publique"') }); });
  await cx.route(API + '/**', serveur);
  const p = await cx.newPage(); p.on('pageerror', e => err.push(String(e))); await p.goto(url); await p.waitForTimeout(900);
  const ouvre = async () => { await p.evaluate(() => compteOuvrir()); await p.waitForTimeout(400); };
  const envoie = async f => { await p.click(f + ' [type="submit"]'); await p.waitForTimeout(500); };
  const etat = () => p.evaluate(() => document.getElementById('cp-etat')?.textContent || '');
  const connecte = () => p.evaluate(() => !!compteSession());
  const sort = () => p.evaluate(() => { compteEcrire('session', null); compteEcrire('base', null); closeSheet(); });
  const saisit = async (mail, mdp) => { await p.fill('#cp-mail [name=mail]', mail); if (mdp !== undefined) await p.fill('#cp-mail [name=mdp]', mdp); };

  await ouvre();
  const boutons = await p.locator('#cp-fenetre button').allTextContents();
  for (const mot of ['Se connecter', 'Créer un compte', 'Mot de passe oublié', 'Recevoir un code']) verif(boutons.some(t => t.includes(mot)), 'bouton absent : ' + mot);
  if (process.env.CAPTURES) await p.screenshot({ path: path.join(process.env.CAPTURES, 'mdp1-connexion.png') });

  /* créer, confirmer par code */
  await saisit('a@exemple.fr'); await p.click('[data-compte="creer"]'); await p.waitForTimeout(400);
  verif(await p.inputValue('#cp-mail [name=mail]') === 'a@exemple.fr', 'adresse perdue en changeant d’écran');
  await p.fill('#cp-mail [name=mdp]', 'court'); await envoie('#cp-mail'); verif(/au moins 8/.test(await etat()) && !S.vus.includes('POST /auth/v1/signup'), 'mot de passe court : ' + await etat());
  await p.fill('#cp-mail [name=mdp]', 'motdepasse1'); await envoie('#cp-mail'); await p.fill('#cp-code [name=code]', S.code); await envoie('#cp-code'); await p.waitForTimeout(900);
  verif(await connecte() && S.type === 'email', 'compte créé et confirmé');
  verif(await p.evaluate(() => Object.values(localStorage).every(v => !v.includes('motdepasse'))), 'mot de passe gardé sur le téléphone');

  /* se connecter : faux puis bon */
  await sort(); await ouvre(); await saisit('a@exemple.fr', 'pasbonpasbon'); await envoie('#cp-mail'); verif(/incorrect/.test(await etat()) && !await connecte(), 'mauvais mot de passe : ' + await etat());
  await p.fill('#cp-mail [name=mdp]', 'motdepasse1'); await envoie('#cp-mail'); await p.waitForTimeout(900); verif(await connecte(), 'connexion par mot de passe');

  /* adresse déjà prise */
  await sort(); await ouvre(); await p.click('[data-compte="creer"]'); await p.waitForTimeout(300); await saisit('a@exemple.fr', 'autrechose12'); await envoie('#cp-mail');
  verif(/existe déjà/.test(await etat()) && !await p.locator('#cp-code').count(), 'doublon : ' + await etat());

  /* oublié : le mot de passe refusé ne fait pas redemander de code */
  await p.click('#cp-mail [data-compte="ouvrir"]'); await p.waitForTimeout(300); await p.click('[data-compte="oubli"]'); await p.waitForTimeout(300); await envoie('#cp-mail');
  verif(S.vus.includes('POST /auth/v1/recover'), 'pas de demande de récupération');
  await p.fill('#cp-code [name=code]', S.code); await p.fill('#cp-code [name=mdp]', 'motdepasse1'); await envoie('#cp-code'); verif(/déjà ton mot de passe/.test(await etat()) && !await connecte(), 'même mot de passe : ' + await etat());
  const n = S.vus.filter(v => v.endsWith('/verify')).length;
  await p.fill('#cp-code [name=mdp]', 'toutneuf123'); await envoie('#cp-code'); await p.waitForTimeout(900);
  verif(await connecte() && S.gens['a@exemple.fr'].mdp === 'toutneuf123' && S.type === 'recovery' && S.vus.filter(v => v.endsWith('/verify')).length === n, 'nouveau mot de passe');

  /* compte jamais confirmé : on renvoie vers le code, avec un envoi neuf */
  await sort(); S.gens['b@exemple.fr'] = { id: 'ub', email: 'b@exemple.fr', mdp: 'motdepasse2' }; await ouvre(); await saisit('b@exemple.fr', 'motdepasse2'); await envoie('#cp-mail');
  verif(await p.locator('#cp-code').count() === 1 && S.vus.includes('POST /auth/v1/resend'), 'compte non confirmé');

  console.log(pb.length ? `PROBLÈMES ${pb.length}\n - ` + pb.join('\n - ') : 'PROBLÈMES 0', '\nERR', JSON.stringify(err));
  await nav.close(); process.exit(pb.length || err.length ? 1 : 0);
})();
