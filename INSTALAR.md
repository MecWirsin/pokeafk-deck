# Como baixar e instalar o pokeAFK Deck

O pokeAFK Deck abre até **4 contas do [pokeAFK](https://pokeafk.io/) numa janela só**, no Windows ou no Mac.
É de graça. Cada conta tem o próprio login, como se fossem 4 navegadores diferentes.

> Projeto de fã, não oficial, sem ligação com o pokeAFK. Pelas regras do jogo, cada pessoa pode ter **até 4 contas**,
> e no máximo 4 podem ficar online na mesma internet.

**Página de download:** https://github.com/MecWirsin/pokeafk-deck/releases/latest

Lá embaixo, em **Assets**, ficam os arquivos:

| Seu computador | Arquivo |
|---|---|
| Windows 10 ou 11 | `pokeAFK-Deck-x.y.z.exe` |
| Mac (Intel ou chip Apple M1/M2/M3/M4), macOS 11 ou mais novo | `pokeAFK-Deck-x.y.z.dmg` |

## Como as 4 contas ficam separadas

Quem joga com 4 contas no navegador costuma criar **4 perfis do navegador** (um por conta), porque abas do mesmo
perfil dividem o login e uma conta derruba a outra. O deck faz a mesma coisa por dentro: **cada quadro é um perfil
separado.**

- **Cada conta tem os próprios dados:** login, cookies, salvamento do jogo e cache ficam numa pasta só dela
  (`conta1` a `conta4`, dentro da pasta dos dados do deck). Uma conta não vê o login das outras.
- **As 4 seguem rodando juntas:** no navegador, a aba escondida fica mais lenta. No deck não: mesmo no layout
  **Foco**, as contas escondidas continuam no ritmo normal.
- **Mesma internet e mesmo computador:** como nos perfis do navegador, as 4 contas saem pela mesma rede. Por isso
  vale o limite do jogo: **no máximo 4 contas online na mesma internet**.

O que muda em relação aos perfis do navegador:

| | Perfis do navegador | pokeAFK Deck |
|---|---|---|
| Login com e-mail e senha | ✅ | ✅ |
| Login com Google | ✅ | ❌ (o Google não aceita login dentro de apps assim; use e-mail e senha) |
| As 4 contas numa janela só, em grade | ❌ | ✅ |
| Zoom, ⚡ ULTRA e ⇄ Eco para todas as contas | ❌ | ✅ |
| Lista dos parceiros ao vivo (📺 Lives) e live de cada conta numa janela própria | ❌ | ✅ |
| Conta escondida continua no ritmo normal | ❌ | ✅ |

---

## Windows

1. **Baixe** o `pokeAFK-Deck-x.y.z.exe` na página de download.
2. **Guarde o arquivo** numa pasta sua, por exemplo **Documentos** ou na **Área de Trabalho**. Não precisa instalar:
   o próprio `.exe` é o programa.
3. **Abra** o arquivo com dois cliques.
4. Na primeira vez, o Windows pode mostrar **"O Windows protegeu o computador"** (o aviso azul do SmartScreen). Isso
   aparece porque o programa é novo e não tem assinatura paga da Microsoft. Clique em **Mais informações** e depois
   em **Executar assim mesmo**.
5. Se o antivírus perguntar, permita o **pokeAFK Deck**.

O deck abre com as 4 contas na tela de login do pokeAFK. Veja [Primeiros passos](#primeiros-passos).

**Dica:** para abrir mais rápido nas próximas vezes, clique com o botão direito no `.exe` → **Mostrar mais opções** →
**Enviar para** → **Área de trabalho (criar atalho)**.

---

## Mac

1. **Baixe** o `pokeAFK-Deck-x.y.z.dmg` na página de download.
2. **Abra** o `.dmg` (dois cliques na pasta Downloads). Abre uma janela com o ícone do pokeAFK Deck.
3. **Arraste** o ícone do **pokeAFK Deck** para a pasta **Aplicativos** (Applications), na mesma janela.
4. **Ejete** o disco "pokeAFK Deck", na barra lateral do Finder.
5. **Abra o app** em **Aplicativos**. Como ele não tem assinatura paga da Apple, o Mac mostra um aviso de que não pode
   verificar o desenvolvedor. Clique em **OK** (ou **Concluído**). **Não** clique em "Mover para o Lixo".
6. Abra **Ajustes do Sistema** (no menu  → Ajustes do Sistema) → **Privacidade e Segurança**. Role até o fim: vai
   aparecer *"O pokeAFK Deck foi bloqueado…"*. Clique em **Abrir Mesmo Assim**.
   (No macOS 12 ou mais antigo: **Preferências do Sistema → Segurança e Privacidade → Geral → Abrir Mesmo Assim**.)
7. Digite a **senha do Mac** (ou use o Touch ID) e clique em **Abrir**.

Isso só precisa ser feito **na primeira vez**. Depois o app abre normalmente pelo Launchpad ou por Aplicativos.

**Se aparecer "O pokeAFK Deck está danificado e não pode ser aberto":** abra o **Terminal** (aperte ⌘ + Espaço,
digite "Terminal" e aperte Enter), cole o comando abaixo e aperte Enter:

```
xattr -cr "/Applications/pokeAFK Deck.app"
```

Depois abra o app de novo.

### Diferenças no Mac

- **Botão direito:** clique com dois dedos no trackpad, ou segure **Control** e clique. É assim que abre o menu da
  conta e o **recarregar limpo** (botão direito no ⟳).
- **Atalhos:** tela cheia **⌃⌘F** · zoom **⌘=** / **⌘−** / **⌘0** · sair **⌘Q**. Fechar a janela do deck também
  fecha o app.
- **Avisos das lives:** quando o streamer sai do ar, o Mac pode perguntar se o pokeAFK Deck pode mostrar
  notificações. Clique em **Permitir**. Se negou sem querer: **Ajustes do Sistema → Notificações → pokeAFK Deck**.
- **Live minimizada:** minimize a janela da live com o botão amarelo (ela vai para o Dock) e ela continua tocando.
- **Pasta dos dados:** fica em `~/Library/Application Support/pokeAFK Deck` (o botão **Pasta dos dados** abre no
  Finder).

**Vai testar no Mac?** Siga o passo a passo em [TESTE-MAC.md](TESTE-MAC.md) e avise se algo der errado.

---

## Primeiros passos

1. **Entre no jogo em cada conta.** Cada quadro é uma conta, com o próprio login. Entre com **e-mail e senha** (ou
   crie o treinador com e-mail e senha).
   **O login com Google não abre no deck:** o Google não aceita login de conta Google dentro de apps assim, e
   várias contas Google entrando pelo mesmo app podem ser **desativadas pelo Google**. Para jogar com a conta do
   Google, use o navegador.
2. **Dê nome às contas.** Dois cliques no nome ("Conta 1"…), no cabeçalho de cada uma, e digite o nick.
3. **Desligue as contas que não usa.** O botão ⏻ no cabeçalho desliga a conta, e ela não gasta nada até ligar de novo.
4. **Escolha o layout** na barra de cima: **Grade** (2×2), **Colunas** (as 4 lado a lado) ou **Foco** (uma conta
   grande; as outras continuam caçando escondidas). Clicar no nome da conta na barra de cima amplia ela.
5. **Zoom:** os botões **− 100% +** na barra de cima mudam o tamanho do jogo em todas as contas (50% costuma caber
   bem na grade).

### Botões da barra de cima

| Botão | O que faz |
|---|---|
| **⚡ ULTRA** | Liga o modo **Ultra economia** do jogo em todas as contas: o jogo sai da tela, fica só a caixa com XP, ₽, drops e shinies, e a caça continua. Gasta bem menos do computador. Clique de novo para voltar. |
| **⇄ Eco** | Um clique numa conta se repete nas outras que estão à vista, no mesmo botão. O que você digita nunca é repetido. Só funciona dentro do jogo: nunca em telas de login. |
| **Menos animações** | Corta as animações que ficam rodando sem parar. Deixe ligado em computador mais fraco. |
| **📺 Lives** | Abre a lista dos **streamers parceiros** do pokeAFK na Twitch e na Kick: quem está ao vivo, quantas pessoas assistem e se cada conta tem a Twitch e a Kick vinculadas. O número vermelho é quantos estão ao vivo agora (atualiza a cada 2 min). **Assistir** abre a live no navegador ou numa janela do deck, com a conta que você escolher. |
| **Tela cheia** | F11 no Windows, ⌃⌘F no Mac. |

O botão **⋯** no cabeçalho da conta (ou o botão direito nela) abre o resto: renomear, recarregar, recarregar
limpo, apagar os dados da conta, som e ligar/desligar.

---

## Bônus das lives

O pokeAFK dá bônus de **XP**, **Drops** ou **Captura** para quem assiste aos streamers parceiros:

1. Em cada conta, vincule a Twitch e/ou a Kick pelo **painel de lives do próprio jogo**.
2. No deck, clique em **📺 Lives**, escolha um parceiro ao vivo, clique em **Assistir** e escolha:
   - **no navegador**, ou
   - **no deck com a Conta 1…4**: a live abre numa janela do deck, com o perfil daquela conta. Na primeira vez,
     entre na Twitch/Kick nessa janela com a mesma conta vinculada no jogo (fica salvo).
3. Pode **minimizar** a janela da live: ela continua tocando, como uma aba deixada aberta no navegador.
4. Quando o streamer sai do ar, o deck avisa. Escolha outra live em **📺 Lives** (em "Assistindo no deck" ficam as
   lives abertas, com **Mostrar** e **Fechar**).
5. Pegue o baú e resgate o bônus **na própria live**.

O deck não abre live sozinho, não pega baú e não resgata nada sozinho. Isso iria contra as regras da Twitch e da
Kick e poderia banir a sua conta lá.

## Atualizar para uma versão nova

Os logins e as configurações **não ficam no arquivo do programa**, então trocar de versão não desloga ninguém.

- **Windows:** feche o deck, baixe o `.exe` novo e use ele no lugar do antigo (pode apagar o antigo).
- **Mac:** feche o deck, baixe o `.dmg` novo e arraste o app para Aplicativos de novo, escolhendo **Substituir**. Se o
  aviso de segurança voltar, repita os passos 5 a 7.

## Problemas comuns

- **A conta fica na tela de "Continuar como \<nick\>":** clique em **Continuar**. É a sessão salva da conta.
- **"Conta aberta em outro lugar":** a mesma conta não pode ficar aberta no deck e no navegador ao mesmo tempo.
  Feche uma das duas.
- **O jogo não carrega:** clique com o botão direito no ⟳ do cabeçalho da conta (**recarregar limpo**).
- **A live pede login ou não dá pontos:** entre na Twitch/Kick na própria janela da live, com a conta vinculada
  no jogo naquela conta do deck. Cada conta do deck tem o seu login da Twitch/Kick.
- **Computador lento:** ligue o **⚡ ULTRA** e o **Menos animações**, e desligue as contas que não está usando.

## Segurança

- Os logins ficam numa pasta do seu computador (botão **Pasta dos dados**, na barra de baixo). **Não mande essa
  pasta para ninguém:** quem tiver ela entra nas suas contas.
- Baixe o deck **só** pela página oficial: https://github.com/MecWirsin/pokeafk-deck/releases/latest
