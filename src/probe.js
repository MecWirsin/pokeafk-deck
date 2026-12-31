// SÓ PARA A VERSÃO DE TESTE (a versão tem "leitura" no nome): liga a leitura na Conta 1 e anota as medidas em
// Documentos\pokeAFK Deck - teste\leitura. Na versão normal nada daqui roda.
const { app } = require('electron');
const fs = require('fs');
const path = require('path');
const { attachReader } = require('./reader');
const analyzer = require('./analyzer');

const ON = /leitura/.test(app.getVersion());
const DIR = path.join(app.getPath('documents'), 'pokeAFK Deck - teste', 'leitura');
const EVERY = 60000;

/** Liga antes de a página abrir. Se algo falhar, o jogo abre do mesmo jeito. */
async function prepare(i, wc) {
  if (!ON || i !== 0) return;
  try {
    let bytes = 0;
    let frames = 0;
    let dirty = false;
    const r = await Promise.race([
      attachReader(wc, { onFrame: (t) => { bytes += t.length; frames++; }, onChange: (s) => { dirty = true; analyzer.changed(i, s); } }),
      new Promise((_, no) => setTimeout(() => no(new Error('a leitura demorou')), 3000)),
    ]);
    fs.mkdirSync(DIR, { recursive: true });
    const st = r.state;
    analyzer.changed(i, st);
    wc.once('destroyed', () => analyzer.forget(i));
    const cpu = () => {
      const m = app.getAppMetrics();
      const of = (f) => m.filter(f).reduce((s, p) => s + p.cpu.cumulativeCPUUsage, 0);
      return { deck: of((p) => p.type === 'Browser'), conta: of((p) => p.pid === wc.getOSProcessId()) };
    };
    let c0 = cpu();
    let t0 = Date.now();
    let on = true;
    let n = 0;
    const timer = setInterval(async () => {
      if (wc.isDestroyed()) { clearInterval(timer); return; }
      try {
        const now = Date.now();
        const c = cpu();
        const s = (now - t0) / 1000;
        const pct = (k) => +(((c[k] - c0[k]) / s) * 100).toFixed(2);
        fs.appendFileSync(path.join(DIR, 'medidas.jsonl'), JSON.stringify({
          at: now, lendo: on, deck: pct('deck'), conta: pct('conta'), kbs: +(bytes / 1024 / s).toFixed(1), msgs: +(frames / s).toFixed(1),
          hunt: st.hunt, trainer: st.trainer, session: st.session, xp: st.party.map((m) => [m.uid, m.lv, m.exp]),
        }) + '\n');
        if (dirty) { dirty = false; fs.writeFileSync(path.join(DIR, 'leitura.json'), JSON.stringify(st)); }
        // A cada 6 minutos, 1 sem ler: é a comparação que diz quanto a leitura custa.
        const want = !st.party.length || ++n % 6 !== 5;
        if (want !== on) { on = want; await r.listen(on); }
        bytes = 0; frames = 0; c0 = cpu(); t0 = Date.now();
      } catch { /* a medida que falhou fica de fora */ }
    }, EVERY);
  } catch (e) {
    console.error('leitura:', e.message);
  }
}

module.exports = { prepare };
