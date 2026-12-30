// This Source Code Form is subject to the terms of the Mozilla Public
// License, v. 2.0. If a copy of the MPL was not distributed with this
// file, You can obtain one at https://mozilla.org/MPL/2.0/.

// Leitura do carrinho pelo pagina.js, com um site de mentira (sem navegador).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const codigo = fs.readFileSync(new URL('../caixa-apostas-extension/content/pagina.js', import.meta.url), 'utf8');

const aposta = (id, ...nums) => ({ id, modalidade: 'QUINA', valor: 3, numerosSelecionados: nums });

// Monta a página com o carrinho e o escopo de uma tela, e devolve a função que pede o estado.
function abrirPagina({ memoria, escopo, navegador = '[]' }) {
  const servicos = { $rootScope: { $$childHead: escopo || null }, $localStorage: memoria };
  let ouvinte;
  let resolver;
  const window = {
    angular: memoria && { element: () => ({ injector: () => ({ get: (n) => servicos[n] }) }) },
    addEventListener: (_tipo, f) => { ouvinte = f; },
    postMessage: (m) => resolver(m.resposta),
  };
  const document = { title: 'Quina', body: {}, getElementById: () => null, querySelector: () => null, querySelectorAll: () => [] };
  vm.runInNewContext(codigo, {
    window, document, setTimeout,
    location: { href: 'https://site/', origin: 'https://site' },
    localStorage: { getItem: () => navegador },
  });
  return () => new Promise((r) => {
    resolver = (resposta) => r(JSON.parse(JSON.stringify(resposta)));
    ouvinte({ source: window, data: { canal: 'caixa-apostas:pedido', id: 1, comando: 'estado' } });
  });
}

test('depois do pagamento, os jogos da tela da compra não contam como carrinho', async () => {
  const comprados = [aposta(1, 1, 2, 3, 4, 5), aposta(2, 6, 7, 8, 9, 10)];
  const memoria = { apostasIncluidas: comprados };
  const estado = abrirPagina({ memoria, escopo: { tela: 'compra', listaApostas: comprados, removerAposta() {} } });
  assert.equal((await estado()).apostas.length, 2);
  memoria.apostasIncluidas = [];
  const r = await estado();
  assert.equal(r.ok, true);
  assert.deepEqual(r.apostas, []);
  assert.equal(r.origemDaLista, 'armazenamento');
});

test('lista parada numa tela não esconde a mudança no carrinho', async () => {
  const memoria = { apostasIncluidas: [aposta(2, 6, 7, 8, 9, 10)] };
  const estado = abrirPagina({ memoria, escopo: { listaApostas: [aposta(1, 1, 2, 3, 4, 5)], removerAposta() {} } });
  const r = await estado();
  assert.deepEqual(r.apostas.map((a) => a.numeros), [[6, 7, 8, 9, 10]]);
  assert.equal(r.origemDaLista, 'site');
});

test('sem o AngularJS, lê a cópia guardada no navegador', async () => {
  const estado = abrirPagina({ navegador: JSON.stringify([aposta(1, 1, 2, 3, 4, 5)]) });
  const r = await estado();
  assert.equal(r.apostas.length, 1);
  assert.equal(r.origemDaLista, 'armazenamento');
});
