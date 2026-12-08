// Funções usadas pelas ferramentas de capricho
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
export const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const TRAB = path.join(REPO, 'ferramentas', 'trabalho');
fs.mkdirSync(TRAB, { recursive: true });
export const sleep = ms => new Promise(r => setTimeout(r, ms));
export const lerJSON = (f, padrao) => fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : padrao;
export const gravarJSON = (f, o, bonito) => fs.writeFileSync(f, JSON.stringify(o, null, bonito ? 1 : 0));
export const db = f => path.join(REPO, 'db', f);

// Segredos ficam FORA do repositório: %LOCALAPPDATA%\BibliotecaJogos\segredos.json  {"api": "...", "admin": "..."}
export function segredos() {
  const f = path.join(REPO, '..', 'segredos.json');
  const s = lerJSON(f, null);
  if (!s?.api || !s?.admin) throw new Error('Faltou o arquivo de segredos em ' + f);
  return s;
}
export async function getJSON(url, opt = {}, tentativas = 4) {
  for (let t = 0; t < tentativas; t++) {
    try {
      const r = await fetch(url, { ...opt, signal: AbortSignal.timeout(20000) });
      if (r.status === 429 || r.status === 403) { console.log('  Steam pediu calma, esperando 90s...'); await sleep(90000); continue; }
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return await r.json();
    } catch (e) { if (t === tentativas - 1) throw e; await sleep(5000); }
  }
}
export const limparNome = t => (t || '').replace(/[™®©]/g, '').replace(/\s+/g, ' ').trim();
export function parseYT(t) { const out = []; let p = 0; while (out.length < 6) { const i = t.indexOf('"videoRenderer":{"videoId":"', p); if (i < 0) break; const id = t.substr(i + 28, 11); const k = t.indexOf('"title":{"runs":[{"text":"', i); if (k < 0) break; const s = k + 26; let e = s; while (e < t.length) { if (t.charCodeAt(e) === 92) { e += 2; continue; } if (t[e] === '"') break; e++; } let title = ''; try { title = JSON.parse('"' + t.slice(s, e) + '"'); } catch (x) { } if (!out.some(o => o.id === id)) out.push({ id, t: title }); p = i + 30; } return out; }
export async function trailersYT(nome) {
  const q = limparNome(nome).replace(/[:–—-]+/g, ' ') + ' trailer';
  for (let t = 0; t < 3; t++) {
    try {
      const r = await fetch('https://www.youtube.com/results?search_query=' + encodeURIComponent(q) + '&hl=pt-BR', { headers: { 'Accept-Language': 'pt-BR,pt;q=0.9' }, signal: AbortSignal.timeout(15000) });
      const v = parseYT(await r.text());
      if (v.length) return v.sort((a, b) => /trailer/i.test(b.t) - /trailer/i.test(a.t));
    } catch (e) { await sleep(25000); }
  }
  return [];
}
