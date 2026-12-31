// Baixa os arquivos públicos do jogo para uma pasta, só quando a versão mudou. Uma página por conferência; o resto só se precisar.
// Uso: node baixa.mjs <pasta> [versão já conhecida]. Escreve jogo.json na pasta quando há versão nova.
import fs from 'node:fs';
import path from 'node:path';

const SITE = 'https://pokeafk.io';
const [dir, known] = process.argv.slice(2);
const MAX = 40 * 1024 * 1024;

async function get(p) {
  const r = await fetch(SITE + p, { headers: { 'user-agent': 'pokeafk-deck-dados' }, signal: AbortSignal.timeout(60000), redirect: 'error' });
  if (!r.ok) throw new Error(`${p}: resposta ${r.status}`);
  const t = await r.text();
  if (t.length > MAX) throw new Error(`${p}: grande demais`);
  return t;
}
const NAME = /[\w$]+(?:-[\w$]+)*-[\w-]{8}\.js/g;

const page = await get('/');
const entry = /<script type="module"[^>]*src="\/assets\/(main-[\w-]{8}\.js)"/.exec(page)?.[1];
if (!entry) throw new Error('a página do jogo mudou de formato');
if (entry === known) { console.log('igual'); process.exit(0); }

fs.mkdirSync(dir, { recursive: true });
const files = new Map();
async function take(name) {
  if (files.has(name)) return;
  files.set(name, '');
  const src = await get(`/assets/${name}`);
  files.set(name, src);
  fs.writeFileSync(path.join(dir, name), src);
  const deps = [...src.matchAll(/(?:from|import)\s*"\.\/([\w$-]+\.js)"/g)].map((m) => m[1]);
  await Promise.all(deps.map(take));
}
await take(entry);
const hasWorld = () => [...files].find(([, s]) => /\/assets\/maps\/world\.json/.test(s));
// O jogo em si é carregado depois da tela de entrada: é o outro "main".
for (const n of new Set(files.get(entry).match(NAME) || [])) if (!hasWorld() && /^main-/.test(n)) await take(n);
const app = hasWorld();
if (!app) throw new Error('não achei o arquivo principal do jogo');
const world = /\/v\/\w+\/assets\/maps\/world\.json/.exec(app[1])[0];
fs.writeFileSync(path.join(dir, 'world.json'), await get(world));
fs.writeFileSync(path.join(dir, 'jogo.json'), JSON.stringify({ entry, app: app[0], files: [...files.keys()] }));
fs.writeFileSync(path.join(dir, 'package.json'), '{"type":"module"}');
console.log('nova', entry, files.size, 'arquivos');
