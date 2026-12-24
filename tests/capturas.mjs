// This Source Code Form is subject to the terms of the Mozilla Public
// License, v. 2.0. If a copy of the MPL was not distributed with this
// file, You can obtain one at https://mozilla.org/MPL/2.0/.

// Gera as imagens da documentação (docs/imagens/) no site real, sem login, num Chromium
// descartável. Coloca dois jogos no carrinho para as capturas e tira os dois no fim.
// Nada é pago: o carrinho sem login fica só no navegador de teste.
// Uso: node capturas.mjs --aceitar-termos [--visivel]
// Precisa do ImageMagick (comando "magick") para montar as imagens compostas.
import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const aqui = path.dirname(fileURLToPath(import.meta.url));
const extensao = path.resolve(aqui, '../caixa-apostas-extension');
const saida = path.resolve(aqui, '../docs/imagens');
const visivel = process.argv.includes('--visivel');
const aceitarTermos = process.argv.includes('--aceitar-termos');
const perfil = fs.mkdtempSync(path.join(os.tmpdir(), 'pw-caixa-'));
const pedacos = fs.mkdtempSync(path.join(os.tmpdir(), 'capturas-'));
const SITE = 'https://www.loteriasonline.caixa.gov.br/silce-web/#/';
const LARGURA_PAINEL = 400;
fs.mkdirSync(saida, { recursive: true });

const contexto = await chromium.launchPersistentContext(perfil, {
  channel: 'chromium',
  headless: !visivel,
  locale: 'pt-BR',
  viewport: { width: 1280, height: 860 },
  deviceScaleFactor: 2,
  permissions: ['clipboard-read', 'clipboard-write'],
  args: [`--disable-extensions-except=${extensao}`, `--load-extension=${extensao}`],
});

const img = (nome) => path.join(saida, nome);
const tmp = (nome) => path.join(pedacos, nome);
const magick = (...args) => execFileSync('magick', args);

