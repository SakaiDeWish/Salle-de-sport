const { ouvrir } = require('./lib.js');
(async () => { const { b, p, err } = await ouvrir();
  const mesure = () => p.evaluate(() => { const n = document.querySelector('.bottom-nav').getBoundingClientRect(); const vv = visualViewport; return { vvBas: getComputedStyle(document.documentElement).getPropertyValue('--vv-bas') || '(non défini)', innerH: innerHeight, vvH: Math.round(vv.height), vvTop: Math.round(vv.offsetTop), navBas: Math.round(n.bottom), navHaut: Math.round(n.top) }; });
  await p.waitForTimeout(500);
  console.log('normal      ', JSON.stringify(await mesure()));
  const cdp = await p.context().newCDPSession(p);
  await cdp.send('Emulation.setPageScaleFactor', { pageScaleFactor: 1.6 }); await p.waitForTimeout(900);
  console.log('zoom ×1,6   ', JSON.stringify(await mesure()));
  await cdp.send('Emulation.setPageScaleFactor', { pageScaleFactor: 1 }); await p.waitForTimeout(900);
  console.log('retour normal', JSON.stringify(await mesure()));
  // la barre est-elle toujours dans la zone visible ?
  console.log('ERR', err); await b.close(); })();
