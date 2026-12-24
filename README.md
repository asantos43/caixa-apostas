# Apostas CAIXA — colar e gerenciar jogos

Extensão do Chrome (Manifest V3) que abre um painel lateral ao lado do
[Loterias Online da CAIXA](https://www.loteriasonline.caixa.gov.br/silce-web/). Pelo painel você:

- **cola vários jogos de uma vez**, um por linha, e coloca todos no carrinho do site;
- **tira jogos do carrinho**, colando os mesmos números ou marcando na lista;
- **copia** os jogos do carrinho como texto, com duas casas (`03 11 26 …`).

Tudo é feito no próprio site, com os botões e o volante dele. O que o painel faz aparece no
carrinho da CAIXA. **A extensão nunca paga, nunca clica em "Ir para pagamento" e não guarda nem
envia dados.** O pagamento é sempre feito por você, no site.

## Instalar

1. Abra `chrome://extensions`.
2. Ligue o **Modo do desenvolvedor** (canto superior direito).
3. Clique em **Carregar sem compactação** e escolha a pasta `caixa-apostas-extension`.
4. Fixe o ícone da extensão. Um clique nele abre o painel.

Se a aba da CAIXA já estava aberta antes da instalação, recarregue-a (o painel também tenta se
conectar sozinho).

## Usar

1. No site, abra o volante da loteria (Mega-Sena, Mega da Virada, Quina, Lotofácil, Lotomania…).
   O painel mostra qual é, o concurso e quantas dezenas cada jogo aceita.
2. Cole os jogos na caixa **Colar jogos**, um por linha. Qualquer separador serve: espaço,
   vírgula, ponto e vírgula, traço. Também vale com ou sem zero à esquerda:

   ```
   7,19,34,41,52,58
   03 26 38 45 49 60 11
   1; 5; 9; 22; 33; 47
   ```

   Ao colar, o texto é arrumado: um jogo por linha, dezenas em ordem crescente com dois dígitos
   (`07 19 34 41 52 58`), e linhas sem números saem. Na Lotomania, `100` vira `00`. A prévia
   aponta dezena repetida, número fora do volante, quantidade errada, linha repetida e jogo que
   já está no carrinho.

   **Cada loteria tem o seu texto.** Ao trocar de loteria no site, o painel mostra o texto dela,
   e o das outras fica guardado. Botões "Jogos colados em: Quina · 3 jogos" levam o site de
   volta ao volante de uma loteria que tem jogos esperando; a lixeira ao lado apaga esse texto
   e tira do carrinho os jogos dele que estiverem lá, depois de uma confirmação que diz quantos
   saem. Se alguma remoção falhar, o texto fica, para tentar de novo.
3. **Colocar N no carrinho** inclui os jogos válidos um a um. A barra mostra o andamento e
   **Parar** interrompe depois do jogo atual.
4. Para tirar jogos, cole-os e use **Tirar estes do carrinho**, ou marque-os na lista do
   **Carrinho** e use **Remover selecionadas**.

## Limitações

- Loterias suportadas: Mega-Sena, Mega da Virada, Quina, Lotofácil, Dupla Sena, Lotomania,
  Timemania e Dia de Sorte. Na **+Milionária**, **Super Sete**, **Loteca** e nos combos o painel
  avisa que não dá e desliga a caixa de texto: os volantes delas são diferentes (trevos, colunas,
  jogos de futebol).
- Foi testada **sem login**, quando o carrinho fica no navegador. Com login o site guarda o
  carrinho no servidor. A extensão chama as mesmas funções do site, mas esse caso ainda não foi
  conferido.
- **Dia de Sorte** (mês da sorte) e **Timemania** (time do coração) pedem uma escolha que o painel
  não faz. Escolha no site antes de incluir.
- Teimosinha, Surpresinha e bolões ficam por conta do site.
- Para remover, o site precisa estar no volante de uma loteria ou na tela do carrinho. Em outras
  telas o painel só mostra a lista.
- A extensão depende da estrutura atual do site (AngularJS). Se a CAIXA mudar o site, pode parar
  de funcionar.

## Como funciona

- `sidepanel/` é o painel. `lib/jogos.js` interpreta o texto colado (função pura, com testes).
- `content/bridge.js` (mundo isolado) leva os pedidos do painel até a página.
- `content/pagina.js` (mundo da página) usa o volante do site: limpa, ajusta a quantidade de
  dezenas, marca cada número, confere e clica em "Colocar no carrinho". Para remover, chama a
  própria função de exclusão do site.

## Testes

```sh
cd tests
npm install
npm run unit                                  # interpretação do texto colado
node painel.mjs --aceitar-termos [--visivel]  # ponta a ponta no site real, num Chromium descartável
```

O teste de ponta a ponta usa um perfil temporário, sem login. Um perfil novo cai na
confirmação de idade dos termos de uso, e o teste só responde "Sim" (e rejeita os cookies) com
`--aceitar-termos`. Ele inclui dois jogos, confere a lista e o total, remove tudo e descarta o
navegador.