try {
  let [worker] = contexto.serviceWorkers();
  if (!worker) worker = await contexto.waitForEvent('serviceworker', { timeout: 15000 });
  const id = new URL(worker.url()).host;

  const site = await contexto.newPage();
  await site.goto(SITE + 'mega-sena/especial', { waitUntil: 'domcontentloaded' });
  const chegou = await Promise.race([
    site.waitForSelector('ul.escolhe-numero a#n01', { timeout: 60000 }).then(() => 'volante'),
    site.waitForURL(/termos-de-uso/, { timeout: 60000 }).then(() => 'termos'),
  ]);
  if (chegou === 'termos') {
    if (!aceitarTermos) throw new Error('O site pediu a confirmação de idade. Rode com --aceitar-termos.');
    await site.getByRole('button', { name: 'Rejeitar' }).click({ timeout: 10000 }).catch(() => {});
    await site.click('#botaosim', { timeout: 10000 });
    await site.waitForTimeout(1500);
    await site.goto(SITE + 'mega-sena/especial', { waitUntil: 'domcontentloaded' });
    await site.waitForSelector('ul.escolhe-numero a#n01', { timeout: 60000 });
  }
  await site.waitForTimeout(1500);

  const painel = await contexto.newPage();
  await painel.setViewportSize({ width: LARGURA_PAINEL, height: 860 });
  await painel.goto(`chrome-extension://${id}/sidepanel/sidepanel.html`);
  await painel.waitForFunction(() => /concurso/.test(document.getElementById('status').textContent), null, { timeout: 20000 });

  const irPara = async (rota, nome) => {
    await site.goto(SITE + rota);
    await site.waitForTimeout(1000);
    await painel.waitForFunction((n) => document.getElementById('loteriaAtual').textContent.includes(n)
      || document.getElementById('status').textContent.includes(n), nome, { timeout: 30000 });
    await painel.waitForTimeout(800);
  };
  const colar = async (t) => {
    await painel.bringToFront();
    await painel.evaluate((t) => navigator.clipboard.writeText(t), t);
    await painel.focus('#texto');
    await painel.keyboard.press('ControlOrMeta+A');
    await painel.keyboard.press('ControlOrMeta+V');
    await painel.waitForTimeout(400);
    await painel.evaluate(() => document.activeElement.blur());
  };
  const fotoPainel = (arquivo) => painel.screenshot({ path: arquivo, fullPage: true });

  // 1. Jogos colados: texto arrumado e prévia apontando problemas.
  await colar(['7,19,34,41,52,58', '03 26 38 45 49 60 11', '07 19 34 41 52 58', '1 2 3 4 5 61'].join('\n'));
  await fotoPainel(img('colar-jogos.png'));

  // 2. Visão geral: site e painel lado a lado, como no Chrome.
  await site.screenshot({ path: tmp('site.png') });
  await painel.screenshot({ path: tmp('painel.png') });
  magick(tmp('site.png'), tmp('painel.png'), '-gravity', 'north', '-background', '#d0d4da',
    '-splice', '0x0', '+append', '-resize', '1600x', img('visao-geral.png'));

  // 3. Carrinho depois de incluir.
  await painel.click('#incluir');
  await painel.waitForFunction(() => /incluído/.test(document.getElementById('progressoTexto').textContent), null, { timeout: 90000 });
  await painel.waitForFunction(() => document.querySelectorAll('#carrinho li:not(.vazio)').length === 2, null, { timeout: 20000 });
  await fotoPainel(img('carrinho.png'));

  // 4. Outra loteria: texto próprio e atalho com lixeira para a Mega da Virada.
  await irPara('quina', 'Quina');
  await colar('5, 10, 15, 20, 25\n2 14 33 47 61 70');
  await fotoPainel(img('outra-loteria.png'));

  // 5. Confirmação da lixeira (cancelada: nada é apagado).
  await painel.click('#outrosRascunhos .rascunho[data-loteria="mega-sena"] button.lixeira');
  await painel.waitForSelector('#confirmacao[open]');
  await painel.waitForTimeout(300);
  await painel.screenshot({ path: img('confirmar-lixeira.png') });
  await painel.click('#confirmacao button[value="cancelar"]');

  // 6. Loteria não suportada.
  await irPara('mais-milionaria', 'Milionária');
  await painel.screenshot({ path: img('loteria-nao-suportada.png'), clip: { x: 0, y: 0, width: LARGURA_PAINEL, height: 420 } });

  // 7. Cabeçalho na cor de cada loteria.
  const cores = [];
  for (const [rota, nome] of [['mega-sena/especial', 'Virada'], ['quina', 'Quina'], ['lotofacil', 'Lotofácil'],
    ['dupla-sena', 'Dupla'], ['lotomania', 'Lotomania'], ['timemania', 'Timemania'], ['dia-de-sorte', 'Dia de Sorte']]) {
    await irPara(rota, nome);
    const arq = tmp(`cor-${cores.length}.png`);
    await painel.locator('header').screenshot({ path: arq });
    cores.push(arq);
  }
  magick(...cores, '-background', 'white', '-splice', '0x6', '-append', '-chop', '0x6', img('cores.png'));

  // Limpeza: tira do carrinho os jogos incluídos para as capturas.
  await irPara('mega-sena/especial', 'Virada');
  await painel.waitForFunction(() => document.querySelectorAll('#carrinho li:not(.vazio)').length === 2, null, { timeout: 20000 });
  await painel.check('#selecionarTodos');
  await painel.click('#removerSelecionados');
  await painel.waitForFunction(() => document.querySelectorAll('#carrinho li.vazio').length === 1, null, { timeout: 60000 });
  console.log('carrinho do site no fim:', (await site.textContent('#carrinho')).trim());
  console.log('imagens em', saida + ':\n  ' + fs.readdirSync(saida).join('\n  '));
} finally {
  await contexto.close();
  fs.rmSync(perfil, { recursive: true, force: true });
  fs.rmSync(pedacos, { recursive: true, force: true });
}
