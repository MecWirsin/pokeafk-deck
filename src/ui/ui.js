// A interface do deck: desenha as barras e os cabeçalhos e conta ao processo principal onde cada conta fica.
(() => {
  const N = 4;
  const $ = (sel, root = document) => root.querySelector(sel);

  const ICONS = {
    power: '<svg viewBox="0 0 24 24"><path d="M12 3v9"/><path d="M6.3 6.3a8 8 0 1 0 11.4 0"/></svg>',
    expand: '<svg viewBox="0 0 24 24"><path d="M14 4h6v6"/><path d="M10 20H4v-6"/><path d="M20 4l-7 7"/><path d="M4 20l7-7"/></svg>',
    shrink: '<svg viewBox="0 0 24 24"><path d="M4 14h6v6"/><path d="M20 10h-6V4"/><path d="M14 10l7-7"/><path d="M3 21l7-7"/></svg>',
    reload: '<svg viewBox="0 0 24 24"><path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/></svg>',
    sound: '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 0 1 0 7"/><path d="M19 6a8.5 8.5 0 0 1 0 12"/></svg>',
    muted: '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M22 9l-6 6"/><path d="M16 9l6 6"/></svg>',
    full: '<svg viewBox="0 0 24 24"><path d="M4 9V4h5"/><path d="M20 9V4h-5"/><path d="M4 15v5h5"/><path d="M20 15v5h-5"/></svg>',
    unfull: '<svg viewBox="0 0 24 24"><path d="M9 4v5H4"/><path d="M15 4v5h5"/><path d="M9 20v-5H4"/><path d="M15 20v-5h5"/></svg>',
  };

  const stage = $('#stage');
  const chips = $('#chips');
  const slots = [];
  const chipBtns = [];
  let state = null;

  // ------------------------------------------------------------ montar

  for (let i = 0; i < N; i++) {
    const slot = $('#slotTpl').content.firstElementChild.cloneNode(true);
    slot.dataset.i = i;
    $('.power', slot).innerHTML = ICONS.power;
    $('.reload', slot).innerHTML = ICONS.reload;
    stage.appendChild(slot);
    slots.push(slot);

    $('.power', slot).addEventListener('click', () => deck.send('power', { i }));
    $('.turn-on', slot).addEventListener('click', () => deck.send('power', { i }));
    $('.focus', slot).addEventListener('click', () => deck.send('toggle-focus', { i }));
    $('.reload', slot).addEventListener('click', () => deck.send('reload', { i }));
    $('.reload', slot).addEventListener('contextmenu', (e) => { e.preventDefault(); deck.send('clean-reload', { i }); });
    $('.mute', slot).addEventListener('click', () => deck.send('mute', { i }));
    $('.more', slot).addEventListener('click', () => deck.send('account-menu', { i }));
    $('.scriptmenu', slot).addEventListener('click', () => deck.send('script-menu', { i }));
    $('.head', slot).addEventListener('contextmenu', (e) => {
      if (e.target.closest('.reload, .rename')) return;
      e.preventDefault();
      deck.send('account-menu', { i });
    });
    $('.head', slot).addEventListener('dblclick', (e) => {
      if (e.target.closest('button, .rename')) return;
      if (e.target.closest('.name')) startRename(i);
      else deck.send('toggle-focus', { i });
    });

    const input = $('.rename', slot);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') finishRename(i, true);
      if (e.key === 'Escape') finishRename(i, false);
    });
    input.addEventListener('blur', () => finishRename(i, true));

    const chip = document.createElement('button');
    chip.innerHTML = '<span class="dot"></span><span class="label"></span>';
    chip.title = 'Clique: ampliar esta conta · botão direito: opções';
    chip.addEventListener('click', () => deck.send('toggle-focus', { i }));
    chip.addEventListener('contextmenu', (e) => { e.preventDefault(); deck.send('account-menu', { i }); });
    chips.appendChild(chip);
    chipBtns.push(chip);
  }

  document.querySelectorAll('#layouts button').forEach((b) => {
    b.addEventListener('click', () => {
      const layout = b.dataset.layout;
      deck.send('layout', { layout, focused: state ? state.focused : 0 });
    });
  });
  $('#zoomOut').addEventListener('click', () => deck.send('zoom-step', { value: -1 }));
  $('#zoomIn').addEventListener('click', () => deck.send('zoom-step', { value: 1 }));
  $('#zoomVal').addEventListener('click', () => deck.send('zoom-menu'));
  $('#echo').addEventListener('click', () => deck.send('echo'));
  $('#motion').addEventListener('click', () => deck.send('reduce-motion'));
  $('#gamer').addEventListener('click', () => deck.send('gamer'));
  $('#restOff').addEventListener('click', () => deck.send('gamer'));
  $('#ultra').addEventListener('click', () => deck.send('ultra'));
  $('#lives').addEventListener('click', () => deck.send('lives'));
  $('#scripts').addEventListener('click', () => deck.send('scripts'));
  $('#version').addEventListener('click', () => deck.send('check-update'));
  $('#fullscreen').addEventListener('click', () => deck.send('fullscreen'));
  $('#openData').addEventListener('click', () => deck.send('open-data'));

  // ------------------------------------------------------------ renomear

  function startRename(i) {
    const slot = slots[i];
    const input = $('.rename', slot);
    input.value = state ? state.names[i] : '';
    slot.classList.add('renaming');
    input.focus();
    input.select();
  }

  function finishRename(i, keep) {
    const slot = slots[i];
    if (!slot.classList.contains('renaming')) return;
    slot.classList.remove('renaming');
    if (keep) deck.send('rename', { i, value: $('.rename', slot).value });
  }

  deck.onRename((i) => {
    // No layout de foco a conta pode estar escondida: renomeia pela ampliada.
    if (state && state.layout === 'focus' && state.focused !== i) deck.send('layout', { layout: 'focus', focused: i });
    setTimeout(() => startRename(i), 50);
  });

  // ------------------------------------------------------------ estado

  function uptime(startedAt) {
    if (!startedAt) return '';
    const min = Math.floor((Date.now() - startedAt) / 60000);
    if (min < 1) return 'agora';
    if (min < 60) return `${min} min`;
    const h = Math.floor(min / 60);
    return `${h} h ${String(min % 60).padStart(2, '0')}`;
  }

  function dotClass(i) {
    if (state.off[i]) return '';
    const a = state.accounts[i];
    if (a.status.startsWith('sem conexão') || a.status.startsWith('a página caiu')) return 'bad';
    if (a.loading) return 'loading';
    if (a.status) return 'warn';
    return 'ok';
  }

  function render() {
    if (!state) return;
    stage.className = state.layout;

    for (let i = 0; i < N; i++) {
      const slot = slots[i];
      const off = state.off[i];
      const a = state.accounts[i];
      const focused = state.layout === 'focus' && state.focused === i;
      slot.classList.toggle('focused', state.focused === i);
      slot.classList.toggle('is-off', off);

      const power = $('.power', slot);
      power.classList.toggle('on', !off);
      power.classList.toggle('is-off', off);
      power.title = off ? 'Ligar a conta' : 'Desligar a conta (não gasta nada até ligar de novo)';

      $('.dot', slot).className = 'dot ' + dotClass(i);
      $('.name', slot).textContent = state.names[i];
      $('.uptime', slot).textContent = off ? '' : uptime(a.startedAt);
      $('.status', slot).textContent = off ? 'desligada' : a.status;
      $('.status', slot).title = a.status;

      const focusBtn = $('.focus', slot);
      focusBtn.innerHTML = focused ? ICONS.shrink : ICONS.expand;
      focusBtn.title = focused ? 'Voltar para todas as contas' : 'Ampliar esta conta';

      const mute = $('.mute', slot);
      mute.innerHTML = state.muted[i] ? ICONS.muted : ICONS.sound;
      mute.title = state.muted[i] ? 'Som desligado (clique para ligar)' : 'Som ligado (clique para desligar)';
      $('.reload', slot).disabled = off;

      const chip = chipBtns[i];
      $('.dot', chip).className = 'dot ' + dotClass(i);
      $('.label', chip).textContent = state.names[i];
      chip.classList.toggle('active', !state.livesShown && state.layout === 'focus' && state.focused === i);
      chip.classList.toggle('off', off);
    }

    document.querySelectorAll('#layouts button').forEach((b) => {
      b.classList.toggle('active', !state.livesShown && b.dataset.layout === state.layout);
    });
    $('#zoomVal').textContent = `${Math.round(state.zoom * 100)}%`;
    $('#zoomVal').title = state.layout === 'focus'
      ? 'Zoom da conta ampliada (no Foco, o − e o + mudam só ela; as outras ficam como estão)'
      : 'Zoom de todas as contas';
    $('#echo').classList.toggle('on', state.echo);
    $('#motion').classList.toggle('on', state.reduceMotion);
    $('#gamer').classList.toggle('on', state.gamer);
    $('#rest').hidden = !state.gamer;
    $('#ultra').classList.toggle('on', state.ultra);
    const sc = state.scripts || { count: 0, updates: 0 };
    $('#scripts').classList.toggle('on', sc.count > 0);
    $('#scriptsUp').textContent = sc.updates ? '⬆' : '';
    $('#scriptsUp').title = sc.updates ? 'Tem versão nova de script' : '';
    slots.forEach((slot, k) => { $('.scriptmenu', slot).hidden = !sc.count || state.off[k]; });
    $('#lives').classList.toggle('on', state.livesShown);
    $('#livesOn').textContent = state.livesOn ? String(state.livesOn) : '';
    $('#livesOn').title = state.livesOn ? `${state.livesOn} parceiros ao vivo agora` : '';
    $('#fullscreen').innerHTML = state.fullscreen ? ICONS.unfull : ICONS.full;
    $('#version').textContent = `v${state.version}`;
    $('#fullscreen').title = state.platform === 'darwin' ? 'Tela cheia (⌃⌘F)' : 'Tela cheia (F11)';

    reportSlots();
  }

  // ------------------------------------------------------------ onde cada conta fica

  // setTimeout, não requestAnimationFrame: a interface fica quase toda coberta pelas contas, e o Chromium pode
  // parar os quadros dela. "visible" diz só se o layout mostra a vaga; desligada ou não, quem decide é o main.
  let pending = false;
  let lastRects = '';
  function reportSlots() {
    if (pending) return;
    pending = true;
    setTimeout(() => {
      pending = false;
      const rects = slots.map((slot) => {
        const r = $('.body', slot).getBoundingClientRect();
        return { x: r.left, y: r.top, w: r.width, h: r.height, visible: slot.offsetParent !== null };
      });
      const s = stage.getBoundingClientRect();
      const now = { slots: rects, stage: { x: s.left, y: s.top, width: s.width, height: s.height } };
      const key = JSON.stringify(now);
      if (key === lastRects) return;
      lastRects = key;
      deck.send('slots', now);
    }, 0);
  }

  new ResizeObserver(reportSlots).observe(stage);
  window.addEventListener('resize', reportSlots);

  deck.onState((s) => { state = s; render(); });

  deck.onMetrics((m) => {
    if (!state) return;
    const parts = m.perAccount.map((p, i) => {
      if (!p) return null;
      return `${escapeHtml(state.names[i])} <b>${p.mb} MB</b>`;
    }).filter(Boolean);
    $('#metrics').innerHTML = `RAM total <b>${m.totalMb} MB</b> · CPU <b>${m.totalCpu}%</b>`
      + (parts.length ? ' · ' + parts.join(' · ') : '');
  });

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  deck.send('ready');
})();
