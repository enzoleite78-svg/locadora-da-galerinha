// "Porteiro" da Biblioteca: lê bibliotecas da Steam (com a chave escondida),
// entrega dados básicos de jogos e guarda a fila de jogos ainda sem capricho.
// A fila guarda só o jogo e quantas pessoas o têm. Nunca guarda quem é a pessoa.

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS' };
const json = (obj, status = 200, extra = {}) => new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', ...CORS, ...extra } });
const erro = (codigo, msg, status = 400) => json({ erro: codigo, msg }, status);

async function steam(url) {
  const r = await fetch(url, { headers: { 'Accept': 'application/json' } });
  if (!r.ok) throw new Error('steam ' + r.status);
  return r.json();
}

async function resolverPerfil(txt, env) {
  txt = (txt || '').trim().replace(/\/+$/, '');
  let m = txt.match(/profiles\/(\d{17})/) || txt.match(/^(\d{17})$/);
  if (m) return m[1];
  m = txt.match(/\/id\/([^/?#]+)/);
  const vanity = m ? m[1] : txt;
  if (!/^[\w.-]{2,64}$/.test(vanity)) return null;
  const r = await steam(`https://api.steampowered.com/ISteamUser/ResolveVanityURL/v1/?key=${env.STEAM_KEY}&vanityurl=${encodeURIComponent(vanity)}`);
  return r?.response?.success === 1 ? r.response.steamid : null;
}

async function indiceCaprichados(env) {
  const r = await fetch(env.SITE + '/db/indice.json', { cf: { cacheTtl: 120, cacheEverything: true } });
  if (!r.ok) return null;
  const cap = new Set((await r.json()).map(Number));
  // edições repetidas (db/apelidos.json) contam como caprichadas se a edição principal estiver no banco
  try {
    const a = await fetch(env.SITE + '/db/apelidos.json', { cf: { cacheTtl: 300, cacheEverything: true } });
    if (a.ok) for (const [de, para] of Object.entries(await a.json())) if (cap.has(+para)) cap.add(+de);
  } catch (e) { }
  return cap;
}

async function sha256(t) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
}

async function biblioteca(url, env) {
  if (!env.STEAM_KEY) return erro('sem_chave', 'O servidor ainda não tem a chave da Steam.', 503);
  const id = await resolverPerfil(url.searchParams.get('perfil'), env);
  if (!id) return erro('nao_achei', 'Não achei esse perfil da Steam. Confira o link ou o nome.', 404);
  const [sum, own] = await Promise.all([
    steam(`https://api.steampowered.com/ISteamUser/GetPlayerSummaries/v2/?key=${env.STEAM_KEY}&steamids=${id}`),
    steam(`https://api.steampowered.com/IPlayerService/GetOwnedGames/v1/?key=${env.STEAM_KEY}&steamid=${id}&include_appinfo=1&include_played_free_games=1&format=json`)
  ]);
  const p = sum?.response?.players?.[0];
  const games = own?.response?.games;
  if (!games) return erro('privado', 'Os jogos desse perfil estão privados. Na Steam: Perfil → Editar perfil → Privacidade → "Detalhes dos jogos" como Público.', 403);
  const jogos = games.map(g => ({ id: g.appid, n: g.name, h: g.playtime_forever || 0, u: g.rtime_last_played || 0 }));

  // Coloca na fila os jogos que ainda não têm capricho
  try {
    const cap = await indiceCaprichados(env);
    if (!cap || cap.size < 50) throw new Error('índice indisponível'); // sem índice confiável, não mexe na fila
    const faltam = jogos.filter(g => !cap.has(g.id)).slice(0, 3000);
    if (faltam.length && env.DB) {
      const hash = await sha256('biblioteca:' + id);
      const visto = await env.DB.prepare('SELECT 1 FROM perfis WHERE hash = ?').bind(hash).first();
      const hoje = new Date().toISOString().slice(0, 10);
      const sql = visto
        ? 'INSERT OR IGNORE INTO fila (appid, nome, pessoas, entrou) VALUES (?, ?, 1, ?)'
        : 'INSERT INTO fila (appid, nome, pessoas, entrou) VALUES (?, ?, 1, ?) ON CONFLICT(appid) DO UPDATE SET pessoas = pessoas + 1';
      const st = env.DB.prepare(sql);
      for (let i = 0; i < faltam.length; i += 100)
        await env.DB.batch(faltam.slice(i, i + 100).map(g => st.bind(g.id, g.n, hoje)));
      await env.DB.prepare('INSERT OR REPLACE INTO perfis (hash, visto) VALUES (?, ?)').bind(hash, hoje).run();
    }
  } catch (e) { /* a fila nunca pode impedir a pessoa de ver a biblioteca */ }

  return json({ perfil: { id, nome: p?.personaname || 'Jogador', avatar: p?.avatarfull || '' }, jogos }, 200, { 'Cache-Control': 'public, max-age=300' });
}

async function jogo(appid, req, ctx) {
  const cache = caches.default;
  const chave = new Request(new URL(req.url).origin + '/jogo/' + appid);
  const hit = await cache.match(chave);
  if (hit) return hit;
  const r = await steam(`https://store.steampowered.com/api/appdetails?appids=${appid}&l=brazilian&cc=br`);
  const v = r?.[appid]?.data;
  if (!v) return erro('sem_dados', 'A Steam não tem página pra esse jogo.', 404);
  const cats = (v.categories || []).map(c => c.description.toLowerCase());
  const out = {
    id: appid, nome: v.name, tipo: v.type, desc: v.short_description || '', about: v.about_the_game || '',
    header: v.header_image, mc: v.metacritic?.score ?? null,
    dev: v.developers || [], pub: v.publishers || [], data: v.release_date?.date || '',
    generos: (v.genres || []).map(g => g.description),
    shots: (v.screenshots || []).slice(0, 8).map(s => s.path_full),
    trailers: (v.movies || []).slice(0, 6).map(m => ({ t: m.name, thumb: m.thumbnail, hls: m.hls_h264 || null, mp4: m.mp4?.max || null })),
    req: v.pc_requirements?.minimum || '', achiev: v.achievements?.total ?? null, controle: v.controller_support || null,
    coop: cats.some(c => c.includes('co-op') || c.includes('cooperativ')),
    multi: cats.some(c => c.includes('multi') || c.includes('pvp') || c.includes('jxj')),
    ptbr: /portugu[eê]s.{0,3}(do )?brasil|portuguese.{0,3}brazil/i.test(v.supported_languages || ''),
    gratis: !!v.is_free, dlcQtd: (v.dlc || []).length
  };
  const resp = json(out, 200, { 'Cache-Control': 'public, max-age=259200' });
  ctx.waitUntil(cache.put(chave, resp.clone()));
  return resp;
}

function autorizado(req, env) {
  return env.ADMIN && req.headers.get('Authorization') === 'Bearer ' + env.ADMIN;
}

// ---------- Entrar com a Steam (OpenID) e sessão assinada ----------
const STEAM_OPENID = 'https://steamcommunity.com/openid/login';
const b64u = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const deB64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
async function chaveHmac(env) {
  return crypto.subtle.importKey('raw', new TextEncoder().encode(env.SESSAO), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}
async function criarSessao(steamid, env) {
  const corpo = b64u(new TextEncoder().encode(JSON.stringify({ s: steamid, e: Date.now() + 90 * 864e5 })));
  const ass = await crypto.subtle.sign('HMAC', await chaveHmac(env), new TextEncoder().encode(corpo));
  return corpo + '.' + b64u(ass);
}
async function usuario(req, env) {
  const m = (req.headers.get('Authorization') || '').match(/^Bearer ([\w-]+)\.([\w-]+)$/);
  if (!m || !env.SESSAO) return null;
  const ok = await crypto.subtle.verify('HMAC', await chaveHmac(env), deB64u(m[2]), new TextEncoder().encode(m[1]));
  if (!ok) return null;
  const p = JSON.parse(new TextDecoder().decode(deB64u(m[1])));
  return p.e > Date.now() && /^\d{17}$/.test(p.s) ? p.s : null;
}
function voltaSegura(env, de) {
  return de && de.startsWith(env.SITE + '/') && !/[\s"'<>]/.test(de) ? de.split('#')[0] : env.SITE + '/';
}
function login(url, env) {
  const volta = new URL(url.origin + '/login/volta');
  volta.searchParams.set('de', voltaSegura(env, url.searchParams.get('de')));
  const p = new URLSearchParams({
    'openid.ns': 'http://specs.openid.net/auth/2.0', 'openid.mode': 'checkid_setup',
    'openid.return_to': volta.toString(), 'openid.realm': url.origin,
    'openid.identity': 'http://specs.openid.net/auth/2.0/identifier_select',
    'openid.claimed_id': 'http://specs.openid.net/auth/2.0/identifier_select'
  });
  return Response.redirect(STEAM_OPENID + '?' + p, 302);
}
async function loginVolta(url, env) {
  const q = url.searchParams;
  const de = voltaSegura(env, q.get('de'));
  const falhou = () => Response.redirect(de + '#login-falhou', 302);
  if (q.get('openid.mode') !== 'id_res' || q.get('openid.op_endpoint') !== STEAM_OPENID) return falhou();
  if (!(q.get('openid.return_to') || '').startsWith(url.origin + '/login/volta')) return falhou();
  const m = (q.get('openid.claimed_id') || '').match(/^https:\/\/steamcommunity\.com\/openid\/id\/(\d{17})$/);
  if (!m) return falhou();
  const conf = new URLSearchParams();
  for (const [k, v] of q) if (k.startsWith('openid.')) conf.set(k, v);
  conf.set('openid.mode', 'check_authentication');
  const r = await fetch(STEAM_OPENID, { method: 'POST', body: conf, headers: { 'Content-Type': 'application/x-www-form-urlencoded' } });
  if (!/is_valid\s*:\s*true/.test(await r.text())) return falhou();
  const id = m[1];
  try {
    const s = await steam(`https://api.steampowered.com/ISteamUser/GetPlayerSummaries/v2/?key=${env.STEAM_KEY}&steamids=${id}`);
    const p = s?.response?.players?.[0];
    await env.DB.prepare('INSERT OR REPLACE INTO usuarios (steamid, nome, avatar, atualizado) VALUES (?, ?, ?, ?)')
      .bind(id, p?.personaname || 'Jogador', p?.avatarfull || '', new Date().toISOString()).run();
  } catch (e) { }
  return Response.redirect(de + '#entrou=' + await criarSessao(id, env), 302);
}

// ---------- Notas ----------
async function eu(req, env) {
  const id = await usuario(req, env);
  if (!id) return erro('sem_login', 'Entre com a Steam.', 401);
  const u = await env.DB.prepare('SELECT steamid AS id, nome, avatar FROM usuarios WHERE steamid = ?').bind(id).first();
  return json(u || { id, nome: 'Jogador', avatar: '' });
}
async function darNota(req, env) {
  const id = await usuario(req, env);
  if (!id) return erro('sem_login', 'Entre com a Steam pra dar nota.', 401);
  const b = await req.json().catch(() => ({}));
  const appid = Math.trunc(+b.appid), nota = Math.trunc(+b.nota);
  const texto = String(b.texto || '').replace(/\s+/g, ' ').trim().slice(0, 280);
  if (!(appid > 0 && appid < 1e9)) return erro('invalido', 'Jogo inválido.');
  if (nota === 0) {
    await env.DB.prepare('DELETE FROM notas WHERE steamid = ? AND appid = ?').bind(id, appid).run();
    return json({ ok: true, removida: true });
  }
  if (!(nota >= 1 && nota <= 10)) return erro('invalido', 'A nota vai de 1 a 10.');
  await env.DB.prepare('INSERT OR REPLACE INTO notas (steamid, appid, nota, texto, data) VALUES (?, ?, ?, ?, ?)')
    .bind(id, appid, nota, texto, new Date().toISOString().slice(0, 10)).run();
  return json({ ok: true });
}
async function notasDoJogo(url, env) {
  const appid = Math.trunc(+url.searchParams.get('appid'));
  if (!(appid > 0)) return erro('invalido', 'Jogo inválido.');
  const { results } = await env.DB.prepare(
    'SELECT n.steamid AS id, u.nome, u.avatar, n.nota, n.texto, n.data FROM notas n LEFT JOIN usuarios u ON u.steamid = n.steamid WHERE n.appid = ? ORDER BY n.data DESC LIMIT 200'
  ).bind(appid).all();
  const media = results.length ? Math.round(results.reduce((s, r) => s + r.nota, 0) / results.length * 10) / 10 : null;
  return json({ media, total: results.length, notas: results });
}
async function notasDoPerfil(url, env) {
  const id = url.searchParams.get('steamid');
  if (!/^\d{17}$/.test(id || '')) return erro('invalido', 'Perfil inválido.');
  const { results } = await env.DB.prepare('SELECT appid, nota FROM notas WHERE steamid = ?').bind(id).all();
  return json(Object.fromEntries(results.map(r => [r.appid, r.nota])));
}
async function mediasGerais(env) {
  const { results } = await env.DB.prepare('SELECT appid, ROUND(AVG(nota), 1) AS media, COUNT(*) AS total FROM notas GROUP BY appid').all();
  return json(Object.fromEntries(results.map(r => [r.appid, [r.media, r.total]])), 200, { 'Cache-Control': 'public, max-age=60' });
}

export default {
  async fetch(req, env, ctx) {
    if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
    const url = new URL(req.url);
    try {
      if (url.pathname === '/biblioteca') return await biblioteca(url, env);
      const m = url.pathname.match(/^\/jogo\/(\d{1,9})$/);
      if (m) return await jogo(+m[1], req, ctx);
      if (url.pathname === '/login') return login(url, env);
      if (url.pathname === '/login/volta') return await loginVolta(url, env);
      if (url.pathname === '/eu') return await eu(req, env);
      if (url.pathname === '/nota' && req.method === 'POST') return await darNota(req, env);
      if (url.pathname === '/notas') return await notasDoJogo(url, env);
      if (url.pathname === '/notas/perfil') return await notasDoPerfil(url, env);
      if (url.pathname === '/notas/medias') return await mediasGerais(env);
      if (url.pathname === '/fila') {
        if (!autorizado(req, env)) return erro('sem_acesso', 'Senha errada.', 401);
        if (req.method === 'GET') {
          const { results } = await env.DB.prepare('SELECT appid, nome, pessoas, entrou FROM fila ORDER BY pessoas DESC, entrou').all();
          return json({ total: results.length, jogos: results });
        }
        if (req.method === 'POST') {
          const { remover = [] } = await req.json();
          const ids = remover.map(Number).filter(Number.isFinite);
          const st = env.DB.prepare('DELETE FROM fila WHERE appid = ?');
          for (let i = 0; i < ids.length; i += 100) await env.DB.batch(ids.slice(i, i + 100).map(x => st.bind(x)));
          return json({ removidos: ids.length });
        }
      }
      if (url.pathname === '/') return json({ ok: true, servico: 'Biblioteca de jogos' });
      return erro('nao_existe', 'Endereço não existe.', 404);
    } catch (e) {
      return erro('falha', 'Deu um erro falando com a Steam. Tenta de novo daqui a pouco.', 502);
    }
  }
};
