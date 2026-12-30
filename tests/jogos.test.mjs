// This Source Code Form is subject to the terms of the Mozilla Public
// License, v. 2.0. If a copy of the MPL was not distributed with this
// file, You can obtain one at https://mozilla.org/MPL/2.0/.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { interpretarJogos, jogosParaIncluir, jogosComoTexto, chaveJogo, formatarTexto, gerarJogos } from '../caixa-apostas-extension/lib/jogos.js';
import { rotaDaUrl, situacaoDaRota, apostaEhDaRota } from '../caixa-apostas-extension/lib/loterias.js';

const faixa = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const MEGA = { min: 6, max: 20, dezenas: faixa(1, 60) };
const LOTOMANIA = { min: 50, max: 50, dezenas: [...faixa(1, 99), 0] };

test('aceita separadores variados e ignora linhas sem números', () => {
  const j = interpretarJogos('07 19 34 41 52 58\n\n03,26,38,45,49,60\nobs: nada aqui\n11-23-36-44-53-59\t\n5.17.32.40.47.56', MEGA);
  assert.equal(j.length, 4);
  assert.deepEqual(j[0].numeros, [7, 19, 34, 41, 52, 58]);
  assert.deepEqual(j[3].numeros, [5, 17, 32, 40, 47, 56]);
  assert.deepEqual(j[2].linha, 5);
  assert.ok(j.every((x) => !x.erros.length));
});

test('ordena as dezenas e aceita jogos de até 20 dezenas', () => {
  const [j] = interpretarJogos('60 1 30 2 59 3 4', MEGA);
  assert.deepEqual(j.numeros, [1, 2, 3, 4, 30, 59, 60]);
  assert.equal(j.erros.length, 0);
});

test('aponta dezena repetida, fora do volante e quantidade errada', () => {
  const j = interpretarJogos('1 2 3 4 5 5\n1 2 3 4 5 61\n1 2 3 4 5', MEGA);
  assert.match(j[0].erros.join(), /repetida: 05/);
  assert.match(j[1].erros.join(), /fora do volante: 61/);
  assert.match(j[2].erros.join(), /5 dezenas; este jogo aceita de 6 a 20/);
});

test('avisa jogos repetidos no texto e já no carrinho, e não os inclui por padrão', () => {
  const texto = '1 2 3 4 5 6\n6 5 4 3 2 1\n10 20 30 40 50 60\n7 8 9 10 11 12';
  const j = interpretarJogos(texto, MEGA, [chaveJogo([10, 20, 30, 40, 50, 60])]);
  assert.match(j[1].avisos.join(), /igual à linha 1/);
  assert.match(j[2].avisos.join(), /já está no carrinho/);
  assert.deepEqual(jogosParaIncluir(j).map((x) => x.linha), [1, 4]);
  assert.deepEqual(jogosParaIncluir(j, { incluirRepetidos: true }).map((x) => x.linha), [1, 2, 3, 4]);
});

test('Lotomania: 100 vira 00', () => {
  const nums = [...faixa(51, 99), 100];
  const [j] = interpretarJogos(nums.join(' '), LOTOMANIA);
  assert.equal(j.erros.length, 0, j.erros.join());
  assert.equal(j.numeros[0], 0);
  assert.equal(j.numeros.length, 50);
});

test('Lotomania: 100 e 00 no mesmo jogo é dezena repetida', () => {
  const [j] = interpretarJogos([0, ...faixa(52, 99), 100].join(' '), LOTOMANIA);
  assert.match(j.erros.join(), /repetida: 00/);
});

test('fora da Lotomania, 100 continua inválido', () => {
  const [j] = interpretarJogos('1 2 3 4 5 100', MEGA);
  assert.match(j.erros.join(), /fora do volante: 100/);
});

test('sem regras (volante fechado) só separa os números', () => {
  const [j] = interpretarJogos('1 2 3', null);
  assert.deepEqual(j.numeros, [1, 2, 3]);
  assert.equal(j.erros.length, 0);
});

test('jogosComoTexto formata com dois dígitos', () => {
  assert.equal(jogosComoTexto([[19, 7, 0], [60, 1]]), '00 07 19\n01 60');
});

