/* Dans l'app iPhone (simulée) : le premium offert par le compte, sans achat, et retiré quand la ligne disparaît. */
const { servir, chromium, EXE } = require('./lib.js');
const API = 'https://carat-test.supabase.co', H = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
(async () => {
  const url = await servir(), b = await chromium.launch({ executablePath: EXE, args: ['--no-sandbox'] }), pb = [], verif = (c, m) => { if (!c) pb.push(m); };
  let offert = true;
  const cx = await b.newContext({ serviceWorkers: 'block' });
  await cx.addInitScript(() => {
    try { localStorage.setItem('gymcoach.onboarded', '1'); sessionStorage.setItem('gymcoach.intro', '1'); localStorage.setItem('compte.session', JSON.stringify({ access: 'a', refresh: 'r', id: 'u1', fin: Date.now() + 3600000 })); } catch (e) {}
    window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'ios', Plugins: { NativePurchases: { getPurchases: async () => ({ purchases: [] }), getProducts: async () => ({ products: [] }), addListener: async () => {} } } };
  });
  await cx.route('**/js/compte.js', async r => { const x = await r.fetch(); await r.fulfill({ response: x, body: (await x.text()).replace(/COMPTE_URL = "[^"]*"/, `COMPTE_URL = "${API}"`) }); });
  await cx.route(API + '/**', async r => {
    const q = r.request(); if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: H });
    const v = q.url().includes('/abonnements?') && offert ? [{ fin: '2099-01-01T00:00:00Z' }] : [];
    return r.fulfill({ status: 200, headers: H, contentType: 'application/json', body: JSON.stringify(v) });
  });
  const p = await cx.newPage(), err = []; p.on('pageerror', e => err.push(String(e))); await p.goto(url); await p.waitForTimeout(1500);
  verif(await p.evaluate(() => estPremium()), 'premium offert pas pris');
  offert = false; await p.evaluate(() => achatsLit()); verif(await p.evaluate(() => !estPremium()), 'premium pas retiré');
  verif(!err.length, err.join(' '));
  console.log(pb.length ? 'ECHEC ' + pb.join(' ; ') : 'ok'); await b.close(); process.exit(pb.length ? 1 : 0);
})();
