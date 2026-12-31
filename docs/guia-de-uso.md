# Guia de uso

Este guia mostra como instalar a extensão e usar o painel no dia a dia. As imagens são do site
real, sem login.

- [Instalação](#instalação)
- [O painel](#o-painel)
- [Colar jogos](#colar-jogos)
- [Colocar no carrinho](#colocar-no-carrinho)
- [Tirar jogos do carrinho](#tirar-jogos-do-carrinho)
- [Várias loterias ao mesmo tempo](#várias-loterias-ao-mesmo-tempo)
- [Loterias não suportadas](#loterias-não-suportadas)
- [Perguntas comuns](#perguntas-comuns)

## Instalação

São duas partes: pôr a pasta da extensão no computador e carregá-la no Chrome.

### 1. Baixar a extensão

**Linux e Mac.** No terminal:

```sh
curl -fsSL https://github.com/asantos43/caixa-apostas/releases/latest/download/install.sh | bash
```

**Windows.** Baixe o
[`install.bat`](https://github.com/asantos43/caixa-apostas/releases/latest/download/install.bat)
e dê dois cliques nele. Ele baixa e chama um script do PowerShell, com a execução de scripts
liberada **só naquele momento**: a configuração do computador não muda e não é preciso ser
administrador. Como o arquivo não é assinado, o Windows pode mostrar um aviso; para seguir, clique
em **Mais informações** e em **Executar assim mesmo**. Em computadores de empresa, uma política
pode impedir o script. Nesse caso, instale sem ele.

O instalador confere o arquivo baixado (SHA-256) e cria esta pasta:

| Sistema | Pasta |
|---|---|
| Linux e Mac | `~/extensoes-chrome/caixa-apostas-extension` |
| Windows | `%USERPROFILE%\extensoes-chrome\caixa-apostas-extension` |

**Sem script.** Baixe o `caixa-apostas-<versão>.zip` da [última versão](https://github.com/asantos43/caixa-apostas/releases/latest)
e descompacte num lugar fixo. Ou, para o código completo:
`git clone https://github.com/asantos43/caixa-apostas.git`.

### 2. Carregar no Chrome

O Chrome não deixa um script fazer esta parte.

1. Abra `chrome://extensions`.
2. Ligue o **Modo do desenvolvedor**, no canto superior direito.
3. Clique em **Carregar sem compactação** e escolha a pasta `caixa-apostas-extension`. Não apague
   essa pasta depois: o Chrome carrega a extensão dela.
4. Clique no ícone de quebra-cabeça da barra e fixe **Apostas CAIXA**.

Um clique no ícone abre o painel ao lado da página. Se a aba da CAIXA já estava aberta antes da
instalação, recarregue-a (o painel também tenta se conectar sozinho).

### Atualizar

Rode o instalador de novo (ou descompacte o zip novo por cima da pasta antiga, ou rode `git pull`).
Depois, clique em ↻ no cartão da extensão, em `chrome://extensions`, e recarregue a aba da CAIXA.

**Se você instalou a 0.1.0 pelo zip:** para o Chrome, uma pasta diferente é outra extensão. Ao
passar para a pasta do instalador, copie antes os textos que quiser guardar e remova o cartão
antigo.

### Desinstalar

1. Em `chrome://extensions`, clique em **Remover** no cartão **Apostas CAIXA**. Os textos guardados
   no painel são apagados junto. O carrinho no site não muda.
2. Apague a pasta. No Linux e no Mac:

   ```sh
   curl -fsSL https://github.com/asantos43/caixa-apostas/releases/latest/download/uninstall.sh | bash
   ```

   No Windows, baixe e abra o
   [`uninstall.bat`](https://github.com/asantos43/caixa-apostas/releases/latest/download/uninstall.bat).

O desinstalador pede confirmação e apaga só a pasta desta extensão. Se você instalou sem script,
apague você mesmo a pasta que descompactou.

## O painel

![O site da CAIXA com o painel ao lado](imagens/visao-geral.png)

O painel acompanha o que está aberto no site:

- **Cabeçalho:** a loteria, o concurso, quantas dezenas cada jogo aceita e se há login. A cor é
  a da loteria.
- **Colar jogos:** a caixa de texto, a prévia e os botões para incluir ou tirar jogos.
- **Carrinho:** as apostas que estão no carrinho do site, com o preço e o total.

![Cabeçalho do painel na cor de cada loteria suportada](imagens/cores.png)

## Colar jogos

Abra no site o volante da loteria e cole os jogos na caixa, **um jogo por linha**. O painel
aceita qualquer separador entre as dezenas e números com ou sem zero à esquerda. Todos estes
servem:

```
7,19,34,41,52,58
03 26 38 45 49 60 11
1; 5; 9; 22; 33; 47
12-18-25-31-44-59
```

Ao colar, o texto é arrumado: dezenas em ordem crescente, com dois dígitos e separadas por
espaço. Linhas sem números (um título, por exemplo) saem. Na **Lotomania**, `100` vira `00`,
porque o volante vai de 00 a 99.

Logo abaixo aparece a **prévia**, um jogo por linha, com os problemas apontados:

![Painel com quatro jogos colados; a prévia aponta um jogo repetido e um número fora do volante](imagens/colar-jogos.png)

| Aviso | O que quer dizer | O jogo entra? |
|---|---|---|
| fora do volante | um número não existe nesta loteria (61 na Mega-Sena) | não |
| dezena repetida | o mesmo número duas vezes na linha | não |
| N dezenas; este jogo aceita… | dezenas de menos ou de mais | não |
| repetido (igual à linha N) | a linha repete outra do texto | só com a opção abaixo |
| já está no carrinho | esse jogo já foi incluído neste concurso | só com a opção abaixo |

Erros aparecem em vermelho; avisos, em laranja. Com muitos jogos, a prévia ganha rolagem, e a
opção **Só com problema** mostra apenas as linhas que precisam de atenção.

O texto fica guardado no navegador. Fechar o painel ou o Chrome não apaga nada.

## Gerar jogos aleatórios

Com o volante aberto, escolha a quantidade (de 1 a 100) em **Jogos aleatórios** e clique em
**Gerar**. Os jogos entram no fim do texto, com o mínimo de dezenas da loteria (a aposta mais
barata) e sem repetir os que já estão no texto ou no carrinho. Eles só vão para o carrinho quando
você clica em **Colocar N no carrinho**.

![Painel na Quina com cinco jogos gerados pelo botão Gerar, no texto e na prévia](imagens/gerar-jogos.png)

## Colocar no carrinho

O botão **Colocar N no carrinho** diz quantos jogos serão incluídos. Ao clicar, o painel faz no
site o que você faria à mão, jogo a jogo: limpa o volante, marca as dezenas, confere e clica em
**Colocar no carrinho**.

![Painel depois de incluir dois jogos: o registro mostra cada inclusão e o carrinho lista as duas apostas com o total](imagens/carrinho.png)

- A barra mostra o andamento. **Parar** interrompe depois do jogo atual.
- O registro lista cada jogo, com ✓ quando entrou e ✗ com o motivo quando falhou.
- Para incluir de novo um jogo repetido ou que já está no carrinho, marque **Incluir também jogos
  repetidos ou já no carrinho**.
- O preço de cada aposta e o total vêm do próprio site.

Depois, confira o carrinho no site. **O pagamento é com você:** a extensão nunca clica em
pagar.

## Tirar jogos do carrinho

Há duas formas:

- **Pelo texto:** cole os jogos que quer tirar e clique em **Tirar estes do carrinho**. Saem as
  apostas desta loteria com exatamente as mesmas dezenas.
- **Pela lista:** marque as apostas no **Carrinho** (ou **Todos**) e clique em **Remover
  selecionados**.

**Copiar jogos** copia as apostas do carrinho como texto, uma por linha, prontas para colar em
outro lugar.

Para remover, o site precisa estar no volante de uma loteria ou na tela do carrinho. Em outras
telas, o painel só mostra a lista.

## Várias loterias ao mesmo tempo

Cada loteria tem o seu texto. Ao trocar de loteria no site, o painel mostra o texto dela, e o das
outras fica guardado. Acima da caixa aparecem atalhos, como **Mega da Virada · 4 jogos**:

![Painel na Quina, com o atalho da Mega da Virada e sua lixeira acima da caixa de texto](imagens/outra-loteria.png)

- Clicar no nome leva o site de volta ao volante daquela loteria, com o texto dela.
- A **lixeira** apaga o texto daquela loteria e tira do carrinho os jogos dele que estiverem lá.
  Antes, o painel pergunta e diz quantos jogos saem do carrinho:

![Janela de confirmação: Limpar os 4 jogos colados da Mega da Virada? 2 estão no carrinho e saem de lá também](imagens/confirmar-lixeira.png)

**Cancelar** (ou a tecla Esc) não muda nada. Se alguma remoção falhar, o texto continua lá, para
você tentar de novo.

## Loterias não suportadas

Na **+Milionária**, **Super Sete**, **Loteca** e nos combos, o painel avisa e desliga a caixa de
texto. Os atalhos para as outras loterias continuam funcionando.

![Aviso de que a +Milionária não é suportada, com a caixa de texto desligada](imagens/loteria-nao-suportada.png)

## Perguntas comuns

**O painel diz "Abra o Loterias Online da CAIXA numa aba".**
Abra o site numa aba do mesmo Chrome. Se ele já estava aberto, recarregue a aba.

**Um jogo falhou ao entrar no carrinho.**
O motivo aparece no registro. Os mais comuns: o site pediu algo antes (aceitar os termos, escolher
o mês da sorte ou o time do coração) ou a página ainda estava carregando. Resolva no site e clique
de novo em **Colocar no carrinho**: os jogos que já entraram são pulados.

**Na Timemania ou no Dia de Sorte o jogo não entra.**
Escolha o time do coração ou o mês da sorte no site antes. O painel não faz essa escolha.

**Os jogos aparecem como "já está no carrinho", mas é outro concurso.**
A conferência é pelo concurso aberto no site. Apostas de outro concurso não contam.

**Funciona com login?**
Sim, com e sem login. Sem login, o site guarda o carrinho no navegador; com login, na sua conta. O
painel mostra no cabeçalho em qual dos dois casos você está.

**A extensão parou de funcionar depois de uma mudança no site.**
Ela depende da estrutura atual da página. Abra um
[issue](https://github.com/asantos43/caixa-apostas/issues) contando em qual loteria e o que
apareceu no registro.
