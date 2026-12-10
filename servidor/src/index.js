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
  const pedido = (url.searchParams.get('perfil') || '').trim().toLowerCase().replace(/^@/, 'u_');
  if (/^u_[a-z0-9_.]{3,20}$/.test(pedido)) {
    const u = await env.DB.prepare('SELECT steamid AS id, nome, avatar, ra FROM usuarios WHERE steamid = ?').bind(pedido).first();
    if (!u) return erro('nao_achei', 'Não achei esse usuário do site.', 404);
    return json({ perfil: { ...u, semSteam: true }, jogos: [] }, 200, { 'Cache-Control': 'no-store' });
  }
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

  const ra = env.DB ? (await env.DB.prepare('SELECT ra FROM usuarios WHERE steamid = ?').bind(id).first().catch(() => null))?.ra || null : null;
  return json({ perfil: { id, nome: p?.personaname || 'Jogador', avatar: p?.avatarfull || '', ra }, jogos }, 200, { 'Cache-Control': 'public, max-age=300' });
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
// Conta da Steam: id de 17 números. Conta do site (usuário e senha): "u_" + nome de usuário.
const ID_CONTA = /^(\d{17}|u_[a-z0-9_.]{3,20})$/;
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
  return p.e > Date.now() && ID_CONTA.test(p.s) ? p.s : null;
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
    await env.DB.prepare('INSERT INTO usuarios (steamid, nome, avatar, atualizado) VALUES (?, ?, ?, ?) ON CONFLICT(steamid) DO UPDATE SET nome = excluded.nome, avatar = excluded.avatar, atualizado = excluded.atualizado')
      .bind(id, p?.personaname || 'Jogador', p?.avatarfull || '', new Date().toISOString()).run();
  } catch (e) { }
  return Response.redirect(de + '#entrou=' + await criarSessao(id, env), 302);
}

// ---------- Notas ----------
async function eu(req, env) {
  const id = await usuario(req, env);
  if (!id) return erro('sem_login', 'Entre na sua conta.', 401);
  const u = await env.DB.prepare('SELECT steamid AS id, nome, avatar, ra FROM usuarios WHERE steamid = ?').bind(id).first();
  return json({ ...(u || { id, nome: 'Jogador', avatar: '' }), tipo: id.startsWith('u_') ? 'senha' : 'steam' });
}
const idJogo = v => { const n = Math.trunc(+v); if (n > 0 && n < 1e9) return n; return /^[a-z0-9]{2,5}-[a-z0-9-]{1,80}$/.test(String(v || '')) ? String(v) : null; };
async function darNota(req, env) {
  const id = await usuario(req, env);
  if (!id) return erro('sem_login', 'Entre na sua conta pra dar nota.', 401);
  const b = await req.json().catch(() => ({}));
  const appid = idJogo(b.appid), nota = Math.trunc(+b.nota);
  const texto = String(b.texto || '').replace(/\s+/g, ' ').trim().slice(0, 280);
  if (!appid) return erro('invalido', 'Jogo inválido.');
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
  const appid = idJogo(url.searchParams.get('appid'));
  if (!appid) return erro('invalido', 'Jogo inválido.');
  const { results } = await env.DB.prepare(
    'SELECT n.steamid AS id, u.nome, u.avatar, n.nota, n.texto, n.data FROM notas n LEFT JOIN usuarios u ON u.steamid = n.steamid WHERE n.appid = ? ORDER BY n.data DESC LIMIT 200'
  ).bind(appid).all();
  const media = results.length ? Math.round(results.reduce((s, r) => s + r.nota, 0) / results.length * 10) / 10 : null;
  return json({ media, total: results.length, notas: results });
}
async function notasDoPerfil(url, env) {
  const id = url.searchParams.get('steamid');
  if (!ID_CONTA.test(id || '')) return erro('invalido', 'Perfil inválido.');
  const { results } = await env.DB.prepare('SELECT appid, nota FROM notas WHERE steamid = ?').bind(id).all();
  return json(Object.fromEntries(results.map(r => [r.appid, r.nota])));
}
async function mediasGerais(env) {
  const { results } = await env.DB.prepare('SELECT appid, ROUND(AVG(nota), 1) AS media, COUNT(*) AS total FROM notas GROUP BY appid').all();
  return json(Object.fromEntries(results.map(r => [r.appid, [r.media, r.total]])), 200, { 'Cache-Control': 'public, max-age=60' });
}

