// Busca na Wikipedia/Wikidata os dados de cada jogo de trabalho/catalogo-lista.json
// e guarda em trabalho/catalogo-wiki.json (dá pra parar e continuar: só busca o que falta).
import path from 'path';
import { TRAB, lerJSON, gravarJSON, sleep } from './comum.mjs';
const UA = { 'User-Agent': 'LocadoraDaGalerinha/1.0 (catalogo de jogos; script pessoal)' };
const EN = { nes: 'NES', snes: 'Super NES', n64: 'Nintendo 64', gc: 'GameCube', gb: 'Game Boy', gbc: 'Game Boy Color', gba: 'Game Boy Advance', nds: 'Nintendo DS', n3ds: 'Nintendo 3DS', wii: 'Wii', wiiu: 'Wii U', nsw: 'Nintendo Switch', nsw2: 'Nintendo Switch 2' };
const QPLAT = { nes: 'Q172742', snes: 'Q183259', n64: 'Q184839', gc: 'Q182172', gb: 'Q186437', gbc: 'Q203992', gba: 'Q188642', nds: 'Q170323', n3ds: 'Q203597', wii: 'Q8079', wiiu: 'Q56942', nsw: 'Q19610114' };
let ultimo = 0;
async function api(base, p, t = 0) {
  const espera = 2000 - (Date.now() - ultimo); if (espera > 0) await sleep(espera); ultimo = Date.now();
  try {
    const r = await fetch(base + '?' + new URLSearchParams({ format: 'json', formatversion: 2, maxlag: 5, ...p }), { headers: UA, signal: AbortSignal.timeout(30000) });
    const txt = await r.text();
    if (r.status === 429 || /too many requests/i.test(txt)) throw new Error('limite');
    const d = JSON.parse(txt); if (d.error?.code === 'maxlag') throw new Error('maxlag');
    return d;
  } catch (e) { if (t > 8) throw e; console.log('  esperando a Wikipedia (' + e.message + ')...'); await sleep(30000 * (t + 1)); return api(base, p, t + 1); }
}
// Primeiro tenta o título exato (50 por vez), que resolve a maioria sem busca
async function exatos(lista) {
  const achados = {};
  for (let i = 0; i < lista.length; i += 16) {
    const lote = lista.slice(i, i + 16);
    const tit = new Set(); lote.forEach(e => { const n = e.nome.replace(/ – Nintendo Switch 2 Edition.*$/, ''); tit.add(n); tit.add(n + ' (video game)'); });
    const d = await api(WP, { action: 'query', titles: [...tit].join('|'), prop: 'templates|pageprops', tltemplates: 'Template:Infobox video game', tllimit: 500, ppprop: 'wikibase_item|disambiguation', redirects: 1 });
    const red = {}; for (const r of [...(d.query?.normalized || []), ...(d.query?.redirects || [])]) red[r.from] = r.to;
    const seg = x => { let y = x; for (let k = 0; k < 3 && red[y]; k++) y = red[y]; return y; };
    const pag = Object.fromEntries((d.query?.pages || []).filter(p => !p.missing).map(p => [p.title, p]));
    for (const e of lote) {
      const n = e.nome.replace(/ – Nintendo Switch 2 Edition.*$/, '');
      for (const c of [n + ' (video game)', n]) {
        const p = pag[seg(c)];
        if (p && (p.templates || []).length && p.pageprops?.disambiguation === undefined) { achados[e.id] = { titulo: p.title, qid: p.pageprops?.wikibase_item || null, nota: 200 }; break; }
      }
    }
  }
  return achados;
}
const WP = 'https://en.wikipedia.org/w/api.php', WD = 'https://www.wikidata.org/w/api.php', PT = 'https://pt.wikipedia.org/w/api.php';
const norm = s => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\(.*?\)/g, ' ').replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim();
function parecido(a, b) { const A = new Set(norm(a).split(' ')), B = new Set(norm(b).split(' ')); const c = [...A].filter(x => B.has(x)).length; return c / Math.max(A.size, B.size); }

