# Arquitetura

A extensão tem três partes: o **painel** (interface), uma **ponte** dentro da aba do site e um
**script da página**, que usa o próprio site para incluir e remover apostas. Não há servidor nem
bibliotecas externas: é JavaScript puro, em módulos ES.

```mermaid
flowchart LR
  subgraph Extensão
    P["Painel lateral<br/>sidepanel/"]
    B["background.js<br/>(abre o painel)"]
  end
  subgraph Aba do Loterias Online
    BR["content/bridge.js<br/>mundo isolado"]
    PG["content/pagina.js<br/>mundo da página"]
    S["Site da CAIXA<br/>AngularJS, volante, carrinho"]
  end
  P -- "chrome.tabs.sendMessage<br/>{alvo, comando, dados}" --> BR
  BR -- "window.postMessage<br/>caixa-apostas:pedido" --> PG
  PG -- "cliques no volante,<br/>removerAposta()" --> S
  PG -- "caixa-apostas:resposta" --> BR
  BR -- resposta --> P
```

## Arquivos

```
caixa-apostas-extension/
├── manifest.json        Manifest V3: permissões, content scripts, painel
├── background.js        faz o clique no ícone abrir o painel
├── content/
│   ├── bridge.js        ponte: recebe do painel, repassa à página
│   └── pagina.js        comandos estado, incluir e remover, no mundo da página
├── lib/
│   ├── jogos.js         interpreta e formata o texto colado (funções puras)
│   └── loterias.js      loterias suportadas, rota do site, aposta × loteria
├── sidepanel/
│   ├── sidepanel.html   estrutura do painel e a janela de confirmação
│   ├── sidepanel.css    visual, cores por loteria, áreas com rolagem
│   └── sidepanel.js     estado, prévia, carrinho, rascunhos por loteria
└── icons/
```

## Por que dois scripts na página

Um content script comum roda num **mundo isolado**: tem acesso a `chrome.runtime`, mas não
enxerga as variáveis da página. O site da CAIXA é feito em AngularJS, e para ler o volante e chamar
a função de remover é preciso estar no **mundo da página** (`"world": "MAIN"`), onde
`chrome.runtime` não existe. Por isso:

- `bridge.js` (isolado) recebe a mensagem do painel e a repassa com `window.postMessage`, com um
  `id` aleatório para casar pedido e resposta, e um limite de tempo.
- `pagina.js` (página) executa o comando e responde pelo mesmo caminho. Os comandos entram numa
  **fila**, um por vez, porque o volante é um só.

As mensagens só são aceitas se vierem da própria janela (`ev.source === window`), no canal
`caixa-apostas:*` e para a origem do site.

Se a aba foi aberta antes da instalação, ela não tem os content scripts. O painel percebe a falha
no envio e injeta os dois scripts com `chrome.scripting.executeScript`.

## Comandos da página

| Comando | Dados | O que faz | Resposta |
|---|---|---|---|
| `estado` | nenhum | lê a loteria, o concurso, as regras do volante e o carrinho | `{ jogo, logado, volante: {classe, min, max, concurso, dezenas}, apostas, origemDaLista }` |
| `incluir` | `{ numeros }` | limpa o volante, ajusta a quantidade, marca as dezenas, confere e clica em **Colocar no carrinho** | `{ ok }` ou `{ ok: false, erro }` |
| `remover` | `{ chave }` | acha a aposta e chama `removerAposta` do site, depois confere que ela saiu | `{ ok }` ou `{ ok: false, erro }` |

### Como a página encontra as coisas

- **Volante:** `ul.escolhe-numero.<classe>`, com uma célula `a#nXX` por dezena. A classe
  (`mega-sena`, `quina`, `lotomania`…) identifica a loteria. As regras (mínimo, máximo, concurso)
  vêm do controlador do volante no AngularJS.
- **Carrinho:** a lista vem sempre do `$localStorage.apostasIncluidas` do AngularJS, de onde o
  próprio site tira o contador. Se ele não estiver acessível, vale a cópia no navegador
  (`ngStorage-apostasIncluidas`).
- **Remover:** a página percorre os escopos do AngularJS até achar o que tem a função
  `removerAposta` e a lista `listaApostas`. Isso existe no volante (quadro "Apostas recentes") e na
  tela do carrinho. Fora delas, o carrinho só pode ser visto, não alterado. É o que `origemDaLista`
  indica (`site` ou `armazenamento`). A tela de uma compra é ignorada: lá, `listaApostas` são os
  jogos comprados, que continuam na tela depois que o carrinho esvazia.
- **Lotomania:** o site guarda a dezena 00 como `100`. O resumo das apostas converte para 0.
- **Mega-Sena e Mega da Virada** usam a mesma classe de volante. A rota do site
  (`mega-sena/especial`) e o nome da aposta separam as duas (`apostaEhDaRota`, em
  `lib/loterias.js`).

## O painel

`sidepanel.js` lê o estado da aba a cada poucos segundos e quando a aba muda ou termina de
carregar. Durante uma operação (incluir ou remover), essas leituras param e os botões ficam
desligados.

- **Texto por loteria:** a chave é a rota do site (`quina`, `mega-sena/especial`…). Os textos
  ficam em `chrome.storage.local.rascunhos`.
- **Prévia:** `interpretarJogos` (em `lib/jogos.js`) devolve, para cada linha, as dezenas, os erros
  e os avisos, usando as regras do volante aberto e os jogos que já estão no carrinho daquele
  concurso.
- **Formatação ao colar:** só em eventos de colar ou soltar (`insertFromPaste`,
  `insertFromDrop`), para não atrapalhar quem digita.
- **Confirmação:** um `<dialog>` do próprio painel (`confirmar()`), em vez de `window.confirm`.

## Dependência do site

A extensão depende de detalhes do site que podem mudar: as classes e os ids do volante, os nomes
no escopo do AngularJS (`removerAposta`, `listaApostas`), os ids dos botões (`limparvolante`,
`colocarnocarrinho`, `aumentarnumero`) e as rotas. Quando algo assim muda, o teste de ponta a ponta
([desenvolvimento](desenvolvimento.md#teste-de-ponta-a-ponta)) costuma mostrar onde.
