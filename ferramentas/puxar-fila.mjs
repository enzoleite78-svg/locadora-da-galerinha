// 1º passo do capricho: lê a fila no servidor e baixa os dados da Steam + trailers dos jogos pendentes.
// Uso: node ferramentas/puxar-fila.mjs [quantidade=40]
// Gera ferramentas/trabalho/pendentes.json (dados completos) e resumo.md (pra ler e escrever o capricho).
import path from 'path'; import fs from 'fs';
import { TRAB, db, lerJSON, gravarJSON, segredos, getJSON, sleep, limparNome, trailersYT } from './comum.mjs';
import { descreverDLCs } from './dlcs.mjs';

const limite = +process.argv[2] || 40;
const { api, admin } = segredos();
const fila = (await getJSON(api + '/fila', { headers: { Authorization: 'Bearer ' + admin } })).jogos;
const banco = lerJSON(db('jogos.json'), {});
const fPend = path.join(TRAB, 'pendentes.json');
const pend = lerJSON(fPend, {});
const apel = lerJSON(db('apelidos.json'), {});
const jaFeitos = fila.filter(g => banco[g.appid] || banco[apel[g.appid]]).map(g => g.appid);
if (jaFeitos.length) await getJSON(api + '/fila', { method: 'POST', headers: { Authorization: 'Bearer ' + admin, 'Content-Type': 'application/json' }, body: JSON.stringify({ remover: jaFeitos }) });
const todo = fila.filter(g => !jaFeitos.includes(g.appid)).slice(0, limite);
console.log(`Fila: ${fila.length} jogos (${jaFeitos.length} já caprichados, tirados da fila). Puxando ${todo.length}.`);

for (const [i, g] of todo.entries()) {
  if (pend[g.appid]?.ok) continue;
  const id = g.appid;
  const a = await getJSON(`https://store.steampowered.com/api/appdetails?appids=${id}&l=brazilian&cc=br`).catch(() => null);
  const v = a?.[id]?.data;
  if (!v) { pend[id] = { ok: true, semDados: true, nome: g.nome, pessoas: g.pessoas }; console.log(`  ${i + 1}/${todo.length} ${g.nome}: Steam não tem página`); gravarJSON(fPend, pend); continue; }
  await sleep(1500);
  let dlcs = [];
  if ((v.dlc || []).length) {
    const x = await getJSON(`https://store.steampowered.com/api/dlcforapp/?appid=${id}&l=brazilian&cc=br`).catch(() => null);
    dlcs = (x?.dlc || []).map(z => ({ id: z.id, n: limparNome(z.name), img: z.header_image, data: z.release_date?.date }));
    await sleep(1500);
    await descreverDLCs({ dlcs });
  }
  const yt = await trailersYT(v.name);
  const cats = (v.categories || []).map(c => c.description);
  pend[id] = {
    ok: true, pessoas: g.pessoas, nome: limparNome(v.name), tipo: v.type,
    desc: limparNome(v.short_description).replace(/&quot;/g, '"').replace(/&amp;/g, '&'),
    mc: v.metacritic?.score ?? null, dev: v.developers || [], pub: v.publishers || [], data: v.release_date?.date || '',
    generos: (v.genres || []).map(x => x.description), cats,
    ptbr: /portugu[eê]s.{0,3}(do )?brasil/i.test(v.supported_languages || ''), gratis: !!v.is_free, header: v.header_image,
    extra: { about: v.about_the_game || v.detailed_description || '', shots: (v.screenshots || []).slice(0, 8).map(s => s.path_full), req: v.pc_requirements?.minimum || '', achiev: v.achievements?.total ?? null, controle: v.controller_support || null, dlcs, yt }
  };
  gravarJSON(fPend, pend);
  console.log(`  ${i + 1}/${todo.length} ${v.name} (${yt.length} vídeos, ${dlcs.length} DLCs)`);
  await sleep(3000);
}

// Resumo pra escrever o capricho
const semTexto = t => t.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const linhas = ['# Jogos pendentes de capricho', '', 'Escreva o capricho em ferramentas/trabalho/caprichos.json (formato no LEIA-ME.md).', ''];
for (const [id, p] of Object.entries(pend)) {
  if (banco[id]) continue;
  if (p.semDados) { linhas.push(`## ${id} · ${p.nome}`, 'SEM PÁGINA NA STEAM (provavelmente removido ou ferramenta). Pode ignorar ou caprichar com o que souber.', ''); continue; }
  const e = p.extra;
  const dl = e.dlcs.filter(d => !/soundtrack|trilha|\bost\b|artbook|art book|wallpaper/i.test(d.n));
  linhas.push(`## ${id} · ${p.nome}`,
    `Tipo: ${p.tipo} · Lançamento: ${p.data} · Dev: ${p.dev.join(', ')} · Pub: ${p.pub.join(', ')} · Metacritic: ${p.mc ?? '—'} · PT-BR: ${p.ptbr ? 'sim' : 'não'} · Pessoas com o jogo: ${p.pessoas}`,
    `Gêneros: ${p.generos.join(', ')} · Recursos: ${p.cats.filter(c => /co-?op|cooperativ|multi|pvp|online|tela/i.test(c)).join(', ') || '—'}`,
    `Steam: ${p.desc}`,
    `Sobre (trecho): ${semTexto(e.about).slice(0, 700)}`,
    `DLCs (${dl.length}): ${dl.slice(0, 25).map(d => d.d ? `${d.n} (${d.d.slice(0, 90)})` : d.n).join(' | ') || '—'}`, '');
}
fs.writeFileSync(path.join(TRAB, 'resumo.md'), linhas.join('\n'));
console.log('Pronto. Leia ferramentas/trabalho/resumo.md');