async function candidatos(q, lim = 7) {
  const d = await api(WP, { action: 'query', generator: 'search', gsrsearch: q, gsrlimit: lim, prop: 'templates|pageprops', tltemplates: 'Template:Infobox video game', tllimit: 50, ppprop: 'wikibase_item|disambiguation', redirects: 1 });
  return (d.query?.pages || []).sort((a, b) => a.index - b.index);
}
async function acharPagina(e) {
  const nomeLimpo = e.nome.replace(/ – Nintendo Switch 2 Edition.*$/, '').replace(/ \(remake\)$/, '');
  const tentativas = [`${nomeLimpo} ${EN[e.plat]} video game`, `${nomeLimpo} video game`, nomeLimpo];
  let melhor = null, nota = 0;
  for (const q of tentativas) {
    for (const p of await candidatos(q)) {
      if (p.pageprops?.disambiguation !== undefined) continue;
      const temBox = (p.templates || []).length > 0;
      let s = parecido(nomeLimpo, p.title) * 100 + (temBox ? 30 : -40) - p.index * 2;
      if (norm(p.title) === norm(nomeLimpo)) s += 25;
      if (s > nota) { nota = s; melhor = p; }
    }
    if (nota >= 110) break;
    await sleep(300);
  }
  return nota >= 75 ? { titulo: melhor.title, qid: melhor.pageprops?.wikibase_item || null, nota: Math.round(nota) } : null;
}
function mcDoTexto(txt, plat) {
  const m = txt.match(/\|\s*MC\s*=([^\n]*)/); if (!m) return null;
  const v = [...m[1].matchAll(/(?:\(([^)]*)\)\s*)?(\d{2,3})\s*\/\s*100/g)];
  if (!v.length) return null;
  const sig = { nsw: /NS|Switch/i, wiiu: /Wii ?U/i, n3ds: /3DS/i, nds: /\bDS/i, wii: /^Wii$/i, gc: /GC|NGC|GameCube/i, gba: /GBA/i }[plat];
  const certo = sig && v.find(x => x[1] && sig.test(x[1]));
  return +(certo || v[0])[2];
}

