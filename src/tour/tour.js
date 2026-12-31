// Os passos do tutorial e o balão. Cada passo aponta para o primeiro alvo da lista "at" que estiver à vista.
(() => {
  const $ = (s) => document.querySelector(s);
  const svg = (d) => `<svg viewBox="0 0 24 24">${d}</svg>`;
  const ICON = {
    power: svg('<path d="M12 3v9"/><path d="M6.3 6.3a8 8 0 1 0 11.4 0"/>'),
    expand: svg('<path d="M14 4h6v6"/><path d="M10 20H4v-6"/><path d="M20 4l-7 7"/><path d="M4 20l7-7"/>'),
    reload: svg('<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>'),
    sound: svg('<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 0 1 0 7"/><path d="M19 6a8.5 8.5 0 0 1 0 12"/>'),
    grid: svg('<rect x="4" y="4" width="7" height="7"/><rect x="13" y="4" width="7" height="7"/><rect x="4" y="13" width="7" height="7"/><rect x="13" y="13" width="7" height="7"/>'),
    columns: svg('<path d="M5 4v16M10 4v16M14 4v16M19 4v16"/>'),
    focus: svg('<rect x="4" y="5" width="16" height="14"/>'),
  };

  const TOURS = {
    deck: [
      { big: true, logo: true, title: 'Boas-vindas ao pokeAFK Deck', text: 'Suas 4 contas do pokeAFK numa janela só. Em cerca de 2 minutos, você vê para que serve cada botão.', next: 'Começar' },
      { at: ['.slot:not(.focused):first-child, .slot.focused:first-child', '.slot'], icon: '🔑', title: 'Cada quadro é uma conta', text: 'O login de cada uma fica separado, então você joga com as 4 ao mesmo tempo.', tip: 'Entre com e-mail e senha. O login com o Google não abre dentro do deck.' },
      { at: ['#chips'], icon: '🚦', title: 'Como está cada conta', text: 'A bolinha mostra a situação. Ao lado do nome aparece há quanto tempo a conta está aberta no deck. Clique nela para ampliar e de novo para voltar.', list: [['dot ok', '', 'Funcionando'], ['dot load', '', 'Abrindo a página'], ['dot warn', '', 'Precisa de você, como na tela de login'], ['dot bad', '', 'Sem conexão. O deck tenta de novo sozinho']] },
      { at: ['.slot.focused .head', '.slot .head'], icon: '🎛️', title: 'Os botões da conta', list: [['', ICON.power, '<b>Ligar ou desligar.</b> Desligada, ela não gasta nada'], ['', ICON.expand, '<b>Ampliar</b> ou voltar para todas'], ['', ICON.reload, '<b>Recarregar</b> só esta conta'], ['', ICON.sound, '<b>Som</b> ligado ou desligado'], ['', '🧩', '<b>Comandos dos scripts</b>'], ['', '⋯', '<b>Mais opções</b>, como mudar o nome']] },
      { at: ['#layouts'], icon: '🖥️', title: 'Como ver as contas', list: [['', ICON.grid, '<b>Grade:</b> 2 em cima e 2 embaixo'], ['', ICON.columns, '<b>Colunas:</b> as 4 lado a lado'], ['', ICON.focus, '<b>Foco:</b> uma grande, e as outras seguem rodando']] },
      { at: ['#zoom', '#more'], icon: '🔍', title: 'Tamanho do jogo', text: 'O jogo não cabe na tela? Diminua com o − até caber. Em janela estreita, o zoom fica no menu ⋯.' },
      { at: ['#ultra'], icon: '⚡', title: 'ULTRA: economia no jogo', text: 'Liga o Modo ULTRA Economia do próprio jogo em todas as contas. O mapa sai da tela e ficam só XP, dinheiro, drops e shinies. A caça continua.' },
      { at: ['#gamer'], icon: '🎮', title: 'Gamer: para usar o PC em outra coisa', text: 'As contas e as lives continuam rodando, mas o deck para de desenhar e gasta menos. Para voltar, clique em “Voltar ao jogo”.' },
      { at: ['#lives'], icon: '📺', title: 'Lives que dão bônus', text: 'Assista aos streamers parceiros na Twitch e na Kick, com o login de cada conta, sem sair do deck. As lives seguem tocando quando você volta ao jogo.', tip: 'Cada live gasta memória. Para jogar outra coisa junto, use até 4 no total.' },
      { at: ['#analysis'], icon: '📊', title: 'Análise dos seus Pokémon', list: [['', '🏆', '<b>Melhores hunts</b> para cada Pokémon: XP, dinheiro, abates ou shiny'], ['', '⚔️', '<b>Melhores golpes</b> em cada hunt'], ['', '⚖️', '<b>Comparar</b> dois Pokémon'], ['', '✨', '<b>Farm de shiny:</b> quanto tempo leva']], tip: 'Vem desligada. No primeiro clique, o deck explica o que lê e pergunta se você quer ligar.' },
      { at: ['#scripts'], icon: '🧩', title: 'Scripts: ajudas extras', text: 'O PokeAFK Tools, feito por outro jogador, já vem instalado. Aqui você pode desligar, atualizar ou instalar outros.', tip: 'Só instale scripts de quem você confia: eles leem as páginas das suas contas.' },
      { at: ['#more'], icon: '⋯', title: 'Mais opções', list: [['', '⇄', '<b>Eco:</b> repete seus cliques nas outras contas'], ['', '✨', '<b>Menos animações</b> no jogo'], ['', '⛶', '<b>Tela cheia</b>'], ['', '?', '<b>Tutorial:</b> veja tudo isto de novo']] },
      { at: ['#bottom'], icon: 'ℹ️', title: 'Consumo e versão', text: 'À esquerda, quanto o deck gasta de memória e processador. À direita, a versão: clique nela para procurar atualização.' },
      { big: true, logo: true, title: 'Tudo pronto!', text: 'Agora é só entrar nas suas contas. Para rever o tutorial, abra o menu ⋯ e clique em Tutorial.', tip: 'Nunca envie a “Pasta dos dados” do deck para ninguém. Quem tiver essa pasta consegue entrar nas suas contas.', next: 'Ir para o jogo' },
    ],
    lives: [
      { at: ['#accounts'], icon: '🔑', title: 'Escolha a conta', text: 'Cada conta tem as próprias lives: até 2 da Twitch e 2 da Kick.', tip: 'Antes, vincule a Twitch ou a Kick de cada conta no painel de lives do próprio jogo.' },
      { at: ['#left', '#showLeft'], icon: '⭐', title: 'Quem está ao vivo', text: 'Os streamers que dão bônus, com a Twitch e a Kick separadas.', list: [['', '▶', '<b>Abrir</b> a live nesta conta'], ['', '●', '<b>Abrir sozinho:</b> o deck abre os primeiros da sua lista e troca quando um sai do ar']] },
      { at: ['#center'], icon: '📺', title: 'As lives tocam aqui', text: 'Na primeira vez, clique em Página e entre na Twitch ou na Kick com usuário e senha. Depois, volte em Só o vídeo.' },
      { at: ['#config'], icon: '⚙', title: 'Configurar', text: 'Abre uma janela com tudo num lugar só:', list: [['', '⠿', '<b>A ordem dos canais:</b> é só arrastar'], ['', '🎁', '<b>Os bônus</b> de cada conta'], ['', '🍃', '<b>Economia e menos anúncios</b>, para gastar menos']] },
      { at: ['#right', '#showRight'], icon: '🎁', title: 'Baú e bônus automáticos', text: 'O deck pode pegar o baú e resgatar os bônus da Twitch e da Kick por você. Vem desligado: você liga em Configurar.', tip: 'É automação, e a Twitch e a Kick podem punir a conta, até com banimento. Ligue só se aceitar esse risco.' },
      { at: ['#game'], icon: '🎮', title: 'Voltar ao jogo', text: 'As lives continuam tocando enquanto você joga. Para parar tudo, use Pausar tudo ou Fechar todas.', next: 'Entendi' },
    ],
  };

  const kind = location.hash.slice(1) in TOURS ? location.hash.slice(1) : 'deck';
  const steps = TOURS[kind];
  const card = $('#card');
  const spot = $('#spot');
  let at = 0;
  let turn = 0;
  let last = '';

  /** Põe o balão do lado do alvo que tiver espaço; se nenhum tiver, por cima dele. */
  function place(r) {
    last = JSON.stringify(r);
    const gap = 16;
    const edge = 12;
    const { offsetWidth: w, offsetHeight: h } = card;
    const clamp = (v, max) => Math.max(edge, Math.min(v, max - edge));
    card.classList.remove('below', 'above', 'left', 'right', 'over');
    const arrow = $('#arrow').style;
    arrow.left = arrow.top = '';
    if (!r) {
      spot.className = 'none';
      spot.style.cssText = '';
      card.style.left = `${Math.round((innerWidth - w) / 2)}px`;
      card.style.top = `${Math.round(Math.max(edge, (innerHeight - h) / 2))}px`;
      return;
    }
    spot.className = '';
    const pad = 4;
    const x = Math.max(2, r.x - pad);
    const y = Math.max(2, r.y - pad);
    const right = Math.min(innerWidth - 2, r.x + r.w + pad);
    const bottom = Math.min(innerHeight - 2, r.y + r.h + pad);
    Object.assign(spot.style, { left: `${x}px`, top: `${y}px`, width: `${right - x}px`, height: `${bottom - y}px` });
    const side = innerHeight - bottom >= h + gap + edge ? 'below' : y >= h + gap + edge ? 'above'
      : innerWidth - right >= w + gap + edge ? 'right' : x >= w + gap + edge ? 'left' : 'over';
    card.classList.add(side);
    const midX = (x + right) / 2;
    const midY = (y + bottom) / 2;
    let left = clamp(midX - w / 2, innerWidth - w);
    let top = clamp(midY - h / 2, innerHeight - h);
    if (side === 'below') top = bottom + gap;
    if (side === 'above') top = y - gap - h;
    if (side === 'right') left = right + gap;
    if (side === 'left') left = x - gap - w;
    card.style.left = `${Math.round(left)}px`;
    card.style.top = `${Math.round(top)}px`;
    if (side === 'below' || side === 'above') arrow.left = `${Math.max(16, Math.min(midX - left - 7, w - 32))}px`;
    else arrow.top = `${Math.max(16, Math.min(midY - top - 7, h - 32))}px`;
  }

  async function show(i, fresh = true) {
    const mine = ++turn;
    const s = steps[i];
    const r = s.at ? await tour.rect(s.at) : null;
    if (mine !== turn) return; // já foi para outro passo
    at = i;
    card.classList.toggle('big', !!s.big);
    $('#logo').hidden = !s.logo;
    $('#icon').textContent = s.icon || '';
    $('#title').textContent = s.title;
    $('#text').textContent = s.text || '';
    $('#text').hidden = !s.text;
    $('#list').innerHTML = (s.list || []).map(([cls, mark, text]) => `<li><span class="mark ${cls}">${mark}</span><span>${text}</span></li>`).join('');
    $('#tip').textContent = s.tip || '';
    $('#count').textContent = `${i + 1} de ${steps.length}`;
    $('#back').hidden = i === 0;
    $('#skip').hidden = i === steps.length - 1;
    $('#next').textContent = s.next || 'Próximo';
    $('#bar i').style.transform = `scaleX(${(i + 1) / steps.length})`;
    place(r);
    card.style.visibility = 'visible';
    if (!fresh) return;
    card.classList.remove('enter');
    void card.offsetWidth; // recomeça a entrada do balão
    card.classList.add('enter');
    $('#next').focus({ focusVisible: false });
  }

  const next = () => (at + 1 < steps.length ? show(at + 1) : tour.end());
  const back = () => { if (at > 0) show(at - 1); };
  $('#next').addEventListener('click', next);
  $('#back').addEventListener('click', back);
  $('#skip').addEventListener('click', () => tour.end());
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape') tour.end();
    else if (e.key === 'ArrowRight') next();
    else if (e.key === 'ArrowLeft') back();
  });
  // O deck se arruma um instante depois de a janela mudar de tamanho.
  let timer = 0;
  addEventListener('resize', () => { clearTimeout(timer); timer = setTimeout(() => show(at, false), 120); });

  // Os botões podem andar com o balão aberto (o número das lives aparece, o estado da conta muda): o destaque vai atrás.
  setInterval(async () => {
    const { at: target } = steps[at];
    const mine = turn;
    if (!target) return;
    const r = await tour.rect(target);
    if (mine === turn && JSON.stringify(r) !== last) place(r);
  }, 500);

  card.style.visibility = 'hidden';
  show(0);
})();
