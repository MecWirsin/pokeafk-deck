// Põe os dados publicados dentro do deck (src/analysis/data.js), para a próxima versão já sair com eles.
// Uso: node embute.cjs <pasta publicada>
const fs = require('node:fs');
const path = require('node:path');
const { problem } = require('../../src/analysis/valid.js');

const dir = process.argv[2];
const d = JSON.parse(fs.readFileSync(path.join(dir, 'dados.json'), 'utf8'));
const { at, sha } = JSON.parse(fs.readFileSync(path.join(dir, 'estado.json'), 'utf8'));
if (problem(d)) throw new Error(problem(d));
fs.writeFileSync(path.join(__dirname, '../../src/analysis/data.js'), `// Gerado por tools/dados a partir dos dados do jogo: espécies, golpes, hunts, tipos e captura. "at" é o dia deles, e "sha", a assinatura.
(() => { const d = ${JSON.stringify({ at, sha, ...d })};
if (typeof module === 'object') module.exports = d; else globalThis.analysisData = d; })();
`);
console.log('data.js com os dados de', at);
