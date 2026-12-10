// Lê o texto bruto (wikitexto) de cada página pra pegar a nota do Metacritic e a imagem da capa da caixa de informações.
// Resumível: só busca o que falta em trabalho/catalogo-wiki.json (campo "raw").
import path from 'path';
import { TRAB, lerJSON, gravarJSON, sleep } from './comum.mjs';
const UA = { 'User-Agent': 'LocadoraDaGalerinha-catalogo/1.2' };
const lista = lerJSON(path.join(TRAB, 'catalogo-lista.json'));
const F = path.join(TRAB, 'catalogo-wiki.json'); const W = lerJSON(F, {});
const sig = { nsw: /NS|Switch/i, nsw2: /NS2|Switch 2/i, wiiu: /Wii ?U/i, n3ds: /3DS/i, nds: /\bDS/i, wii: /^Wii$/i, gc: /GC|NGC|GameCube/i, gba: /GBA/i, n64: /N64/i };
function mc(txt, plat) {
  const m = txt.match(/\|\s*MC\s*=([^\n]*)/); if (!m) return null;
  const v = [...m[1].matchAll(/(?:\(([^)]*)\)\s*)?(\d{2,3})\s*\/\s*100/g)]; if (!v.length) return null;
  const c = sig[plat] && v.find(x => x[1] && sig[plat].test(x[1])); return +(c || v[0])[2];
}
const pend = lista.filter(e => W[e.id]?.pagina?.titulo && W[e.id].raw === undefined);
const porTitulo = {}; for (const e of pend) (porTitulo[W[e.id].pagina.titulo] = porTitulo[W[e.id].pagina.titulo] || []).push(e);
let n = 0, espera = 1200;
for (const [tit, es] of Object.entries(porTitulo)) {
  let txt = null;
  for (let t = 0; t < 6 && txt === null; t++) {
    try {
      const r = await fetch('https://en.wikipedia.org/w/index.php?' + new URLSearchParams({ title: tit, action: 'raw' }), { headers: UA, signal: AbortSignal.timeout(30000) });
      if (r.status === 429 || r.status === 403) { espera = Math.min(espera * 2, 8000); console.log('  limite, esperando', 30 * (t + 1), 's'); await sleep(30000 * (t + 1)); continue; }
      txt = r.ok ? await r.text() : '';
    } catch (x) { await sleep(5000); }
  }
  if (txt === null) { console.log('desisti de', tit); continue; }
  const img = (txt.match(/\|\s*image\s*=\s*(?:\[\[)?(?:File:|Image:)?([^\n|\]]+\.(?:jpe?g|png|gif|webp))/i) || [])[1]?.trim() || '';
  for (const e of es) { W[e.id].raw = 1; const nota = mc(txt, e.plat); if (nota && !W[e.id].mc) W[e.id].mc = nota; if (img) W[e.id].capaArquivo = img; }
  if (++n % 25 === 0) { gravarJSON(F, W, true); console.log('páginas', n, '/', Object.keys(porTitulo).length); }
  await sleep(espera);
}
gravarJSON(F, W, true);
// endereço das imagens das capas (50 por pedido)
const arqs = [...new Set(lista.map(e => W[e.id]?.capaArquivo).filter(Boolean))];
const url = {};
for (let i = 0; i < arqs.length; i += 40) {
  const lote = arqs.slice(i, i + 40);
  for (let t = 0; t < 5; t++) {
    try {
      const r = await fetch('https://en.wikipedia.org/w/api.php?' + new URLSearchParams({ action: 'query', format: 'json', formatversion: 2, prop: 'imageinfo', iiprop: 'url', titles: lote.map(a => 'File:' + a).join('|') }), { headers: UA });
      const d = JSON.parse(await r.text());
      const norm = Object.fromEntries((d.query?.normalized || []).map(x => [x.to, x.from]));
      for (const p of d.query?.pages || []) { const u = p.imageinfo?.[0]?.url; if (u) url[(norm[p.title] || p.title).replace(/^File:/, '')] = u; }
      break;
    } catch (x) { console.log('  esperando imagens...'); await sleep(30000); }
  }
  await sleep(1500);
}
let capas = 0;
for (const e of lista) { const a = W[e.id]?.capaArquivo; if (a && url[a]) { W[e.id].capaWiki = url[a]; capas++; } }
gravarJSON(F, W, true);
console.log(`pronto: ${lista.filter(e => W[e.id]?.mc).length} com nota do Metacritic, ${capas} capas da Wikipedia`);