// ---------- RetroAchievements ----------
// A chave do RA fica só aqui no servidor (segredo RA_KEY). O site manda o nome de usuário e o jogo.
const RA = 'https://retroachievements.org/API/';
const RA_CONSOLES = { nes: 'NES/Famicom', snes: 'SNES/Super Famicom', gb: 'Game Boy', gbc: 'Game Boy Color', psx: 'PlayStation', ps2: 'PlayStation 2', ps3: 'PlayStation 3', psp: 'PlayStation Portable', vita: 'PlayStation Vita', n64: 'Nintendo 64', gc: 'GameCube', wii: 'Wii', wiiu: 'Wii U', nds: 'Nintendo DS', n3ds: 'Nintendo 3DS', gba: 'Game Boy Advance', x360: 'Xbox 360' };
const okUsuarioRA = u => /^[A-Za-z0-9_]{2,32}$/.test(u || '');
async function raGet(env, ep, params) {
  const r = await fetch(RA + ep + '?' + new URLSearchParams({ y: env.RA_KEY, ...params }), { headers: { 'User-Agent': 'LocadoraDaGalerinha/1.0' } });
  if (!r.ok) throw new Error('ra ' + r.status);
  return r.json();
}
// Respostas que mudam pouco ficam guardadas no cache do Cloudflare
async function raCache(env, ctx, chave, horas, buscar) {
  const req = new Request('https://cache.local/ra/' + encodeURIComponent(chave));
  const hit = await caches.default.match(req);
  if (hit) return hit.json();
  const dados = await buscar();
  ctx.waitUntil(caches.default.put(req, new Response(JSON.stringify(dados), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=' + horas * 3600 } })));
  return dados;
}
const normRA = s => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/&/g, ' and ').replace(/\b(the|a|of)\b/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
async function raConsoleId(env, ctx, plat) {
  const nome = RA_CONSOLES[plat]; if (!nome) return null;
  const lista = await raCache(env, ctx, 'consoles', 24 * 7, () => raGet(env, 'API_GetConsoleIDs.php', { g: 1 }));
  const c = lista.find(c => (c.Name || c.name) === nome);
  return c ? (c.ID ?? c.id) : null;
}
async function raAcharJogo(env, ctx, plat, titulo) {
  const cid = await raConsoleId(env, ctx, plat);
  if (!cid) return { semConsole: true };
  const jogos = await raCache(env, ctx, 'lista-' + cid, 24 * 3, async () =>
    (await raGet(env, 'API_GetGameList.php', { i: cid, f: 1 })).map(g => [g.ID ?? g.id, g.Title ?? g.title]).filter(g => !/^~/.test(g[1])));
  const alvo = normRA(titulo), pal = new Set(alvo.split(' '));
  let melhor = null, nota = 0;
  for (const [id, t] of jogos) {
    const n = normRA(t.replace(/\s*\|.*$/, ''));
    let s = n === alvo ? 100 : 0;
    if (!s) { const p = n.split(' '); const comuns = p.filter(x => pal.has(x)).length; s = comuns / Math.max(p.length, pal.size) * 90; }
    if (s > nota) { nota = s; melhor = id; }
  }
  return nota >= 60 ? { id: melhor } : { semJogo: true };
}
async function raJogo(url, env, ctx) {
  if (!env.RA_KEY) return erro('sem_chave', 'O servidor ainda não tem a chave do RetroAchievements.', 503);
  const plat = url.searchParams.get('plat'), u = url.searchParams.get('u');
  let id = Math.trunc(+url.searchParams.get('id')) || null;
  if (!id) {
    const achado = await raAcharJogo(env, ctx, plat, String(url.searchParams.get('titulo') || '').slice(0, 120));
    if (achado.semConsole) return json({ semConquistas: true, motivo: 'O RetroAchievements ainda não tem conquistas pra esse console.' });
    if (achado.semJogo) return json({ semConquistas: true, motivo: 'Não achei esse jogo no RetroAchievements (pode não ter conquistas ainda).' });
    id = achado.id;
  }
  const d = okUsuarioRA(u)
    ? await raGet(env, 'API_GetGameInfoAndUserProgress.php', { g: id, u })
    : await raCache(env, ctx, 'jogo-' + id, 24, () => raGet(env, 'API_GetGameExtended.php', { i: id }));
  const ach = Object.values(d.Achievements || {}).sort((a, b) => (a.DisplayOrder - b.DisplayOrder) || (a.ID - b.ID));
  const jogadores = d.NumDistinctPlayers || d.NumDistinctPlayersCasual || 0;
  return json({
    jogo: { id, titulo: d.Title, console: d.ConsoleName, icone: d.ImageIcon ? 'https://media.retroachievements.org' + d.ImageIcon : '' },
    usuario: okUsuarioRA(u) ? u : null,
    total: ach.length, feitas: d.NumAwardedToUser ?? null, feitasHard: d.NumAwardedToUserHardcore ?? null,
    pontos: ach.reduce((s, a) => s + (a.Points || 0), 0),
    conquistas: ach.map(a => ({
      t: a.Title, d: a.Description, p: a.Points, b: a.BadgeName,
      ganho: a.DateEarned || null, hard: a.DateEarnedHardcore || null,
      raro: jogadores ? Math.round((a.NumAwarded || 0) / jogadores * 100) : null
    }))
  }, 200, { 'Cache-Control': okUsuarioRA(u) ? 'no-store' : 'public, max-age=3600' });
}
async function raConta(req, env) {
  const id = await usuario(req, env);
  if (!id) return erro('sem_login', 'Entre na sua conta primeiro.', 401);
  const b = await req.json().catch(() => ({}));
  const u = String(b.usuario || '').trim();
  if (!u) { await env.DB.prepare('UPDATE usuarios SET ra = NULL WHERE steamid = ?').bind(id).run(); return json({ ok: true, ra: null }); }
  if (!okUsuarioRA(u)) return erro('invalido', 'Nome de usuário do RetroAchievements inválido.');
  if (!env.RA_KEY) return erro('sem_chave', 'O servidor ainda não tem a chave do RetroAchievements.', 503);
  const p = await raGet(env, 'API_GetUserProfile.php', { u }).catch(() => null);
  const nome = p?.User || p?.user;
  if (!nome) return erro('nao_achei', 'Não achei esse usuário no RetroAchievements.', 404);
  await env.DB.prepare('UPDATE usuarios SET ra = ? WHERE steamid = ?').bind(nome, id).run();
  return json({ ok: true, ra: nome, pontos: p.TotalPoints ?? null, foto: p.UserPic ? 'https://media.retroachievements.org' + p.UserPic : '' });
}

// ---------- Conta do site (usuário e senha) ----------
// A senha nunca é guardada: só um "hash" PBKDF2 com sal aleatório.
const okLogin = l => /^[a-z0-9_.]{3,20}$/.test(l);
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
async function hashSenha(senha, salHex) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(senha), 'PBKDF2', false, ['deriveBits']);
  const sal = Uint8Array.from(salHex.match(/../g), h => parseInt(h, 16));
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: sal, iterations: 100000 }, k, 256));
}
function iguais(a, b) { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; }
// Limite de tentativas (senha errada, contas criadas pelo mesmo endereço)
async function limite(env, chave, max, minutos) {
  const r = await env.DB.prepare('SELECT n, desde FROM tentativas WHERE chave = ?').bind(chave).first();
  if (!r || Date.now() - Date.parse(r.desde) > minutos * 60000) return false;
  return r.n >= max;
}
async function contar(env, chave, minutos) {
  const agora = new Date().toISOString();
  const r = await env.DB.prepare('SELECT n, desde FROM tentativas WHERE chave = ?').bind(chave).first();
  if (!r || Date.now() - Date.parse(r.desde) > minutos * 60000) await env.DB.prepare('INSERT OR REPLACE INTO tentativas (chave, n, desde) VALUES (?, 1, ?)').bind(chave, agora).run();
  else await env.DB.prepare('UPDATE tentativas SET n = n + 1 WHERE chave = ?').bind(chave).run();
}
async function criarConta(req, env) {
  const b = await req.json().catch(() => ({}));
  const login = String(b.login || '').trim().toLowerCase(), senha = String(b.senha || '');
  const nome = String(b.nome || '').replace(/\s+/g, ' ').trim().slice(0, 30) || login;
  if (!okLogin(login)) return erro('invalido', 'O usuário precisa ter de 3 a 20 letras, números, ponto ou _ (sem espaço).');
  if (senha.length < 6 || senha.length > 128) return erro('invalido', 'A senha precisa ter pelo menos 6 caracteres.');
  const ip = await sha256('ip:' + (req.headers.get('CF-Connecting-IP') || ''));
  if (await limite(env, 'criar:' + ip, 5, 24 * 60)) return erro('calma', 'Muitas contas criadas daqui hoje. Tenta amanhã.', 429);
  const id = 'u_' + login;
  if (await env.DB.prepare('SELECT 1 FROM senhas WHERE id = ?').bind(id).first()) return erro('existe', 'Esse usuário já existe. Escolha outro.', 409);
  const sal = hex(crypto.getRandomValues(new Uint8Array(16)));
  const agora = new Date().toISOString();
  await env.DB.batch([
    env.DB.prepare('INSERT INTO senhas (id, hash, sal, criado) VALUES (?, ?, ?, ?)').bind(id, await hashSenha(senha, sal), sal, agora),
    env.DB.prepare('INSERT INTO usuarios (steamid, nome, avatar, atualizado) VALUES (?, ?, ?, ?) ON CONFLICT(steamid) DO UPDATE SET nome = excluded.nome').bind(id, nome, '', agora)
  ]);
  await contar(env, 'criar:' + ip, 24 * 60);
  return json({ ok: true, sessao: await criarSessao(id, env) });
}
async function entrarConta(req, env) {
  const b = await req.json().catch(() => ({}));
  const login = String(b.login || '').trim().toLowerCase(), senha = String(b.senha || '');
  const id = 'u_' + login;
  if (!okLogin(login) || !senha) return erro('errado', 'Usuário ou senha errados.', 401);
  if (await limite(env, 'entrar:' + id, 8, 15)) return erro('calma', 'Muitas tentativas erradas. Espere 15 minutos.', 429);
  const r = await env.DB.prepare('SELECT hash, sal FROM senhas WHERE id = ?').bind(id).first();
  if (!r || !iguais(await hashSenha(senha, r.sal), r.hash)) { await contar(env, 'entrar:' + id, 15); return erro('errado', 'Usuário ou senha errados.', 401); }
  await env.DB.prepare('DELETE FROM tentativas WHERE chave = ?').bind('entrar:' + id).run();
  return json({ ok: true, sessao: await criarSessao(id, env) });
}
async function trocarSenha(req, env) {
  const id = await usuario(req, env);
  if (!id || !id.startsWith('u_')) return erro('sem_login', 'Entre com usuário e senha primeiro.', 401);
  const b = await req.json().catch(() => ({}));
  const nova = String(b.nova || '');
  if (nova.length < 6 || nova.length > 128) return erro('invalido', 'A senha nova precisa ter pelo menos 6 caracteres.');
  const r = await env.DB.prepare('SELECT hash, sal FROM senhas WHERE id = ?').bind(id).first();
  if (!r || !iguais(await hashSenha(String(b.atual || ''), r.sal), r.hash)) return erro('errado', 'A senha atual está errada.', 401);
  const sal = hex(crypto.getRandomValues(new Uint8Array(16)));
  await env.DB.prepare('UPDATE senhas SET hash = ?, sal = ? WHERE id = ?').bind(await hashSenha(nova, sal), sal, id).run();
  return json({ ok: true });
}
async function mudarNome(req, env) {
  const id = await usuario(req, env);
  if (!id || !id.startsWith('u_')) return erro('sem_login', 'Só contas com usuário e senha mudam o nome aqui.', 401);
  const b = await req.json().catch(() => ({}));
  const nome = String(b.nome || '').replace(/\s+/g, ' ').trim().slice(0, 30);
  if (!nome) return erro('invalido', 'Escreva um nome.');
  await env.DB.prepare('UPDATE usuarios SET nome = ? WHERE steamid = ?').bind(nome, id).run();
  return json({ ok: true, nome });
}

