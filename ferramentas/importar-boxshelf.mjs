// Importa a coleção de console do Boxshelf (frontend de emuladores) para revisão e capricho.
// Uso: node ferramentas/importar-boxshelf.mjs "D:\...\Boxshelf\data\library-cache.json"
// Gera ferramentas/trabalho/consoles.json (um item por jogo, sem repetidos) e lista as capas a copiar.
import fs from 'fs'; import path from 'path';
import { TRAB, gravarJSON } from './comum.mjs';

const PLAT = { wii: 'wii', wiiu: 'wiiu', psp: 'psp', ps2: 'ps2', ps3: 'ps3', n64: 'n64', psx: 'psx', gc: 'gc', nds: 'nds', n3ds: 'n3ds', gba: 'gba', vita: 'vita', xbox360: 'x360', x360: 'x360' };
export const slug = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, ' e ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const lib = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const out = {};
for (const sis of lib) {
  const plat = PLAT[sis.id]; if (!plat) continue;
  for (const g of sis.games || []) {
    if (g.kind === 'steam') { /* port de PC (aberto pela Steam), conta como jogo do console */ } else if (g.kind !== 'rom' || !/^(iso|wbfs|rvz|wux|wua|rpx|cso|chd|bin|cue|z64|n64|v64|pkg|nds|3ds|cia|gba|gcm|elf)$/i.test(g.ext || '') && !(g.discs || []).length) continue;
    const i = g.info || {};
    const nome = (i.name || g.title).replace(/\.side$/i, '').trim();
    const id = `${plat}-${slug(nome)}`;
    const capa = decodeURIComponent((g.art?.front || '').replace('bsfile://local/', '').replace(/\?m=\d+$/, ''));
    const ant = out[id];
    if (ant && ((ant.overview && !i.overview) || (ant.capa && !g.art?.front))) { if (!ant.capa && capa && fs.existsSync(capa)) ant.capa = capa; continue; }
    const vid = (i.video || '').match(/[?&]v=([\w-]{11})|youtu\.be\/([\w-]{11})/);
    out[id] = {
      id, plataforma: plat, nome, titulo: g.title, ext: g.ext, overview: i.overview || '', data: i.release || '', dev: i.dev || '', pub: i.pub || '',
      generos: (i.genres || '').split(/;\s*/).filter(Boolean), jogadores: i.players || '', coop: i.coop === 'true',
      wiki: i.wiki || '', video: vid ? (vid[1] || vid[2]) : '', shots: [...(i.shots || []), ...(i.bg ? [i.bg] : [])].slice(0, 8), capa: capa && fs.existsSync(capa) ? capa : ''
    };
  }
}
gravarJSON(path.join(TRAB, 'consoles.json'), out, true);
for (const g of Object.values(out)) console.log(`${g.id} | ${g.titulo}.${g.ext} | capa:${g.capa ? 'sim' : 'NÃO'} | video:${g.video ? 'sim' : 'não'} | ${g.overview ? 'info' : 'SEM INFO'}`);
console.log(Object.keys(out).length, 'jogos');
