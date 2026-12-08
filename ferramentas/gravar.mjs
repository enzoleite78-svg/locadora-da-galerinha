// 2º passo do capricho: junta o que foi escrito em caprichos.json com os dados da Steam,
// grava no banco do site, publica no GitHub e tira os jogos da fila.
// Uso: node ferramentas/gravar.mjs            (grava, publica e limpa a fila)
//      node ferramentas/gravar.mjs --teste    (só confere, não grava nada)
import fs from 'fs'; import path from 'path'; import { execFileSync } from 'child_process';
import { REPO, TRAB, db, lerJSON, gravarJSON, segredos, getJSON, limparNome } from './comum.mjs';

const teste = process.argv.includes('--teste');
const caps = lerJSON(path.join(TRAB, 'caprichos.json'), null);
if (!caps) throw new Error('Não achei ferramentas/trabalho/caprichos.json');
const pend = lerJSON(path.join(TRAB, 'pendentes.json'), {});
const banco = lerJSON(db('jogos.json'), {});
const cats = new Set(lerJSON(db('categorias.json'), []).map(c => c[0]));
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const ordem = d => { const m = (d || '').match(/(\d{1,2})\/(\w+)\.?\/(\d{4})/); return m ? (+m[3]) * 10000 + (MESES.indexOf(m[2].slice(0, 3).toLowerCase()) + 1) * 100 + (+m[1]) : 99999999; };

const erros = [], prontos = [];
for (const [id, c] of Object.entries(caps)) {
  const p = pend[id] || {};
  const nome = c.nome || p.nome;
  if (!nome) erros.push(`${id}: sem nome (não está em pendentes.json; coloque "nome")`);
  if (!cats.has(c.cat)) erros.push(`${id} ${nome}: estilo "${c.cat}" não existe`);
  if (!['AAA', 'AA', 'Indie', 'Software'].includes(c.porte)) erros.push(`${id} ${nome}: porte deve ser AAA, AA, Indie ou Software`);
  if (!c.oque || !c.horas) erros.push(`${id} ${nome}: falta "oque" ou "horas"`);
  if (c.dlc && !c.dlc.every(d => Array.isArray(d) && d.length === 3)) erros.push(`${id} ${nome}: cada DLC é [nome, o que adiciona, tempo]`);
  prontos.push([id, c, p, nome]);
}
if (erros.length) { console.log('Corrija antes de gravar:\n- ' + erros.join('\n- ')); process.exit(1); }
console.log(`${prontos.length} jogos conferidos.`);
if (teste) process.exit(0);

for (const [id, c, p, nome] of prontos) {
  const cats2 = p.cats || [];
  let cover = null;
  try {
    const r = await fetch(`https://shared.cloudflare.steamstatic.com/store_item_assets/steam/apps/${id}/library_600x900.jpg`);
    if (r.ok && (r.headers.get('content-type') || '').includes('image')) { fs.writeFileSync(path.join(REPO, 'capas', id + '.jpg'), Buffer.from(await r.arrayBuffer())); cover = `capas/${id}.jpg`; }
  } catch { }
  banco[id] = {
    id: +id, nome: limparNome(nome), steam: limparNome(p.nome || nome), pasta: '', cat: c.cat, porte: c.porte, oque: c.oque, horas: c.horas, obs: c.obs || '',
    dlc: c.dlc || [], serie: c.serie || '', mc: p.mc ?? c.mc ?? null, mcAprox: p.mc == null && c.mc != null,
    dev: p.dev || [], pub: p.pub || [], data: p.data || '', ord: ordem(p.data), desc: p.desc || '', generos: p.generos || [],
    coop: c.coop ?? cats2.some(t => /co-?op|cooperativ/i.test(t)), multi: c.multi ?? cats2.some(t => /multijogador|multiplayer|pvp|jxj/i.test(t)),
    ptbr: c.ptbr ?? !!p.ptbr, gratis: c.gratis ?? !!p.gratis, cover, header: p.header || `https://shared.cloudflare.steamstatic.com/store_item_assets/steam/apps/${id}/header.jpg`
  };
  if (p.extra) gravarJSON(db(`detalhes/${id}.json`), p.extra);
}
gravarJSON(db('jogos.json'), banco);
gravarJSON(db('indice.json'), Object.keys(banco).map(Number));

// Atualiza a lista salva do dono (usada quando a Steam não responde)
const { api, admin } = segredos();
try {
  const dono = fs.readFileSync(path.join(REPO, 'config.js'), 'utf8').match(/dono:\s*'(\d+)'/)[1];
  const b = await getJSON(`${api}/biblioteca?perfil=${dono}`);
  const apel = lerJSON(db('apelidos.json'), {});
  const salvos = new Set(lerJSON(db('minha-biblioteca.json'), []).map(Number));
  b.jogos.forEach(g => salvos.add(+(apel[g.id] || g.id)));
  gravarJSON(db('minha-biblioteca.json'), [...salvos]);
} catch (e) { console.log('Aviso: não atualizei a lista salva do dono (' + e.message + ')'); }

const git = (...a) => execFileSync('git', a, { cwd: REPO, stdio: 'inherit' });
git('add', '-A');
git('commit', '-q', '-m', `Capricho em ${prontos.length} jogos\n\n${prontos.map(x => '- ' + x[3]).join('\n')}\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`);
git('push', '-q');

const ids = prontos.map(x => +x[0]);
const r = await getJSON(api + '/fila', { method: 'POST', headers: { Authorization: 'Bearer ' + admin, 'Content-Type': 'application/json' }, body: JSON.stringify({ remover: ids }) });
console.log(`Publicado e ${r.removidos} jogos tirados da fila.`);

const feitos = path.join(TRAB, 'feitos'); fs.mkdirSync(feitos, { recursive: true });
fs.renameSync(path.join(TRAB, 'caprichos.json'), path.join(feitos, `caprichos-${Date.now()}.json`));
for (const id of ids) delete pend[id];
gravarJSON(path.join(TRAB, 'pendentes.json'), pend);
