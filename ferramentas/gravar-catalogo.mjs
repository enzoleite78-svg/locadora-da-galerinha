// Grava o catálogo de jogos da Nintendo (db/catalogo.json + db/detalhes/<id>.json + capas/<id>.jpg).
// Usa: trabalho/catalogo-lista.json, catalogo-wiki.json, catalogo-libretro.json e o capricho em trabalho/cap-nin/<console>.txt
// Linha do capricho: slug|estilo|porte|horas|flags(c=coop m=multi)|série|o que é|observação
import fs from 'fs'; import path from 'path'; import { execFileSync } from 'child_process';
import { REPO, TRAB, db, lerJSON, gravarJSON, sleep } from './comum.mjs';
// Gêneros do Wikidata: tira o "jogo eletrônico de", traduz os que vieram em inglês e some com os que não ajudam
const GEN_FORA = /LGBT|Christmas|crossover|post-apocalyptic|video game art|Non-game|miscellaneous|traditional video game|^lista de|^dungeon$|detective fiction|ficção científica|fantasia|realidade aumentada|cyberpunk/i;
const GEN_EN = { '2D platform game': 'Plataforma 2D', '3D platform game': 'Plataforma 3D', 'kart racing game': 'Corrida de kart', 'turn-based Japanese role-playing game': 'RPG japonês por turnos', 'Japanese role-playing video game': 'RPG japonês', 'tennis video game': 'Tênis', 'fitness video game': 'Exercício', 'falling block puzzle game': 'Puzzle de blocos', 'light-gun shooter': 'Tiro com pistola de luz', 'nonogram video game': 'Picross (nonograma)', 'character-action video game': 'Ação estilosa', 'collect-a-thon platformer': 'Plataforma de coletar', 'pinball video game': 'Pinball', 'pinball': 'Pinball', '2D fighting game': 'Luta 2D', 'mascot racer': 'Corrida de mascotes', 'virtual pet video game': 'Bichinho virtual', 'boxing video game': 'Boxe', 'flight simulation video game': 'Simulador de voo', 'basketball video game': 'Basquete', 'personal watercraft racing video game': 'Corrida de jet ski', 'crowd-combat video game': 'Musou (exércitos)', 'American football video game': 'Futebol americano', 'photography game': 'Fotografia', 'sudoku video game': 'Sudoku', 'board video game': 'Tabuleiro', 'cheerleading video game': 'Ritmo (líderes de torcida)', 'dress-up video game': 'Moda', 'stunt racing video game': 'Corrida de manobras', 'mathematical education video game': 'Matemática', 'hunting video game': 'Caça', 'ice hockey video game': 'Hóquei', 'professional wrestling video game': 'Luta livre', 'beach volleyball video game': 'Vôlei de praia', 'volleyball video game': 'Vôlei', 'athletics video game': 'Atletismo', 'futuristic racing game': 'Corrida futurista', 'god game': 'Simulador de deus', 'role-playing game': 'RPG', 'Breakout clone': 'Quebra-blocos', 'off-road racing video game': 'Corrida off-road', 'minigame collection': 'Minijogos', 'typing game': 'Digitação', 'rhythm platformer': 'Plataforma de ritmo', 'baseball video game': 'Beisebol', 'chess video game': 'Xadrez', 'tower defense': 'Tower defense', 'detective video game': 'Detetive', 'arcade racing game': 'Corrida arcade', 'shoot \'em up': 'Shoot \'em up', 'hack and slash': 'Hack and slash', 'beat \'em up': 'Beat \'em up', 'roguelike': 'Roguelike', 'metroidvania': 'Metroidvania', 'multiplayer online battle arena': 'MOBA', 'Battle Royale (jogo eletrônico)': 'Battle royale' };
function generoPT(g) {
  g = String(g || '').trim(); if (!g || GEN_FORA.test(g)) return '';
  if (GEN_EN[g]) return GEN_EN[g];
  if (/[a-z] (video )?game$|video game/i.test(g) && !/jogo/i.test(g)) return '';
  return g.replace(/^jogo eletrônico (de |com )?/i, '').replace(/^jogo (de )?/i, '').replace(/^RPG eletrônico/i, 'RPG').replace(/ \(jogo eletrônico\)/i, '').replace(/^de /, '');
}

