// This Source Code Form is subject to the terms of the Mozilla Public
// License, v. 2.0. If a copy of the MPL was not distributed with this
// file, You can obtain one at https://mozilla.org/MPL/2.0/.

// Faz as vezes da aba da CAIXA para o painel, com dados de exemplo no formato do comando
// "estado" de content/pagina.js. Roda dentro do painel (addInitScript), antes dos scripts dele.
export function simularSite() {
  const seq = (de, ate) => Array.from({ length: ate - de + 1 }, (_, i) => de + i);
  // rota: [nome no site, classe, mínimo, máximo, concurso, dezenas]
  const VOLANTES = {
    'mega-sena/especial': ['Mega da Virada', 'mega-sena', 6, 20, 3100, seq(1, 60)],
    quina: ['Quina', 'quina', 5, 15, 7195, seq(1, 80)],
    lotofacil: ['Lotofácil', 'lotofacil', 15, 20, 3863, seq(1, 25)],
    'dupla-sena': ['Dupla-Sena', 'dupla-sena', 6, 15, 3049, seq(1, 50)],
    lotomania: ['Lotomania', 'lotomania', 50, 50, 3016, seq(0, 99)],
    timemania: ['Timemania', 'timemania', 10, 10, 2485, seq(1, 80)],
    'dia-de-sorte': ['Dia de Sorte', 'dia-de-sorte', 7, 15, 1381, seq(1, 31)],
    'mais-milionaria': ['+ Milionária', 'mais-milionaria', 6, 12, 419, seq(1, 50)],
  };
  const PRECOS_MEGA = { 6: 6, 7: 42 };
  let rota = 'mega-sena/especial';
  let apostas = [];
  window.__irPara = (nova) => { rota = nova; };

  const comandos = {
    estado() {
      const [jogo, classe, min, max, concurso, dezenas] = VOLANTES[rota];
      return {
        ok: true,
        url: `https://www.loteriasonline.caixa.gov.br/silce-web/#/${rota}`,
        jogo,
        logado: false,
        volante: { classe, min, max, concurso, dezenas, ajustaQuantidade: min !== max },
        quantidadeNoCarrinho: apostas.length,
        origemDaLista: 'site',
        apostas: structuredClone(apostas),
      };
    },
    incluir({ numeros }) {
      const [jogo, classe, , , concurso] = VOLANTES[rota];
      apostas.unshift({
        chave: `${rota}|${numeros.join('-')}`, jogo, modalidade: classe, classe,
        numeros: [...numeros].sort((a, b) => a - b), concurso, valor: PRECOS_MEGA[numeros.length] ?? null, teimosinhas: 0,
      });
      return { ok: true, quantidadeNoCarrinho: apostas.length };
    },
    remover({ chave }) {
      apostas = apostas.filter((a) => a.chave !== chave);
      return { ok: true, quantidadeNoCarrinho: apostas.length };
    },
  };
  chrome.tabs.query = async () => [{ id: 1 }];
  chrome.tabs.sendMessage = async (_aba, { comando, dados }) => comandos[comando](dados || {});
}
