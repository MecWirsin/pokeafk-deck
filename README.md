# pokeAFK Deck

4 contas do [pokeAFK](https://pokeafk.io/) numa janela só, no **Windows e no macOS**.

Cada conta roda num perfil próprio do navegador embutido (Chromium, pelo Electron), com login, cookies e dados
separados, como se fossem 4 navegadores diferentes.

> Projeto de fã, não oficial, sem ligação com o pokeAFK. Respeite os Termos do jogo: **até 4 contas por pessoa**
> e até 4 online na mesma rede. O deck não automatiza nada dentro do jogo; o único repetidor é o ⇄ Eco, que só
> repete os cliques que você faz.

## Baixar e abrir

- **Windows:** baixe o `pokeAFK-Deck-x.y.z.exe` em Releases e abra (não precisa instalar). O exe não é assinado:
  na primeira vez o SmartScreen pode avisar; clique em **Mais informações → Executar assim mesmo**.
- **macOS** (Intel ou Apple Silicon, macOS 11 ou mais novo):
  1. Baixe o `pokeAFK-Deck-x.y.z.dmg` em Releases, abra e arraste o **pokeAFK Deck** para **Aplicativos**.
  2. Abra o app em Aplicativos. Como ele não é assinado pela Apple, o macOS avisa que não pode verificar o
     desenvolvedor: clique em **OK** (ou **Concluído**).
  3. Vá em **Ajustes do Sistema → Privacidade e Segurança**, role até o fim e clique em **Abrir Mesmo Assim** ao
     lado do aviso do pokeAFK Deck. Confirme com a senha do Mac e em **Abrir**. Só precisa disso na primeira vez.
  4. Se aparecer "o app está danificado", abra o **Terminal** e rode
     `xattr -cr "/Applications/pokeAFK Deck.app"`, depois abra o app de novo.

## Primeiros passos

1. **Entre no jogo em cada conta.** As 4 abrem na tela de login do pokeAFK; cada uma guarda o próprio login.
2. **Dê nome às contas.** Duplo clique no nome, no cabeçalho da conta (ou botão direito → Renomear…).
3. **Desligue o que não usa.** O ⏻ no cabeçalho desliga a conta inteira, e ela não gasta nada até ligar de novo.

## Funcionalidades

- **Layouts:** grade 2×2, colunas (as 4 lado a lado) ou foco (uma conta ampliada; as outras seguem rodando
  escondidas, no ritmo normal). Duplo clique no cabeçalho ou clique no nome da conta na barra de cima amplia e volta.
- **Cabeçalho de cada conta:** ⏻ ligar/desligar, há quanto tempo está rodando, avisos ("na tela de login",
  "sem conexão…"), ampliar, ⟳ recarregar (botão direito: recarregar limpo), som e ⋯ com o resto.
- **Botão direito na conta** (na barra de cima ou no cabeçalho): renomear, ampliar, recarregar, recarregar limpo,
  apagar os dados da conta (entrar de novo), som, ligada, ferramentas do desenvolvedor.
- **Zoom:** − 100% + na barra de cima muda todas as contas juntas (50% a 150%). A conta ampliada fica em 100%;
  ao voltar para a grade, volta o zoom de antes.
- **⇄ Eco:** ligado, um clique numa conta se repete nas outras à vista (grade e colunas), no mesmo botão (pelo
  caminho e pelo texto dele, não pela posição na tela). Se a outra conta está numa tela sem esse botão, nada é
  clicado nela e o cabeçalho avisa. O que você digita nunca é repetido.
- **⚡ ULTRA:** liga o **Modo ULTRA Economia** do próprio jogo em todas as contas logadas: o jogo sai da tela e fica
  só a caixa com XP, ₽, drops e shinies da sessão, e a caça continua no servidor. O deck faz o caminho do jogo
  (⚙ Configurações → Desempenho → Ultra economia) em cada conta; uma conta escondida no foco aparece por um
  instante enquanto isso. Ligado, a conta que recarrega, é ligada ou entra no jogo volta ao ULTRA sozinha.
  Desligar volta todas ao modo de antes.
- **Menos animações** (ligado de fábrica): o jogo vê o "reduzir movimento" do sistema. Gasta menos CPU e GPU.
- **Mapa em janela baixa:** o painel da direita do mapa (busca e filtros das hunts) rola, para a lista de hunts
  não ficar fora da tela em notebooks.
- **Sem conexão:** página que não carregou é tentada de novo sozinha (15 s, 30 s, 1 min… até 5 min). Página que
  caiu é recarregada.
- **Barra de baixo:** RAM e CPU do deck e a RAM de cada conta.
- **Tela cheia:** F11 no Windows, ⌃⌘F no Mac.
- **Links de fora** (Discord, TikTok, Instagram…) abrem no seu navegador. O login pelo Google ou Discord abre
  numa janelinha da própria conta.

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
npm run dist:win   # no Windows → dist/pokeAFK-Deck-x.y.z.exe
npm run dist:mac   # no macOS   → dist/pokeAFK-Deck-x.y.z.dmg
```

O `.dmg` só sai num Mac. Sem Mac, suba o projeto no GitHub: o workflow `.github/workflows/build.yml` gera o `.exe`
e o `.dmg` sozinho a cada tag `v*` (por exemplo `git tag v0.1.0 && git push --tags`) e põe os dois numa Release.

### Onde está cada coisa

| Arquivo | O quê |
|---|---|
| `src/main.js` | A janela, as 4 contas, os menus, o zoom, o eco e a memória |
| `src/config.js` | O `deck.json` |
| `src/echo.js`, `src/preload-game.js` | O eco de cliques |
| `src/ui/` | A interface (barras e cabeçalhos) |
| `src/preload-ui.js` | A ponte entre a interface e o `main.js` |

## Licença

MIT.
