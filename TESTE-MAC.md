# Passo a passo para testar no Mac

O pokeAFK Deck foi testado no Windows, mas ainda não num Mac de verdade. Siga os passos abaixo, uns 20 minutos.
**Se algo der errado, avise** dizendo em qual passo foi e o que apareceu na tela (um print ajuda: ⌘ + Shift + 4 e
selecione a área).

## 1. Instalar e abrir

1. Siga a parte **Mac** do [guia de instalação](INSTALAR.md#mac): baixe o `.dmg`, arraste o app para
   **Aplicativos** e abra.
2. No aviso de desenvolvedor não verificado, clique em **OK** e libere em **Ajustes do Sistema → Privacidade e
   Segurança → Abrir Mesmo Assim**.
3. Se aparecer "o app está danificado", rode no Terminal o comando `xattr` que está no guia.
4. O deck abre com as 4 contas na tela do pokeAFK.

## 2. Contas e layout

1. Entre no jogo numa conta com **e-mail e senha**.
2. Entre numa segunda conta, com outro e-mail. As duas ficam logadas ao mesmo tempo.
3. Numa conta ainda não logada, clique em **Entrar com Google**: o deck mostra um aviso e não abre o Google.
4. Na barra de cima, troque entre **Grade**, **Colunas** e **Foco**. No Foco, clique no nome de outra conta na barra
   de cima para ampliar ela.
5. Dê dois cliques no nome "Conta 1", no cabeçalho, e renomeie.
6. Clique no ⏻ do cabeçalho para desligar uma conta e clique de novo para ligar.
7. Clique com dois dedos (ou Control + clique) no cabeçalho de uma conta: abre o menu da conta.

## 3. Botões da barra de cima

1. Mude o zoom com **−** e **+**, e depois com **⌘=**, **⌘−** e **⌘0**.
2. Com contas logadas, clique em **⚡ ULTRA**: o jogo vai para a tela de Ultra economia. Clique de novo para voltar.
3. Ligue o **⇄ Eco** na Grade e clique num botão do jogo numa conta: o clique se repete nas outras. Desligue depois.
4. Ligue e desligue o **Menos animações**.
5. Aperte **⌃⌘F** para entrar e sair da tela cheia.
6. No mapa do jogo, role o painel de filtros das hunts (à direita) com o trackpad.

## 4. Lives

1. Clique em **📺 Lives**: abre a janela com os parceiros ao vivo da Twitch e da Kick.
2. Num parceiro ao vivo, clique em **Assistir → no navegador**: a live abre no Safari ou no Chrome.
3. Em outro, clique em **Assistir → no deck com a Conta 1**: a live abre numa janela do deck, com som e vídeo.
4. Com essa live aberta, nenhuma aba deve abrir sozinha no navegador.
5. Minimize a janela da live (botão amarelo): o som continua, a live segue tocando.
6. Em **📺 Lives**, a parte "Assistindo no deck" mostra a live. Teste **Mostrar** e **Fechar**.
7. Se o streamer sair do ar enquanto a live está aberta, aparece uma notificação. Se o Mac perguntar sobre
   notificações, clique em **Permitir**.

## 5. Scripts

1. Clique em **🧩 Scripts**, cole o link
   `https://raw.githubusercontent.com/keter45/pokeafk-tools/main/poke-tools.user.js` e clique em **Instalar**.
2. Confirme em **Instalar** e depois em **Recarregar as contas**.
3. Numa conta logada, clique no **🧩** do cabeçalho: aparecem os comandos do pokeAFK Tools. Abra **⚙ Configurações**.
4. No jogo, abra o Mercado ou o PC: aparecem os selos de tier do pokeAFK Tools.
5. No PC, toque em **Abrir Guia da Liga**: o site abre numa janela do deck, já na conta em que você tocou.

## 6. Atualização

1. Clique no número da versão, no canto de baixo à direita: aparece "Você já está na versão mais nova".
2. Quando sair uma versão nova, o aviso **Atualização disponível** aparece sozinho. Clique em **Instalar**: o deck
   fecha e abre de novo, já na versão nova, com as contas logadas.

## 7. Fechar e abrir de novo

1. Saia do deck com **⌘Q** e abra de novo: as contas continuam logadas, com os mesmos nomes e o mesmo layout.
2. Clique em **Pasta dos dados**, na barra de baixo: a pasta abre no Finder.

Pronto! Se tudo funcionou, avise também, junto com o modelo do Mac (Apple M1/M2… ou Intel, em  → **Sobre Este
Mac**) e a versão do macOS.