test('vírgulas, com ou sem zero à esquerda e com ou sem espaço', () => {
  const j = interpretarJogos('07,19,34,41,52,58\n7,19,34,41,52,58\n3, 26, 38, 45, 49, 60\n05 ,9,014,29,39,50', MEGA);
  assert.deepEqual(j[0].numeros, [7, 19, 34, 41, 52, 58]);
  assert.equal(j[0].chave, j[1].chave);
  assert.deepEqual(j[2].numeros, [3, 26, 38, 45, 49, 60]);
  assert.deepEqual(j[3].numeros, [5, 9, 14, 29, 39, 50]);
  assert.ok(j.every((x) => !x.erros.length));
  assert.match(j[1].avisos.join(), /igual à linha 1/);
});

test('formatarTexto: ordena, põe dois dígitos, um espaço e tira linhas sem números', () => {
  const colado = '58, 7,19 ,34;41-52\r\n\nobs: segunda\n 3 26 38 45 49 60 11 \n';
  assert.equal(formatarTexto(colado, MEGA), '07 19 34 41 52 58\n03 11 26 38 45 49 60');
});

test('formatarTexto mantém repetidas e fora do volante, para a prévia apontar', () => {
  assert.equal(formatarTexto('5 5 61 1', MEGA), '01 05 05 61');
});

test('formatarTexto na Lotomania troca 100 por 00 (e não fora dela)', () => {
  assert.equal(formatarTexto('100, 99, 1', LOTOMANIA), '00 01 99');
  assert.equal(formatarTexto('100 1', MEGA), '01 100');
  assert.equal(formatarTexto('100 1', null), '01 100');
});

test('rota e situação da tela do site', () => {
  const site = 'https://www.loteriasonline.caixa.gov.br/silce-web/#/';
  assert.equal(rotaDaUrl(site + 'mega-sena/especial'), 'mega-sena/especial');
  assert.equal(rotaDaUrl(site + 'quina?x=1'), 'quina');
  assert.equal(rotaDaUrl('https://www.loteriasonline.caixa.gov.br/silce-web/'), '');
  assert.equal(situacaoDaRota('mega-sena/especial').nome, 'Mega da Virada');
  assert.equal(situacaoDaRota('lotomania').tipo, 'suportada');
  assert.ok(situacaoDaRota('timemania').nota);
  for (const r of ['mais-milionaria', 'super-sete', 'loteca', 'combos']) assert.equal(situacaoDaRota(r).tipo, 'nao-suportada', r);
  for (const r of ['', 'home', 'carrinho', 'faq']) assert.equal(situacaoDaRota(r).tipo, 'outra', r);
});

test('apostaEhDaRota separa Mega-Sena e Mega da Virada e confere a classe', () => {
  const virada = { classe: 'mega-sena', jogo: 'Mega da Virada' };
  const mega = { classe: 'mega-sena', jogo: 'Mega-Sena' };
  const quina = { classe: 'quina', jogo: 'Quina' };
  assert.ok(apostaEhDaRota(virada, 'mega-sena/especial'));
  assert.ok(!apostaEhDaRota(virada, 'mega-sena'));
  assert.ok(apostaEhDaRota(mega, 'mega-sena'));
  assert.ok(!apostaEhDaRota(mega, 'mega-sena/especial'));
  assert.ok(apostaEhDaRota(quina, 'quina'));
  assert.ok(!apostaEhDaRota(quina, 'lotofacil'));
  assert.ok(apostaEhDaRota({ jogo: 'Dupla-Sena' }, 'dupla-sena'), 'sem classe, pelo nome');
  assert.ok(!apostaEhDaRota({ jogo: 'Lotofácil' }, 'dupla-sena'));
});

test('gerarJogos: jogos válidos, com o mínimo de dezenas e sem repetir', () => {
  for (const regras of [MEGA, LOTOMANIA]) {
    const gerados = gerarJogos(100, regras);
    assert.equal(gerados.length, 100);
    const lidos = interpretarJogos(jogosComoTexto(gerados), regras);
    assert.ok(lidos.every((j) => !j.erros.length && !j.avisos.length && j.numeros.length === regras.min));
  }
});

test('gerarJogos não devolve jogos já usados e para quando acabam', () => {
  const regras = { min: 2, max: 2, dezenas: [1, 2, 3] };
  assert.deepEqual(gerarJogos(5, regras, ['1-2', '1-3']), [[2, 3]]);
  assert.deepEqual(gerarJogos(5, regras, ['1-2', '1-3', '2-3']), []);
});
