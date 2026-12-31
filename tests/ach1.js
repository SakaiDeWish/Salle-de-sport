/* L'achat intégré de l'App Store, face à une fausse boutique (extension NativePurchases simulée). Aucun achat n'est simulé par l'app elle-même. */
const { servir, chromium, EXE } = require('./lib.js');
(async () => {
  const pb = [], err = [], verif = (c, m) => { if (!c) pb.push(m); }, url = await servir(), b = await chromium.launch({ executablePath: EXE, args: ['--no-sandbox'] }), IMG = process.env.IMAGES;
  const J = 864e5, ID = { annuel: 'cisele.premium.annuel', mensuel: 'cisele.premium.mensuel' };
  const achat = (plan, jours, plus = {}) => ({ transactionId: '1', productIdentifier: ID[plan], productType: 'subs', expirationDate: new Date(Date.now() + jours * J).toISOString(), willCancel: false, isActive: jours > 0, ...plus });
  /* B : la boutique, côté test. achats : l'historique du compte Apple. refus : le message d'erreur du prochain achat. */
  const tel = async ({ neuf = false, sans = false, avant = [] } = {}) => {
    const cx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', locale: 'fr-FR' }), B = { achats: avant, refus: null, panne: false, appels: [], barres: [] };
    await cx.exposeFunction('__boutique', (op, o) => { B.appels.push([op, o]); if (op === 'barre') { B.barres.push(o); return {}; } if (B.panne) return { ko: 'network' };
      if (op === 'getProducts') return { ok: { products: [{ identifier: ID.annuel, price: 39.99, currencyCode: 'EUR', priceString: '39,99 €' }, { identifier: ID.mensuel, price: 4.99, currencyCode: 'EUR', priceString: '4,99 €' }] } };
      if (op === 'getPurchases' || op === 'restorePurchases') return { ok: { purchases: B.achats } };
      if (op === 'purchaseProduct') { if (B.refus) return { ko: B.refus }; B.achats = [achat(Object.keys(ID).find(k => ID[k] === o.productIdentifier), 7)]; return { ok: { transactionId: '1' } }; } return { ok: {} }; });
    await cx.addInitScript(([neuf, sans]) => { if (!neuf) localStorage.setItem('gymcoach.onboarded', '1'); sessionStorage.setItem('gymcoach.intro', '1');
      const f = op => async o => { const r = await window.__boutique(op, o || null); if (r.ko) throw new Error(r.ko); return r.ok; }, barre = async o => { await window.__boutique('barre', o); };
      window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'ios', Plugins: { StatusBar: { setBackgroundColor: barre, setStyle: barre } } };
      if (!sans) window.Capacitor.Plugins.NativePurchases = { getProducts: f('getProducts'), getPurchases: f('getPurchases'), restorePurchases: f('restorePurchases'), purchaseProduct: f('purchaseProduct'), manageSubscriptions: f('manageSubscriptions'), addListener: (n, g) => { window.__transaction = g; return Promise.resolve({ remove() {} }); } }; }, [neuf, sans]);
    const p = await cx.newPage(); p.on('pageerror', e => err.push(String(e))); await p.goto(url); await p.waitForTimeout(1300); return Object.assign(p, { B }); };
  const offre = async p => { await p.evaluate(() => ouvrirPremium()); await p.waitForTimeout(500); }, action = p => p.innerText('#modal-content .po-action'), prem = p => p.evaluate(() => estPremium()), attend = (p, v, m) => p.waitForFunction(v => estPremium() === v, v, { timeout: 7000 }).catch(() => pb.push(m)), dit = (p, r) => p.waitForFunction(s => new RegExp(s, 'i').test(document.body.innerText), r, { timeout: 5000 }).then(() => true, () => false);

  const vie = async () => {
    const p = await tel();
    verif(!await prem(p), 'premium ouvert sans achat'); verif(await p.evaluate(() => !document.documentElement.hasAttribute('data-coque') && /viewport-fit=cover/.test(document.querySelector('meta[name=viewport]').content)), 'app native : coque active, ou viewport sans cover');
    verif(await p.evaluate(() => !document.querySelector('.home-maj')), 'bouton « Mettre à jour » dans l\'app');
    await offre(p); const t = await p.innerText('#modal-content'); verif(/Essayer 7 jours gratuits/.test(t) && /39,99 €\/an/.test(t) && /4,99 €/.test(t) && !/23,99|bienvenue|simul|test/i.test(t) && /compte Apple/.test(t) && /Restaurer/.test(t), 'offre ' + t.slice(0, 400)); if (IMG) { await p.evaluate(() => document.querySelector('.po-plans').scrollIntoView()); await p.waitForTimeout(400); await p.screenshot({ path: IMG + '/ach-offre.png' }); }
    p.B.refus = 'User cancelled'; await p.click('[data-po="essai"]'); await p.waitForTimeout(500); verif(!await prem(p) && !await p.evaluate(() => document.querySelector('.toast.show, .toast.on')?.innerText), 'annulé : premium donné, ou message');
    p.B.refus = 'Transaction pending'; await p.click('[data-po="essai"]'); verif(await dit(p, 'en attente d.accord') && !await prem(p), 'accord parental'); p.B.refus = 'unknown'; await p.click('[data-po="essai"]'); verif(await dit(p, 'Rien n.a été débité') && !await prem(p), 'panne'); p.B.refus = null;
    await p.click('[data-po-plan][value="mensuel"], .po-plan:nth-child(2)').catch(() => {}); await p.click('[data-po="essai"]'); await attend(p, true, 'achat sans effet'); const a = p.B.appels.filter(x => x[0] === 'purchaseProduct').at(-1)[1]; verif(a.productIdentifier === ID.mensuel && a.productType === 'subs', 'mauvais produit ' + JSON.stringify(a));
    await p.waitForTimeout(400); verif(/Gérer ou résilier/.test(await action(p)), 'état ' + await action(p)); await p.click('[data-po="gerer"]'); await p.waitForTimeout(300); verif(p.B.appels.some(x => x[0] === 'manageSubscriptions'), 'gérer');
    /* résilié : premium jusqu'au bout ; renouvelé en silence ; puis fini */
    p.B.achats = [achat('mensuel', 3, { willCancel: true })]; await p.evaluate(() => __transaction()); await p.waitForFunction(() => premiumEtat()?.arrete, null, { timeout: 5000 }).catch(() => pb.push('résiliation pas lue')); verif(await prem(p), 'résilié : premium coupé avant la fin'); await offre(p); verif(/ne se renouvellera pas/.test(await action(p)), 'résilié : ' + await action(p));
    p.B.panne = true; await p.reload(); await p.waitForTimeout(1200); verif(await prem(p), 'hors ligne : premium perdu'); p.B.panne = false;
    p.B.achats = [achat('mensuel', -1, { willCancel: true })]; await p.reload(); await attend(p, false, 'fini mais encore premium'); await offre(p); verif(/S'abonner, 39,99 €\/an/.test(await action(p)) && !/gratuits/.test(await action(p)), 'réabonnement : ' + await action(p));
    /* remboursé */
    p.B.achats = [achat('annuel', 200)]; await p.evaluate(() => { applyTheme('figma'); __transaction(); }); await attend(p, true, 'réabonné'); await p.evaluate(() => applyTheme('figma')); p.B.achats = [achat('annuel', 200, { revocationDate: new Date().toISOString() })]; await p.evaluate(() => __transaction()); await attend(p, false, 'remboursé mais encore premium'); verif(await p.evaluate(() => currentTheme() === 'opale'), 'thème premium gardé');
    verif(p.B.barres.some(x => x.color === '#f1f0ec') && p.B.barres.some(x => x.style === 'LIGHT') && p.B.barres.filter(x => x.style).at(-1).style === 'DARK', 'barre d\'état ' + JSON.stringify(p.B.barres.slice(-4)));
    /* pas de porte dérobée dans l'app */
    await p.evaluate(() => { closeSheet(); openSettings(); }); await p.waitForTimeout(400); await p.click('[data-rg="apropos"]'); await p.waitForTimeout(400); for (let i = 0; i < 8; i++) await p.click('#set-version').catch(() => {}); await p.waitForTimeout(300); verif(!await prem(p) && !await p.locator('#set-gratuit').count(), 'mode développeur dans l\'app');
    verif(await p.evaluate(() => { const l = document.querySelector('a[href^="assistance.html"]'); l.addEventListener('click', e => e.preventDefault()); l.click(); return l.href === 'https://sakaidewish.github.io/Salle-de-sport/assistance.html'; }), 'lien d\'aide');
    await p.context().close(); };
  const autres = async () => {
    /* sur un nouveau téléphone */
    let p = await tel(); p.B.achats = []; await offre(p); await p.click('[data-po="restaurer"]'); verif(await dit(p, 'Aucun achat à restaurer') && !await prem(p), 'rien à restaurer'); p.B.achats = [achat('annuel', 90)]; await p.click('[data-po="restaurer"]'); await attend(p, true, 'restauration'); await p.context().close();
    p = await tel({ avant: [achat('annuel', 90)] }); verif(await prem(p), 'abonnement pas retrouvé au lancement'); await p.context().close();
    /* sans extension : pas de premium simulé */
    p = await tel({ sans: true }); await offre(p); await p.click('[data-po="essai"]'); await p.waitForTimeout(600); verif(!await prem(p), 'sans boutique : essai simulé'); verif(await dit(p, 'App Store ne répond pas'), 'sans boutique : rien dit');
    /* vidéo : YouTube s'ouvre dehors */
    verif(await p.evaluate(() => { localStorage.setItem('gymcoach.videoOverrides', JSON.stringify({ 'squat-barre': 'abcdefghijk' })); openExercise('squat-barre'); const m = document.getElementById('modal-content'); return !m.querySelector('iframe') && !!m.querySelector('a[href="https://www.youtube.com/watch?v=abcdefghijk"]'); }), 'vidéo intégrée dans l\'app native'); await p.context().close(); };
  await Promise.all([vie(), autres()]);
  console.log('PROBLÈMES', pb.length, pb.join(' | ')); console.log('ERR', JSON.stringify(err)); await b.close(); process.exit(pb.length || err.length ? 1 : 0);
})();
