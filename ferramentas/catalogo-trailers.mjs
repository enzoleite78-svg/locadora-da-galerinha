// Procura trailers no YouTube pros jogos do catálogo de consoles (db/catalogo.json) que ainda não têm.
// Resumível: grava em db/detalhes/<id>.json a cada jogo e pula quem já tem "yt".
import fs from 'fs'; import path from 'path';
import { REPO, lerJSON, gravarJSON, sleep, trailersYT } from './comum.mjs';
const NOME = { nes: 'NES', snes: 'Super Nintendo', n64: 'Nintendo 64', gc: 'GameCube', gb: 'Game Boy', gbc: 'Game Boy Color', gba: 'Game Boy Advance', nds: 'Nintendo DS', n3ds: 'Nintendo 3DS', wii: 'Wii', wiiu: 'Wii U', nsw: 'Nintendo Switch', nsw2: 'Nintendo Switch 2' };
const cat = lerJSON(path.join(REPO, 'db', 'catalogo.json'));
const falta = Object.values(cat).filter(j => { const f = path.join(REPO, 'db', 'detalhes', j.id + '.json'); return fs.existsSync(f) && !(lerJSON(f).yt || []).length; });
console.log(falta.length, 'jogos sem trailer');
let n = 0;
for (const j of falta) {
  const f = path.join(REPO, 'db', 'detalhes', j.id + '.json'); const d = lerJSON(f);
  d.yt = (await trailersYT(`${j.nome} ${NOME[j.plataforma] || ''}`)).slice(0, 4);
  gravarJSON(f, d);
  if (++n % 25 === 0) console.log(n, '/', falta.length);
  await sleep(1500);
}
console.log('pronto');
