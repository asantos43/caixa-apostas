// This Source Code Form is subject to the terms of the Mozilla Public
// License, v. 2.0. If a copy of the MPL was not distributed with this
// file, You can obtain one at https://mozilla.org/MPL/2.0/.

// Ponte entre o painel da extensão e o pagina.js. Roda no mundo isolado do content
// script (tem chrome.runtime, mas não enxerga o AngularJS da página) e repassa cada
// pedido por window.postMessage.
(() => {
  if (window.__caixaApostasBridge) return;
  window.__caixaApostasBridge = true;

  const CANAL_PEDIDO = 'caixa-apostas:pedido';
  const CANAL_RESPOSTA = 'caixa-apostas:resposta';

  chrome.runtime.onMessage.addListener((msg, _remetente, responder) => {
    if (!msg || msg.alvo !== 'caixa-apostas') return false;

    const id = crypto.randomUUID();
    const limite = setTimeout(() => {
      encerrar();
      responder({ ok: false, erro: 'A página da CAIXA não respondeu. Recarregue a página e tente de novo.' });
    }, msg.limiteMs || 30000);

    function aoReceber(ev) {
      if (ev.source !== window || !ev.data || ev.data.canal !== CANAL_RESPOSTA || ev.data.id !== id) return;
      encerrar();
      responder(ev.data.resposta);
    }
    function encerrar() {
      clearTimeout(limite);
      window.removeEventListener('message', aoReceber);
    }

    window.addEventListener('message', aoReceber);
    window.postMessage({ canal: CANAL_PEDIDO, id, comando: msg.comando, dados: msg.dados }, location.origin);
    return true; // resposta assíncrona
  });
})();
