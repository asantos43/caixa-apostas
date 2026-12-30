# Histórico de versões

## 0.2.0 (2026-12-30)

- Novo: instaladores para Linux, Mac e Windows, que também atualizam, e desinstaladores.
- Novo: **Gerar** acrescenta ao texto jogos aleatórios da loteria aberta, com o mínimo de dezenas.
- Corrigido: depois do pagamento, o painel continuava mostrando os jogos comprados como se ainda
  estivessem no carrinho. Agora a lista vem sempre do carrinho do site.
- Corrigido: a opção "Só com problema (0)" aparecia mesmo sem nenhum problema.

## 0.1.0 (2026-12-23)

Primeira versão pública.

- Painel lateral ao lado do Loterias Online da CAIXA, com ou sem login no site.
- Colar vários jogos de uma vez, com qualquer separador e com ou sem zero à esquerda.
- Texto arrumado ao colar: dezenas em ordem, com dois dígitos. Na Lotomania, `100` vira `00`.
- Prévia com dezena repetida, número fora do volante, quantidade errada, linha repetida e jogo já
  no carrinho, com rolagem e o filtro "Só com problema".
- Colocar no carrinho jogo a jogo, com andamento, botão Parar e registro.
- Tirar do carrinho pelo texto colado ou pela seleção na lista. Copiar os jogos do carrinho.
- Um texto por loteria, com atalhos para voltar ao volante de cada uma.
- Lixeira nos atalhos: apaga o texto e tira do carrinho os jogos dele, com confirmação.
- Cabeçalho na cor da loteria e aviso nas loterias não suportadas (+Milionária, Super Sete,
  Loteca, combos).
- Licença MPL 2.0, documentação com imagens e testes de unidade e de ponta a ponta.
