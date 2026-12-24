// This Source Code Form is subject to the terms of the Mozilla Public
// License, v. 2.0. If a copy of the MPL was not distributed with this
// file, You can obtain one at https://mozilla.org/MPL/2.0/.

// Teste de ponta a ponta no site real (sem login): carrega a extensão num Chromium,
// abre o volante da Mega-Sena, cola jogos no painel, coloca no carrinho, confere a
// lista e remove tudo. Nada é pago: o carrinho sem login fica só no navegador de teste,
// que é descartado no fim.
// Uso: node painel.mjs [--visivel] [--aceitar-termos] [rota]   (rota padrão: mega-sena/especial)
import { chromium } from 'playwright';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const aqui = path.dirname(fileURLToPath(import.meta.url));
const extensao = path.resolve(aqui, '../caixa-apostas-extension');
const visivel = process.argv.includes('--visivel');
const aceitarTermos = process.argv.includes('--aceitar-termos');
const rota = process.argv.slice(2).find((a) => !a.startsWith('--')) || 'mega-sena/especial';
const perfil = fs.mkdtempSync(path.join(os.tmpdir(), 'pw-caixa-'));

const contexto = await chromium.launchPersistentContext(perfil, {
  channel: 'chromium',
  headless: !visivel,
  locale: 'pt-BR',
  viewport: { width: 1280, height: 900 },
  permissions: ['clipboard-read', 'clipboard-write'],
  args: [`--disable-extensions-except=${extensao}`, `--load-extension=${extensao}`],
});

let falhas = 0;
const conferir = (cond, texto) => {
  console.log(`${cond ? 'ok  ' : 'FALHA'} ${texto}`);
  if (!cond) falhas++;
};

