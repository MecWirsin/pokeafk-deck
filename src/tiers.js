// Os tiers (Hunt, Boss e Competitivo) que a análise mostra são os do PokeAFK Tools, de keter45. O deck não guarda uma
// cópia: lê a lista de dentro do script que a pessoa tem instalado, então ela muda junto com o script. Sem o script, ou
// se o formato dele mudar, a análise só fica sem os selos.
let cache = { code: null, tiers: null };

function readTiers(code) {
  const own = {};
  const finals = {};
  for (const line of code.split('\n')) {
    const m = /^\s*"(\d+)": (\{"(id|finals)":.*\}),?\s*$/.exec(line);
    if (!m) continue;
    try {
      const v = JSON.parse(m[2]);
      if (m[3] === 'finals') { if (Array.isArray(v.finals)) finals[m[1]] = v.finals.map(Number).filter(Number.isInteger); continue; }
      const t = [v.pve, v.boss, v.pvp].map((x) => (x && /^[SABCD]$/.test(x.tier) ? x.tier : ''));
      if (t.some(Boolean)) own[m[1]] = t;
    } catch { /* linha de outra coisa */ }
  }
  return Object.keys(own).length > 50 ? { own, finals } : null;
}

/** { own: { dex: [hunt, boss, pvp] }, finals: { dex: [formas finais] } } ou null. */
function tiersFrom(store) {
  const s = store && store.list.find((x) => x.meta && x.meta.namespace === 'pokeafk-tools' && x.code);
  if (!s) return null;
  if (cache.code !== s.code) cache = { code: s.code, tiers: readTiers(s.code) };
  return cache.tiers;
}

module.exports = { tiersFrom, readTiers };
