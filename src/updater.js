// Atualização do deck pelo GitHub (Windows e Mac): confere a versão mais nova publicada, avisa e, se a pessoa
// deixar, baixa, troca o app quando o deck fecha e abre de novo sozinho. Logins e configurações ficam (não moram no
// arquivo do programa).
// Windows: o .exe portátil é trocado no mesmo lugar e com o mesmo nome, então o atalho continua valendo.
// Mac: o .app (normalmente em Aplicativos) é trocado pelo do .dmg novo e liberado de novo (xattr + assinatura local).
// Rodando pelo código (npm start) não faz nada, a não ser para testar (POKEAFK_UPDATE_TEST=1).
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFile, spawn } = require('child_process');
const { app, net, shell } = require('electron');
const { showBox } = require('./box');

const REPO = 'MecWirsin/pokeafk-deck';
// As versões vêm do feed da página do GitHub (releases.atom), que não tem o limite da API (60 consultas por hora por
// endereço de internet, dividido com quem usa a mesma internet). A API fica de reserva.
const ATOM = process.env.POKEAFK_UPDATE_ATOM || `https://github.com/${REPO}/releases.atom`;
const FEED = process.env.POKEAFK_UPDATE_FEED || `https://api.github.com/repos/${REPO}/releases?per_page=20`;
const ASSET = { win32: 'pokeAFK-Deck.exe', darwin: 'pokeAFK-Deck.dmg' }[process.platform] || null;
const PAGE = `https://github.com/${REPO}/releases/latest`;
const FIRST_CHECK = 20 * 1000;
const EVERY = 6 * 60 * 60 * 1000;
const WIN = process.platform === 'win32';
const MAC = process.platform === 'darwin';

const parts = (v) => String(v || '').replace(/^v/i, '').split(/[.-]/).map((n) => parseInt(n, 10) || 0);
function newer(remote, local) {
  const a = parts(remote);
  const b = parts(local);
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) > (b[i] || 0);
  }
  return false;
}

const run = (file, args) => new Promise((resolve, reject) => {
  execFile(file, args, { maxBuffer: 1 << 24 }, (e, out, err) => (e ? reject(new Error(`${path.basename(file)}: ${err || e.message}`)) : resolve(out)));
});

/** O arquivo deste sistema numa release: o .exe no Windows, o .dmg no Mac. */
function assetOf(release) {
  const ext = WIN ? '.exe' : MAC ? '.dmg' : null;
  if (!ext) return null;
  const list = (release.assets || []).filter((a) => a.name.toLowerCase().endsWith(ext));
  return list.find((a) => /^pokeAFK-Deck\.(exe|dmg)$/i.test(a.name)) || list[0] || null;
}

/** A release mais nova (não rascunho, não pré) com o arquivo deste sistema, maior que a versão atual. */
function pickRelease(list, current) {
  let best = null;
  for (const r of Array.isArray(list) ? list : [list]) {
    if (!r || r.draft || r.prerelease || !assetOf(r)) continue;
    const v = String(r.tag_name || '').replace(/^v/i, '');
    if (v && newer(v, current) && (!best || newer(v, best.tag_name))) best = r;
  }
  return best;
}

const unhtml = (t) => String(t)
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');

/** As versões do feed da página, no formato da API (o arquivo tem nome fixo: pokeAFK-Deck.exe / .dmg). */
function fromAtom(xml) {
  const list = [];
  for (const [, entry] of String(xml).matchAll(/<entry>([\s\S]*?)<\/entry>/g)) {
    const tag = (entry.match(/<title>([^<]+)<\/title>/) || [])[1];
    if (!tag || !ASSET) continue;
    const html = unhtml((entry.match(/<content[^>]*>([\s\S]*?)<\/content>/) || [])[1] || '');
    const body = html.replace(/<li>/g, '\n• ').replace(/<\/p>|<br\s*\/?>/g, '\n').replace(/<[^>]+>/g, '');
    list.push({
      tag_name: unhtml(tag.trim()),
      body: unhtml(body),
      html_url: `https://github.com/${REPO}/releases/tag/${encodeURIComponent(tag.trim())}`,
      assets: [{ name: ASSET, size: 0, browser_download_url: `https://github.com/${REPO}/releases/download/${encodeURIComponent(tag.trim())}/${ASSET}` }],
      fromAtom: true,
    });
  }
  return list;
}

