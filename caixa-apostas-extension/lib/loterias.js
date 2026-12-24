// Loterias que a extensão sabe preencher, pela rota do site (o que vem depois de "#/").
// As outras (+Milionária, Super Sete, Loteca...) têm volantes diferentes: trevos,
// colunas, jogos de futebol. Nelas o painel só avisa que não dá.

/** @type {Record<string, {nome: string, nota?: string}>} */
export const LOTERIAS = {
  'mega-sena': { nome: 'Mega-Sena' },
  'mega-sena/especial': { nome: 'Mega da Virada' },
  quina: { nome: 'Quina' },
  lotofacil: { nome: 'Lotofácil' },
  'dupla-sena': { nome: 'Dupla Sena' },
  lotomania: { nome: 'Lotomania' },
  timemania: { nome: 'Timemania', nota: 'Escolha o Time do Coração no site antes de colocar no carrinho.' },
  'dia-de-sorte': { nome: 'Dia de Sorte', nota: 'Escolha o Mês de Sorte no site antes de colocar no carrinho.' },
};

// Telas do site que não são de uma loteria.
const OUTRAS_TELAS = new Set(['', 'home', 'carrinho', 'faq', 'termos-de-uso', '404', 'minha-conta', 'login']);

/** Rota do site a partir da URL: ".../silce-web/#/mega-sena/especial?x=1" -> "mega-sena/especial". */
export function rotaDaUrl(url) {
  const hash = String(url || '').split('#')[1] || '';
  return hash.replace(/^\/+/, '').split(/[?#]/)[0].replace(/\/+$/, '');
}

/**
 * Situação da tela aberta: 'suportada' (com os dados da loteria), 'nao-suportada'
 * (uma loteria que a extensão não preenche) ou 'outra' (início, carrinho...).
 */
export function situacaoDaRota(rota) {
  if (LOTERIAS[rota]) return { tipo: 'suportada', rota, ...LOTERIAS[rota] };
  if (OUTRAS_TELAS.has(rota.split('/')[0])) return { tipo: 'outra', rota };
  return { tipo: 'nao-suportada', rota };
}
