/* Outils communs aux tests de bout en bout (Playwright + Chromium).
   Variables d'environnement : PLAYWRIGHT_CORE (chemin du module), CHROME (chemin de Chromium). */
const path = require('path'), http = require('http'), fs = require('fs');
const charge = () => { if (process.env.PLAYWRIGHT_CORE) return require(process.env.PLAYWRIGHT_CORE);
  try { return require('playwright-core'); } catch (e) { return require('playwright'); } };
const { chromium: navigateur } = charge();
/* Les fenêtres « Suivre cette progression ? » et « Complète ton app » s'ouvrent une fois, toutes seules : elles recouvriraient la page des autres tests. CYCLE=1 les garde. */
/* L'app n'ouvre plus aucune fenêtre grise du téléphone (confirm, alert, prompt) : une seule suffit à faire échouer le test. */
const grise = d => { console.log('PROBLÈMES 1 : fenêtre grise « ' + d.message().slice(0, 90) + ' »'); d.accept().catch(() => {}); };
/* Répond oui aux questions posées en bas de l'écran (js/annuler.js), rechargements compris. */
const repondOui = () => new MutationObserver(() => { const b = document.querySelector('#bas.question.on [data-bas="1"]'); if (b) b.click(); }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
const oui = async p => { await p.addInitScript(repondOui); await p.evaluate(repondOui).catch(() => {}); };
const dejaVue = x => (x.on('dialog', grise), x).addInitScript(() => { try { if (!localStorage.getItem('gymcoach.cycle')) localStorage.setItem('gymcoach.cycle', '{"vu":true}'); if (!localStorage.getItem('gymcoach.completer')) localStorage.setItem('gymcoach.completer', '{"vu":true}'); } catch (e) {} });
const chromium = { launch: async o => { const b = await navigateur.launch(o); for (const k of ['newPage', 'newContext']) { const f = b[k].bind(b); b[k] = async a => { const x = await f(a); if (process.env.CYCLE) x.on('dialog', grise); else await dejaVue(x); return x; }; } return b; } };
const EXE = process.env.CHROME || '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome';
const URL = 'file://' + path.resolve(__dirname, '..', 'index.html');
/* Les tests passent par un petit serveur local : en file://, Chromium perd parfois tout le stockage au rechargement
   (environ 1 fois sur 7), et des tests accusaient l'app à tort. Le serveur s'arrête avec le test. */
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', webmanifest: 'application/manifest+json', svg: 'image/svg+xml', png: 'image/png', webp: 'image/webp', jpg: 'image/jpeg', glb: 'model/gltf-binary', mp4: 'video/mp4', woff2: 'font/woff2' };
let adresse = null;
function servir() {
  const R = path.resolve(__dirname, '..');
  return adresse || (adresse = new Promise(ok => {
    const srv = http.createServer((q, r) => {
      const f = path.join(R, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
      if (!f.startsWith(R) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
      const b = fs.readFileSync(f), h = { 'content-type': TYPES[f.split('.').pop()] || 'application/octet-stream', 'accept-ranges': 'bytes' }, m = /bytes=(\d+)-(\d*)/.exec(q.headers.range || '');
      if (m) { const a = +m[1], z = m[2] ? +m[2] : b.length - 1; r.writeHead(206, { ...h, 'content-range': `bytes ${a}-${z}/${b.length}` }); r.end(b.subarray(a, z + 1)); } else { r.writeHead(200, h); r.end(b); }
    });
    srv.on('connection', c => c.unref()); srv.listen(0, '127.0.0.1', () => { srv.unref(); ok(`http://localhost:${srv.address().port}/`); });
  }));
}
async function ouvrir(url) {
  const sw = url ? 'allow' : 'block';                // un test qui donne sa propre adresse (v3d1) vérifie aussi le hors ligne
  url = url || await servir();
  const b = await chromium.launch({ executablePath: EXE, args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 390, height: 844 }, serviceWorkers: sw });
  /* COQUE=1 : rejoue le test comme dans l'app installée sur iPhone (c'est <body> qui défile). */
  if (process.env.COQUE) await p.addInitScript(() => { try { localStorage.setItem('gymcoach.coque', '1'); } catch (e) {} });
  /* Le parcours de bienvenue (plein écran) bloquerait tous les clics : on le marque comme déjà vu. */
  if (!process.env.PARCOURS) await p.addInitScript(() => { try { localStorage.setItem('gymcoach.onboarded', '1'); } catch (e) {} });
  if (!process.env.INTRO) await p.addInitScript(() => { try { sessionStorage.setItem('gymcoach.intro', '1'); } catch (e) {} });
  const err = []; p.on('pageerror', e => err.push(String(e)));
  await p.goto(url);
  await p.waitForTimeout(600);
  if (await p.locator('.of-passer').isVisible().catch(() => false)) { await p.click('.of-passer'); await p.click('.of-passer'); await p.waitForTimeout(900); }
  return { b, p, err };
}
module.exports = { ouvrir, servir, oui, chromium, EXE, URL };