const lista = lerJSON(path.join(TRAB, 'catalogo-lista.json'));
const W = lerJSON(path.join(TRAB, 'catalogo-wiki.json'), {});
const L = lerJSON(path.join(TRAB, 'catalogo-libretro.json'), {});
const banco = lerJSON(db('jogos.json'), {});
const cats = new Set(lerJSON(db('categorias.json'), []).map(c => c[0]));
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
function data(d) { // "1990-11-21|11" (precisão do Wikidata: 11 dia, 10 mês, 9 ano)
  const m = (d || '').match(/^(\d{4})-(\d\d)-(\d\d)\|(\d+)/); if (!m) return ['', 99999999];
  const p = +m[4]; const txt = p >= 11 ? `${+m[3]}/${MESES[+m[2] - 1]}./${m[1]}` : p === 10 ? `${MESES[+m[2] - 1]}./${m[1]}` : m[1];
  return [txt, +(m[1] + (p >= 10 ? m[2] : '00') + (p >= 11 ? m[3] : '00'))];
}
const esc = t => t.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const html = t => (t || '').split(/\n+/).map(s => s.trim()).filter(s => s && !/^=+.*=+$/.test(s)).map(p => '<p>' + esc(p) + '</p>').join('');
const maiusc = s => s.charAt(0).toUpperCase() + s.slice(1);
const norm = s => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');
const curto = t => { t = (t || '').replace(/\s+/g, ' ').trim(); if (t.length <= 420) return t; const c = t.slice(0, 420); return c.slice(0, Math.max(c.lastIndexOf('. ') + 1, 300)) || c; };

// capricho
const cap = {};
for (const f of fs.readdirSync(path.join(TRAB, 'cap-nin'))) {
  const plat = f.replace(/\.txt$/, '');
  for (const l of fs.readFileSync(path.join(TRAB, 'cap-nin', f), 'utf8').split(/\r?\n/)) {
    if (!l.trim() || l.startsWith('#')) continue;
    const p = l.split('|'); if (p.length < 8) throw new Error(`${f}: linha com ${p.length} campos: ${l.slice(0, 60)}`);
    const id = plat + '-' + p[0];
    if (!cats.has(p[1])) throw new Error(`${id}: estilo "${p[1]}" não existe`);
    if (!['AAA', 'AA', 'Indie'].includes(p[2])) throw new Error(`${id}: porte "${p[2]}"`);
    cap[id] = { cat: p[1], porte: p[2], horas: p[3], coop: p[4].includes('c'), multi: p[4].includes('m'), serie: p[5], oque: p[6], obs: p.slice(7).join('|') };
  }
}
const ids = new Set(lista.map(e => e.id));
const sobrando = Object.keys(cap).filter(k => !ids.has(k)); if (sobrando.length) throw new Error('capricho de jogo que não está na lista: ' + sobrando.join(', '));
// jogos que já estão no banco principal (mesmo console e nome) não se repetem no catálogo
const jaTem = {}; for (const j of Object.values(banco)) if (j.plataforma) jaTem[j.plataforma + '|' + norm(j.nome)] = j.id;

const out = {}; const capas = []; let semCap = [], repetidos = {};
for (const e of lista) {
  const ja = jaTem[e.plat + '|' + norm(e.nome)]; if (ja) { repetidos[e.id] = ja; continue; }
  const c = cap[e.id]; if (!c) { semCap.push(e.id); continue; }
  const w = W[e.id] || {}; const [dt, ord] = data(w.data);
  const resumo = (w.resumoPT || '').length > 120 ? w.resumoPT : (w.resumoEN || w.resumoPT || '');
  const lb = L[e.id] || {};
  const capaUrl = lb.capa || (/\.svg(\?|$)/i.test(w.capaWiki || '') ? '' : w.capaWiki) || '';
  if (capaUrl) capas.push([capaUrl, e.id]);
  out[e.id] = {
    id: e.id, nome: e.nome, steam: '', pasta: '', cat: c.cat, porte: c.porte, oque: c.oque, horas: c.horas, obs: c.obs, dlc: [], serie: c.serie,
    mc: w.mc ?? null, mcAprox: false, dev: (w.dev || []).slice(0, 3), pub: (w.pub || []).slice(0, 3), data: dt, ord,
    desc: curto(resumo), generos: [...new Set((w.generosPT || []).map(generoPT).filter(Boolean).map(maiusc))].slice(0, 4),
    coop: c.coop, multi: c.multi || c.coop, ptbr: false, gratis: false, plataforma: e.plat,
    cover: capaUrl ? `capas/${e.id}.jpg` : '', header: (lb.shots || [])[1] || (lb.shots || [])[0] || '', catalogo: true
  };
  const f = db(`detalhes/${e.id}.json`); const ant = lerJSON(f, {});
  gravarJSON(f, { about: html(resumo), aboutFonte: (w.resumoPT || '').length > 120 ? 'Wikipédia' : 'Wikipedia, em inglês', wiki: w.pagina?.titulo || '',
    shots: lb.shots || [], yt: ant.yt || [], dlcs: [], plataforma: e.plat, jogadores: '' });
}
gravarJSON(db('catalogo.json'), out);
console.log(`catálogo: ${Object.keys(out).length} jogos · ${Object.keys(repetidos).length} já estavam no banco · sem capricho: ${semCap.length}`);
if (semCap.length) console.log('  sem capricho:', semCap.join(' '));
gravarJSON(path.join(TRAB, 'catalogo-repetidos.json'), repetidos, true);