// ---------- Coleção (jogos de console) e marcas (zerado / quero jogar) de cada conta ----------
async function meus(req, env) {
  const id = await usuario(req, env);
  if (!id) return erro('sem_login', 'Entre na sua conta.', 401);
  return json(await colecaoDe(env, id), 200, { 'Cache-Control': 'no-store' });
}
async function colecaoDe(env, id) {
  const [c, m] = await env.DB.batch([
    env.DB.prepare('SELECT jogo FROM colecao WHERE conta = ? ORDER BY quando').bind(id),
    env.DB.prepare('SELECT jogo, marca FROM marcas WHERE conta = ?').bind(id)
  ]);
  return { jogos: c.results.map(r => r.jogo), marcas: Object.fromEntries(m.results.map(r => [r.jogo, r.marca])) };
}
async function colecaoPublica(url, env) {
  const id = url.searchParams.get('perfil');
  if (!ID_CONTA.test(id || '')) return erro('invalido', 'Perfil inválido.');
  return json(await colecaoDe(env, id), 200, { 'Cache-Control': 'public, max-age=30' });
}
async function mexerColecao(req, env) {
  const id = await usuario(req, env);
  if (!id) return erro('sem_login', 'Entre na sua conta pra montar sua coleção.', 401);
  const b = await req.json().catch(() => ({}));
  const jogos = (Array.isArray(b.jogos) ? b.jogos : [b.jogo]).map(idJogo).filter(x => typeof x === 'string').slice(0, 200);
  if (!jogos.length) return erro('invalido', 'Jogo inválido.');
  if (b.tem) {
    const n = (await env.DB.prepare('SELECT COUNT(*) AS n FROM colecao WHERE conta = ?').bind(id).first()).n;
    if (n + jogos.length > 3000) return erro('cheio', 'A coleção chegou no limite de 3000 jogos.');
    const agora = new Date().toISOString();
    await env.DB.batch(jogos.map(j => env.DB.prepare('INSERT OR IGNORE INTO colecao (conta, jogo, quando) VALUES (?, ?, ?)').bind(id, j, agora)));
  } else await env.DB.batch(jogos.map(j => env.DB.prepare('DELETE FROM colecao WHERE conta = ? AND jogo = ?').bind(id, j)));
  return json({ ok: true });
}
async function marcar(req, env) {
  const id = await usuario(req, env);
  if (!id) return erro('sem_login', 'Entre na sua conta pra marcar seus jogos.', 401);
  const b = await req.json().catch(() => ({}));
  const lista = b.marcas && typeof b.marcas === 'object' ? Object.entries(b.marcas).slice(0, 5000) : [[b.jogo, b.marca]];
  const st = [];
  for (const [j0, m] of lista) {
    const j = idJogo(j0); if (j === null) continue;
    st.push(m === 'z' || m === 'w'
      ? env.DB.prepare('INSERT OR REPLACE INTO marcas (conta, jogo, marca) VALUES (?, ?, ?)').bind(id, String(j), m)
      : env.DB.prepare('DELETE FROM marcas WHERE conta = ? AND jogo = ?').bind(id, String(j)));
  }
  if (!st.length) return erro('invalido', 'Jogo inválido.');
  for (let i = 0; i < st.length; i += 100) await env.DB.batch(st.slice(i, i + 100));
  return json({ ok: true });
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
      if (req.method === 'POST' && url.pathname === '/conta/criar') return await criarConta(req, env);
      if (req.method === 'POST' && url.pathname === '/conta/entrar') return await entrarConta(req, env);
      if (req.method === 'POST' && url.pathname === '/conta/senha') return await trocarSenha(req, env);
      if (req.method === 'POST' && url.pathname === '/conta/nome') return await mudarNome(req, env);
      if (url.pathname === '/meus') return await meus(req, env);
      if (url.pathname === '/colecao' && req.method === 'POST') return await mexerColecao(req, env);
      if (url.pathname === '/colecao') return await colecaoPublica(url, env);
      if (url.pathname === '/marca' && req.method === 'POST') return await marcar(req, env);
      if (url.pathname === '/nota' && req.method === 'POST') return await darNota(req, env);
      if (url.pathname === '/notas') return await notasDoJogo(url, env);
      if (url.pathname === '/notas/perfil') return await notasDoPerfil(url, env);
      if (url.pathname === '/ra/jogo') return await raJogo(url, env, ctx);
      if (url.pathname === '/ra/conta' && req.method === 'POST') return await raConta(req, env);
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