const lista = lerJSON(path.join(TRAB, 'catalogo-lista.json'));
const F = path.join(TRAB, 'catalogo-wiki.json'); const W = lerJSON(F, {});
// 1) acha a página de cada jogo
let n = 0;
const vezes = {}; lista.forEach(e => vezes[e.nome] = (vezes[e.nome] || 0) + 1);
// nomes repetidos em vários consoles (Tetris, Golf...) vão pela busca com o nome do console
const ex = await exatos(lista.filter(e => W[e.id]?.pagina === undefined && vezes[e.nome] === 1));
for (const [id, p] of Object.entries(ex)) W[id] = { pagina: p };
gravarJSON(F, W, true); console.log('títulos exatos:', Object.keys(ex).length);
for (const e of lista) {
  if (W[e.id]?.pagina !== undefined) continue;
  let p; try { p = await acharPagina(e); } catch (x) { console.log('  falhou', e.id); continue; }
  W[e.id] = { pagina: p };
  if (++n % 20 === 0) { gravarJSON(F, W, true); console.log('páginas', n); }
}
gravarJSON(F, W, true);
// 2) texto da página (nota do Metacritic, capa) e resumo em inglês
const comPag = lista.filter(e => W[e.id].pagina?.titulo && W[e.id].mc === undefined);
for (let i = 0; i < comPag.length; i += 20) {
  const lote = comPag.slice(i, i + 20); const titulos = [...new Set(lote.map(e => W[e.id].pagina.titulo))];
  const d = await api(WP, { action: 'query', titles: titulos.join('|'), prop: 'pageimages|extracts|pageprops', ppprop: 'wikibase_item', piprop: 'original', exintro: 1, explaintext: 1, exlimit: 20, redirects: 1 });
  const red = Object.fromEntries((d.query?.redirects || []).map(r => [r.from, r.to]));
  const pag = Object.fromEntries((d.query?.pages || []).map(p => [p.title, p]));
  for (const e of lote) {
    const p = pag[red[W[e.id].pagina.titulo] || W[e.id].pagina.titulo]; if (!p) { W[e.id].mc = null; continue; }
    const txt = p.revisions?.[0]?.slots?.main?.content || '';
    if (!W[e.id].pagina.qid && p.pageprops?.wikibase_item) W[e.id].pagina.qid = p.pageprops.wikibase_item;
    W[e.id].mc = W[e.id].mc ?? null;
    W[e.id].capaWiki = p.original?.source || '';
    W[e.id].resumoEN = (p.extract || '').trim();
    const modos = (txt.match(/\|\s*modes\s*=([^\n]*)/i) || [])[1] || '';
    W[e.id].modosTxt = modos.replace(/\[\[(?:[^|\]]*\|)?([^\]]*)\]\]/g, '$1').replace(/\{\{[^}]*\}\}|<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  }
  if (i % 100 === 0) { gravarJSON(F, W, true); console.log('textos', i); }
  await sleep(200);
}
gravarJSON(F, W, true);
// 3) Wikidata: empresas, data, gêneros, modos e link da Wikipedia em português
const comQ = lista.filter(e => W[e.id].pagina?.qid && W[e.id].dev === undefined);
const rotulosPend = new Set(); const ents = {};
for (let i = 0; i < comQ.length; i += 50) {
  const qs = [...new Set(comQ.slice(i, i + 50).map(e => W[e.id].pagina.qid))];
  const d = await api(WD, { action: 'wbgetentities', ids: qs.join('|'), props: 'claims|sitelinks', sitefilter: 'ptwiki|enwiki' });
  Object.assign(ents, d.entities || {}); await sleep(200);
}
const ids = (c, p) => (c[p] || []).map(x => x.mainsnak?.datavalue?.value?.id).filter(Boolean);
for (const e of comQ) {
  const ent = ents[W[e.id].pagina.qid]; if (!ent) { W[e.id].dev = []; continue; }
  const c = ent.claims || {};
  for (const p of ['P178', 'P123', 'P136', 'P404']) ids(c, p).forEach(q => rotulosPend.add(q));
  const datas = (c.P577 || []).map(x => ({ t: x.mainsnak?.datavalue?.value?.time, prec: x.mainsnak?.datavalue?.value?.precision, plats: (x.qualifiers?.P400 || []).map(q => q.datavalue?.value?.id) })).filter(x => x.t);
  const daPlat = datas.filter(x => x.plats.includes(QPLAT[e.plat]));
  const usar = (daPlat.length ? daPlat : datas).sort((a, b) => a.t.localeCompare(b.t))[0];
  const notas = (c.P444 || []).filter(x => (x.qualifiers?.P447 || []).some(q => q.datavalue?.value?.id === 'Q150248'))
    .map(x => ({ v: x.mainsnak?.datavalue?.value, plats: (x.qualifiers?.P400 || []).map(q => q.datavalue?.value?.id) }))
    .map(x => ({ n: +(String(x.v || '').match(/^(\d{1,3})\s*\/\s*100/) || [])[1], plats: x.plats })).filter(x => x.n);
  const notaPlat = notas.find(x => x.plats.includes(QPLAT[e.plat])) || notas.find(x => !x.plats.length) || notas[0];
  if (notaPlat && !W[e.id].mc) W[e.id].mc = notaPlat.n;
  Object.assign(W[e.id], { devQ: ids(c, 'P178'), pubQ: ids(c, 'P123'), genQ: ids(c, 'P136'), modoQ: ids(c, 'P404'), data: usar ? usar.t.slice(1, 11) + '|' + usar.prec : '', pt: ent.sitelinks?.ptwiki?.title || W[e.id].pt || '', dev: null });
}
const rot = {}; const pend = [...rotulosPend];
for (let i = 0; i < pend.length; i += 50) {
  const d = await api(WD, { action: 'wbgetentities', ids: pend.slice(i, i + 50).join('|'), props: 'labels', languages: 'pt-br|pt|en' });
  for (const [q, v] of Object.entries(d.entities || {})) rot[q] = { pt: v.labels?.['pt-br']?.value || v.labels?.pt?.value || '', en: v.labels?.en?.value || '' };
  await sleep(200);
}
for (const e of comQ) { const w = W[e.id]; if (w.dev !== null) continue;
  w.dev = (w.devQ || []).map(q => rot[q]?.en || rot[q]?.pt).filter(Boolean); w.pub = (w.pubQ || []).map(q => rot[q]?.en || rot[q]?.pt).filter(Boolean);
  w.generosPT = (w.genQ || []).map(q => rot[q]?.pt || rot[q]?.en).filter(Boolean); w.modos = w.modoQ || []; }
gravarJSON(F, W, true);
// 4) resumo da Wikipedia em português, quando existe
const comPT = lista.filter(e => W[e.id].pt && W[e.id].resumoPT === undefined);
for (let i = 0; i < comPT.length; i += 20) {
  const lote = comPT.slice(i, i + 20);
  const d = await api(PT, { action: 'query', titles: lote.map(e => W[e.id].pt).join('|'), prop: 'extracts', exintro: 1, explaintext: 1, exlimit: 20, redirects: 1 });
  const red = Object.fromEntries((d.query?.redirects || []).map(r => [r.from, r.to]));
  const pag = Object.fromEntries((d.query?.pages || []).map(p => [p.title, p.extract || '']));
  for (const e of lote) W[e.id].resumoPT = (pag[red[W[e.id].pt] || W[e.id].pt] || '').trim();
  await sleep(200);
}
gravarJSON(F, W, true);
const sem = lista.filter(e => !W[e.id].pagina);
console.log(`pronto: ${lista.length - sem.length}/${lista.length} com página. Sem página:`); sem.forEach(e => console.log('  ', e.id, '|', e.nome));
