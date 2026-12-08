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
  const r = await fetch(env.SITE + '/db/indice.json', { cf: { cacheTtl: 300, cacheEverything: true } });
  if (!r.ok) return new Set();
  return new Set((await r.json()).map(Number));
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

export default {
  async fetch(req, env, ctx) {
    if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
    const url = new URL(req.url);
    try {
      if (url.pathname === '/biblioteca') return await biblioteca(url, env);
      const m = url.pathname.match(/^\/jogo\/(\d{1,9})$/);
      if (m) return await jogo(+m[1], req, ctx);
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
