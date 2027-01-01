/* Dans l'app iPhone (simulée) : Apple et Google par le module natif, puis relier la seconde façon au même compte. */
const { servir, chromium, EXE } = require('./lib.js');
const API = 'https://carat-test.supabase.co', H = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
(async () => {
  const url = await servir(), b = await chromium.launch({ executablePath: EXE, args: ['--no-sandbox'] }), pb = [], verif = (c, m) => { if (!c) pb.push(m); }, vus = [], par = ['apple'];
  const cx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await cx.addInitScript(() => {
    try { localStorage.setItem('gymcoach.onboarded', '1'); sessionStorage.setItem('gymcoach.intro', '1'); } catch (e) {}
    window.appels = [];
    window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'ios', Plugins: { Connexion: {
      apple: async o => { appels.push(['apple', o]); if (window.annuler) throw Object.assign(new Error('x'), { code: 'annule' }); return { jeton: 'jeton-apple' }; },
      web: async o => { appels.push(['web', o]); return { url: 'fr.crescit.cisele://retour?code=bon' }; } } } };
  });
  await cx.route('**/js/compte.js', async r => { const x = await r.fetch(); await r.fulfill({ response: x, body: (await x.text()).replace(/COMPTE_URL = "[^"]*"/, `COMPTE_URL = "${API}"`) }); });
  await cx.route(API + '/**', async r => {
    const q = r.request(), u = new URL(q.url()), dit = v => r.fulfill({ status: 200, headers: H, contentType: 'application/json', body: JSON.stringify(v) });
    if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: H });
    if (u.pathname === '/auth/v1/user/identities/authorize') { vus.push(['lier', u.search, q.headers().authorization]); par.push('google'); return dit({ url: 'https://accounts.google.com/x' }); }
    if (u.pathname === '/auth/v1/token') { vus.push(['jeton', u.searchParams.get('grant_type'), q.postDataJSON()]); return dit({ access_token: 'a', refresh_token: 'r', expires_in: 3600, user: { id: 'u1', email: 'g@exemple.fr', identities: par.map(provider => ({ provider })) } }); }
    return dit([]);
  });
  const p = await cx.newPage(), err = []; p.on('pageerror', e => err.push(String(e))); await p.goto(url); await p.waitForTimeout(1200);
  await p.evaluate(() => compteOuvrir()); await p.waitForTimeout(600);
  verif(await p.locator('#cp-fenetre [data-compte="google"]').count() === 1 && await p.locator('#cp-fenetre [data-compte="apple"]').count() === 1, 'boutons Google et Apple absents');
  await p.evaluate(() => { window.annuler = true; return compteAller('apple'); }); verif(await p.evaluate(() => !compteSession()), 'annulé mais connecté');
  await p.evaluate(() => { window.annuler = false; return compteAller('apple'); }); await p.waitForTimeout(500);
  const a = vus.find(v => v[1] === 'id_token'); verif(!!a && a[2].id_token === 'jeton-apple' && a[2].provider === 'apple' && !a[2].link_identity, 'Apple : jeton pas envoyé');
  const n = await p.evaluate(() => appels.at(-1)[1].nonce); verif(a && require('crypto').createHash('sha256').update(a[2].nonce).digest('hex') === n, 'Apple : nonce non concordant');
  let h = await p.evaluate(() => compteReglagesHtml()); verif(/lier-google/.test(h) && !/lier-apple/.test(h) && /data-compte="mdp"/.test(h), 'réglages après Apple');
  await p.evaluate(() => compteAller('google', true)); await p.waitForTimeout(500);
  const l = vus.find(v => v[0] === 'lier'), w = await p.evaluate(() => appels.at(-1));
  verif(!!l && /redirect_to=fr\.crescit\.cisele/.test(l[1]) && /skip_http_redirect=true/.test(l[1]) && l[2] === 'Bearer a' && w[0] === 'web' && w[1].schema === 'fr.crescit.cisele', 'liaison Google');
  verif(vus.some(v => v[1] === 'pkce' && v[2].auth_code === 'bon'), 'code pas échangé');
  h = await p.evaluate(() => compteReglagesHtml()); verif(!/lier-google/.test(h) && /Relié à ce compte/.test(h), 'réglages après liaison');
  verif(!err.length, 'erreurs : ' + err.join(' '));
  console.log(pb.length ? 'ECHEC ' + pb.join(' ; ') : 'ok'); await b.close(); process.exit(pb.length ? 1 : 0);
})();
