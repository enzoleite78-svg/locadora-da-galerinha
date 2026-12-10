// Troca "o que é" e "observação" do capricho dos consoles usando trabalho/cap-melhor-*.txt (id|o que é|observação)
import fs from 'fs'; import path from 'path'; import { TRAB } from './comum.mjs';
const novo = {};
for (const f of fs.readdirSync(TRAB).filter(f => /^cap-melhor-.*\.txt$/.test(f)))
  for (const l of fs.readFileSync(path.join(TRAB, f), 'utf8').split(/\r?\n/)) { if (!l.trim()) continue; const [id, oque, ...obs] = l.split('|'); novo[id] = [oque, obs.join('|')]; }
let feitos = 0; const usados = new Set();
for (const f of fs.readdirSync(path.join(TRAB, 'cap-nin'))) {
  const plat = f.replace(/\.txt$/, ''); const arq = path.join(TRAB, 'cap-nin', f);
  const linhas = fs.readFileSync(arq, 'utf8').split(/\r?\n/).map(l => {
    if (!l.trim() || l.startsWith('#')) return l; const p = l.split('|'); const id = plat + '-' + p[0];
    if (!novo[id]) return l; usados.add(id); feitos++; return [...p.slice(0, 6), novo[id][0], novo[id][1]].join('|');
  });
  fs.writeFileSync(arq, linhas.join('\n'));
}
const sobra = Object.keys(novo).filter(k => !usados.has(k));
console.log(`${feitos} textos melhorados` + (sobra.length ? ` · ids não achados: ${sobra.join(', ')}` : ''));
