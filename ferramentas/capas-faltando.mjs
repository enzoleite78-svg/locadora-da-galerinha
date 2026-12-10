// Capricho nas capas que faltaram no catálogo: loja oficial da Nintendo (caixa), libretro com nome escrito à mão e Wikipedia em WebP.
// Grava trabalho/capas-faltando.json (de onde veio cada uma) e as capas em capas/<id>.jpg (400px).
import fs from 'fs'; import path from 'path'; import { execFileSync } from 'child_process';
import { REPO, TRAB, lerJSON, gravarJSON, sleep } from './comum.mjs';
const UA = { 'User-Agent': 'LocadoraDaGalerinha-catalogo/1.3' };
const CAT = path.join(REPO, 'db', 'catalogo.json'); const cat = lerJSON(CAT);
const W = lerJSON(path.join(TRAB, 'catalogo-wiki.json'));
const LR = (repo, nome) => `https://raw.githubusercontent.com/libretro-thumbnails/${repo}/master/Named_Boxarts/${encodeURIComponent(nome)}`;
const NES = 'Nintendo_-_Nintendo_Entertainment_System', SNES = 'Nintendo_-_Super_Nintendo_Entertainment_System';
const MAO = {
  'nes-clu-clu-land': LR(NES, 'Clu Clu Land (1984-11-22)(Nintendo).png'),
  'nes-donkey-kong': LR(NES, 'Donkey Kong (World) (Rev 1).png'),
  'nes-donkey-kong-jr': LR(NES, 'Donkey Kong Jr. (Japan) (En).png'),
  'nes-donkey-kong-3': LR(NES, 'Donkey Kong 3 (1984-07-04)(Nintendo).png'),
  'nes-excitebike': LR(NES, 'Excitebike (1984-11-30)(Nintendo)(JP-US).png'),
  'nes-ice-climber': LR(NES, 'Ice Climber (1985-01-30)(Nintendo)(EU-JP).png'),
  'nes-mario-bros': LR(NES, 'Mario Bros. (1983-09-09)(Nintendo)(JP-US).png'),
  'nes-pinball': LR(NES, 'Pinball (1984-02-02)(Nintendo)(JP-US).png'),
  'nes-tennis': LR(NES, 'Tennis (1984-01-14)(Nintendo)(JP-US).png'),
  'nes-urban-champion': LR(NES, 'Urban Champion (1984-11-14)(Nintendo).png'),
  'snes-super-metroid': LR(SNES, 'Super Metroid (Japan, USA) (En,Ja).png'),
  'snes-super-b-daman': LR(SNES, 'Bakukyuu Renpatsu!! Super B-Daman (Japan).png'),
  'snes-marvelous-another-treasure-island': LR(SNES, 'Marvelous - Mouhitotsu no Takara-jima (Japan).png'),
  'n64-animal-forest': LR('Nintendo_-_Nintendo_64', 'Doubutsu no Mori (Japan).png'),
  'gc-pokemon-xd-gale-of-darkness': LR('Nintendo_-_GameCube', 'Pokemon XD - Gale of Darkness (Nintendo) (USA).png'),
  'gb-game-and-watch-gallery-2': LR('Nintendo_-_Game_Boy_Color', 'Game _ Watch Gallery 2 (USA, Europe) (SGB Enhanced) (GB Compatible).png'),
  'gba-dr-mario-and-puzzle-league': LR('Nintendo_-_Game_Boy_Advance', '2 Games in One! - Dr. Mario + Puzzle League (USA).png'),
  'nds-pokemon-black-2': LR('Nintendo_-_Nintendo_DS', 'Pokemon - Black Version 2 (USA, Europe) (NDSi Enhanced).png'),
  // Labo saiu da loja: fotos reais do papelão montado (Wikimedia Commons)
  'nsw-nintendo-labo-variety-kit': 'https://commons.wikimedia.org/wiki/Special:FilePath/Nintendo%20Labo%20fishing%20rod.jpeg?width=500',
  'nsw-nintendo-labo-robot-kit': 'https://commons.wikimedia.org/wiki/Special:FilePath/Nintendo%20Lab%20robot%20kit.jpeg?width=500',
  'nds-pokemon-white-2': LR('Nintendo_-_Nintendo_DS', 'Pokemon - White Version 2 (USA, Europe) (NDSi Enhanced).png'),
};
// nome pra procurar na loja quando o do catálogo não bate
const BUSCA = { 'nsw-famicom-detective-club-the-girl-who-stands-behind': 'Famicom Detective Club: The Missing Heir & Famicom Detective Club: The Girl Who Stands Behind', 'nsw-pokemon-lets-go-pikachu': "Pokémon: Let's Go, Pikachu!", 'nsw-pokemon-lets-go-eevee': "Pokémon: Let's Go, Eevee!", 'nsw-pokken-tournament-dx': 'Pokkén Tournament DX', 'nsw-tokyo-mirage-sessions-fe-encore': 'Tokyo Mirage Sessions #FE Encore', 'nsw-pikmin-1-2': 'Pikmin 1 + 2', 'wiiu-art-academy-atelier': 'Art Academy: Atelier', 'n3ds-nintendo-pocket-football-club': 'Nintendo Pocket Football Club', 'nsw-nintendo-labo-variety-kit': 'Nintendo Labo Toy-Con 01: Variety Kit', 'nsw-nintendo-labo-robot-kit': 'Nintendo Labo Toy-Con 02: Robot Kit', 'nsw-nintendo-labo-vehicle-kit': 'Nintendo Labo Toy-Con 03: Vehicle Kit', 'nsw-nintendo-labo-vr-kit': 'Nintendo Labo Toy-Con 04: VR Kit' };
const SIS = { nsw: 'Nintendo Switch', nsw2: 'Nintendo Switch 2', wiiu: 'Wii U', n3ds: 'Nintendo 3DS', nds: 'Nintendo DS', wii: 'Wii' };
const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/&/g, 'and').replace(/[™®]/g, '').replace(/nintendo switch 2 edition/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
async function loja(j) {
  const q = BUSCA[j.id] || j.nome.replace(/\s*[–-]\s*Nintendo Switch 2 Edition.*$/i, '');
  const u = 'https://search.nintendo-europe.com/en/select?' + new URLSearchParams({ q, fq: 'type:GAME', rows: 40, wt: 'json', fl: 'title,image_url,image_url_sq_s,system_names_txt' });
  const d = await (await fetch(u, { headers: UA })).json();
  const docs = (d.response?.docs || []).filter(x => (x.system_names_txt || []).includes(SIS[j.plataforma])); const alvo = norm(q);
  const ok = docs.find(x => norm(x.title) === alvo) || docs.find(x => norm(x.title).startsWith(alvo) || alvo.startsWith(norm(x.title)) && norm(x.title).length > 6);
  if (!ok) return null;
  return { url: ok.image_url || ok.image_url_sq_s, de: 'loja Nintendo: ' + ok.title };
}
async function wiki(j) {
  const a = W[j.id]?.capaArquivo; if (!a || /\.svg$/i.test(a)) return null;
  const d = await (await fetch('https://en.wikipedia.org/w/api.php?' + new URLSearchParams({ action: 'query', format: 'json', formatversion: 2, prop: 'imageinfo', iiprop: 'url', iiurlwidth: 500, titles: 'File:' + a }), { headers: UA })).json();
  const i = d.query?.pages?.[0]?.imageinfo?.[0]; return i ? { url: i.thumburl || i.url, de: 'Wikipedia: ' + a } : null;
}
const faltam = Object.values(cat).filter(j => !j.cover);
const pasta = path.join(TRAB, 'capas-faltando'); fs.mkdirSync(pasta, { recursive: true });
const achou = {};
for (const j of faltam) {
  let r = MAO[j.id] ? { url: MAO[j.id], de: MAO[j.id].includes('commons') ? 'foto do Commons' : 'libretro (à mão)' } : null;
  if (!r && SIS[j.plataforma]) r = await loja(j).catch(() => null);
  if (!r) r = await wiki(j).catch(() => null);
  if (!r) { console.log('SEM', j.id); continue; }
  let resp = await fetch(r.url, { headers: UA }); if (!resp.ok) { console.log('falhou download', j.id, resp.status); continue; }
  let buf = Buffer.from(await resp.arrayBuffer());
  // no libretro, alguns arquivos são só um link (o texto é o nome de outra imagem)
  if (buf.length < 300 && /\.png$/i.test(buf.toString().trim())) { resp = await fetch(r.url.replace(/[^/]+$/, encodeURIComponent(buf.toString().trim())), { headers: UA }); buf = Buffer.from(await resp.arrayBuffer()); }
  const arq = path.join(pasta, j.id + '.img'); fs.writeFileSync(arq, buf);
  achou[j.id] = r; console.log('ok ', j.id, '<-', r.de); await sleep(400);
}
gravarJSON(path.join(TRAB, 'capas-faltando.json'), achou, true);
// converte com o WIC do Windows (abre JPG, PNG, GIF e WebP) e reduz pra 400px de largura
const lst = path.join(TRAB, 'capas-faltando.txt');
fs.writeFileSync(lst, Object.keys(achou).map(id => path.join(pasta, id + '.img') + '|' + path.join(REPO, 'capas', id + '.jpg')).join('\n'), 'utf8');
const ps = `Add-Type -AssemblyName PresentationCore
foreach($l in Get-Content -Encoding UTF8 '${lst}'){ if(-not $l){continue}; $a,$b=$l.Split('|'); try{
 $fs=[IO.File]::OpenRead($a); $dec=[Windows.Media.Imaging.BitmapDecoder]::Create($fs,'PreservePixelFormat','OnLoad'); $f=$dec.Frames[0]; $fs.Close()
 $s=[Math]::Min(1.0, 400.0/$f.PixelWidth); $t=New-Object Windows.Media.Imaging.TransformedBitmap($f,(New-Object Windows.Media.ScaleTransform($s,$s)))
 $dv=New-Object Windows.Media.DrawingVisual; $dc=$dv.RenderOpen(); $r=New-Object Windows.Rect(0,0,$t.PixelWidth,$t.PixelHeight); $dc.DrawRectangle([Windows.Media.Brushes]::White,$null,$r); $dc.DrawImage($t,$r); $dc.Close()
 $rt=New-Object Windows.Media.Imaging.RenderTargetBitmap($t.PixelWidth,$t.PixelHeight,96,96,[Windows.Media.PixelFormats]::Pbgra32); $rt.Render($dv)
 $e=New-Object Windows.Media.Imaging.JpegBitmapEncoder; $e.QualityLevel=86; $e.Frames.Add([Windows.Media.Imaging.BitmapFrame]::Create($rt)); $o=[IO.File]::Create($b); $e.Save($o); $o.Close()
} catch { Write-Host "falhou $a $_" } }`;
execFileSync('powershell', ['-NoProfile', '-STA', '-Command', ps], { stdio: 'inherit' });
let n = 0; for (const id of Object.keys(achou)) if (fs.existsSync(path.join(REPO, 'capas', id + '.jpg'))) { cat[id].cover = 'capas/' + id + '.jpg'; n++; }
gravarJSON(CAT, cat);
console.log(`pronto: ${n} capas novas · ainda sem: ${Object.values(cat).filter(j => !j.cover).length}`);
