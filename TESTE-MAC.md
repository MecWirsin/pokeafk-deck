# Passo a passo para testar no Mac

Versão **0.1.16**. O pokeAFK Deck foi testado no Windows, mas ainda não num Mac de verdade. Siga os passos abaixo,
uns 25 minutos.
**Se algo der errado, avise** dizendo em qual passo foi e o que apareceu na tela (um print ajuda: ⌘ + Shift + 4 e
selecione a área).

## 1. Instalar e abrir

1. Baixe o `pokeAFK-Deck.dmg` por este link direto:
   https://github.com/MecWirsin/pokeafk-deck/releases/latest/download/pokeAFK-Deck.dmg
   (o Safari baixa sem perguntar: o arquivo aparece na pasta **Downloads**).
2. Siga a parte **Mac** do [guia de instalação](INSTALAR.md#mac): abra o `.dmg`, arraste o app para
   **Aplicativos** (se já tinha uma versão antiga, escolha **Substituir**) e abra pelo Aplicativos.
3. No aviso de desenvolvedor não verificado, clique em **OK** e libere em **Ajustes do Sistema → Privacidade e
   Segurança → Abrir Mesmo Assim**.
4. Se aparecer "o app está danificado", rode no Terminal o comando `xattr` que está no guia.
5. O deck abre com as 4 contas na tela do pokeAFK. No canto de baixo à direita aparece **v0.1.16**.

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

1. Na **Grade**, mude o zoom com **−** e **+**, e depois com **⌘=**, **⌘−** e **⌘0**: todas as contas mudam juntas.
2. No **Foco**, clique em **−** até 50%: só a conta ampliada fica menor (cabe mais do mapa). Volte para a **Grade**:
   as contas voltam ao zoom de antes.
3. Com contas logadas, clique em **⚡ ULTRA**: o jogo vai para a tela de Ultra economia. Clique de novo para voltar.
4. Ligue o **Eco** no menu **⋯**, na Grade, e clique num botão do jogo numa conta: o clique se repete nas outras. Desligue depois.
5. Ligue e desligue o **Menos animações** no menu **⋯**. Ligue o **🎮 Gamer**, espere 1 minuto e clique em **Voltar ao jogo**.
6. Aperte **⌃⌘F** para entrar e sair da tela cheia.
7. No mapa do jogo, role o painel de filtros das hunts (à direita) com o trackpad.

8. No menu **⋯**, clique em **Tutorial**: aparecem balões sobre os botões. Avance com **Próximo** até o fim. Abra de novo e feche com **Esc**.
   (Num Mac onde o deck nunca foi aberto, o tutorial aparece sozinho.)

9. Clique em **📊 Análise** e em **Ligar a Análise**: as contas recarregam e a janela abre. Com uma conta no jogo, os Pokémon dela aparecem à esquerda.
   Clique nas abas **Golpes**, **Comparar** e **Shiny**, e em **Dados do jogo**, embaixo da lista. Depois desligue em **⋯ → Análise: ler os Pokémon das contas**: a janela fecha e o jogo continua.

## 4. Lives

1. Clique em **📺 Lives**: a tela das lives aparece no lugar do jogo, com as 4 contas em cima, quem está ao vivo à esquerda e 4 quadros no meio (Twitch em cima, Kick embaixo).
2. Clique em **▶** em 2 parceiros da Twitch: as lives tocam nos 2 quadros de cima. Faça o mesmo com 2 da Kick, embaixo.
3. Clique em **Página**: a página ocupa a tela toda, com o chat ao lado. Entre na Twitch e volte em **Só o vídeo**: as outras lives continuam tocando.
   Clique em **☰ Ao vivo** e em **Bônus ☰**: as colunas recolhem e as lives crescem.
4. Escolha a **Conta 2**, abra uma live nela e volte para a Conta 1: as duas contas continuam tocando.
5. Clique em **⚙ Configurar**: abre uma janela separada. Adicione canais, arraste para mudar a ordem, ligue **Abrir as lives da lista** na Conta 1 e salve: os 2 primeiros no ar de cada site ficam tocando.
6. Minimize com o botão amarelo, espere 1 minuto e abra de novo: o status continua "tocando".
7. Clique em **← Jogo**: o jogo volta. Clique em **📺 Lives**: a tela volta com as lives ainda tocando.
8. Com a tela de Lives aberta, clique em **⋯ → Tutorial**: aparece o tutorial das lives, com 6 passos.
9. Clique no ↗ de um parceiro: a live abre no Safari ou no Chrome.
10. No painel de lives **do próprio jogo**, peça para vincular a Twitch: abre uma janela separada com o nome da conta no título, e não o Safari.
   Confira o nome da conta antes de autorizar. Se não quiser vincular agora, feche a janela.

## 5. Scripts

O **pokeAFK Tools** (o script do Tampermonkey) já vem instalado no deck. Não precisa instalar nada.

1. Clique em **🧩 Scripts**, na barra de cima: o **PokeAFK Tools** aparece instalado e ligado.
2. Com duas contas logadas, aparece no jogo o painel **CONTAS**: clique nele e veja as duas contas juntas.
3. Numa conta logada, clique no **🧩** do cabeçalho: aparecem os comandos do pokeAFK Tools. Abra **⚙ Configurações**
   e feche.
4. No jogo, abra o **PC**: aparecem os selos de tier (Tier 1, 2, 3…) e os IVs com contorno verde ou vermelho.
5. No PC, clique em **Abrir Guia da Liga**: o site do pokeAFK Tools abre numa janela do deck, mostrando
   "Conta do jogo encontrada: <nome da conta>".
6. Na tela **🧩 Scripts**, desligue o PokeAFK Tools e clique em **Recarregar as contas**: os selos somem. Ligue de
   novo e recarregue: os selos voltam.

### Voto no TopIdle

1. Na **Conta 2**, no jogo, clique em **Votar no TopIdle** e depois no botão de votar: abre uma janela separada, sem abas.
2. Entre com o Google ou o Discord dessa conta. Feche a janela e clique para votar de novo: ela abre já logada.
3. Na **Conta 1**, o mesmo botão abre no seu navegador normal.

## 6. Atualização

1. Clique no número da versão (**v0.1.16**), no canto de baixo à direita: aparece "Você já está na versão mais nova".
2. Este passo fica para quando sair a próxima versão: o aviso **Atualização disponível** aparece sozinho uns
   segundos depois de abrir o deck. Clique em **Instalar**. O deck deve fechar e abrir de novo sozinho (pode levar
   até 1 minuto), já na versão nova, com as contas logadas. Avise se:
   - aparecer uma mensagem de erro;
   - o deck fechar e não abrir de novo;
   - o Mac disser que o app "está danificado" ou pedir para liberar de novo.

## 7. Fechar e abrir de novo

1. Saia do deck com **⌘Q** e abra de novo: as contas continuam logadas, com os mesmos nomes e o mesmo layout.
2. No menu **⋯**, clique em **Pasta dos dados (não compartilhe)**: a pasta abre no Finder.

Pronto! Se tudo funcionou, avise também, junto com o modelo do Mac (Apple M1/M2… ou Intel, em  → **Sobre Este
Mac**) e a versão do macOS.
