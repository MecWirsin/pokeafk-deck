// O jogo não mudou: só anota o dia da conferência, no máximo uma vez por dia. Assim o deck sabe que o robô está vivo.
const fs = require('node:fs');
const path = require('node:path');

const f = path.join(process.argv[2], 'estado.json');
const s = JSON.parse(fs.readFileSync(f, 'utf8'));
const today = new Date().toISOString().slice(0, 10);
if (s.checked !== today) fs.writeFileSync(f, JSON.stringify({ ...s, checked: today }, null, 1));
console.log('sem mudança no jogo');
