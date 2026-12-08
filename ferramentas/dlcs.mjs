// Baixa a descrição (e preço) de cada DLC listada nos detalhes dos jogos.
// Uso: node ferramentas/dlcs.mjs [appid ...]   (sem appid = todos os jogos do banco)
// Pode parar e rodar de novo: continua de onde parou.
import fs from 'fs';
import { db, lerJSON, gravarJSON, getJSON, sleep } from './comum.mjs';

const semTags = t => (t || '').replace(/<[^>]+>/g, ' ').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();
export async function descreverDLCs(e, log = () => { }) {
  let mudou = false;
  for (const d of e.dlcs || []) {
    if (d.d !== undefined) continue;
    const r = await getJSON(`https://store.steampowered.com/api/appdetails?appids=${d.id}&l=brazilian&cc=br`).catch(() => null);
    const v = r?.[d.id]?.data;
    d.d = v ? semTags(v.short_description || v.about_the_game).slice(0, 600) : '';
    if (v) { d.preco = v.is_free ? 'Grátis' : (v.price_overview?.final_formatted || ''); d.g = (v.genres || []).map(x => x.description); }
    mudou = true; log(d.n);
    await sleep(1300);
  }
  return mudou;
}

if (process.argv[1].endsWith('dlcs.mjs')) {
  const pedidos = process.argv.slice(2);
  const ids = pedidos.length ? pedidos : fs.readdirSync(db('detalhes')).map(f => f.replace('.json', ''));
  let feitos = 0;
  for (const id of ids) {
    const f = db(`detalhes/${id}.json`); const e = lerJSON(f, null);
    if (!e?.dlcs?.length || e.dlcs.every(d => d.d !== undefined)) continue;
    const falta = e.dlcs.filter(d => d.d === undefined).length;
    console.log(`${id}: ${falta} DLCs`);
    // grava a cada 10 DLCs pra não perder progresso
    for (let i = 0; i < e.dlcs.length; i += 10) {
      const parte = { dlcs: e.dlcs.slice(i, i + 10) };
      if (await descreverDLCs(parte)) gravarJSON(f, e);
    }
    feitos++;
  }
  console.log('FIM', feitos, 'jogos');
}
