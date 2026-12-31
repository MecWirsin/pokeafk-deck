# pokeAFK Deck

4 contas do [pokeAFK](https://pokeafk.io/) numa janela só, no **Windows e no macOS**.

Cada conta roda num perfil próprio do navegador embutido (Chromium, pelo Electron), com login, cookies e dados
separados, como se fossem 4 navegadores diferentes.

> Projeto de fã, não oficial, sem ligação com o pokeAFK. Respeite os Termos do jogo: **até 4 contas por pessoa**
> e até 4 online na mesma rede. O deck não joga por você: o ⇄ Eco só repete os cliques que você faz, e o ⚡ ULTRA
> só liga a opção de desempenho do próprio jogo.

## Baixar e instalar

**[⬇ Baixar a versão mais nova](https://github.com/MecWirsin/pokeafk-deck/releases/latest)**: o `.exe` é para
Windows e o `.dmg` é para Mac.

**Passo a passo completo (Windows e Mac), primeiros passos e problemas comuns: [INSTALAR.md](INSTALAR.md).**

Em resumo:

- **Windows:** baixe o `pokeAFK-Deck.exe` e abra (não precisa instalar). No aviso azul do SmartScreen, clique
  em **Mais informações → Executar assim mesmo**.
- **Mac:** abra o `.dmg`, arraste o app para **Aplicativos** e abra. No aviso de segurança, clique em **OK**, depois
  vá em **Ajustes do Sistema → Privacidade e Segurança → Abrir Mesmo Assim** (só na primeira vez). Se aparecer "o app
  está danificado", rode `xattr -cr "/Applications/pokeAFK Deck.app"` no Terminal.

## Primeiros passos

1. **Entre no jogo em cada conta.** As 4 abrem na tela de login do pokeAFK; cada uma guarda o próprio login.
2. **Dê nome às contas.** Duplo clique no nome, no cabeçalho da conta (ou botão direito → Renomear…).
3. **Desligue o que não usa.** O ⏻ no cabeçalho desliga a conta inteira, e ela não gasta nada até ligar de novo.

## Funcionalidades

- **Layouts:** grade 2×2, colunas (as 4 lado a lado) ou foco (uma conta ampliada; as outras seguem rodando
  escondidas, no ritmo normal). Duplo clique no cabeçalho ou clique no nome da conta na barra de cima amplia e volta.
- **Cabeçalho de cada conta:** ⏻ ligar/desligar, há quanto tempo está aberta no deck, avisos ("na tela de login",
  "sem conexão…"), ampliar, ⟳ recarregar (botão direito: recarregar limpo), som e ⋯ com o resto.
- **Botão direito na conta** (na barra de cima ou no cabeçalho): renomear, ampliar, recarregar, recarregar limpo,
  apagar os dados da conta (entrar de novo), som, ligada, ferramentas do desenvolvedor.
- **Zoom:** − 100% + na barra de cima (em janela estreita, no menu **⋯**) muda todas as contas juntas (50% a 150%). No Foco, muda só a conta ampliada
  (o deck guarda os dois zooms); ao voltar para a grade, volta o zoom de antes.
- **Atualização sozinha:** o deck confere as releases do GitHub ao abrir e de 6 em 6 h e pergunta antes de instalar.
  No Windows baixa o `.exe` novo e troca o portátil no mesmo lugar (o atalho continua valendo); no Mac monta o `.dmg`,
  troca o `.app` e libera de novo (xattr + assinatura local). Clicar na versão, na barra de baixo, confere na hora.
- **🎮 Gamer:** para usar o computador em outra coisa: as contas e as lives seguem rodando, mas nada é desenhado.
- **⇄ Eco** (no menu **⋯**; ligado, aparece um botão na barra): um clique numa conta se repete nas outras à vista (grade e colunas), no mesmo botão (pelo
  caminho e pelo texto dele, não pela posição na tela). Se a outra conta está numa tela sem esse botão, nada é
  clicado nela e o cabeçalho avisa. O que você digita nunca é repetido. Só vale dentro do jogo (pokeafk.io):
  nunca em telas de login do Google ou do Discord.
- **⚡ ULTRA:** liga o **Modo ULTRA Economia** do próprio jogo em todas as contas logadas: o jogo sai da tela e fica
  só a caixa com XP, ₽, drops e shinies da sessão, e a caça continua no servidor. O deck faz o caminho do jogo
  (⚙ Configurações → Desempenho → Ultra economia) em cada conta; uma conta escondida no foco aparece por um
  instante enquanto isso. Ligado, a conta que recarrega, é ligada ou entra no jogo volta ao ULTRA sozinha.
  Desligar volta todas ao modo de antes.
- **Menos animações** (no menu **⋯**, ligado de fábrica): o jogo vê o "reduzir movimento" do sistema. Gasta menos CPU e GPU.
- **Mapa em janela baixa:** o painel da direita do mapa (busca e filtros das hunts) rola, para a lista de hunts
  não ficar fora da tela em notebooks.
- **Sem conexão:** página que não carregou é tentada de novo sozinha (15 s, 30 s, 1 min… até 5 min). Página que
  caiu é recarregada.
- **Barra de baixo:** RAM e CPU do deck e a RAM de cada conta.
- **📺 Lives:** uma tela dentro do deck, no lugar do jogo, com até 4 lives por conta (2 da Twitch e 2 da Kick), tocando de verdade com o login daquela conta. Tem a
  lista dos parceiros, a lista de prioridade de cada site (as 2 primeiras no ar ficam tocando), som, página inteira (720p, sem as colunas do lado) e pausar tudo. As colunas do lado recolhem. A ordem dos canais, os bônus por conta e o consumo ficam na janela **⚙ Configurar**. Só a
  conta escolhida é desenhada. **Economia** (ligada de fábrica): 160p, só o vídeo, sem os quadros de rastreamento da página
  (uma live crua abre até 26 processos) as 2 lives de cada site da conta num processo só e o JavaScript delas em modo de pouca memória
  (só nas lives, não no jogo). **Menos anúncios** (ligado de fábrica): corta os anúncios e rastreadores de terceiros das
  páginas; o anúncio que a Twitch põe dentro do vídeo continua.
  **Baú e resgate automáticos** (desligados de fábrica, com aviso do risco de punição): o deck clica no baú (só Twitch) e
  resgata os bônus do pokeAFK (Twitch e, se ligada, Kick) pelo título e pelo preço exatos. Se você deixar, os
  pontos parados em parceiros que não estão tocando também servem: o deck abre o chat do canal, sem vídeo, um por vez, só
  quando um bônus está acabando. Não há espectador falso: sem live tocando, não há ponto novo.
- **Vínculo da Twitch e da Kick:** o pedido do painel de lives do jogo abre numa janela com o login daquela conta do deck
  (`src/link.js`), e não no navegador da pessoa. Quem autoriza é a pessoa.
- **📊 Análise** (desligada de fábrica): uma janela com os Pokémon da equipe e do PC de cada conta e, para o escolhido: as **melhores
  hunts** que a conta acessa (por XP, ₽, abates ou shiny por hora, com risco e gasto de cura), os **melhores golpes** em cada
  hunt, a **comparação** de dois Pokémon e o **farm de shiny** (tempo até aparecer e capturar). A conta segue as regras do jogo e
  se ajusta ao ritmo medido na caça. **Só lê:** escuta as mensagens que o jogo já recebe (`src/reader.js`), fica só com os campos de
  uma lista fechada (Pokémon, nível do treinador, insígnias, passes e resumo da caça) e descarta o resto, inclusive o token de
  login e o chat. Nada sai do computador; em disco fica só o ritmo por hunt (`analise-ritmo.json`). Liga no primeiro clique, com
  explicação, e desliga em **⋯ → Análise**. Os selos de tier vêm do pokeAFK Tools instalado (`src/tiers.js`).
  **Os números acompanham o jogo:** 4 vezes por dia, um robô no GitHub (`.github/workflows/dados.yml`, código em `tools/dados`) confere os
  arquivos públicos do jogo. Se só números mudaram, ele publica o arquivo de dados no ramo `dados`, e o deck baixa sozinho ao abrir a
  Análise (`src/gamedata.js`), sem versão nova. Se uma **regra** mudou, ele não publica: a janela avisa que os números podem estar
  desatualizados até alguém revisar. O que mudou aparece no botão **Dados do jogo**, embaixo da lista.
- **🧩 Scripts:** userscripts (`.user.js`, o formato do Tampermonkey), como o pokeAFK Tools, sem extensão. Rodam nas
  contas pelo preload, num mundo isolado; as funções `GM_*` são do deck: o armazenamento é um só para as 4 contas
  (arquivo na pasta `scripts` dos dados), o `GM_xmlhttpRequest` só fala com os sites do `@connect`, os comandos do
  menu ficam no botão 🧩 de cada conta, e o site do script (por exemplo o Guia da Liga) abre numa janela do deck
  com o script rodando nele. O deck confere versões novas e avisa; instalar e atualizar pedem confirmação. O pokeAFK Tools vem incluído: o deck
  baixa e instala uma vez, na primeira vez que abre (`BUNDLED_SCRIPTS` no `main.js`), e pergunta uma vez
  a cada versão nova (confere ao abrir e de 6 em 6 h); os outros scripts só avisam.
- **Tutorial:** no primeiro acesso, balões mostram para que serve cada botão; a tela de Lives tem o dela, na primeira vez que abre.
  Para rever: **⋯ → Tutorial**. É uma camada que só existe enquanto está aberta (`src/tour.js`, textos em `src/tour/tour.js`).
- **Permissões dos sites:** câmera, microfone, localização, tela e USB são sempre negados. Só o jogo pode mostrar avisos e
  falar com o próprio computador (o widget do OBS) (`src/permissions.js`).
- **Tela cheia:** F11 no Windows, ⌃⌘F no Mac.
- **Voto no TopIdle:** o da Conta 1 abre no navegador normal; o das outras, cada um numa janela de app do Brave, Chrome ou
  Edge com perfil só daquela conta (`src/vote.js`). O deck só abre a página: login e voto são da pessoa.
- **Links de fora** (Discord, TikTok, Instagram…) abrem no seu navegador. O login pelo Discord abre dentro da
  própria conta. **O login com Google não abre no deck** (o Google proíbe login de conta Google em navegador
  embutido e pode desativar as contas): no deck, entre com e-mail e senha.

## Onde ficam os dados

Os logins e o `deck.json` ficam em:

- Windows: `%APPDATA%\pokeAFK Deck`
- macOS: `~/Library/Application Support/pokeAFK Deck`

(O botão **Pasta dos dados**, na barra de baixo, abre essa pasta.) **Não compartilhe essa pasta:** ela tem o
login das suas contas.

## Rodar e compilar

Precisa do [Node.js](https://nodejs.org/) 20 ou mais novo.

```
npm install
npm start
```

Gerar o app:

```
npm run dist:win   # no Windows → dist/pokeAFK-Deck.exe
npm run dist:mac   # no macOS   → dist/pokeAFK-Deck.dmg
```

O `.dmg` só sai num Mac. Sem Mac, suba o projeto no GitHub: o workflow `.github/workflows/build.yml` gera o `.exe`
e o `.dmg` sozinho a cada tag `v*` (por exemplo `git tag v0.1.0 && git push --tags`) e põe os dois numa Release.

### Onde está cada coisa

| Arquivo | O quê |
|---|---|
| `src/main.js` | A janela, as 4 contas, os menus, o zoom, o eco e a memória |
| `src/config.js` | O `deck.json` |
| `src/echo.js`, `src/preload-game.js` | O eco de cliques |
| `src/lives.js` | A lista dos parceiros e os vínculos, lidos do jogo |
| `src/livecenter.js`, `src/lives/`, `src/preload-lives.js`, `src/preload-slot.js` | A tela de Lives, a fila, a economia e o corte de anúncios |
| `src/analyzer.js`, `src/analysis/`, `src/preload-analysis.js` | A janela 📊 Análise, as contas (`calc.js`) e os dados do jogo (`data.js`) |
| `src/reader.js` | A leitura das mensagens que o jogo recebe, para a Análise |
| `src/gamedata.js`, `src/analysis/valid.js` | Os dados novos do jogo: baixar e conferir |
| `tools/dados/`, `.github/workflows/dados.yml` | O robô que confere o jogo e publica os dados (não vai no deck) |
| `src/tiers.js` | Os tiers do pokeAFK Tools instalado |
| `src/ultra.js` | Os cliques do ⚡ ULTRA no menu do jogo |
| `src/permissions.js` | O que os sites abertos no deck podem pedir |
| `src/tour.js`, `src/tour/`, `src/preload-tour.js` | O tutorial do primeiro acesso |
| `src/link.js` | O vínculo da Twitch e da Kick com o treinador, numa janela por conta |
| `src/bonus.js` | O baú e o resgate: preços, regras e os cliques na página |
| `src/visits.js` | Os pontos parados nos canais que não estão abertos: qual ver e a visita ao chat |
| `src/updater.js` | A atualização sozinha (Windows e Mac) |
| `src/vote.js` | A janela de voto no TopIdle de cada conta (Windows e Mac) |
| `src/userscripts.js`, `src/scripts/`, `src/preload-scripts.js` | Os userscripts e a tela 🧩 Scripts (o executor fica no `src/preload-game.js`) |
| `src/ui/` | A interface (barras e cabeçalhos) |
| `src/preload-ui.js` | A ponte entre a interface e o `main.js` |

## Licença

MIT.
