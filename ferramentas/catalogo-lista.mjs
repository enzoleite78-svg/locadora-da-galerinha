// Lê a lista de jogos da Nintendo (trabalho/lista_jogos_nintendo.txt) e gera trabalho/catalogo-lista.json
// com id, plataforma e nome. Pula linhas marcadas como "excluído" e acessórios.
import fs from 'fs'; import path from 'path';
import { TRAB, gravarJSON } from './comum.mjs';
const PLAT = { 1: 'nes', 2: 'snes', 3: 'n64', 4: 'gc', 5: 'gb', 6: 'gbc', 7: 'gba', 8: 'nds', 9: 'n3ds', 10: 'wii', 11: 'wiiu', 12: 'nsw', 13: 'nsw2' };
// Nomes corrigidos e itens que não são jogos ou se repetem
const TROCA = { 'Icarus — Kid Icarus': 'Kid Icarus', 'Animal Forest — Dōbutsu no Mori': 'Animal Forest', 'Pokémon Stadium — versão japonesa original': "Pocket Monsters' Stadium", 'Mario & Yoshi': 'Yoshi', 'The Legend of Zelda: Ocarina of Time — remake': 'The Legend of Zelda: Ocarina of Time (remake)' };
const PULA = new Set(['nes|Battle Clash', 'snes|Super Game Boy', 'snes|Super Game Boy 2', 'snes|Nintendo Scope 6', 'snes|Kirby\'s Dream Collection — Kirby no Kirakira Kizzu', 'nsw|Dr. Kawashima\'s Brain Training']);
const slug = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/&/g, ' and ').replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 70);
let plat = null; const out = []; const ids = new Set();
for (const l of fs.readFileSync(path.join(TRAB, 'lista_jogos_nintendo.txt'), 'utf8').split(/\r?\n/)) {
  const h = l.match(/^# (\d+)\./); if (h) { plat = PLAT[h[1]] || null; continue; }
  if (/^# /.test(l)) { plat = null; continue; }
  const m = l.match(/^- (.+)$/); if (!m || !plat) continue;
  let nome = m[1].trim();
  if (/exclu[ií]do|não incluído/i.test(nome) || PULA.has(plat + '|' + nome)) continue;
  nome = TROCA[nome] || nome;
  let id = plat + '-' + slug(nome); while (ids.has(id)) id += '-2'; ids.add(id);
  out.push({ id, plat, nome });
}
gravarJSON(path.join(TRAB, 'catalogo-lista.json'), out, true);
const cont = {}; out.forEach(o => cont[o.plat] = (cont[o.plat] || 0) + 1);
console.log(out.length, JSON.stringify(cont));
