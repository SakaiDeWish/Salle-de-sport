/* La fonction serveur « apple-revoquer », jouée ici avec une clé d'essai et un faux Apple : jeton signé, échange, révocation. */
const fs = require('fs'), path = require('path'), crypto = require('crypto');
(async () => {
  const pb = [], verif = (c, m) => { if (!c) pb.push(m); }, vus = [], { privateKey, publicKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const env = { APPLE_KEY_ID: 'CLE123', APPLE_PRIVATE_KEY: privateKey.export({ type: 'pkcs8', format: 'pem' }), SUPABASE_URL: 'https://x.test' };
  let servir, connu = true, refus = false;
  const Deno = { env: { get: k => env[k] }, serve: f => { servir = f; } };
  const faux = async (u, o) => {
    if (u.startsWith('https://x.test')) return new Response('{}', { status: connu ? 200 : 401 });
    vus.push([u.split('/auth/')[1], Object.fromEntries(o.body)]);
    return new Response(JSON.stringify(refus ? { error: 'invalid_grant' } : { refresh_token: 'rt' }), { status: refus ? 400 : 200 });
  };
  new Function('Deno', 'fetch', 'console', fs.readFileSync(path.join(__dirname, '../serveur/apple/revoquer.ts'), 'utf8'))(Deno, faux, { error() {} });
  const appel = corps => servir(new Request('https://x.test/f', { method: 'POST', headers: { Authorization: 'Bearer a', apikey: 'k' }, body: JSON.stringify(corps) }));
  verif((await appel({ code: 'c1' })).status === 200, 'révocation refusée');
  verif(vus.map(v => v[0]).join() === 'token,revoke' && vus[0][1].code === 'c1' && vus[1][1].token === 'rt', 'échange puis révocation attendus');
  const [h, c, s] = vus[0][1].client_secret.split('.'), lu = x => JSON.parse(Buffer.from(x, 'base64url'));
  verif(crypto.verify('sha256', Buffer.from(h + '.' + c), { key: publicKey, dsaEncoding: 'ieee-p1363' }, Buffer.from(s, 'base64url')), 'signature fausse');
  verif(lu(h).kid === 'CLE123' && lu(c).sub === 'fr.crescit.cisele' && lu(c).aud === 'https://appleid.apple.com', 'contenu du jeton');
  vus.length = 0; connu = false; verif((await appel({ code: 'c1' })).status === 401 && !vus.length, 'inconnu accepté');
  connu = true; verif((await appel({})).status === 400, 'sans code accepté');
  refus = true; vus.length = 0; verif((await appel({ code: 'c1' })).status === 502 && vus.length === 1, 'refus d\'Apple pas signalé');
  console.log(pb.length ? 'ERREURS ' + pb.join(' ; ') : 'ok'); process.exit(pb.length ? 1 : 0);
})();
