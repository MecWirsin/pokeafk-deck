// Confere se os dados da Análise têm o formato certo, antes de publicar (robô) e antes de usar (deck). Só números, e textos
// curtos sem nada que pareça código. Devolve '' se está tudo certo, ou o que está errado.
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const text = (v, max = 80) => typeof v === 'string' && v.length <= max && !/[<>&"`\\\u0000-\u001f]/.test(v);
const num = (v, a = 0, b = 1e6) => typeof v === 'number' && Number.isFinite(v) && v >= a && v <= b;
const int = (v, a = 0, b = 1e6) => Number.isInteger(v) && v >= a && v <= b;
const every = (o, min, max, ok) => isObj(o) && Object.keys(o).length >= min && Object.keys(o).length <= max && Object.entries(o).every(([k, v]) => ok(k, v));
const list = (v, max, ok) => Array.isArray(v) && v.length <= max && v.every(ok);
const id = (k) => /^\d{1,4}$/.test(k);

function problem(d) {
  if (!isObj(d)) return 'sem dados';
  if (!every(d.types, 17, 30, (k, v) => text(k, 12) && every(v, 0, 30, (t, x) => text(t, 12) && num(x, 0, 8)))) return 'tipos';
  const type = (t) => Object.hasOwn(d.types, t);
  if (!every(d.species, 493, 2000, (k, s) => id(k) && Array.isArray(s) && text(s[0]) && list(s[1], 2, type) && s[1].length > 0
    && list(s[2], 6, (x) => int(x, 1, 400)) && s[2].length === 6 && list(s[3], 200, (x) => Array.isArray(x) && x.length === 2 && int(x[0], 0, 500) && int(x[1], 1, 9999)) && num(s[4], 0, 10))) return 'espécies';
  if (!every(d.moves, 250, 1500, (k, m) => id(k) && Array.isArray(m) && m.length >= 13 && m.length <= 14 && text(m[0]) && type(m[1]) && int(m[2], 0, 1) && num(m[3], 0, 500) && num(m[4], 0, 100)
    && text(m[5]) && text(m[6]) && num(m[7], 0, 500) && num(m[8], 0, 600) && text(m[9], 20) && int(m[10], 0, 1) && num(m[11], 0, 50) && num(m[12], 0, 60)
    && (m[13] === undefined || m[13] === null || (list(m[13], 5, (x) => num(x, -6, 600000)) && m[13].length === 5)))) return 'golpes';
  const mon = (x) => Object.hasOwn(d.species, String(x));
  if (!list(d.hunts, 5000, (h) => Array.isArray(h) && h.length === 12 && /^[\w-]{1,80}$/.test(h[0]) && text(h[1]) && /^[a-z-]{1,20}$/.test(h[2]) && int(h[3], 1, 2000) && mon(h[4])
    && list(h[5], 60, (s) => Array.isArray(s) && s.length === 5 && mon(s[0]) && int(s[1], 1, 2000) && int(s[2], 1, 2000) && num(s[3], 0, 1e5) && list(s[4], 12, (x) => int(x, 1, 9999))) && h[5].length > 0
    && num(h[6], 0.01, 1000) && num(h[7], 0, 1e9) && int(h[8], 0, 99) && int(h[9], 0, 2000) && num(h[10], 0, 1e8) && num(h[11], 0, 1)) || d.hunts.length < 300) return 'hunts';
  if (new Set(d.hunts.map((h) => h[0])).size !== d.hunts.length) return 'hunts repetidas';
  if (!every(d.tm, 20, 1500, (k, v) => id(k) && list(v, 50, (x) => Array.isArray(x) && x.length === 2 && text(x[0]) && list(x[1], 2000, (n) => int(n, 1, 99999))))) return 'TMs';
  if (!every(d.other, 0, 2000, (k, v) => id(k) && text(v))) return 'outros golpes';
  if (!every(d.catch, 100, 2000, (k, v) => id(k) && list(v, 3, (x) => num(x, 0, 1e7)) && v.length === 3)) return 'captura';
  return '';
}

// O número das regras do calc.js. Sobe quando o jogo muda uma conta (como a do dano) e o calc.js é ajustado: um deck com as
// regras antigas não usa os dados das novas, e pede para atualizar.
const RULES = 1;

module.exports = { problem, RULES };
