// A tela 🧩 Scripts: instalar, ligar/desligar, atualizar e remover os userscripts do deck.
(() => {
  const $ = (sel, root = document) => root.querySelector(sel);
  const list = $('#list');

  $('#add').addEventListener('submit', (e) => {
    e.preventDefault();
    const url = $('#url').value.trim();
    if (url) scripts.send('install-url', { url });
  });
  $('#file').addEventListener('click', () => scripts.send('install-file'));
  $('#reloadBtn').addEventListener('click', () => scripts.send('reload'));
  $('#check').addEventListener('click', () => {
    $('#check').disabled = true;
    $('#check').textContent = 'Procurando…';
    scripts.send('check');
  });

  scripts.onData((d) => {
    $('#check').disabled = false;
    $('#check').textContent = 'Procurar atualizações';
    $('#reload').hidden = !d.needReload;
    list.textContent = '';
    if (!d.scripts.length) {
      const p = document.createElement('p');
      p.className = 'empty';
      p.textContent = 'Nenhum script instalado. Cole o link de um .user.js acima e clique em Instalar.';
      list.appendChild(p);
      return;
    }
    for (const s of d.scripts) {
      const el = $('#itemTpl').content.firstElementChild.cloneNode(true);
      el.classList.toggle('off', !s.enabled);
      $('.name', el).textContent = s.name;
      $('.ver', el).textContent = s.version ? 'v' + s.version : '';
      $('.desc', el).textContent = s.description;
      $('.meta', el).textContent = [
        s.author ? 'Autor: ' + s.author : '',
        s.matches.length ? 'Roda em: ' + s.matches.join(', ') : '',
        s.connects.length ? 'Fala com: ' + s.connects.join(', ') : '',
      ].filter(Boolean).join(' · ');
      const on = $('.on', el);
      on.checked = s.enabled;
      on.addEventListener('change', () => scripts.send('toggle', { id: s.id }));
      if (s.remoteVersion) {
        const b = $('.update', el);
        b.hidden = false;
        b.textContent = '⬆ Atualizar para v' + s.remoteVersion;
        b.addEventListener('click', () => scripts.send('update', { id: s.id }));
      }
      if (s.error) {
        $('.error', el).hidden = false;
        $('.error', el).textContent = 'Deu erro ao rodar: ' + s.error;
      }
      if (s.homepage) {
        $('.home', el).hidden = false;
        $('.home', el).addEventListener('click', () => scripts.send('open-home', { id: s.id }));
      }
      $('.remove', el).addEventListener('click', () => scripts.send('remove', { id: s.id }));
      list.appendChild(el);
    }
  });

  scripts.send('ready');
})();
