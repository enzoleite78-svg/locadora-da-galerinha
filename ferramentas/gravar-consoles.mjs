// Grava no banco do site os jogos de console caprichados.
// Antes: node ferramentas/importar-boxshelf.mjs "<caminho>\library-cache.json"  (gera trabalho/consoles.json)
// Depois escreva trabalho/caprichos-consoles.json e rode: node ferramentas/gravar-consoles.mjs [steamid do dono]
// Só os jogos que estão em caprichos-consoles.json entram (é ali que se pula repetido e lixo).
import fs from 'fs'; import path from 'path'; import { execFileSync } from 'child_process';
import { REPO, TRAB, db, lerJSON, gravarJSON, sleep, trailersYT } from './comum.mjs';

const DONO = process.argv[2] || '76561199059279691';
const NOME_PLAT = { psx: 'PS1', ps2: 'PS2', ps3: 'PS3', psp: 'PSP', vita: 'PS Vita', n64: 'Nintendo 64', gc: 'GameCube', wii: 'Wii', wiiu: 'Wii U', nds: 'Nintendo DS', n3ds: 'Nintendo 3DS', gba: 'Game Boy Advance', x360: 'Xbox 360' };
const GEN = { Action: 'Ação', Adventure: 'Aventura', Platform: 'Plataforma', Racing: 'Corrida', Shooter: 'Tiro', Fighting: 'Luta', Sports: 'Esporte', Strategy: 'Estratégia', Party: 'Party', Puzzle: 'Puzzle', 'Role-Playing': 'RPG', Sandbox: 'Mundo aberto', Stealth: 'Furtividade', Compilation: 'Coletânea', Horror: 'Terror', Simulation: 'Simulação' };
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const dataBR = d => { const m = (d || '').match(/^(\d{4})-(\d\d)-(\d\d)/); return m ? `${+m[3]}/${MESES[+m[2] - 1]}./${m[1]}` : ''; };
const ordem = d => { const m = (d || '').match(/^(\d{4})-(\d\d)-(\d\d)/); return m ? +(m[1] + m[2] + m[3]) : 99999999; };
const html = t => (t || '').split(/\n+/).filter(Boolean).map(p => '<p>' + p.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c])) + '</p>').join('');

const base = lerJSON(path.join(TRAB, 'consoles.json'), {});
const cap = lerJSON(path.join(TRAB, 'caprichos-consoles.json'), {});
const cats = new Set(lerJSON(db('categorias.json'), []).map(c => c[0]));
const banco = lerJSON(db('jogos.json'), {});
const capas = [];
for (const [id, c] of Object.entries(cap)) {
  const b = base[id] || {}; const plat = id.split('-')[0];
  if (!NOME_PLAT[plat]) throw new Error(`${id}: plataforma desconhecida`);
  if (!cats.has(c.cat)) throw new Error(`${id}: estilo "${c.cat}" não existe em categorias.json`);
  for (const k of ['oque', 'horas', 'porte']) if (!c[k]) throw new Error(`${id}: falta ${k}`);
  const data = c.data || b.data || '';
  const temCapa = !!b.capa;
  if (temCapa) capas.push([b.capa, path.join(REPO, 'capas', id + '.jpg')]);
  banco[id] = {
    id, nome: c.nome || b.nome, steam: '', pasta: '', cat: c.cat, porte: c.porte, oque: c.oque, horas: c.horas, obs: c.obs || '',
    dlc: c.dlc || [], serie: c.serie || '', mc: c.mc ?? null, mcAprox: !!c.mcAprox,
    dev: c.dev || (b.dev ? [b.dev] : []), pub: c.pub || (b.pub ? [b.pub] : []), data: dataBR(data), ord: ordem(data),
    desc: (b.overview || '').slice(0, 420), generos: (c.generos || b.generos || []).map(g => GEN[g] || g),
    coop: !!c.coop, multi: !!c.multi, ptbr: !!c.ptbr, gratis: false, plataforma: plat,
    cover: (temCapa || fs.existsSync(path.join(REPO, 'capas', id + '.jpg'))) ? `capas/${id}.jpg` : '', header: (b.shots || [])[0] || ''
  };
  const f = db(`detalhes/${id}.json`); const ant = lerJSON(f, {});
  let yt = ant.yt || [];
  if (!yt.length) {
    yt = (await trailersYT(`${banco[id].nome} ${NOME_PLAT[plat]}`)).slice(0, 4);
    if (b.video && !yt.some(v => v.id === b.video)) yt.unshift({ id: b.video, t: `${banco[id].nome} – trailer` });
    await sleep(1500);
  }
  gravarJSON(f, { about: html(b.overview), shots: b.shots || [], yt, dlcs: [], plataforma: plat, jogadores: b.jogadores || '' });
  console.log(`${id}: ${yt.length} vídeos, capa ${temCapa ? 'sim' : 'não'}`);
}
gravarJSON(db('jogos.json'), banco);

// Capas: redimensiona pra 600px de largura em JPG (PowerShell + System.Drawing)
const lista = path.join(TRAB, 'capas-consoles.txt');
fs.writeFileSync(lista, capas.map(c => c.join('|')).join('\n'), 'utf8');
const ps = `Add-Type -AssemblyName System.Drawing
$enc=[System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders()|?{$_.MimeType -eq 'image/jpeg'}
$p=New-Object System.Drawing.Imaging.EncoderParameters 1; $p.Param[0]=New-Object System.Drawing.Imaging.EncoderParameter([System.Drawing.Imaging.Encoder]::Quality,[long]85)
foreach($l in Get-Content -Encoding UTF8 '${lista}'){ $a,$b=$l.Split('|'); $i=[System.Drawing.Image]::FromFile($a); $w=[Math]::Min(600,$i.Width); $h=[int]($i.Height*$w/$i.Width)
 $bmp=New-Object System.Drawing.Bitmap $w,$h; $g=[System.Drawing.Graphics]::FromImage($bmp); $g.InterpolationMode='HighQualityBicubic'; $g.DrawImage($i,0,0,$w,$h); $bmp.Save($b,$enc,$p); $g.Dispose(); $bmp.Dispose(); $i.Dispose() }`;
execFileSync('powershell', ['-NoProfile', '-Command', ps], { stdio: 'inherit' });

// Coleção de console de cada perfil
fs.mkdirSync(db('consoles'), { recursive: true });
const fc = db(`consoles/${DONO}.json`); const col = lerJSON(fc, { jogos: [] });
col.jogos = [...new Set([...col.jogos, ...Object.keys(cap)])];
gravarJSON(fc, col);
console.log(`${Object.keys(cap).length} jogos de console gravados · ${capas.length} capas · coleção de ${DONO}: ${col.jogos.length}`);
