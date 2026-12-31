# Dados do jogo para a Análise

O robô (`.github/workflows/dados.yml`) roda 4 vezes por dia. Na maioria delas só abre a página do jogo e vê que nada mudou.

| Arquivo | O quê |
|---|---|
| `baixa.mjs` | Baixa os arquivos públicos do jogo, só se a versão mudou |
| `extrai.mjs` | Tira os números e prova que as contas do deck ainda dão igual às do jogo |
| `codigo.mjs`, `regras.json` | Acham cada regra pela impressão digital, sem depender dos nomes |
| `publica.cjs` | Compara, escreve o que mudou e decide se publica |
| `confirma.cjs` | Anota o dia da conferência quando nada mudou |
| `embute.cjs` | Põe os dados publicados dentro do deck, antes de uma versão nova |
| `marca.mjs` | Regrava `regras.json` depois de uma regra mudar |

**A execução falhou com "precisa de revisão":** veja o motivo no passo `publica.cjs`.
- *Mudança grande* (muitos golpes de uma vez, hunts que sumiram): se os números fazem sentido, rode **Actions → Dados do jogo → Run workflow** com
  **revisado** marcado.
- *Regra mudou* ou *não bate*: ajuste o `src/analysis/calc.js`, suba o `RULES` em `src/analysis/valid.js`, rode o `marca.mjs` (e, com `MARCAR=1`, o `extrai.mjs` mostra o valor de `constantes`), lance uma versão do deck
  e depois rode o robô com **revisado**.

**Avisar no Discord (opcional):** no seu servidor, crie um webhook no canal (Editar canal → Integrações → Webhooks) e guarde o endereço em
**Settings → Secrets and variables → Actions**, com o nome `DISCORD_WEBHOOK`. Nunca ponha esse endereço em arquivo, commit ou mensagem: quem tem ele
escreve no canal.
