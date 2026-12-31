// O ícone do deck na barra de tarefas do Windows.
//
// O .exe do deck é portátil: a cada vez que abre, ele se desempacota numa pasta temporária nova, que some ao fechar.
// O Windows tira o ícone da barra do atalho do menu Iniciar que tem o id do app, e o Electron cria esse atalho sozinho
// no primeiro aviso ("fulano saiu do ar"), apontando para a pasta temporária. Na vez seguinte ela não existe mais, e o
// deck fica sem ícone. Aqui o atalho passa a apontar para o .exe de verdade, o que não muda de lugar.
const { app, shell } = require('electron');
const fs = require('fs');
const path = require('path');

const same = (a, b) => String(a || '').toLowerCase() === String(b || '').toLowerCase();

// Devolve true se gravou. Nunca derruba o deck: sem o atalho, só o ícone fica errado.
function fixShortcut(appId, exe = process.env.PORTABLE_EXECUTABLE_FILE, file = null) {
  if (process.platform !== 'win32' || !exe) return false;
  try {
    const link = file || path.join(app.getPath('appData'), 'Microsoft', 'Windows', 'Start Menu', 'Programs', `${app.getName()}.lnk`);
    if (!fs.existsSync(exe)) return false;
    let now = null;
    try { now = shell.readShortcutLink(link); } catch {}
    if (now && same(now.target, exe) && same(now.icon, exe) && now.appUserModelId === appId) return false;
    // "update" mantém o resto do atalho, como o código que o Windows usa para o clique nos avisos.
    return shell.writeShortcutLink(link, now ? 'update' : 'create', {
      target: exe, cwd: path.dirname(exe), icon: exe, iconIndex: 0, description: 'pokeAFK Deck', appUserModelId: appId,
    });
  } catch { return false; }
}

module.exports = { fixShortcut };
