// This Source Code Form is subject to the terms of the Mozilla Public
// License, v. 2.0. If a copy of the MPL was not distributed with this
// file, You can obtain one at https://mozilla.org/MPL/2.0/.

// Gera as imagens da documentação (docs/imagens/) no site real, sem login, num Chromium
// descartável. Coloca dois jogos no carrinho para as capturas e tira os dois no fim.
// Nada é pago: o carrinho sem login fica só no navegador de teste.
// Uso: node capturas.mjs --aceitar-termos [--visivel]
//      node capturas.mjs --sem-site   (painel de verdade, dados de exemplo no lugar do site;
//                                      na visão geral, mantém a foto do site que já existe)
// Precisa do ImageMagick (comando "magick") para montar as imagens compostas.
import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { simularSite } from './site-simulado.mjs';

const aqui = path.dirname(fileURLToPath(import.meta.url));
const extensao = path.resolve(aqui, '../caixa-apostas-extension');
const saida = path.resolve(aqui, '../docs/imagens');
const visivel = process.argv.includes('--visivel');
const aceitarTermos = process.argv.includes('--aceitar-termos');
const semSite = process.argv.includes('--sem-site');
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

  const site = semSite ? null : await contexto.newPage();
  if (site) {
    await site.goto(SITE + 'mega-sena/especial', { waitUntil: 'domcontentloaded' });
    // Um perfil novo passa pelos termos de uso (idade) e, em dias de muito movimento, por uma
    // sala de espera em outro endereço. Espera a vez, sem recarregar, até chegar ao volante.
    const limite = Date.now() + 20 * 60000;
    const visivelNoSite = (seletor) => site.locator(seletor).first().isVisible().catch(() => false);
    let aceitou = false;
    let naFila = false;
    while (!(await visivelNoSite('ul.escolhe-numero a#n01'))) {
      if (Date.now() > limite) throw new Error('O volante não abriu em 20 minutos. Última página: ' + site.url());
      const fila = !site.url().startsWith(SITE);
      if (fila !== naFila) console.log(fila ? 'na sala de espera do site…' : 'saiu da sala de espera');
      naFila = fila;
      if (!fila && await visivelNoSite('#botaosim')) {
        if (!aceitarTermos) throw new Error('O site pediu a confirmação de idade. Rode com --aceitar-termos.');
        await site.waitForTimeout(3000);   // o site pode mandar para a sala de espera logo depois de abrir
        await site.getByRole('button', { name: 'Rejeitar' }).click({ timeout: 2000 }).catch(() => {});
        aceitou = await site.click('#botaosim', { timeout: 3000 }).then(() => true, () => false);
        if (aceitou) await site.waitForTimeout(1500);
      }
      if (aceitou && site.url().startsWith(SITE) && !site.url().endsWith('#/mega-sena/especial')
        && !(await visivelNoSite('#botaosim'))) {
        await site.goto(SITE + 'mega-sena/especial', { waitUntil: 'domcontentloaded' }).catch(() => {});
      }
      await site.waitForTimeout(2000);
    }
    await site.waitForTimeout(1500);
  }

  const painel = await contexto.newPage();
  await painel.setViewportSize({ width: LARGURA_PAINEL, height: 860 });
  if (semSite) await painel.addInitScript(simularSite);
  await painel.goto(`chrome-extension://${id}/sidepanel/sidepanel.html`);
  await painel.waitForFunction(() => /concurso/.test(document.getElementById('status').textContent), null, { timeout: 20000 });

  const irPara = async (rota, nome) => {
    if (semSite) await painel.evaluate((r) => window.__irPara(r), rota);
    else await site.goto(SITE + rota);
    await painel.waitForTimeout(semSite ? 0 : 1000);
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
  await painel.screenshot({ path: tmp('painel.png') });
  if (site) {
    await site.screenshot({ path: tmp('site.png') });
    magick(tmp('site.png'), tmp('painel.png'), '+append', '-resize', '1600x', '+repage', img('visao-geral.png'));
  } else {
    // Reaproveita a foto do site (1219 pixels à esquerda) sem redimensionar de novo.
    magick(img('visao-geral.png'), '-crop', '1219x819+0+0', '+repage', '(', tmp('painel.png'), '-resize', '381x819!', ')',
      '+append', '+repage', img('visao-geral.png'));
  }

  // 3. Jogos aleatórios: cinco gerados na Quina (só o texto; nada vai para o carrinho).
  await irPara('quina', 'Quina');
  await painel.fill('#qtdGerar', '5');
  await painel.click('#gerar');
  await painel.waitForFunction(() => document.querySelectorAll('#previa li').length === 5, null, { timeout: 10000 });
  await painel.evaluate(() => document.activeElement.blur());
  const secao = await painel.locator('section').first().boundingBox();
  await painel.screenshot({ path: img('gerar-jogos.png'), fullPage: true,
    clip: { x: 0, y: 0, width: LARGURA_PAINEL, height: Math.ceil(secao.y + secao.height + 10) } });
  await painel.fill('#texto', '');
  await irPara('mega-sena/especial', 'Virada');

  // 4. Carrinho depois de incluir.
  await painel.click('#incluir');
  await painel.waitForFunction(() => /incluído/.test(document.getElementById('progressoTexto').textContent), null, { timeout: 90000 });
  await painel.waitForFunction(() => document.querySelectorAll('#carrinho li:not(.vazio)').length === 2, null, { timeout: 20000 });
  await painel.waitForTimeout(600);   // fim da animação da barra
  await fotoPainel(img('carrinho.png'));

  // 5. Outra loteria: texto próprio e atalho com lixeira para a Mega da Virada.
  await irPara('quina', 'Quina');
  await colar('5, 10, 15, 20, 25\n2 14 33 47 61 70');
  await fotoPainel(img('outra-loteria.png'));

  // 6. Confirmação da lixeira (cancelada: nada é apagado).
  await painel.click('#outrosRascunhos .rascunho[data-loteria="mega-sena"] button.lixeira');
  await painel.waitForSelector('#confirmacao[open]');
  await painel.waitForTimeout(300);
  await painel.screenshot({ path: img('confirmar-lixeira.png') });
  await painel.click('#confirmacao button[value="cancelar"]');

  // 7. Loteria não suportada.
  await irPara('mais-milionaria', 'Milionária');
  await painel.screenshot({ path: img('loteria-nao-suportada.png'), clip: { x: 0, y: 0, width: LARGURA_PAINEL, height: 420 } });

  // 8. Cabeçalho na cor de cada loteria.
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
  if (site) console.log('carrinho do site no fim:', (await site.textContent('#carrinho')).trim());
  console.log('imagens em', saida + ':\n  ' + fs.readdirSync(saida).join('\n  '));
} finally {
  await contexto.close();
  fs.rmSync(perfil, { recursive: true, force: true });
  fs.rmSync(pedacos, { recursive: true, force: true });
}