try {
  let [worker] = contexto.serviceWorkers();
  if (!worker) worker = await contexto.waitForEvent('serviceworker', { timeout: 15000 });
  const id = new URL(worker.url()).host;

  const site = await contexto.newPage();
  const errosSite = [];
  site.on('pageerror', (e) => errosSite.push(e.message));
  await site.goto(`https://www.loteriasonline.caixa.gov.br/silce-web/#/${rota}`, { waitUntil: 'domcontentloaded' });
  // Um perfil novo cai na pergunta de idade dos termos de uso e no aviso de cookies.
  // Só respondemos com --aceitar-termos (cookies: sempre "Rejeitar").
  const chegou = await Promise.race([
    site.waitForSelector('ul.escolhe-numero a#n01', { timeout: 60000 }).then(() => 'volante'),
    site.waitForURL(/termos-de-uso/, { timeout: 60000 }).then(() => 'termos'),
  ]);
  if (chegou === 'termos') {
    if (!aceitarTermos) {
      throw new Error('O site pediu a confirmação de idade (termos de uso). Rode de novo com --aceitar-termos para o teste responder "Sim" e rejeitar os cookies.');
    }
    await site.getByRole('button', { name: 'Rejeitar' }).click({ timeout: 10000 }).catch(() => {});
    await site.click('#botaosim', { timeout: 10000 });
    await site.waitForTimeout(1500);
    await site.goto(`https://www.loteriasonline.caixa.gov.br/silce-web/#/${rota}`, { waitUntil: 'domcontentloaded' });
    await site.waitForSelector('ul.escolhe-numero a#n01', { timeout: 60000 });
  }
  await site.waitForTimeout(1500);

  const painel = await contexto.newPage();
  const errosPainel = [];
  painel.on('pageerror', (e) => errosPainel.push(e.message));
  painel.on('console', (m) => { if (m.type() === 'error') errosPainel.push(m.text()); });
  await painel.goto(`chrome-extension://${id}/sidepanel/sidepanel.html`);

  await painel.waitForFunction(() => /concurso/.test(document.getElementById('status').textContent), null, { timeout: 20000 });
  console.log('status:', await painel.textContent('#status'));

  // Cola: dois válidos (um com vírgulas e sem zero à esquerda, um com 7 dezenas),
  // um repetido, um inválido e uma linha de texto.
  const texto = [
    '7,19,34,41,52,58',
    '03 26 38 45 49 60 11',
    '07 19 34 41 52 58',
    '1 2 3 4 5 61',
    'linha sem números',
  ].join('\n');
  // Cola de verdade (Ctrl+V), para o painel formatar o texto.
  const colar = async (t) => {
    await painel.bringToFront();
    await painel.evaluate((t) => navigator.clipboard.writeText(t), t);
    await painel.focus('#texto');
    await painel.keyboard.press('ControlOrMeta+A');
    await painel.keyboard.press('ControlOrMeta+V');
    await painel.waitForTimeout(300);
  };
  await colar(texto);
  const formatado = await painel.inputValue('#texto');
  console.log('texto depois de colar:\n  ' + formatado.split('\n').join('\n  '));
  conferir(formatado === '07 19 34 41 52 58\n03 11 26 38 45 49 60\n07 19 34 41 52 58\n01 02 03 04 05 61',
    'texto colado formatado (ordem, dois dígitos, sem a linha de texto)');
  const previa = await painel.$$eval('#previa li', (lis) => lis.map((li) => li.innerText.replace(/\s+/g, ' ').trim()));
  console.log('prévia:\n  ' + previa.join('\n  '));
  conferir(previa.length === 4, 'prévia com 4 jogos');
  conferir(/igual à linha 1/.test(previa[2]), 'repetido apontado');
  conferir(/fora do volante: 61/.test(previa[3]), 'dezena 61 apontada');
  conferir((await painel.textContent('#incluir')) === 'Colocar 2 no carrinho', 'botão oferece incluir 2');

  await painel.click('#incluir');
  await painel.waitForFunction(() => /incluído/.test(document.getElementById('progressoTexto').textContent), null, { timeout: 90000 });
  console.log('resultado:', await painel.textContent('#progressoTexto'));
  console.log('registro:\n  ' + (await painel.$$eval('#registro li', (l) => l.map((x) => x.textContent))).join('\n  '));
  conferir((await painel.textContent('#progressoTexto')).startsWith('2 incluído(s)'), '2 jogos incluídos');

  const noSite = await site.textContent('#carrinho');
  conferir(noSite.trim() === '2', `contador do site = 2 (está ${noSite.trim()})`);

  const carrinho = await painel.$$eval('#carrinho li', (lis) => lis.map((li) => li.innerText.replace(/\s+/g, ' ').trim()));
  console.log('carrinho no painel:\n  ' + carrinho.join('\n  '));
  conferir(carrinho.length === 2, 'painel lista 2 apostas');
  conferir(carrinho.some((c) => /03 11 26 38 45 49 60/.test(c) && /R\$\s?42,00/.test(c)), 'aposta de 7 dezenas por R$ 42,00');
  conferir(/R\$\s?48,00/.test(await painel.textContent('#total')), 'total R$ 48,00');

  // Cada loteria tem o seu texto; a +Milionária não é suportada.
  const irPara = async (rota, esperar) => {
    await site.goto(`https://www.loteriasonline.caixa.gov.br/silce-web/#/${rota}`);
    await painel.waitForFunction(esperar, null, { timeout: 30000 });
  };
  const textoVirada = await painel.inputValue('#texto');
  await irPara('quina', () => /Quina/.test(document.getElementById('loteriaAtual').textContent));
  conferir((await painel.inputValue('#texto')) === '', 'Quina começa com o texto vazio');
  conferir(/Mega da Virada · 4 jogos/.test(await painel.textContent('#outrosRascunhos')), 'atalho para o texto da Mega da Virada');
  conferir((await painel.getAttribute('header', 'data-loteria')) === 'quina', 'cabeçalho com a cor da Quina');
  await colar('5 10 15 20 25');
  conferir((await painel.inputValue('#texto')) === '05 10 15 20 25', 'texto da Quina formatado');
  await irPara('mais-milionaria', () => !document.getElementById('avisoLoteria').hidden);
  const aviso = await painel.textContent('#avisoLoteria');
  console.log('aviso:', aviso);
  conferir(/não é suportada/.test(aviso), 'aviso de loteria não suportada');
  conferir(await painel.isDisabled('#texto'), 'caixa de texto desligada na +Milionária');
  conferir(/Quina · 1 jogo/.test(await painel.textContent('#outrosRascunhos')), 'atalho para o texto da Quina');
  // Lixeira do rascunho da Quina: cancelar mantém, confirmar apaga.
  const lixeiraQuina = '#outrosRascunhos .rascunho[data-loteria="quina"] button.lixeira';
  await painel.click(lixeiraQuina);
  await painel.waitForSelector('#confirmacao[open]');
  const pergunta = await painel.textContent('#confirmacaoTexto');
  console.log('confirmação:', pergunta);
  conferir(/Limpar o jogo colado da Quina\?/.test(pergunta), 'lixeira pergunta antes de limpar');
  if (process.env.CAPTURA) await painel.screenshot({ path: process.env.CAPTURA });
  await painel.click('#confirmacao button[value="cancelar"]');
  await painel.waitForSelector('#confirmacao:not([open])', { state: 'attached' });
  conferir(/Quina · 1 jogo/.test(await painel.textContent('#outrosRascunhos')), 'cancelar mantém o texto da Quina');
  await painel.click(lixeiraQuina);
  await painel.click('#confirmacao button[value="ok"]');
  await painel.waitForSelector('#confirmacao:not([open])', { state: 'attached' });
  const apagou = await painel.waitForFunction(() => !/Quina/.test(document.getElementById('outrosRascunhos').textContent), null, { timeout: 5000 })
    .then(() => true, () => false);
  conferir(apagou, 'confirmar apaga o texto da Quina');
  conferir(/Mega da Virada · 4 jogos/.test(await painel.textContent('#outrosRascunhos')), 'texto da Mega da Virada continua');
  await painel.click('#outrosRascunhos button:has-text("Mega da Virada")');
  await painel.waitForFunction(() => /Mega da Virada/.test(document.getElementById('loteriaAtual').textContent), null, { timeout: 30000 });
  await site.waitForSelector('ul.escolhe-numero a#n01', { timeout: 60000 });
  conferir((await painel.inputValue('#texto')) === textoVirada, 'atalho volta à Mega da Virada com o texto dela');
  conferir(site.url().endsWith('#/mega-sena/especial'), 'o site foi para o volante da Mega da Virada');
  await painel.waitForFunction(() => document.querySelectorAll('#carrinho li:not(.vazio)').length === 2, null, { timeout: 20000 });

  // Agora o texto colado repete jogos do carrinho: nada a incluir, e "tirar" oferece 2.
  await painel.fill('#texto', texto);
  await painel.waitForTimeout(300);
  conferir(await painel.isDisabled('#incluir'), 'nada a incluir quando já estão no carrinho');

  // Remove um pelo texto colado e o outro pela seleção.
  await painel.fill('#texto', '7 19 34 41 52 58');
  await painel.waitForTimeout(300);
  await painel.click('#removerColados');
  await painel.waitForFunction(() => /removida/.test(document.getElementById('progressoTexto').textContent), null, { timeout: 60000 });
  conferir((await painel.textContent('#progressoTexto')).startsWith('1 removida'), 'removido 1 pelo texto colado');

  // Lixeira com jogo no carrinho: o texto da Virada volta a ter os 4 jogos (1 ainda no
  // carrinho); na Quina, a lixeira da Virada apaga o texto e tira esse jogo do carrinho.
  await painel.fill('#texto', textoVirada);
  await painel.waitForTimeout(300);
  await site.goto('https://www.loteriasonline.caixa.gov.br/silce-web/#/quina');
  await site.waitForSelector('ul.escolhe-numero a#n01', { timeout: 60000 });
  await painel.waitForFunction(() => /Quina/.test(document.getElementById('loteriaAtual').textContent), null, { timeout: 30000 });
  await painel.waitForFunction(() => document.querySelectorAll('#carrinho li:not(.vazio)').length === 1, null, { timeout: 20000 });
  await painel.click('#outrosRascunhos .rascunho[data-loteria="mega-sena"] button.lixeira');
  await painel.waitForSelector('#confirmacao[open]');
  const detalhe = await painel.textContent('#confirmacaoDetalhe');
  console.log('confirmação:', await painel.textContent('#confirmacaoTexto'), '/', detalhe, '/', await painel.textContent('#confirmacaoOk'));
  conferir(/1 está no carrinho e sai de lá também/.test(detalhe), 'lixeira avisa que tira 1 do carrinho');
  conferir((await painel.textContent('#confirmacaoOk')) === 'Limpar e tirar 1 do carrinho', 'botão diz que tira do carrinho');
  if (process.env.CAPTURA2) await painel.screenshot({ path: process.env.CAPTURA2 });
  await painel.click('#confirmacao button[value="ok"]');
  await painel.waitForFunction(() => /removida/.test(document.getElementById('progressoTexto').textContent)
    && document.querySelectorAll('#carrinho li.vazio').length === 1, null, { timeout: 60000 });
  conferir((await painel.textContent('#progressoTexto')).startsWith('1 removida'), 'lixeira tirou 1 do carrinho');
  conferir(!/Mega da Virada/.test(await painel.textContent('#outrosRascunhos')), 'lixeira apagou o texto da Virada');
  conferir((await site.textContent('#carrinho')).trim() === '0', 'carrinho do site vazio no fim');

  conferir(!errosPainel.length, 'painel sem erros' + (errosPainel.length ? ': ' + errosPainel.join(' | ') : ''));
  if (visivel) await painel.waitForTimeout(3000);
} catch (e) {
  falhas++;
  console.log('FALHA', e.message.split('\n')[0]);
} finally {
  await contexto.close();
  fs.rmSync(perfil, { recursive: true, force: true });
}

console.log(falhas ? `\n${falhas} falha(s)` : '\ntudo certo');
process.exitCode = falhas ? 1 : 0;
