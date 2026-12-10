// Acha cada jogo da lista no Wikidata (uma consulta SPARQL por console, sem usar a busca da Wikipedia)
// e grava a página certa em trabalho/catalogo-wiki.json. Depois rode catalogo-wiki.mjs pro resto dos dados.
import path from 'path';
import { TRAB, lerJSON, gravarJSON, sleep } from './comum.mjs';
const UA = { 'User-Agent': 'LocadoraDaGalerinha-catalogo/1.1', Accept: 'application/sparql-results+json' };
const QPLAT = { nes: 'Q172742', snes: 'Q183259', n64: 'Q184839', gc: 'Q182172', gb: 'Q186437', gbc: 'Q203992', gba: 'Q188642', nds: 'Q170323', n3ds: 'Q203597', wii: 'Q8079', wiiu: 'Q56942', nsw: 'Q19610114', nsw2: 'Q122761124' };
const norm = s => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\(.*?\)/g, ' ').replace(/&/g, ' and ').replace(/['’]/g, '').replace(/[^a-z0-9]+/g, ' ').replace(/\bthe\b/g, ' ').replace(/\s+/g, ' ').trim();
async function sparql(q, t = 0) {
  try {
    const r = await fetch('https://query.wikidata.org/sparql?' + new URLSearchParams({ query: q }), { headers: UA, signal: AbortSignal.timeout(90000) });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return (await r.json()).results.bindings;
  } catch (e) { if (t > 4) throw e; console.log('  esperando o Wikidata (' + e.message + ')'); await sleep(20000 * (t + 1)); return sparql(q, t + 1); }
}
const lista = lerJSON(path.join(TRAB, 'catalogo-lista.json'));
const F = path.join(TRAB, 'catalogo-wiki.json'); const W = lerJSON(F, {});
// Switch 2: descobre o código pelo nome
// Páginas escolhidas à mão (jogos de Famicom Disk, DSiWare, eShop... que o Wikidata não liga ao console, ou que vieram errados)
const MANUAL = {
  'gb-game-and-watch-gallery-2': 'Game & Watch Gallery 2', 'n3ds-monster-hunter-3-ultimate': 'Monster Hunter 3 Ultimate', 'nsw-mario-vs-donkey-kong': 'Mario vs. Donkey Kong (2024 video game)',
  'nsw-nintendo-labo-variety-kit': 'Nintendo Labo', 'nsw-nintendo-labo-robot-kit': 'Nintendo Labo', 'nsw-nintendo-labo-vehicle-kit': 'Nintendo Labo', 'nsw-nintendo-labo-vr-kit': 'Nintendo Labo',
  'nes-the-mysterious-murasame-castle': 'The Mysterious Murasame Castle', 'snes-famicom-tantei-club-part-ii': 'Famicom Detective Club: The Girl Who Stands Behind',
  'snes-marvelous-another-treasure-island': 'Marvelous: Another Treasure Island', 'gb-picross-2': 'Picross 2', 'gb-radar-mission': 'Radar Mission', 'gb-the-king-of-fighters-95': "The King of Fighters '95",
  'gb-ken-griffey-jr-presents-major-league-baseball': 'Ken Griffey Jr. Presents Major League Baseball', 'gbc-balloon-fight-gb': 'Balloon Fight', 'gbc-donkey-kong-gb-dinky-kong-and-dixie-kong': 'Donkey Kong GB: Dinky Kong & Dixie Kong',
  'gbc-mickeys-speedway-usa': "Mickey's Speedway USA", 'gbc-pokemon-trading-card-game-2-the-invasion-of-team-gr': 'Pokémon Trading Card Game 2: The Invasion of Team GR!',
  'nds-brain-age': 'Brain Age: Train Your Brain in Minutes a Day!', 'nds-english-training': 'English Training: Have Fun Improving Your Skills!', 'nds-sight-training': 'Flash Focus: Vision Training in Minutes a Day',
  'n3ds-dragon-quest-vii-fragments-of-the-forgotten-past': 'Dragon Quest VII', 'n3ds-freakyforms-deluxe': 'Freakyforms', 'n3ds-nintendo-pocket-football-club': 'Nintendo Pocket Football Club',
  'n3ds-sakura-samurai-art-of-the-sword': 'Sakura Samurai: Art of the Sword', 'n3ds-team-kirby-clash-deluxe': 'Team Kirby Clash Deluxe', 'wii-fatal-frame-ii-wii-edition': 'Fatal Frame II: Crimson Butterfly',
  'wiiu-art-academy-atelier': 'Art Academy: Home Studio', 'wiiu-nes-remix-pack': 'NES Remix', 'nsw-fitness-boxing-3-your-personal-trainer': 'Fitness Boxing 3: Your Personal Trainer', 'nsw-snipperclips-plus': 'Snipperclips'
};
for (const k of ['boundish', 'coloris', 'dialhex', 'digidrive', 'dotstream', 'orbital', 'soundvoyager']) MANUAL['gba-bit-generations-' + k] = 'Bit Generations';
for (const k of ['chihuahua', 'dachshund', 'labrador', 'dalmatian']) MANUAL['nds-nintendogs-' + k + '-and-friends'] = 'Nintendogs';
MANUAL['nds-nintendogs-best-friends'] = 'Nintendogs';
for (const k of ['french-bulldog', 'golden-retriever', 'toy-poodle']) MANUAL['n3ds-nintendogs-cats-' + k] = 'Nintendogs + Cats';
const porPlat = {};
for (const [p, q] of Object.entries(QPLAT)) {
  const b = await sparql(`SELECT ?g ?en (GROUP_CONCAT(DISTINCT ?alt; separator="|") AS ?alts) ?enwiki ?ptwiki WHERE {
    ?g wdt:P400 wd:${q} .
    OPTIONAL { ?g rdfs:label ?en FILTER(lang(?en)="en") }
    OPTIONAL { ?g skos:altLabel ?alt FILTER(lang(?alt)="en") }
    OPTIONAL { ?enwiki schema:about ?g ; schema:isPartOf <https://en.wikipedia.org/> }
    OPTIONAL { ?ptwiki schema:about ?g ; schema:isPartOf <https://pt.wikipedia.org/> }
  } GROUP BY ?g ?en ?enwiki ?ptwiki`);
  porPlat[p] = b.map(x => ({ qid: x.g.value.split('/').pop(), en: x.en?.value || '', alts: (x.alts?.value || '').split('|').filter(Boolean),
    wiki: x.enwiki ? decodeURIComponent(x.enwiki.value.split('/wiki/')[1]).replace(/_/g, ' ') : '', pt: x.ptwiki ? decodeURIComponent(x.ptwiki.value.split('/wiki/')[1]).replace(/_/g, ' ') : '' }));
  console.log(p, porPlat[p].length, 'jogos no Wikidata');
  await sleep(1500);
}
function nomes(g) { return [g.en, g.wiki, ...g.alts].filter(Boolean).map(norm); }
function achar(plat, nome) {
  const lst = porPlat[plat] || []; const k = norm(nome);
  const exatos = lst.filter(g => nomes(g).includes(k));
  if (exatos.length) return { g: exatos.sort((a, b) => (!!b.wiki - !!a.wiki) || (norm(a.en) === k ? -1 : 1))[0], nota: 100 };
  const A = new Set(k.split(' ')); let melhor = null, nota = 0;
  for (const g of lst) for (const n of nomes(g)) {
    const B = new Set(n.split(' ')); const c = [...A].filter(x => B.has(x)).length;
    const s = c / Math.max(A.size, B.size) * 100 + (g.wiki ? 2 : 0);
    if (s > nota) { nota = s; melhor = g; }
  }
  return nota >= 70 ? { g: melhor, nota: Math.round(nota) } : null;
}
let ok = 0; const fracos = [];
for (const e of lista) {
  let nome = e.nome.replace(/ – Nintendo Switch 2 Edition.*$/, '').replace(/ \(remake\)$/, '');
  if (MANUAL[e.id]) { W[e.id] = { pagina: { titulo: MANUAL[e.id], qid: null, nota: 100 } }; ok++; continue; }
  let r = null;
  if (/^Classic NES Series: /.test(nome)) r = achar('nes', nome.replace(/^Classic NES Series: /, ''));
  if (!r) r = achar(e.plat, nome);
  if (!r && e.plat === 'nsw2') r = achar('nsw', nome);
  if (!r && /^Classic NES Series: /.test(nome)) r = achar('nes', nome.replace(/^Classic NES Series: /, ''));
  if (!r && /^New Play Control! /.test(nome)) r = achar('gc', nome.replace(/^New Play Control! /, ''));
  if (r && r.g.wiki) { W[e.id] = { ...(W[e.id] || {}), pagina: { titulo: r.g.wiki, qid: r.g.qid, nota: r.nota }, pt: r.g.pt }; ok++; if (r.nota < 100) fracos.push(`${e.id} -> ${r.g.wiki} (${r.nota})`); }
  else if (r) { W[e.id] = { ...(W[e.id] || {}), pagina: { titulo: '', qid: r.g.qid, nota: r.nota }, pt: r.g.pt }; ok++; fracos.push(`${e.id} -> só Wikidata ${r.g.en} (${r.nota})`); }
  else if (!W[e.id]?.pagina) W[e.id] = { pagina: null };
}
gravarJSON(F, W, true);
console.log(`achei ${ok} de ${lista.length}`); console.log('PARECIDOS:\n' + fracos.join('\n'));
console.log('NÃO ACHEI:\n' + lista.filter(e => !W[e.id]?.pagina).map(e => e.id + ' | ' + e.nome).join('\n'));
