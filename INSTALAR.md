# Como baixar e instalar o pokeAFK Deck

O pokeAFK Deck abre até **4 contas do [pokeAFK](https://pokeafk.io/) numa janela só**, no Windows ou no Mac.
É de graça. Cada conta tem o próprio login, como se fossem 4 navegadores diferentes.

> Projeto de fã, não oficial, sem ligação com o pokeAFK. Pelas regras do jogo, cada pessoa pode ter **até 4 contas**,
> e no máximo 4 podem ficar online na mesma internet.

**Página de download:** https://github.com/MecWirsin/pokeafk-deck/releases/latest

Lá embaixo, em **Assets**, ficam os arquivos:

| Seu computador | Arquivo |
|---|---|
| Windows 10 ou 11 | `pokeAFK-Deck.exe` ([baixar direto](https://github.com/MecWirsin/pokeafk-deck/releases/latest/download/pokeAFK-Deck.exe)) |
| Mac (Intel ou chip Apple M1/M2/M3/M4), macOS 13 (Ventura) ou mais novo | `pokeAFK-Deck.dmg` ([baixar direto](https://github.com/MecWirsin/pokeafk-deck/releases/latest/download/pokeAFK-Deck.dmg)) |

Só precisa baixar uma vez: a partir da versão 0.1.6, o deck se atualiza sozinho (veja [Atualizar](#atualizar-para-uma-versão-nova)).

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
| Lista dos parceiros ao vivo (📺 Lives) e lives de cada conta dentro do deck | ❌ | ✅ |
| Userscripts do Tampermonkey (como o pokeAFK Tools) | ✅ (com o Tampermonkey em cada perfil) | ✅ (🧩 Scripts, sem instalar extensão; vale para as 4 contas) |
| Conta escondida continua no ritmo normal | ❌ | ✅ |

---

## Windows

1. **Baixe** o `pokeAFK-Deck.exe` na página de download.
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

1. **Baixe** o `pokeAFK-Deck.dmg` na página de download.
2. **Abra** o `.dmg` (dois cliques na pasta Downloads). Abre uma janela com o ícone do pokeAFK Deck.
3. **Arraste** o ícone do **pokeAFK Deck** para a pasta **Aplicativos** (Applications), na mesma janela.
4. **Ejete** o disco "pokeAFK Deck", na barra lateral do Finder.
5. **Abra o app** em **Aplicativos**. Como ele não tem assinatura paga da Apple, o Mac mostra um aviso de que não pode
   verificar o desenvolvedor. Clique em **OK** (ou **Concluído**). **Não** clique em "Mover para o Lixo".
6. Abra **Ajustes do Sistema** (no menu  → Ajustes do Sistema) → **Privacidade e Segurança**. Role até o fim: vai
   aparecer *"O pokeAFK Deck foi bloqueado…"*. Clique em **Abrir Mesmo Assim**.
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
- **Lives com o deck minimizado:** minimize o deck com o botão amarelo (ele vai para o Dock) e as lives continuam tocando.
- **Pasta dos dados:** fica em `~/Library/Application Support/pokeAFK Deck` (o botão **Pasta dos dados** abre no
  Finder).

**Vai testar no Mac?** Siga o passo a passo em [TESTE-MAC.md](TESTE-MAC.md) e avise se algo der errado.

---

## Primeiros passos

Na primeira vez que o deck abre, um **tutorial** mostra para que serve cada botão. Para ver de novo: **⋯ → Tutorial**.

1. **Entre no jogo em cada conta.** Cada quadro é uma conta, com o próprio login. Entre com **e-mail e senha** (ou
   crie o treinador com e-mail e senha).
   **O login com Google não abre no deck:** o Google não aceita login de conta Google dentro de apps assim, e
   várias contas Google entrando pelo mesmo app podem ser **desativadas pelo Google**. Para jogar com a conta do
   Google, use o navegador.
2. **Dê nome às contas.** Dois cliques no nome ("Conta 1"…), no cabeçalho de cada uma, e digite o nick.
3. **Desligue as contas que não usa.** O botão ⏻ no cabeçalho desliga a conta, e ela não gasta nada até ligar de novo.
4. **Escolha o layout** na barra de cima: **Grade** (2×2), **Colunas** (as 4 lado a lado) ou **Foco** (uma conta
   grande; as outras continuam caçando escondidas). Clicar no nome da conta na barra de cima amplia ela.
5. **Zoom:** os botões **− 100% +** na barra de cima (em janela estreita, **⋯ → Zoom**) mudam o tamanho do jogo em todas as contas (50% costuma caber
   bem na grade). No **Foco**, eles mudam só a conta ampliada: em 50% cabe mais do mapa e os menus do jogo ficam
   menores. O deck guarda os dois zooms.

### Botões da barra de cima

| Botão | O que faz |
|---|---|
| **⚡ ULTRA** | Liga o modo **Ultra economia** do jogo em todas as contas: o jogo sai da tela, fica só a caixa com XP, ₽, drops e shinies, e a caça continua. Gasta bem menos do computador. Clique de novo para voltar. |
| **🎮 Gamer** | Para jogar ou usar outra coisa: as contas e as lives continuam rodando, mas o deck para de desenhá-las e gasta bem menos. Clique de novo para voltar. |
| **⋯ → Eco** | Um clique numa conta se repete nas outras que estão à vista, no mesmo botão. O que você digita nunca é repetido. Só funciona dentro do jogo: nunca em telas de login. |
| **⋯ → Menos animações** | Corta as animações que ficam rodando sem parar. Deixe ligado em computador mais fraco. |
| **📺 Lives** | Troca entre o jogo e a tela das lives: os **streamers parceiros** ao vivo na Twitch e na Kick, até 2 lives da Twitch e 2 da Kick por conta, e o bônus. O número vermelho é quantos estão ao vivo agora (atualiza a cada 2 min). |
| **📊 Análise** | As melhores hunts e golpes para os Pokémon de cada conta, comparação e farm de shiny. Vem desligada. Veja [Análise](#análise-dos-pokémon). |
| **🧩 Scripts** | Os userscripts (`.user.js`, o mesmo formato do Tampermonkey) das 4 contas. O **pokeAFK Tools** já vem instalado. Veja [Scripts](#scripts-pokeafk-tools). |
| **⋯ → Tela cheia** | F11 no Windows, ⌃⌘F no Mac. |

O botão **⋯** no cabeçalho da conta (ou o botão direito nela) abre o resto: renomear, recarregar, recarregar
limpo, apagar os dados da conta, som e ligar/desligar. Com um script instalado, o botão **🧩** do cabeçalho abre os
comandos do script naquela conta.

---

## Bônus das lives

O pokeAFK dá bônus de **XP**, **Drops** ou **Captura** para quem assiste aos streamers parceiros. Cada conta pode ter **2 lives
da Twitch e 2 da Kick tocando** ao mesmo tempo:

1. Em cada conta, vincule a Twitch e/ou a Kick pelo **painel de lives do próprio jogo**. A autorização abre numa janela só daquela
   conta (o nome aparece no título), sem usar o login do seu navegador. **Confira o nome da conta antes de autorizar:** cada uma só
   pode ser ligada a um treinador, e o jogo só deixa desvincular dias depois.
2. No deck, clique em **📺 Lives** e escolha a conta, em cima.
3. Clique em **▶** ao lado de um parceiro ao vivo. A live abre com o perfil daquela conta.
4. Na primeira vez, clique em **Página** e entre na Twitch/Kick com a conta vinculada no jogo, usando **usuário e senha** (o login
   com o Google não abre no deck). Fica salvo. Clique de novo em
   **Só o vídeo** para voltar.

**Mais espaço para as lives:** os botões **☰ Ao vivo** e **Bônus ☰** recolhem e abrem as colunas do lado, e o deck lembra
como você deixou. Em **Página**, as colunas somem sozinhas, a imagem fica melhor (720p, quando o canal tem) e o chat aparece ao lado.
A live recarrega ao entrar e ao sair da página inteira. Volte em **Só o vídeo** quando terminar, para gastar menos.

**Bônus ativos:** a coluna da direita mostra, na conta escolhida, os bônus que estão valendo e quanto tempo falta, mesmo os que você não
mandou renovar.

**⚙ Configurar:** abre uma janela com tudo das lives num lugar só. Nada muda até você clicar em **Salvar**.
- **Ordem de prioridade:** uma lista para a Twitch e outra para a Kick. Arraste os canais para mudar a ordem, ou use **⤒** para pôr
  em primeiro. Embaixo de cada lista, escolha quantas lives abrir por conta (0, 1 ou 2).
- **Por conta:** se o deck abre as lives da lista sozinho e quais bônus resgatar em cada conta.
- **Pontos e bônus** e **Consumo:** baú, resgate, economia e menos anúncios.

**Abrir sozinho:** nas contas com ele ligado, ficam tocando os primeiros da lista que estão no ar, e o deck troca sozinho quando
um sai do ar. Abrir uma live no **▶** ou fechar no **✕** desliga essa opção na conta: ligue de novo para o deck voltar a trocar.

**Para gastar menos do computador:**
- Deixe a **Economia** ligada (em **⚙ Configurar**): menor qualidade e só o vídeo.
- Volte ao jogo (**← Jogo**, **📺 Lives** ou o nome de uma conta): as lives seguem tocando sem aparecer. Fechar o deck fecha
  as lives.
- **Pausar tudo** libera a memória das lives, mas elas param de contar pontos.
- Abra só as lives de que precisa. Cada uma gasta memória e internet.

Quanto o deck gastou num PC de teste, com as 4 contas e o **⚡ ULTRA** ligado (no seu pode variar):

| Lives no total | Processador | Processador com 🎮 Gamer | Memória |
|---|---|---|---|
| Nenhuma | ~11% | ~7% | 2,6 GB |
| 4 | ~17% | ~13% | 3,1 a 3,6 GB |
| 16 (4 por conta) | ~32% | ~30% | 6 GB |

Para jogar outra coisa ao mesmo tempo, use até 4 lives no total. As 16 são para quando você não estiver usando o computador.
Enquanto uma live abre, o consumo sobe por uns segundos.

**Menos anúncios:** vem ligado e corta os anúncios e rastreadores das páginas da Twitch e da Kick. Os anúncios que a Twitch põe
dentro do próprio vídeo continuam passando. Se uma live der problema, desligue em **⚙ Configurar** para testar.

**Baú (só na Twitch) e resgate automáticos:** vêm desligados. Se você ligar em **⚙ Configurar**, o deck clica no baú de pontos e resgata os bônus
que você escolher para cada conta, quando falta menos de 1 hora para o anterior acabar. Cada resgate que deu certo aparece no **Registro de resgates**.
- **Usar também os pontos da Kick** (já vem marcado): usa também os pontos dos canais da Kick, onde os bônus são mais baratos.
- **Usar pontos de canais que não estão abertos:** usa os pontos que você já tem em parceiros que não estão tocando, mesmo fora do ar. O deck abre
  o chat deles escondido, um por vez e sem vídeo, só quando um bônus está acabando. Isso não conta como assistir.

**Atenção: isso é automação, e a Twitch e a Kick podem punir a sua conta, até com banimento.**

## Voto no TopIdle com cada conta

No jogo, clique em **Votar no TopIdle** na conta que você quer:

- **Conta 1:** o voto abre no seu navegador normal, onde você já vota com a conta principal.
- **Contas 2, 3 e 4:** o voto abre numa **janela separada**, uma para cada conta, sem abas nem barra de endereço. Na
  primeira vez, entre com o Google ou o Discord **daquela** conta. O login fica guardado só na janela dela.

Quem entra e quem vota é sempre você: o deck só abre a janela certa. Ele usa o Brave, o Chrome ou o Edge instalado no
computador (nesta ordem), porque o Google não aceita login dentro de apps.

**Regras do TopIdle:** são dele, não do deck. Os termos falam em **um voto por pessoa**, e votos de contas artificiais podem
ser anulados. O site também pode bloquear quando muitas contas votam pela mesma internet; o próprio aviso tem um pedido de
liberação ("Quero pedir liberação para mais contas"). Na dúvida, pergunte a eles antes: contato@topidle.com.

## Análise dos Pokémon

O botão **📊 Análise** abre uma janela com os Pokémon da equipe e do PC de cada conta. Ela vem **desligada**: no primeiro clique,
o deck explica o que lê e pergunta se você quer ligar. As contas abertas recarregam uma vez.

Escolha a conta em cima, o Pokémon à esquerda e uma das abas:

- **Melhores hunts:** as hunts que a conta acessa, com XP, dinheiro, abates e shiny por hora. Clique no título da coluna para
  ordenar, ou filtre por Pokémon, região e tier.
- **Golpes:** o melhor conjunto de golpes numa hunt.
- **Comparar:** dois Pokémon da conta lado a lado.
- **Shiny:** de quanto em quanto tempo o shiny aparece, quantas AFK Balls gasta e quanto tempo leva até capturar, em média.

O que tem **~** ou "estimado" é cálculo. Com 5 minutos de caça, a hunt de agora passa a usar o ritmo real da conta.

**Quando o jogo muda:** os números de Pokémon, golpes e hunts se atualizam sozinhos quando você abre a Análise, sem versão nova do
deck. Clique em **Dados do jogo**, embaixo da lista, para ver o que mudou. Se aparecer **Números podem estar desatualizados**, o jogo
mudou uma regra que o deck ainda não acompanha. Os tiers se atualizam com o pokeAFK Tools.

**O que o deck lê:** Pokémon, nível do treinador, insígnias, passes e o resumo da caça, que o jogo já manda para o seu computador.
Ele não clica em nada, não guarda senha, dinheiro nem chat, e não envia nada para ninguém. Mesmo assim, é uma ferramenta de fã,
sem ligação com o jogo: use por sua conta. Para desligar: **⋯ → Análise: ler os Pokémon das contas**.

## Scripts (pokeAFK Tools)

O deck roda **userscripts** (`.user.js`, o formato do Tampermonkey) sem precisar de extensão. O script roda nas 4
contas, e o que ele guarda é um só para as 4, como o Tampermonkey faz com várias abas no mesmo navegador.

O **[pokeAFK Tools](https://github.com/keter45/pokeafk-tools) já vem instalado**: na primeira vez que o deck abre,
ele baixa a versão mais nova do script e as contas já abrem com ele. Para desligar, use a tela **🧩 Scripts**. Se
você remover, o deck não instala de novo.

Para instalar outro script:

1. Clique em **🧩 Scripts**, na barra de cima.
2. Cole o link do `.user.js` e clique em **Instalar**.
3. Confira o nome, os sites e as conexões do script e confirme em **Instalar**.
4. Clique em **Recarregar as contas**. Se a conta voltar para "Continuar como", clique em **Continuar**.

Depois:

- **Comandos do script** (⚙ Configurações, Abrir Guia da Liga, ⬆ Atualizar): botão **🧩** no cabeçalho da conta.
  O comando vale para aquela conta.
- **Guia da Liga e Cotação:** no PC de uma conta, toque em **Abrir Guia da Liga**. O site do pokeAFK Tools abre numa
  janela do deck, já no treinador daquela conta, e os dados chegam sozinhos. Abra sempre por essa janela: no seu
  navegador o site não recebe os dados do deck (lá, use **Copiar para Liga** e cole).
- **Widget do OBS:** funciona como no navegador (o deck deixa o script falar com o OBS no seu computador).
- **Versão nova do pokeAFK Tools:** o deck avisa uma vez (confere ao abrir e de 6 em 6 horas) e só atualiza se
  você deixar. Se escolher **Cancelar**, a versão que você tem continua, e o **⬆** fica na tela 🧩 Scripts.
- **Versão nova de outros scripts:** aparece **⬆** no botão 🧩 Scripts. Atualize pela tela 🧩 Scripts.
- **Ligar, desligar e remover** cada script: na tela 🧩 Scripts. A mudança vale quando as contas recarregam.

O pokeAFK Tools só lê a tela e não clica no jogo. Mesmo assim, o jogo consegue perceber que um script está instalado:
use por sua conta. Só instale scripts de quem você confia, porque eles leem as páginas das contas.

## Atualizar para uma versão nova

Os logins e as configurações **não ficam no arquivo do programa**, então trocar de versão não desloga ninguém.

**A partir da versão 0.1.6, o deck se atualiza sozinho.** Uns segundos depois de abrir (e de 6 em 6 horas), ele
confere se tem versão nova. Se tiver, aparece o aviso **Atualização disponível** com o que mudou:

- **Instalar:** o deck baixa a versão nova, fecha e abre de novo sozinho, já atualizado. No Windows o `.exe` é trocado
  no mesmo lugar e com o mesmo nome, então o atalho da área de trabalho continua funcionando.
- **Agora não:** pergunta de novo da próxima vez que abrir. **Pular esta versão:** não pergunta mais por essa.
- Para conferir na hora, clique no número da versão, no canto de baixo à direita do deck.

**Vindo da 0.1.5 ou mais antiga** (que ainda não se atualizam sozinhas), troque na mão uma última vez:

- **Windows:** feche o deck, baixe o `pokeAFK-Deck.exe` novo, guarde numa pasta fixa (por exemplo Documentos) e use
  ele no lugar do antigo (pode apagar o antigo). Crie o atalho a partir dele.
- **Mac:** feche o deck, baixe o `pokeAFK-Deck.dmg` novo e arraste o app para Aplicativos de novo, escolhendo
  **Substituir**. Se o aviso de segurança voltar, repita os passos 5 a 7.

## Problemas comuns

- **A conta fica na tela de "Continuar como \<nick\>":** clique em **Continuar**. É a sessão salva da conta.
- **"Conta aberta em outro lugar":** a mesma conta não pode ficar aberta no deck e no navegador ao mesmo tempo.
  Feche uma das duas.
- **O jogo não carrega:** clique com o botão direito no ⟳ do cabeçalho da conta (**recarregar limpo**).
- **A live pede login ou não dá pontos:** em 📺 Lives, clique em **Página** e entre na Twitch/Kick com a conta vinculada no
  jogo naquela conta do deck. Cada conta do deck tem o seu login.
- **O script não aparece numa conta:** clique em **Recarregar as contas** na tela 🧩 Scripts (ou ⟳ na conta).
  Confira se o script está ligado.
- **Computador lento:** ligue o **⚡ ULTRA**, use o **Foco** ou o **🎮 Gamer**, e desligue as contas que não está usando.

## Segurança

- Os logins ficam numa pasta do seu computador (botão **Pasta dos dados**, na barra de baixo). **Não mande essa
  pasta para ninguém:** quem tiver ela entra nas suas contas.
- Baixe o deck **só** pela página oficial: https://github.com/MecWirsin/pokeafk-deck/releases/latest
