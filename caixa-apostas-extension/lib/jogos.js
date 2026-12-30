// This Source Code Form is subject to the terms of the Mozilla Public
// License, v. 2.0. If a copy of the MPL was not distributed with this
// file, You can obtain one at https://mozilla.org/MPL/2.0/.

// Interpretação e validação dos jogos colados pelo usuário.
// Módulo puro (sem APIs do Chrome), usado pelo painel e pelos testes em Node.

/**
 * Regras do volante aberto no site, lidas da própria página.
 * @typedef {{min: number, max: number, dezenas: number[]}} Regras
 *   min/max: quantidade de dezenas permitida por jogo;
 *   dezenas: números que existem no volante (ex.: 1..60, ou 0..99 na Lotomania).
 */

/** Chave canônica de um jogo: dezenas em ordem crescente, separadas por "-". */
export function chaveJogo(numeros) {
  return [...numeros].sort((a, b) => a - b).join('-');
}

/** Formata uma dezena com dois dígitos ("7" -> "07", 0 -> "00"). */
export function formatarDezena(n) {
  return String(n).padStart(2, '0');
}

/**
 * Lê o texto colado: um jogo por linha, dezenas separadas por qualquer coisa que
 * não seja dígito (espaço, vírgula, ponto, traço, tabulação...). Linhas sem números
 * são ignoradas. Retorna um item por linha com números, para mostrar na prévia.
 *
 * @param {string} texto
 * @param {Regras|null} regras  sem regras (volante fechado) só separa os números.
 * @param {Iterable<string>} [chavesNoCarrinho]  jogos que já estão no carrinho.
 */
export function interpretarJogos(texto, regras, chavesNoCarrinho = []) {
  const noCarrinho = new Set(chavesNoCarrinho);
  const validas = regras ? new Set(regras.dezenas) : null;
  // Na Lotomania o volante tem 00..99; quem digita "100" quer dizer "00".
  const cemViraZero = !!(validas && validas.has(0) && !validas.has(100));
  const vistos = new Map();
  const jogos = [];

  String(texto ?? '').split(/\r?\n/).forEach((linha, i) => {
    const pedacos = linha.match(/\d+/g);
    if (!pedacos) return;
    const erros = [];
    const avisos = [];

    let numeros = pedacos.map((p) => parseInt(p, 10));
    if (cemViraZero) numeros = numeros.map((n) => (n === 100 ? 0 : n));

    const repetidas = numeros.filter((n, j) => numeros.indexOf(n) !== j);
    if (repetidas.length) {
      erros.push(`dezena repetida: ${[...new Set(repetidas)].map(formatarDezena).join(', ')}`);
    }
    numeros = [...new Set(numeros)].sort((a, b) => a - b);

    if (validas) {
      const fora = numeros.filter((n) => !validas.has(n));
      if (fora.length) {
        erros.push(`fora do volante: ${fora.map(formatarDezena).join(', ')}`);
      }
      if (numeros.length < regras.min || numeros.length > regras.max) {
        const faixa = regras.min === regras.max ? `${regras.min}` : `de ${regras.min} a ${regras.max}`;
        erros.push(`${numeros.length} dezenas; este jogo aceita ${faixa}`);
      }
    }

    const chave = chaveJogo(numeros);
    if (vistos.has(chave)) {
      avisos.push(`repetido (igual à linha ${vistos.get(chave)})`);
    } else {
      vistos.set(chave, i + 1);
    }
    if (noCarrinho.has(chave)) avisos.push('já está no carrinho');

    jogos.push({ linha: i + 1, original: linha.trim(), numeros, chave, erros, avisos });
  });

  return jogos;
}

/**
 * Deixa o texto colado apresentável: um jogo por linha, dezenas em ordem crescente,
 * com dois dígitos e separadas por um espaço. Linhas sem números saem. Nada é
 * descartado além disso: dezenas repetidas ou fora do volante continuam lá, para a
 * prévia apontar o erro.
 *
 * @param {string} texto
 * @param {Regras|null} regras  com regras da Lotomania, "100" vira "00".
 */
export function formatarTexto(texto, regras) {
  const validas = regras ? new Set(regras.dezenas) : null;
  const cemViraZero = !!(validas && validas.has(0) && !validas.has(100));
  return String(texto ?? '')
    .split(/\r?\n/)
    .map((linha) => linha.match(/\d+/g))
    .filter(Boolean)
    .map((pedacos) => pedacos
      .map((p) => parseInt(p, 10))
      .map((n) => (cemViraZero && n === 100 ? 0 : n))
      .sort((a, b) => a - b)
      .map(formatarDezena)
      .join(' '))
    .join('\n');
}

/**
 * Jogos que devem ir para o carrinho: os válidos, sem repetições dentro do texto e,
 * a menos que se peça, sem os que já estão no carrinho.
 */
export function jogosParaIncluir(jogos, { incluirRepetidos = false } = {}) {
  const usados = new Set();
  return jogos.filter((j) => {
    if (j.erros.length) return false;
    if (!incluirRepetidos) {
      if (usados.has(j.chave)) return false;
      if (j.avisos.includes('já está no carrinho')) return false;
    }
    usados.add(j.chave);
    return true;
  });
}

/** Texto com os jogos, um por linha, dezenas com dois dígitos separadas por espaço. */
export function jogosComoTexto(listaDeNumeros) {
  return listaDeNumeros.map((nums) => [...nums].sort((a, b) => a - b).map(formatarDezena).join(' ')).join('\n');
}

/**
 * Sorteia jogos diferentes entre si, com a quantidade mínima de dezenas do volante
 * (a aposta mais barata). Pode devolver menos que o pedido se não houver tantos.
 *
 * @param {number} quantidade
 * @param {Regras} regras
 * @param {Iterable<string>} [chavesUsadas]  jogos que não devem sair de novo.
 * @returns {number[][]}
 */
export function gerarJogos(quantidade, regras, chavesUsadas = []) {
  const usadas = new Set(chavesUsadas);
  const gerados = [];
  for (let tentativas = quantidade * 20; gerados.length < quantidade && tentativas > 0; tentativas--) {
    const urna = [...regras.dezenas];
    const numeros = [];
    while (numeros.length < regras.min) {
      numeros.push(...urna.splice(Math.floor(Math.random() * urna.length), 1));
    }
    const chave = chaveJogo(numeros);
    if (usadas.has(chave)) continue;
    usadas.add(chave);
    gerados.push(numeros.sort((a, b) => a - b));
  }
  return gerados;
}
