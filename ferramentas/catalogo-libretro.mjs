// Acha capa (box art), tela de título e screenshot de cada jogo no acervo libretro-thumbnails.
// Precisa das listas trabalho/libretro/<repo>.json (árvore do GitHub). Gera trabalho/catalogo-libretro.json
import path from 'path';
import { TRAB, lerJSON, gravarJSON } from './comum.mjs';
const REPO = { nes: 'Nintendo_-_Nintendo_Entertainment_System', snes: 'Nintendo_-_Super_Nintendo_Entertainment_System', n64: 'Nintendo_-_Nintendo_64', gc: 'Nintendo_-_GameCube', gb: 'Nintendo_-_Game_Boy', gbc: 'Nintendo_-_Game_Boy_Color', gba: 'Nintendo_-_Game_Boy_Advance', nds: 'Nintendo_-_Nintendo_DS', n3ds: 'Nintendo_-_Nintendo_3DS', wii: 'Nintendo_-_Wii', wiiu: 'Nintendo_-_Wii_U' };
const norm = s => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\(.*?\)|\[.*?\]/g, ' ').replace(/[&_]/g, ' ').replace(/\band\b/g, ' ').replace(/^the /, '').replace(/, the\b/, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
const RUIM = /\((Beta|Proto|Demo|Sample|Kiosk|Debug|Pirate|Unl|Hack|Aftermarket)/i;
const regiao = n => /\(USA/.test(n) ? 0 : /\(World/.test(n) ? 1 : /\(Europe/.test(n) ? 2 : /\(Brazil/.test(n) ? 3 : /\(Japan/.test(n) ? 4 : 5;
const lista = lerJSON(path.join(TRAB, 'catalogo-lista.json'));
const W = lerJSON(path.join(TRAB, 'catalogo-wiki.json'), {});
const idx = {};
for (const [p, r] of Object.entries(REPO)) {
  const t = lerJSON(path.join(TRAB, 'libretro', r + '.json')).tree.map(x => x.path);
  const m = {};
  for (const f of t) {
    const k = f.match(/^(Named_Boxarts|Named_Snaps|Named_Titles)\/(.+)\.png$/); if (!k || RUIM.test(k[2])) continue;
    const chave = norm(k[2]); (m[chave] = m[chave] || {})[k[1]] = [...((m[chave] || {})[k[1]] || []), k[2]];
  }
  idx[p] = m;
}
const url = (p, tipo, nome) => `https://raw.githubusercontent.com/libretro-thumbnails/${REPO[p]}/master/${tipo}/${encodeURIComponent(nome).replace(/'/g, '%27')}.png`;
const out = {}; let achou = 0;
for (const e of lista) {
  if (!idx[e.plat]) continue;
  const nomes = [e.nome, W[e.id]?.pagina?.titulo?.replace(/\s*\(.*\)$/, '')].filter(Boolean);
  let hit = null;
  for (const n of nomes) { hit = idx[e.plat][norm(n)]; if (hit?.Named_Boxarts) break; }
  if (!hit?.Named_Boxarts) { // tenta pelo começo do nome (ex.: "Pokemon Red" -> "Pokemon - Red Version")
    const k = norm(e.nome); const cand = Object.keys(idx[e.plat]).filter(x => x.startsWith(k + ' ') && idx[e.plat][x].Named_Boxarts).sort((a, b) => a.length - b.length)[0];
    if (cand) hit = idx[e.plat][cand];
  }
  if (!hit) continue;
  const melhor = a => (a || []).sort((x, y) => regiao(x) - regiao(y) || x.length - y.length)[0];
  const b = melhor(hit.Named_Boxarts), s = melhor(hit.Named_Snaps), t = melhor(hit.Named_Titles);
  out[e.id] = { capa: b ? url(e.plat, 'Named_Boxarts', b) : '', shots: [t && url(e.plat, 'Named_Titles', t), s && url(e.plat, 'Named_Snaps', s)].filter(Boolean) };
  if (b) achou++;
}
gravarJSON(path.join(TRAB, 'catalogo-libretro.json'), out, true);
const total = lista.filter(e => idx[e.plat]).length;
console.log(`libretro: capa pra ${achou} de ${total}`);
console.log('sem capa:', lista.filter(e => idx[e.plat] && !out[e.id]?.capa).map(e => e.id).join(' '));
