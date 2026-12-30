// This Source Code Form is subject to the terms of the Mozilla Public
// License, v. 2.0. If a copy of the MPL was not distributed with this
// file, You can obtain one at https://mozilla.org/MPL/2.0/.

// Roda no mundo da página (world: MAIN) do Loterias Online da CAIXA, onde enxerga o
// AngularJS do site. Recebe comandos do bridge.js por window.postMessage e responde
// pelo mesmo caminho.
//
// Tudo o que este script faz passa pelo próprio site: marca as dezenas clicando no
// volante, inclui a aposta pelo botão "Colocar no Carrinho" e remove apostas pela
// função removerAposta do site. Ele nunca aciona pagamento.
(() => {
  if (window.__caixaApostasPagina) return;
  window.__caixaApostasPagina = true;

  const CANAL_PEDIDO = 'caixa-apostas:pedido';
  const CANAL_RESPOSTA = 'caixa-apostas:resposta';

  const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
  const visivel = (el) => !!(el && el.offsetParent);

  async function aguardar(condicao, limiteMs, passoMs = 100) {
    const fim = Date.now() + limiteMs;
    for (;;) {
      const v = condicao();
      if (v) return v;
      if (Date.now() >= fim) return null;
      await esperar(passoMs);
    }
  }

  // ---------------------------------------------------------------- volante

  const volanteUl = () => document.querySelector('ul.escolhe-numero');
  const celulas = () => [...document.querySelectorAll('ul.escolhe-numero a[id^="n"]')];

  function vmVolante() {
    const a = celulas()[0];
    if (!a || !window.angular) return null;
    const s = window.angular.element(a).scope();
    return (s && s.vm) || null;
  }

  function idDezena(n) {
    return 'n' + String(n % 100).padStart(2, '0');
  }

  function selecionadasNoVolante() {
    const vm = vmVolante();
    return ((vm && vm.numerosSelecionados) || []).map((x) => parseInt(x, 10) % 100).sort((a, b) => a - b);
  }

  function clicar(id) {
    const el = document.getElementById(id);
    if (!el) return false;
    el.click();
    return true;
  }

  function quantidadeNoCarrinho() {
    const el = document.getElementById('carrinho');
    const n = parseInt(((el && el.textContent) || '').replace(/\D/g, ''), 10);
    return Number.isNaN(n) ? null : n;
  }

  // Avisos do site ("Sua aposta está incompleta...") aparecem num modal da página.
  const alertaAberto = () => [...document.querySelectorAll('.modal-content.msg-alert')].find(visivel) || null;

  function textoDoAlerta(m) {
    const corpo = m.querySelector('.modal-body') || m;
    return corpo.innerText
      .replace(/\s+/g, ' ')
      .replace(/^×\s*(Close\s*)?/, '')
      .replace(/^Loterias Online\s*/, '')
      .replace(/\s*Fechar$/, '')
      .trim();
  }

  async function fecharAlerta() {
    const m = alertaAberto();
    if (!m) return null;
    const texto = textoDoAlerta(m);
    const botao = m.querySelector('button.btn.data-fechar-modal-alerta') || m.querySelector('.data-fechar-modal-alerta');
    if (botao) botao.click();
    await aguardar(() => !alertaAberto(), 3000);
    return texto;
  }

  function nomeDoJogo() {
    return (document.title || '').split(':')[0].trim();
  }

  // ---------------------------------------------------------------- carrinho

  function servicoDoSite(nome) {
    try {
      return window.angular.element(document.body).injector().get(nome) || null;
    } catch {
      return null;
    }
  }

  // O controlador que mostra as apostas (painel "Apostas recentes" no volante, ou a
  // tela do carrinho) tem a função removerAposta e a lista de apostas no escopo.
  // A tela de uma compra usa o mesmo controlador (tela === 'compra'), mas a lista dela
  // são os jogos comprados, não o carrinho: esse escopo não serve.
  function escopoDoCarrinho() {
    const raiz = servicoDoSite('$rootScope');
    if (!raiz) return null;
    let achado = null;
    (function percorrer(s, prof) {
      if (!s || achado || prof > 60) return;
      if (s.tela !== 'compra' && Object.prototype.hasOwnProperty.call(s, 'removerAposta') && typeof s.removerAposta === 'function') {
        const lista = listaDoEscopo(s);
        if (lista) {
          achado = { escopo: s, lista };
          return;
        }
      }
      for (let c = s.$$childHead; c; c = c.$$nextSibling) percorrer(c, prof + 1);
    })(raiz, 0);
    return achado;
  }

  function listaDoEscopo(s) {
    // Na tela do carrinho também existe listaApostasCarrinho, mas ela fica vazia:
    // a lista que vale é listaApostas, nas duas telas.
    const candidatas = [s.listaApostas, s.vm && s.vm.listaApostas, s.listaApostasCarrinho, s.vm && s.vm.listaApostasCarrinho];
    return candidatas.find(Array.isArray) || null;
  }

  // O carrinho de verdade: é daqui que saem o contador do site e as listas das telas.
  // O $localStorage do AngularJS muda na hora; o do navegador, um instante depois.
  function listaDoArmazenamento() {
    const memoria = servicoDoSite('$localStorage');
    if (memoria) return Array.isArray(memoria.apostasIncluidas) ? memoria.apostasIncluidas : [];
    try {
      const v = JSON.parse(localStorage.getItem('ngStorage-apostasIncluidas') || '[]');
      return Array.isArray(v) ? v : [];
    } catch {
      return [];
    }
  }

  function apostasBrutas() {
    // A origem só diz se esta tela permite remover; a lista é sempre a do carrinho.
    return { lista: listaDoArmazenamento(), origem: escopoDoCarrinho() ? 'site' : 'armazenamento' };
  }

  function chaveDaAposta(a) {
    const nums = (a.numerosSelecionados || []).map((x) => parseInt(x, 10)).sort((x, y) => x - y).join('-');
    const concurso = a.concursoAlvo || (a.concursos && a.concursos[0]) || '';
    return [a.id ?? a.idAposta ?? '', a.dataInclusao ?? '', a.modalidade ?? '', concurso, nums].join('|');
  }

  function resumirAposta(a) {
    // Na Lotomania o site guarda a dezena 00 como "100" (e mostra "00").
    const lotomania = /lotomania/i.test(a.modalidade || a.classe || '');
    const numeros = (a.numerosSelecionados || [])
      .map((x) => parseInt(x, 10))
      .map((n) => (lotomania && n === 100 ? 0 : n))
      .sort((x, y) => x - y);
    return {
      chave: chaveDaAposta(a),
      jogo: a.descricaoModalidade || a.tituloJogo || a.modalidade || '',
      modalidade: a.modalidade || '',
      classe: a.classe || a.nomeJogo || '',
      numeros,
      concurso: a.concursoAlvo || (a.concursos && a.concursos[0]) || null,
      valor: typeof a.valor === 'number' ? a.valor : null,
      teimosinhas: a.quantidadeTeimosinhas || 0,
    };
  }

  // ---------------------------------------------------------------- comandos

  function estado() {
    const vm = vmVolante();
    const ul = volanteUl();
    const { lista, origem } = apostasBrutas();
    const botaoLogin = document.getElementById('btnLogin');
    return {
      ok: true,
      url: location.href,
      jogo: nomeDoJogo(),
      logado: !!(botaoLogin && !/acessar/i.test(botaoLogin.textContent || '')),
      volante: vm && ul
        ? {
            classe: ul.className.replace('escolhe-numero', '').trim(),
            min: vm.qtdMinimaAposta,
            max: vm.qtdMaximaAposta,
            concurso: vm.numeroConcurso || null,
            dezenas: celulas().map((a) => parseInt(a.id.slice(1), 10)),
            ajustaQuantidade: !!document.getElementById('aumentarnumero'),
          }
        : null,
      quantidadeNoCarrinho: quantidadeNoCarrinho(),
      origemDaLista: origem,
      apostas: lista.filter((a) => Array.isArray(a.numerosSelecionados)).map(resumirAposta),
    };
  }

  async function incluir({ numeros }) {
    const vm0 = vmVolante();
    if (!vm0) return { ok: false, erro: 'Abra o volante de uma loteria no site antes de incluir jogos.' };
    if (!Array.isArray(numeros) || !numeros.length) return { ok: false, erro: 'Jogo vazio.' };

    await fecharAlerta();
    const n = numeros.length;
    if (n < vm0.qtdMinimaAposta || n > vm0.qtdMaximaAposta) {
      return { ok: false, erro: `Este volante aceita de ${vm0.qtdMinimaAposta} a ${vm0.qtdMaximaAposta} dezenas.` };
    }
    for (const num of numeros) {
      if (!document.getElementById(idDezena(num))) return { ok: false, erro: `A dezena ${num} não existe neste volante.` };
    }

    clicar('limparvolante');
    await esperar(150);

    // O volante só aceita tantas dezenas quanto a quantidade escolhida em "+"/"-".
    for (let i = 0; i < 100 && vmVolante().qtdNumerosAposta < n; i++) {
      if (!clicar('aumentarnumero')) break;
      await esperar(40);
    }
    for (let i = 0; i < 100 && vmVolante().qtdNumerosAposta > n; i++) {
      if (!clicar('diminuirnumero')) break;
      await esperar(40);
    }
    if (vmVolante().qtdNumerosAposta !== n) {
      const t = await fecharAlerta();
      return { ok: false, erro: t || `Não consegui ajustar o volante para ${n} dezenas.` };
    }

    for (const num of numeros) {
      clicar(idDezena(num));
      await esperar(25);
    }
    await esperar(100);

    const esperado = numeros.map((x) => x % 100).sort((a, b) => a - b).join('-');
    const marcado = selecionadasNoVolante().join('-');
    if (marcado !== esperado) {
      const t = await fecharAlerta();
      clicar('limparvolante');
      return { ok: false, erro: t || `O volante ficou com ${marcado.replace(/-/g, ' ') || 'nada'} marcado.` };
    }

    const antes = quantidadeNoCarrinho();
    clicar('colocarnocarrinho');
    const resultado = await aguardar(() => {
      if (alertaAberto()) return 'alerta';
      const agora = quantidadeNoCarrinho();
      if (antes !== null && agora !== null && agora > antes) return 'incluida';
      return null;
    }, 15000);

    if (resultado === 'incluida') return { ok: true, quantidadeNoCarrinho: quantidadeNoCarrinho() };
    if (resultado === 'alerta') {
      const t = await fecharAlerta();
      // Alguns avisos vêm depois de a aposta já ter entrado; conferimos o contador.
      const agora = quantidadeNoCarrinho();
      if (antes !== null && agora !== null && agora > antes) return { ok: true, aviso: t, quantidadeNoCarrinho: agora };
      clicar('limparvolante');
      return { ok: false, erro: t || 'O site recusou a aposta.' };
    }
    return { ok: false, erro: 'O site não confirmou a inclusão a tempo. Confira o carrinho antes de tentar de novo.' };
  }

  async function remover({ chave }) {
    const e = escopoDoCarrinho();
    if (!e) {
      return { ok: false, erro: 'Abra o volante de uma loteria ou a tela do carrinho no site para remover apostas.' };
    }
    const aposta = e.lista.find((a) => chaveDaAposta(a) === chave);
    if (!aposta) return { ok: false, erro: 'Esta aposta não está mais no carrinho.' };

    await fecharAlerta();
    const antes = quantidadeNoCarrinho();
    const s = e.escopo;
    try {
      if (s.$root && s.$root.$$phase) s.$evalAsync(() => s.removerAposta(aposta));
      else s.$apply(() => s.removerAposta(aposta));
    } catch (err) {
      return { ok: false, erro: 'O site não aceitou a remoção: ' + (err && err.message ? err.message : err) };
    }

    const resultado = await aguardar(() => {
      if (alertaAberto()) return 'alerta';
      const agora = quantidadeNoCarrinho();
      if (antes !== null && agora !== null && agora < antes) return 'removida';
      const atual = escopoDoCarrinho();
      if (atual && !atual.lista.some((a) => chaveDaAposta(a) === chave)) return 'removida';
      return null;
    }, 15000);

    if (resultado === 'removida') return { ok: true, quantidadeNoCarrinho: quantidadeNoCarrinho() };
    if (resultado === 'alerta') {
      const t = await fecharAlerta();
      const atual = escopoDoCarrinho();
      if (atual && !atual.lista.some((a) => chaveDaAposta(a) === chave)) return { ok: true, aviso: t };
      return { ok: false, erro: t || 'O site recusou a remoção.' };
    }
    return { ok: false, erro: 'O site não confirmou a remoção a tempo.' };
  }

  const comandos = { estado, incluir, remover };

  // Um comando por vez: o volante é um só.
  let fila = Promise.resolve();

  window.addEventListener('message', (ev) => {
    if (ev.source !== window || !ev.data || ev.data.canal !== CANAL_PEDIDO) return;
    const { id, comando, dados } = ev.data;
    const fn = comandos[comando];
    fila = fila.then(async () => {
      let resposta;
      try {
        resposta = fn ? await fn(dados || {}) : { ok: false, erro: `Comando desconhecido: ${comando}` };
      } catch (err) {
        resposta = { ok: false, erro: String((err && err.message) || err) };
      }
      window.postMessage({ canal: CANAL_RESPOSTA, id, resposta }, location.origin);
    });
  });
})();