/** As novidades de uma versão, para o aviso: só a lista de "Novidades"; sem ela, as 10 primeiras linhas. */
function news(body) {
  const lines = String(body || '').replace(/\*\*|`{1,3}|^#+\s*/gm, '').split('\n').map((l) => l.trim()).filter(Boolean);
  const from = lines.findIndex((l) => /^novidades$/i.test(l)) + 1;
  const list = from ? lines.slice(from) : [];
  const end = list.findIndex((l) => !/^[-•*]\s/.test(l));
  const items = end < 0 ? list : list.slice(0, end);
  return (items.length ? items : lines).slice(0, 10).join('\n');
}

/** Onde o app está: o .exe portátil (Windows) ou a pasta pokeAFK Deck.app (Mac). */
function installed() {
  if (WIN) {
    const exe = process.env.PORTABLE_EXECUTABLE_FILE;
    return exe && fs.existsSync(exe) ? exe : null;
  }
  if (MAC && app.isPackaged) {
    const bundle = path.resolve(process.execPath, '..', '..', '..');
    return bundle.endsWith('.app') ? bundle : null;
  }
  return null;
}

function canWrite(target) {
  try {
    fs.accessSync(path.dirname(target), fs.constants.W_OK);
    return true;
  } catch {
    return false;
  }
}

class Updater {
  /** getWindow: a janela onde os avisos aparecem. */
  constructor(dataDir, getWindow) {
    this.file = path.join(dataDir, 'atualizacao.json');
    this.getWindow = getWindow;
    this.asked = null;
    this.busy = false;
  }

  get enabled() { return !!installed() || process.env.POKEAFK_UPDATE_TEST === '1'; }

  state() { try { return JSON.parse(fs.readFileSync(this.file, 'utf8')) || {}; } catch { return {}; } }

  saveState(s) { try { fs.writeFileSync(this.file, JSON.stringify(s, null, 2)); } catch { /* fica sem */ } }

  start() {
    if (!this.enabled) return;
    setTimeout(() => this.check(false), FIRST_CHECK);
    this.timer = setInterval(() => this.check(false), EVERY);
  }

  stop() { clearInterval(this.timer); }

  box(opts) {
    return showBox(this.getWindow(), { icon: opts.type === 'warning' ? undefined : '⬆️', ...opts });
  }

  /** manual: a pessoa pediu (clique na versão): avisa também quando já está na mais nova ou deu erro. */
  async check(manual) {
    if (this.busy) return;
    const current = app.getVersion();
    let release;
    try {
      release = await this.latest(current);
    } catch (e) {
      if (manual) this.box({ type: 'warning', title: 'Atualização', message: `Não consegui conferir agora (${e.message}).`, buttons: ['OK'] });
      return;
    }
    if (!release) {
      if (manual) this.box({ type: 'info', title: 'Atualização', message: `Você já está na versão mais nova (${current}).`, buttons: ['OK'] });
      return;
    }
    const version = String(release.tag_name).replace(/^v/i, '');
    if (!manual && (this.asked === version || this.state().skip === version)) return;
    this.asked = version;

    const notes = news(release.body);
    const target = installed();
    const canInstall = !!target && canWrite(target);
    const auto = process.env.POKEAFK_UPDATE_TEST === '1' && process.env.POKEAFK_UPDATE_YES === '1';
    let answer = 1;
    if (!auto) {
      ({ response: answer } = await this.box({
        type: 'info',
        title: 'Atualização disponível',
        message: `Tem uma versão nova do pokeAFK Deck: ${version} (a sua é ${current}).`,
        detail: (notes ? `O que mudou:\n${notes}\n\n` : '')
          + (canInstall
            ? 'Instalar agora? O deck baixa, fecha e abre de novo sozinho. Os logins e as configurações ficam como estão.'
            : 'Não dá para trocar o app sozinho daqui. Abro a página para baixar?'),
        buttons: ['Agora não', canInstall ? 'Instalar' : 'Abrir a página', 'Pular esta versão'],
        defaultId: 1,
        cancelId: 0,
      }));
    }
    if (answer === 2) { this.saveState({ ...this.state(), skip: version }); return; }
    if (answer !== 1) return;
    if (!canInstall) { shell.openExternal(release.html_url || PAGE); return; }
    try {
      await this.install(release, version, target);
    } catch (e) {
      this.busy = false;
      await this.box({
        type: 'warning', title: 'Atualização',
        message: `Não consegui instalar a versão ${version}.`,
        detail: `${e.message}\n\nVou abrir a página para baixar na mão.`, buttons: ['OK'],
      });
      shell.openExternal(release.html_url || PAGE);
    }
  }

  /** A versão mais nova que este sistema pode instalar (null se já está na mais nova). */
  async latest(current) {
    let atomError;
    try {
      const res = await net.fetch(ATOM, { cache: 'no-store' });
      if (!res.ok) throw new Error(`o GitHub respondeu ${res.status}`);
      const list = fromAtom(await res.text());
      if (!list.length) throw new Error('a lista de versões veio vazia');
      // O feed lista a versão assim que ela é criada, antes de o arquivo deste sistema terminar de subir: só vale a
      // mais nova que já tem o arquivo.
      const fresh = list.filter((r) => newer(String(r.tag_name).replace(/^v/i, ''), current))
        .sort((a, b) => (newer(a.tag_name, b.tag_name) ? -1 : 1));
      for (const r of fresh) {
        const head = await net.fetch(r.assets[0].browser_download_url, { method: 'HEAD', cache: 'no-store' });
        if (head.ok) {
          r.assets[0].size = parseInt(head.headers.get('content-length'), 10) || 0;
          return r;
        }
      }
      return null;
    } catch (e) {
      atomError = e;
    }
    // Reserva: a API (com limite por hora).
    const res = await net.fetch(FEED, { headers: { Accept: 'application/vnd.github+json' }, cache: 'no-store' });
    if (!res.ok) throw new Error(atomError ? atomError.message : `o GitHub respondeu ${res.status}`);
    return pickRelease(await res.json(), current);
  }

  async install(release, version, target) {
    const asset = assetOf(release);
    this.busy = true;
    const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'pokeafk-update-'));
    const file = path.join(temp, WIN ? 'novo.exe' : 'novo.dmg');
    const res = await net.fetch(asset.browser_download_url);
    if (!res.ok) throw new Error(`o download respondeu ${res.status}`);
    fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()));
    if (asset.size && fs.statSync(file).size !== asset.size) throw new Error('o download veio incompleto');

    if (WIN) {
      const script = path.join(temp, 'trocar.cmd');
      fs.writeFileSync(script, winSwapScript(process.pid, target, file, temp));
      // O .exe portátil fecha junto tudo o que o deck abriu quando sai: o script de troca começa pelo próprio
      // Windows (WMI), fora disso, e sem janela.
      const cmd = `${process.env.ComSpec || 'cmd.exe'} /c "${script}"`.replace(/'/g, "''");
      const ps = '$s = New-CimInstance -ClassName Win32_ProcessStartup -ClientOnly -Property @{ShowWindow=[uint16]0}; '
        + `$r = Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{CommandLine='${cmd}'; ProcessStartupInformation=$s}; `
        + 'exit $r.ReturnValue';
      await new Promise((resolve, reject) => {
        execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', ps], { windowsHide: true }, (e) => (e ? reject(new Error('não consegui começar a troca do app')) : resolve()));
      });
    } else {
      const mnt = path.join(temp, 'dmg');
      fs.mkdirSync(mnt);
      await run('/usr/bin/hdiutil', ['attach', file, '-nobrowse', '-readonly', '-noautoopen', '-mountpoint', mnt]);
      const fresh = path.join(temp, 'pokeAFK Deck.app');
      try {
        const inside = fs.readdirSync(mnt).find((n) => n.endsWith('.app'));
        if (!inside) throw new Error('o .dmg não tem o app');
        await run('/usr/bin/ditto', [path.join(mnt, inside), fresh]);
      } finally {
        await run('/usr/bin/hdiutil', ['detach', mnt, '-force']).catch(() => {});
      }
      await run('/usr/bin/xattr', ['-cr', fresh]);
      await run('/usr/bin/codesign', ['--force', '--deep', '--sign', '-', fresh]);
      const script = path.join(temp, 'trocar.sh');
      fs.writeFileSync(script, macSwapScript(process.pid, target, fresh, temp), { mode: 0o755 });
      spawn('/bin/sh', [script], { detached: true, stdio: 'ignore' }).unref();
    }
    setTimeout(() => app.quit(), 500);
  }
}

/** Windows: espera o deck fechar de vez (a trava de "um deck por vez" fecharia o novo), põe o .exe novo no lugar,
 * com o mesmo nome (o atalho continua valendo), e abre. */
function winSwapScript(pid, exe, fresh, temp) {
  return [
    '@echo off',
    'set n=0',
    ':fecha',
    `tasklist /FI "PID eq ${pid}" /NH | find "${pid}" >nul || goto troca`,
    'set /a n+=1',
    'if %n% GEQ 120 goto troca',
    'timeout /t 1 /nobreak >nul',
    'goto fecha',
    ':troca',
    'set n=0',
    ':espera',
    'timeout /t 1 /nobreak >nul',
    `move /y "${fresh}" "${exe}" >nul 2>&1 && goto abre`,
    'set /a n+=1',
    'if %n% LSS 120 goto espera',
    ':abre',
    'timeout /t 2 /nobreak >nul',
    `start "" "${exe}"`,
    `(timeout /t 3 /nobreak >nul) & rmdir /s /q "${temp}"`,
    '',
  ].join('\r\n');
}

/** Mac: espera o deck fechar, troca o .app (volta o antigo se algo falhar) e abre de novo. */
function macSwapScript(pid, bundle, fresh, temp) {
  const q = (s) => `'${String(s).replace(/'/g, "'\\''")}'`;
  const old = `${bundle}.antigo`;
  return `#!/bin/sh
n=0
while kill -0 ${pid} 2>/dev/null && [ $n -lt 120 ]; do sleep 0.5; n=$((n+1)); done
rm -rf ${q(old)}
if mv ${q(bundle)} ${q(old)}; then
  if mv ${q(fresh)} ${q(bundle)}; then rm -rf ${q(old)}; else mv ${q(old)} ${q(bundle)}; fi
fi
open ${q(bundle)}
rm -rf ${q(temp)}
`;
}

module.exports = { Updater, news, newer, pickRelease, winSwapScript, macSwapScript };
