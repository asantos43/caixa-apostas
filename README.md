# Apostas CAIXA: colar e gerenciar jogos

Extensão do Chrome (Manifest V3) que abre um **painel lateral** ao lado do
[Loterias Online da CAIXA](https://www.loteriasonline.caixa.gov.br/silce-web/). Você cola dezenas de
jogos de uma vez e o painel coloca todos no carrinho do site. Também tira jogos do carrinho e copia
a lista como texto.

![O site da CAIXA com o painel da extensão ao lado, mostrando quatro jogos colados e a prévia com os problemas apontados](docs/imagens/visao-geral.png)

> **A extensão nunca paga.** Ela só monta e limpa o carrinho, usando os próprios botões e o
> volante do site. Não clica em "Ir para pagamento", não guarda senha e não envia dados para
> lugar nenhum. O pagamento é sempre feito por você, no site.

## O que ela faz

- **Cola vários jogos de uma vez.** Um jogo por linha, com qualquer separador (espaço, vírgula,
  ponto e vírgula, traço), com ou sem zero à esquerda.
- **Arruma o texto colado:** dezenas em ordem, com dois dígitos, uma linha por jogo. Na
  Lotomania, `100` vira `00`.
- **Confere antes de incluir.** A prévia aponta dezena repetida, número fora do volante,
  quantidade errada de dezenas, linha repetida e jogo que já está no carrinho.
- **Coloca no carrinho** os jogos válidos, um a um, com barra de andamento e botão **Parar**.
- **Tira jogos do carrinho:** cole os mesmos números ou marque-os na lista.
- **Guarda um texto por loteria.** Atalhos levam de volta ao volante de uma loteria que tem jogos
  esperando. A lixeira de cada atalho apaga o texto e tira esses jogos do carrinho, depois de
  pedir confirmação.
- **Mostra a cor da loteria** no cabeçalho e avisa quando a loteria aberta não é suportada.

Loterias suportadas: **Mega-Sena, Mega da Virada, Quina, Lotofácil, Dupla Sena, Lotomania,
Timemania e Dia de Sorte.**

## Instalar

A extensão ainda não está na Chrome Web Store. Para instalar pelo código:

1. Baixe o `caixa-apostas-<versão>.zip` da
   [última versão](https://github.com/asantos43/caixa-apostas/releases/latest) e descompacte.
   (Ou clone o repositório: `git clone https://github.com/asantos43/caixa-apostas.git`.)
2. Abra `chrome://extensions` e ligue o **Modo do desenvolvedor** (canto superior direito).
3. Clique em **Carregar sem compactação** e escolha a pasta `caixa-apostas-extension`.
4. Fixe o ícone da extensão na barra. Um clique nele abre o painel.

Funciona no Chrome 116 ou mais novo e em navegadores baseados no Chromium que tenham painel
lateral (Edge, Brave). O passo a passo completo está no [guia de uso](docs/guia-de-uso.md#instalação).

## Uso rápido

1. No site, abra o volante da loteria (por exemplo, Mega da Virada).
2. No painel, cole os jogos na caixa **Colar jogos**.
3. Veja a prévia e clique em **Colocar N no carrinho**.
4. Confira o carrinho no site e pague por lá, se quiser.

## Documentação

| Documento | Para quem | O que tem |
|---|---|---|
| [Guia de uso](docs/guia-de-uso.md) | quem aposta | instalação, colar jogos, carrinho, várias loterias, perguntas comuns |
| [Privacidade e segurança](docs/privacidade.md) | todos | permissões pedidas, o que é guardado, o que a extensão nunca faz |
| [Arquitetura](docs/arquitetura.md) | quem programa | as partes da extensão e como conversam com o site |
| [Desenvolvimento](docs/desenvolvimento.md) | quem contribui | testes, imagens da documentação, como contribuir |
| [Histórico de versões](CHANGELOG.md) | todos | o que mudou em cada versão |

## Limitações

- **+Milionária, Super Sete, Loteca e combos** não são suportados: os volantes deles são
  diferentes (trevos, colunas, jogos de futebol). O painel avisa e desliga a caixa de texto.
- Foi testada **sem login**, quando o carrinho fica no navegador. Com login, o site guarda o
  carrinho no servidor. A extensão usa as mesmas funções do site, mas esse caso ainda não foi
  conferido.
- **Dia de Sorte** (mês da sorte) e **Timemania** (time do coração) pedem uma escolha que o painel
  não faz. Escolha no site antes de incluir.
- Teimosinha, Surpresinha e bolões ficam por conta do site.
- A extensão depende da estrutura atual do site. Se a CAIXA mudar o site, ela pode parar de
  funcionar até ser ajustada.

## Aviso

Projeto pessoal e independente, **sem nenhuma ligação com a Caixa Econômica Federal**. "CAIXA" e
"Loterias CAIXA" são marcas da Caixa Econômica Federal e aparecem aqui só para dizer com qual site a
extensão funciona. Use por sua conta: confira sempre o carrinho antes de pagar. Jogue com
responsabilidade, e só se tiver 18 anos ou mais.

## Licença

[Mozilla Public License 2.0](LICENSE). Você pode usar, estudar, alterar e distribuir. Se distribuir
uma versão alterada, os arquivos que você mudou continuam sob a MPL 2.0, com o código-fonte
disponível.
