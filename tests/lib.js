/* Outils communs aux tests de bout en bout (Playwright + Chromium).
   Variables d'environnement : PLAYWRIGHT_CORE (chemin du module), CHROME (chemin de Chromium). */
const path = require('path');
const charge = () => { if (process.env.PLAYWRIGHT_CORE) return require(process.env.PLAYWRIGHT_CORE);
  try { return require('playwright-core'); } catch (e) { return require('playwright'); } };
const { chromium } = charge();
const EXE = process.env.CHROME || '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome';
const URL = 'file://' + path.resolve(__dirname, '..', 'index.html');
async function ouvrir(url = URL) {
  const b = await chromium.launch({ executablePath: EXE, args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  /* COQUE=1 : rejoue le test comme dans l'app installée sur iPhone (c'est <body> qui défile). */
  if (process.env.COQUE) await p.addInitScript(() => { try { localStorage.setItem('gymcoach.coque', '1'); } catch (e) {} });
  if (!process.env.INTRO) await p.addInitScript(() => { try { sessionStorage.setItem('gymcoach.intro', '1'); } catch (e) {} });
  const err = []; p.on('pageerror', e => err.push(String(e)));
  await p.goto(url);
  await p.waitForTimeout(600);
  if (await p.locator('#ob-skip').count()) { await p.click('#ob-skip'); await p.waitForTimeout(250); }
  return { b, p, err };
}
module.exports = { ouvrir, chromium, EXE, URL };
