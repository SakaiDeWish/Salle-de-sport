/* Un faux Supabase qui exécute le vrai serveur/club.sql sur un Postgres local (voir monter.sh). Le jeton d'une personne est « jeton-<uuid> ». */
const { execFile } = require('child_process'), fs = require('fs');
const q = s => s === null || s === undefined ? 'null' : `'${String(s).replace(/'/g, "''")}'`;
const psql = (base, sql) => new Promise(ok => { const c = execFile('psql', ['-qAtX', '-v', 'ON_ERROR_STOP=1', '-v', 'VERBOSITY=verbose', base], { maxBuffer: 5e7 }, (e, so, se) => ok({ e, so: so.replace(/\n$/, ''), se })); c.stdin.end(sql); });
module.exports = base => {
  const fichiers = new Map(), infos = new Map(), appels = [];
  const comme = (id, sql) => psql(base, `set role ${id ? 'authenticated' : 'anon'}; select set_config('request.jwt.claim.sub', ${q(id || '')}, false) \\g /dev/null\n${sql}`);
  const erreur = r => { const m = /ERROR:\s+(\w+): (.*)/.exec(r.se) || [0, 'XX000', r.se.slice(0, 300)]; return { statut: m[1] === '42501' ? 403 : m[1] === 'P0001' ? 400 : 500, corps: { code: m[1], message: m[2] } }; };
  const f = { appels, fichiers, panne: false, sans: false,
    sql: async s => { const r = await psql(base, s); if (r.e) throw new Error(r.se); return r.so; },
    creer: (id, mail) => f.sql(`insert into auth.users values (${q(id)}, ${q(mail)}) on conflict do nothing`),
    /* Appel d'une fonction, comme PostgREST : arguments nommés, réponse en JSON. */
    async rpc(id, nom, args = {}) {
      appels.push(nom); if (f.sans) return { statut: 404, corps: { code: 'PGRST202', message: 'Could not find the function' } };
      if (!infos.has(nom)) infos.set(nom, await f.sql(`select prorettype::regtype || '|' || proretset || '|' || coalesce(array_to_string(proargnames, ','), '') || '|' || coalesce((select string_agg(t::regtype::text, ',') from unnest(proargtypes) t), '') from pg_proc where proname = ${q(nom)} and pronamespace = 'public'::regnamespace`));
      const [type, set, noms, types] = infos.get(nom).split('|'); if (!type) return { statut: 404, corps: { code: 'PGRST202', message: nom } }; const N = noms.split(','), T = types.split(',');
      const l = Object.entries(args).map(([k, v]) => { const t = T[N.indexOf(k)]; if (!t) throw new Error(nom + ' : argument ' + k); return `${k} => ${t === 'jsonb' ? q(JSON.stringify(v)) : t.endsWith('[]') ? `array[${v.map(q).join(',')}]` : q(v)}::${t}`; }).join(', ');
      const r = await comme(id, set === 'true' ? `select coalesce(json_agg(x), '[]') from public.${nom}(${l}) x;` : `select ${type === 'void' ? '' : 'to_json('}public.${nom}(${l})${type === 'void' ? '' : ')'};`);
      return r.e ? erreur(r) : type === 'void' ? { statut: 204, corps: null } : { statut: 200, corps: JSON.parse(r.so || 'null') };
    },
    async fichier(id, methode, nom, corps) {
      if (methode === 'POST') { const r = await comme(id, `insert into storage.objects values ('club', ${q(nom)});`); if (r.e) return erreur(r); fichiers.set(nom, corps); return { statut: 200, corps: {} }; }
      const r = await comme(id, methode === 'DELETE' ? `delete from storage.objects where bucket_id = 'club' and name = ${q(nom)} returning 1;` : `select 1 from storage.objects where bucket_id = 'club' and name = ${q(nom)};`);
      if (r.e || r.so !== '1') return { statut: 400, corps: { error: 'not_found' } }; if (methode === 'DELETE') fichiers.delete(nom); return { statut: 200, corps: fichiers.get(nom), brut: true };
    },
    /* À brancher sur une page Playwright. */
    async route(r) {
      const req = r.request(), u = new URL(req.url()), id = (req.headers().authorization || '').replace('Bearer jeton-', '') || null, tetes = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
      if (req.method() === 'OPTIONS') return r.fulfill({ status: 200, headers: tetes }); if (f.panne) return r.abort();
      let x = { statut: 200, corps: [] }; const m = /^\/rest\/v1\/rpc\/(\w+)/.exec(u.pathname), o = /^\/storage\/v1\/object\/(?:authenticated\/)?club(?:\/(.+))?$/.exec(u.pathname);
      if (m) x = await f.rpc(id, m[1], JSON.parse(req.postData() || '{}'));
      else if (o && req.method() === 'DELETE') { for (const n of JSON.parse(req.postData()).prefixes) await f.fichier(id, 'DELETE', n); }
      else if (o) x = await f.fichier(id, req.method(), decodeURIComponent(o[1]), req.postDataBuffer());
      return x.brut ? r.fulfill({ status: 200, headers: tetes, contentType: 'image/jpeg', body: x.corps }) : r.fulfill({ status: x.statut, headers: tetes, contentType: 'application/json', body: x.statut === 204 ? '' : JSON.stringify(x.corps) });
    } };
  return f;
};
