// Só para manutenção: grava em regras.json a impressão digital de cada regra que a Análise copia do jogo.
// Uso: node marca.mjs <pasta com os arquivos do jogo> <nomes.json>, com { arquivo: { apelido: nome no código } }.
// Rode só depois de conferir que o src/analysis/calc.js segue a regra nova.
import fs from 'node:fs';
import path from 'node:path';
import { Chunk } from './codigo.mjs';

const [dir, names] = process.argv.slice(2);
const file0 = new URL('./regras.json', import.meta.url);
const out = { constantes: fs.existsSync(file0) ? JSON.parse(fs.readFileSync(file0, 'utf8')).constantes : '' };
for (const [file, list] of Object.entries(JSON.parse(fs.readFileSync(names, 'utf8')))) {
  const c = new Chunk(file, fs.readFileSync(path.join(dir, file), 'utf8'));
  for (const [nick, name] of Object.entries(list)) {
    const local = c.exports.get(name) || name;
    if (!c.shallow(local)) throw new Error(`${file}: ${name} não é uma função`);
    out[nick] = { shallow: c.shallow(local), deep: c.deep(local), same: c.find(c.shallow(local)).length };
  }
}
for (const [k, v] of Object.entries(out)) { if (v.same > 1) console.log(`atenção: ${k} tem ${v.same} iguais`); delete v.same; }
fs.writeFileSync(file0, `${JSON.stringify(out, null, 2)}\n`);
console.log(Object.keys(out).length - 1, 'regras gravadas');