// Capas: baixa as que faltam e reduz pra 400px de largura
const pasta = path.join(TRAB, 'capas-cat'); fs.mkdirSync(pasta, { recursive: true });
const faltam = capas.filter(([, id]) => !fs.existsSync(path.join(REPO, 'capas', id + '.jpg')));
let n = 0;
for (const [url, id] of faltam) {
  const dest = path.join(pasta, id + (url.match(/\.(png|jpe?g|gif|webp)$/i)?.[0] || '.img'));
  if (!fs.existsSync(dest)) {
    for (let t = 0; t < 4; t++) {
      try { const r = await fetch(url, { headers: { 'User-Agent': 'LocadoraDaGalerinha-catalogo/1.1' }, signal: AbortSignal.timeout(30000) });
        if (r.status === 429) { await sleep(30000); continue; } if (!r.ok) break; fs.writeFileSync(dest, Buffer.from(await r.arrayBuffer())); break; } catch (x) { await sleep(3000); }
    }
    await sleep(url.includes('wikimedia') ? 1500 : 150);
  }
  if (++n % 50 === 0) console.log('capas baixadas', n, '/', faltam.length);
}
const linhas = faltam.map(([url, id]) => { const a = path.join(pasta, id + (url.match(/\.(png|jpe?g|gif|webp)$/i)?.[0] || '.img')); return fs.existsSync(a) ? a + '|' + path.join(REPO, 'capas', id + '.jpg') : null; }).filter(Boolean);
const lst = path.join(TRAB, 'capas-cat.txt'); fs.writeFileSync(lst, linhas.join('\n'), 'utf8');
const ps = `Add-Type -AssemblyName System.Drawing
$enc=[System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders()|?{$_.MimeType -eq 'image/jpeg'}
$p=New-Object System.Drawing.Imaging.EncoderParameters 1; $p.Param[0]=New-Object System.Drawing.Imaging.EncoderParameter([System.Drawing.Imaging.Encoder]::Quality,[long]84)
foreach($l in Get-Content -Encoding UTF8 '${lst}'){ if(-not $l){continue}; $a,$b=$l.Split('|'); try{ $i=[System.Drawing.Image]::FromFile($a); $w=[Math]::Min(400,$i.Width); $h=[int]($i.Height*$w/$i.Width)
 $bmp=New-Object System.Drawing.Bitmap $w,$h; $g=[System.Drawing.Graphics]::FromImage($bmp); $g.Clear([System.Drawing.Color]::White); $g.InterpolationMode='HighQualityBicubic'; $g.DrawImage($i,0,0,$w,$h); $bmp.Save($b,$enc,$p); $g.Dispose(); $bmp.Dispose(); $i.Dispose() } catch { Write-Host "falhou $a" } }`;
if (linhas.length) execFileSync('powershell', ['-NoProfile', '-Command', ps], { stdio: 'inherit' });
// tira a capa dos que não conseguiram imagem
let sem = 0; for (const j of Object.values(out)) if (j.cover && !fs.existsSync(path.join(REPO, j.cover))) { j.cover = ''; sem++; }
gravarJSON(db('catalogo.json'), out);
console.log(`capas: ${Object.values(out).filter(j => j.cover).length} com capa, ${sem + Object.values(out).filter(j => !j.cover).length - sem} sem`);
