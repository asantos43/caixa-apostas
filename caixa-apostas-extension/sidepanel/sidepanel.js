// This Source Code Form is subject to the terms of the Mozilla Public
// License, v. 2.0. If a copy of the MPL was not distributed with this
// file, You can obtain one at https://mozilla.org/MPL/2.0/.

import { interpretarJogos, jogosParaIncluir, jogosComoTexto, chaveJogo, formatarDezena, formatarTexto, gerarJogos } from '../lib/jogos.js';
import { LOTERIAS, rotaDaUrl, situacaoDaRota, apostaEhDaRota } from '../lib/loterias.js';

const SITE = 'https://www.loteriasonline.caixa.gov.br/silce-web/';
const PADRAO_SITE = 'https://www.loteriasonline.caixa.gov.br/silce-web/*';
const INTERVALO_LEITURA_MS = 4000;

const $ = (id) => document.getElementById(id);
const el = {
  status: $('status'), abrirSite: $('abrirSite'),
  loteriaAtual: $('loteriaAtual'), avisoLoteria: $('avisoLoteria'), outrosRascunhos: $('outrosRascunhos'),
  qtdGerar: $('qtdGerar'), gerar: $('gerar'),
  texto: $('texto'), previaCaixa: $('previaCaixa'), previa: $('previa'),
  filtroProblemas: $('filtroProblemas'), soProblemas: $('soProblemas'), rotuloProblemas: $('rotuloProblemas'), resumo: $('resumo'), incluirRepetidos: $('incluirRepetidos'),
  incluir: $('incluir'), removerColados: $('removerColados'), limparTexto: $('limparTexto'),
  progresso: $('progresso'), barra: $('barra'), progressoTexto: $('progressoTexto'), parar: $('parar'),
  registro: $('registro'),
  qtdCarrinho: $('qtdCarrinho'), atualizar: $('atualizar'), origemLista: $('origemLista'),
  selecionarTodos: $('selecionarTodos'), removerSelecionados: $('removerSelecionados'), copiar: $('copiar'),
  carrinho: $('carrinho'), total: $('total'),
};

let abaId = null;
let estado = null;        // última resposta do comando "estado" da página
let situacao = null;      // tela aberta no site: loteria suportada, não suportada ou outra
let rascunhos = {};       // texto colado de cada loteria, pela rota: { 'quina': '...', ... }
let rotaDoTexto = null;   // loteria cujo rascunho está na caixa de texto
let rascunhoAntigo = '';  // texto da versão com uma caixa só, vai para a primeira loteria aberta
let jogos = [];           // prévia do texto colado
let ocupado = false;      // incluindo ou removendo
let pararPedido = false;
const selecionadas = new Set();

const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

// ------------------------------------------------------------------ comunicação

async function encontrarAba() {
  const [ativa] = await chrome.tabs.query({ active: true, lastFocusedWindow: true, url: PADRAO_SITE });
  if (ativa) return ativa.id;
  const todas = await chrome.tabs.query({ url: PADRAO_SITE });
  todas.sort((a, b) => (b.lastAccessed || 0) - (a.lastAccessed || 0));
  return todas[0] ? todas[0].id : null;
}

async function injetarScripts(tabId) {
  await chrome.scripting.executeScript({ target: { tabId }, files: ['content/bridge.js'] });
  await chrome.scripting.executeScript({ target: { tabId }, files: ['content/pagina.js'], world: 'MAIN' });
}

async function enviar(comando, dados, limiteMs) {
  if (abaId === null) abaId = await encontrarAba();
  if (abaId === null) return { ok: false, semAba: true, erro: 'Abra o Loterias Online da CAIXA numa aba.' };
  const msg = { alvo: 'caixa-apostas', comando, dados, limiteMs };
  try {
    return await chrome.tabs.sendMessage(abaId, msg);
  } catch {
    // A aba foi aberta antes da extensão ser instalada (sem content scripts) ou fechada.
    try {
      await injetarScripts(abaId);
      return await chrome.tabs.sendMessage(abaId, msg);
    } catch {
      abaId = null;
      return { ok: false, semAba: true, erro: 'Não consegui falar com a página da CAIXA. Recarregue a aba do site.' };
    }
  }
}

// ------------------------------------------------------------------ estado

async function lerEstado() {
  const novaAba = await encontrarAba();
  if (novaAba !== abaId) abaId = novaAba;
  const r = await enviar('estado');
  if (!r || !r.ok) {
    estado = null;
    mostrarStatus(r && r.erro ? r.erro : 'Página da CAIXA indisponível.', true);
    el.abrirSite.hidden = !(r && r.semAba);
  } else {
    estado = r;
    el.abrirSite.hidden = true;
    mostrarStatus(descreverEstado(r), false);
  }
  situacao = estado ? situacaoDaRota(rotaDaUrl(estado.url)) : null;
  trocarRascunho();
  mostrarLoteria();
  pintarCabecalho(estado && estado.volante ? estado.volante.classe : null);
  desenharCarrinho();
  atualizarPrevia();
}

// O cabeçalho assume a cor da loteria aberta no site (ver header[data-loteria] no CSS).
function pintarCabecalho(classe) {
  const cabecalho = document.querySelector('header');
  if (classe) cabecalho.dataset.loteria = classe;
  else delete cabecalho.dataset.loteria;
}

function descreverEstado(r) {
  const partes = [];
  if (r.volante) {
    partes.push(r.jogo || r.volante.classe);
    if (r.volante.concurso) partes.push(`concurso ${r.volante.concurso}`);
    partes.push(r.volante.min === r.volante.max ? `${r.volante.min} dezenas` : `${r.volante.min} a ${r.volante.max} dezenas`);
  } else {
    partes.push('Abra o volante de uma loteria no site para colar jogos');
  }
  partes.push(r.logado ? 'logado' : 'sem login');
  return partes.join(' · ');
}

function mostrarStatus(texto, erro) {
  el.status.textContent = texto;
  el.status.classList.toggle('erro', !!erro);
}

function suportada() {
  return !!(situacao && situacao.tipo === 'suportada');
}

function regrasDoVolante() {
  return suportada() && estado.volante
    ? { min: estado.volante.min, max: estado.volante.max, dezenas: estado.volante.dezenas }
    : null;
}

// Apostas do carrinho da mesma loteria do volante aberto (ou todas, sem volante).
function apostasDoJogoAtual() {
  if (!estado) return [];
  const classe = estado.volante && estado.volante.classe;
  const concurso = estado.volante && estado.volante.concurso;
  return estado.apostas.filter((a) => (!classe || !a.classe || a.classe === classe)
    && (!concurso || !a.concurso || String(a.concurso) === String(concurso)));
}

// ------------------------------------------------------------------ loteria e rascunhos

// Põe na caixa de texto o rascunho da loteria aberta no site. Fora de uma loteria
// suportada, a caixa fica vazia e desligada (os rascunhos continuam guardados).
function trocarRascunho() {
  const rota = suportada() ? situacao.rota : null;
  if (rota === rotaDoTexto) return;
  rotaDoTexto = rota;
  if (rota && rascunhoAntigo && !rascunhos[rota]) {
    rascunhos[rota] = rascunhoAntigo;
    salvarRascunhos();
  }
  if (rota && rascunhoAntigo) {
    rascunhoAntigo = '';
    chrome.storage.local.remove('rascunho');
  }
  el.texto.value = rota ? rascunhos[rota] || '' : '';
  el.texto.disabled = !rota;
  el.texto.placeholder = rota
    ? '07 19 34 41 52 58\n03, 26, 38, 45, 49, 60'
    : 'Abra no site o volante de uma loteria suportada para colar os jogos dela.';
}

function guardarTexto() {
  if (!rotaDoTexto) return;
  if (el.texto.value.trim()) rascunhos[rotaDoTexto] = el.texto.value;
  else delete rascunhos[rotaDoTexto];
  salvarRascunhos();
}

function salvarRascunhos() {
  chrome.storage.local.set({ rascunhos });
}

const quantosJogos = (texto) => String(texto || '').split(/\r?\n/).filter((l) => /\d/.test(l)).length;
const nomesSuportados = () => [...new Set(Object.values(LOTERIAS).map((l) => l.nome))]
  .join(', ').replace(/, ([^,]*)$/, ' e $1');

function mostrarLoteria() {
  el.loteriaAtual.textContent = suportada() ? `· ${situacao.nome}` : '';

  let aviso = null;
  let grave = false;
  if (situacao && situacao.tipo === 'nao-suportada') {
    const nome = (estado && estado.jogo) || 'Esta loteria';
    aviso = `${nome} não é suportada pela extensão. Ela preenche só ${nomesSuportados()}. Faça esta aposta direto no site.`;
    grave = true;
  } else if (suportada() && situacao.nota) {
    aviso = situacao.nota;
  }
  el.avisoLoteria.hidden = !aviso;
  el.avisoLoteria.textContent = aviso || '';
  el.avisoLoteria.classList.toggle('grave', grave);

  // Atalhos para as outras loterias que têm jogos colados esperando.
  const outras = Object.keys(rascunhos).filter((r) => r !== rotaDoTexto && LOTERIAS[r] && quantosJogos(rascunhos[r]));
  el.outrosRascunhos.hidden = !outras.length;
  el.outrosRascunhos.replaceChildren(...(outras.length ? [document.createTextNode('Jogos colados em:')] : []),
    ...outras.map((rota) => {
      const nome = LOTERIAS[rota].nome;
      const n = quantosJogos(rascunhos[rota]);
      const qtd = `${n} jogo${n > 1 ? 's' : ''}`;
      const grupo = document.createElement('span');
      grupo.className = 'rascunho';
      grupo.dataset.loteria = rota.split('/')[0];

      const abrir = document.createElement('button');
      abrir.className = 'abrir';
      abrir.textContent = `${nome} · ${qtd}`;
      abrir.title = `Abrir o volante da ${nome} no site`;
      abrir.disabled = ocupado;
      abrir.addEventListener('click', () => abrirLoteria(rota));

      const lixeira = document.createElement('button');
      lixeira.className = 'lixeira';
      lixeira.title = `Limpar os jogos colados da ${nome}`;
      lixeira.setAttribute('aria-label', lixeira.title);
      lixeira.disabled = ocupado;
      lixeira.append(iconeLixeira());
      lixeira.addEventListener('click', () => limparRascunho(rota));

      grupo.append(abrir, lixeira);
      return grupo;
    }));
}

// Apostas do carrinho que batem com o texto guardado de uma loteria (uma por linha).
function apostasDoRascunho(rota) {
  if (!estado) return [];
  const disponiveis = estado.apostas.filter((a) => apostaEhDaRota(a, rota));
  const escolhidas = [];
  const lotomania = rota.startsWith('lotomania');
  for (const j of interpretarJogos(rascunhos[rota], null)) {
    // Na Lotomania o texto pode ter "100" digitado à mão; no carrinho ele já é 00.
    const chave = lotomania ? chaveJogo(j.numeros.map((n) => (n === 100 ? 0 : n))) : j.chave;
    const i = disponiveis.findIndex((a) => chaveJogo(a.numeros) === chave);
    if (i >= 0) escolhidas.push(disponiveis.splice(i, 1)[0]);
  }
  return escolhidas;
}

// Lixeira de um atalho: apaga o texto da loteria e tira do carrinho os jogos dele.
async function limparRascunho(rota) {
  if (ocupado) return;
  const nome = LOTERIAS[rota].nome;
  const n = quantosJogos(rascunhos[rota]);
  const noCarrinho = apostasDoRascunho(rota);
  const k = noCarrinho.length;
  const podeRemover = !!(estado && estado.origemDaLista === 'site');

  let detalhe;
  if (!k) detalhe = `${n === 1 ? 'Ele não está' : 'Nenhum deles está'} no carrinho. Só o texto colado é apagado.`;
  else if (podeRemover) detalhe = `${k === n ? (n === 1 ? 'Ele está' : 'Todos estão') : `${k} ${k === 1 ? 'está' : 'estão'}`} no carrinho e ${k === 1 ? 'sai' : 'saem'} de lá também.`;
  else detalhe = `${k} ${k === 1 ? 'está' : 'estão'} no carrinho, mas nesta tela do site não dá para remover. Abra o volante de uma loteria ou o carrinho no site. Só o texto será apagado.`;

  const remover = k && podeRemover;
  const ok = await confirmar(`Limpar ${n === 1 ? 'o jogo colado' : `os ${n} jogos colados`} da ${nome}?`,
    detalhe, remover ? `Limpar e tirar ${k} do carrinho` : 'Limpar');
  if (!ok) return;

  if (remover) {
    const r = await removerApostas(noCarrinho);
    // Se algo falhou, o texto fica, para dar para tentar de novo.
    if (r.falhas || r.ok < k) return;
  }
  delete rascunhos[rota];
  salvarRascunhos();
  mostrarLoteria();
}

function iconeLixeira() {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  for (const d of ['M3 6h18', 'M8 6V4h8v2', 'M19 6l-1 14H6L5 6', 'M10 11v6', 'M14 11v6']) {
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('d', d);
    svg.append(p);
  }
  return svg;
}

// Janela de confirmação do próprio painel. Resolve true só se o usuário confirmar.
function confirmar(pergunta, detalhe, rotuloOk = 'Limpar') {
  const dlg = document.getElementById('confirmacao');
  document.getElementById('confirmacaoOk').textContent = rotuloOk;
  document.getElementById('confirmacaoTexto').textContent = pergunta;
  document.getElementById('confirmacaoDetalhe').textContent = detalhe || '';
  dlg.returnValue = '';
  return new Promise((resolver) => {
    dlg.addEventListener('close', () => resolver(dlg.returnValue === 'ok'), { once: true });
    dlg.showModal();
  });
}

async function abrirLoteria(rota) {
  if (abaId === null) abaId = await encontrarAba();
  if (abaId === null) {
    const aba = await chrome.tabs.create({ url: `${SITE}#/${rota}` });
    abaId = aba.id;
  } else {
    await chrome.tabs.update(abaId, { url: `${SITE}#/${rota}`, active: true });
  }
  setTimeout(() => { if (!ocupado) lerEstado(); }, 1500);
}

// ------------------------------------------------------------------ prévia

function atualizarPrevia() {
  const regras = regrasDoVolante();
  const noCarrinho = apostasDoJogoAtual().map((a) => chaveJogo(a.numeros));
  jogos = interpretarJogos(el.texto.value, regras, noCarrinho);

  // Com muitos jogos, o filtro deixa à vista só os que têm erro ou aviso.
  const comProblema = jogos.filter((j) => j.erros.length || j.avisos.length);
  el.filtroProblemas.hidden = !comProblema.length || comProblema.length === jogos.length;
  if (el.filtroProblemas.hidden) el.soProblemas.checked = false;
  el.rotuloProblemas.textContent = `Só com problema (${comProblema.length})`;
  const visiveis = el.soProblemas.checked ? comProblema : jogos;

  el.previaCaixa.hidden = !jogos.length;
  el.previa.replaceChildren(...visiveis.map((j) => {
    const li = document.createElement('li');
    if (j.erros.length) li.className = 'invalido';
    const num = document.createElement('span');
    num.className = 'linha-num';
    num.textContent = `${j.linha}.`;
    li.append(num, dezenas(j.numeros));
    for (const m of j.erros) li.append(mensagem(m, 'erro'));
    for (const m of j.avisos) li.append(mensagem(m, 'aviso'));
    return li;
  }));

  const validos = jogos.filter((j) => !j.erros.length).length;
  const aIncluir = jogosParaIncluir(jogos, { incluirRepetidos: el.incluirRepetidos.checked });
  const comErro = jogos.length - validos;
  el.resumo.textContent = jogos.length
    ? `${jogos.length} jogo(s) colado(s): ${aIncluir.length} para incluir` + (comErro ? `, ${comErro} com erro` : '')
    : '';
  el.incluir.textContent = aIncluir.length ? `Colocar ${aIncluir.length} no carrinho` : 'Colocar no carrinho';
  el.incluir.disabled = ocupado || !regras || !aIncluir.length;
  el.gerar.disabled = el.qtdGerar.disabled = ocupado || !regras;
  el.removerColados.disabled = ocupado || !estado || !paraRemoverColados().length;
}

function dezenas(numeros) {
  const box = document.createElement('span');
  box.className = 'dezenas';
  for (const n of numeros) {
    const d = document.createElement('span');
    d.className = 'dezena';
    d.textContent = formatarDezena(n);
    box.append(d);
  }
  return box;
}

function mensagem(texto, tipo) {
  const p = document.createElement('span');
  p.className = `msg ${tipo}`;
  p.textContent = texto;
  return p;
}

// ------------------------------------------------------------------ carrinho

function desenharCarrinho() {
  const apostas = estado ? estado.apostas : [];
  const chaves = new Set(apostas.map((a) => a.chave));
  for (const c of [...selecionadas]) if (!chaves.has(c)) selecionadas.delete(c);

  el.qtdCarrinho.textContent = estado && estado.quantidadeNoCarrinho !== null ? estado.quantidadeNoCarrinho : apostas.length;
  el.origemLista.hidden = !(estado && estado.origemDaLista === 'armazenamento' && apostas.length);
  el.origemLista.textContent = 'Lista lida da memória do navegador. Para remover, abra o volante ou a tela do carrinho no site.';

  if (!apostas.length) {
    const li = document.createElement('li');
    li.className = 'vazio';
    li.textContent = estado ? 'Nenhuma aposta no carrinho.' : '—';
    el.carrinho.replaceChildren(li);
  } else {
    el.carrinho.replaceChildren(...apostas.map((a) => {
      const li = document.createElement('li');
      const label = document.createElement('label');
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = selecionadas.has(a.chave);
      cb.disabled = ocupado;
      cb.addEventListener('change', () => {
        if (cb.checked) selecionadas.add(a.chave); else selecionadas.delete(a.chave);
        atualizarBotoesCarrinho();
      });
      const corpo = document.createElement('div');
      const info = document.createElement('div');
      info.className = 'info';
      const partes = [a.jogo];
      if (a.concurso) partes.push(`concurso ${a.concurso}`);
      partes.push(`${a.numeros.length} dezenas`);
      if (a.teimosinhas) partes.push(`teimosinha ${a.teimosinhas}`);
      if (a.valor !== null) partes.push(moeda.format(a.valor));
      info.textContent = partes.join(' · ');
      corpo.append(dezenas(a.numeros), info);
      label.append(cb, corpo);
      li.append(label);
      return li;
    }));
  }

  const soma = apostas.reduce((t, a) => t + (a.valor || 0), 0);
  el.total.textContent = apostas.length ? `Total: ${moeda.format(soma)}` : '';
  atualizarBotoesCarrinho();
}

function atualizarBotoesCarrinho() {
  const apostas = estado ? estado.apostas : [];
  el.selecionarTodos.checked = apostas.length > 0 && selecionadas.size === apostas.length;
  el.selecionarTodos.disabled = ocupado || !apostas.length;
  el.removerSelecionados.textContent = selecionadas.size ? `Remover ${selecionadas.size} selecionada(s)` : 'Remover selecionados';
  el.removerSelecionados.disabled = ocupado || !selecionadas.size || !estado || estado.origemDaLista !== 'site';
  el.copiar.disabled = !apostas.length;
}

// Apostas do carrinho que batem com os jogos colados (uma aposta por linha colada).
function paraRemoverColados() {
  if (!estado || estado.origemDaLista !== 'site') return [];
  const disponiveis = [...apostasDoJogoAtual()];
  const escolhidas = [];
  for (const j of jogos) {
    const i = disponiveis.findIndex((a) => chaveJogo(a.numeros) === j.chave);
    if (i >= 0) escolhidas.push(disponiveis.splice(i, 1)[0]);
  }
  return escolhidas;
}

// ------------------------------------------------------------------ operações

function iniciarOperacao(total, titulo) {
  ocupado = true;
  pararPedido = false;
  el.registro.replaceChildren();
  el.progresso.hidden = false;
  el.parar.disabled = false;
  progresso(0, total, titulo);
  atualizarPrevia();
  mostrarLoteria();
  desenharCarrinho();
}

function progresso(feitos, total, texto) {
  el.barra.style.width = total ? `${Math.round((feitos / total) * 100)}%` : '0';
  el.progressoTexto.textContent = texto;
}

function registrar(ok, texto) {
  const li = document.createElement('li');
  li.className = ok ? 'ok' : 'falha';
  li.textContent = (ok ? '✓ ' : '✗ ') + texto;
  el.registro.append(li);
  li.scrollIntoView({ block: 'nearest' });
}

async function encerrarOperacao(resumo) {
  ocupado = false;
  el.parar.disabled = true;
  el.progressoTexto.textContent = resumo;
  await lerEstado();
}

async function incluirJogos() {
  const lista = jogosParaIncluir(jogos, { incluirRepetidos: el.incluirRepetidos.checked });
  if (!lista.length) return;
  iniciarOperacao(lista.length, `Incluindo 0 de ${lista.length}…`);
  let ok = 0;
  let falhas = 0;
  for (let i = 0; i < lista.length; i++) {
    if (pararPedido) break;
    const j = lista[i];
    progresso(i, lista.length, `Incluindo ${i + 1} de ${lista.length}…`);
    const r = await enviar('incluir', { numeros: j.numeros }, 45000);
    const desc = `linha ${j.linha}: ${j.numeros.map(formatarDezena).join(' ')}`;
    if (r && r.ok) {
      ok++;
      registrar(true, desc + (r.aviso ? ` (${r.aviso})` : ''));
    } else {
      falhas++;
      registrar(false, `${desc}: ${(r && r.erro) || 'falhou'}`);
      if (r && r.semAba) break;
    }
    progresso(i + 1, lista.length, `Incluindo ${i + 1} de ${lista.length}…`);
  }
  const parou = pararPedido ? ' Interrompido por você.' : '';
  await encerrarOperacao(`${ok} incluído(s)` + (falhas ? `, ${falhas} com falha` : '') + '.' + parou);
}

async function removerApostas(apostas) {
  if (!apostas.length) return { ok: 0, falhas: 0 };
  iniciarOperacao(apostas.length, `Removendo 0 de ${apostas.length}…`);
  let ok = 0;
  let falhas = 0;
  for (let i = 0; i < apostas.length; i++) {
    if (pararPedido) break;
    const a = apostas[i];
    progresso(i, apostas.length, `Removendo ${i + 1} de ${apostas.length}…`);
    const r = await enviar('remover', { chave: a.chave }, 45000);
    const desc = `${a.jogo}: ${a.numeros.map(formatarDezena).join(' ')}`;
    if (r && r.ok) {
      ok++;
      selecionadas.delete(a.chave);
      registrar(true, desc);
    } else {
      falhas++;
      registrar(false, `${desc}: ${(r && r.erro) || 'falhou'}`);
      if (r && r.semAba) break;
    }
    progresso(i + 1, apostas.length, `Removendo ${i + 1} de ${apostas.length}…`);
  }
  const parou = pararPedido ? ' Interrompido por você.' : '';
  await encerrarOperacao(`${ok} removida(s)` + (falhas ? `, ${falhas} com falha` : '') + '.' + parou);
  return { ok, falhas };
}

// ------------------------------------------------------------------ eventos

el.texto.addEventListener('input', (ev) => {
  // Ao colar (ou soltar texto), o conteúdo é arrumado: um jogo por linha,
  // dezenas em ordem com dois dígitos.
  if (ev.inputType === 'insertFromPaste' || ev.inputType === 'insertFromDrop') {
    el.texto.value = formatarTexto(el.texto.value, regrasDoVolante());
    el.texto.selectionStart = el.texto.selectionEnd = el.texto.value.length;
  }
  guardarTexto();
  atualizarPrevia();
  mostrarLoteria();
});
// Acrescenta jogos sorteados ao texto, sem repetir os do texto nem os do carrinho.
el.gerar.addEventListener('click', () => {
  const regras = regrasDoVolante();
  if (!regras) return;
  const quantidade = Math.min(100, Math.max(1, parseInt(el.qtdGerar.value, 10) || 1));
  el.qtdGerar.value = quantidade;
  const usadas = [...jogos.map((j) => j.chave), ...apostasDoJogoAtual().map((a) => chaveJogo(a.numeros))];
  const novos = jogosComoTexto(gerarJogos(quantidade, regras, usadas));
  const atual = el.texto.value.trimEnd();
  el.texto.value = atual ? `${atual}\n${novos}` : novos;
  el.texto.scrollTop = el.texto.scrollHeight;
  guardarTexto();
  atualizarPrevia();
  mostrarLoteria();
});
el.incluirRepetidos.addEventListener('change', atualizarPrevia);
el.soProblemas.addEventListener('change', () => {
  atualizarPrevia();
  el.previa.scrollTop = 0;
});
el.limparTexto.addEventListener('click', () => {
  el.texto.value = '';
  guardarTexto();
  atualizarPrevia();
  mostrarLoteria();
  el.texto.focus();
});
el.incluir.addEventListener('click', incluirJogos);
el.removerColados.addEventListener('click', () => removerApostas(paraRemoverColados()));
el.parar.addEventListener('click', () => {
  pararPedido = true;
  el.parar.disabled = true;
  el.progressoTexto.textContent = 'Parando depois do jogo atual…';
});
el.atualizar.addEventListener('click', () => { if (!ocupado) lerEstado(); });
el.selecionarTodos.addEventListener('change', () => {
  selecionadas.clear();
  if (el.selecionarTodos.checked && estado) for (const a of estado.apostas) selecionadas.add(a.chave);
  desenharCarrinho();
});
el.removerSelecionados.addEventListener('click', () => {
  const apostas = (estado ? estado.apostas : []).filter((a) => selecionadas.has(a.chave));
  removerApostas(apostas);
});
el.copiar.addEventListener('click', async () => {
  const apostas = estado ? estado.apostas : [];
  const escolhidas = selecionadas.size ? apostas.filter((a) => selecionadas.has(a.chave)) : apostas;
  await navigator.clipboard.writeText(jogosComoTexto(escolhidas.map((a) => a.numeros)));
  const antes = el.copiar.textContent;
  el.copiar.textContent = `${escolhidas.length} copiado(s)`;
  setTimeout(() => { el.copiar.textContent = antes; }, 1500);
});
el.abrirSite.addEventListener('click', async () => {
  const aba = await chrome.tabs.create({ url: SITE + '#/home' });
  abaId = aba.id;
});

chrome.tabs.onActivated.addListener(() => { if (!ocupado) lerEstado(); });
chrome.tabs.onUpdated.addListener((id, info) => {
  if (!ocupado && (info.status === 'complete' || info.url) && (id === abaId || abaId === null)) lerEstado();
});
setInterval(() => { if (!ocupado && document.visibilityState === 'visible') lerEstado(); }, INTERVALO_LEITURA_MS);

chrome.storage.local.get(['rascunhos', 'rascunho']).then((salvo) => {
  rascunhos = salvo.rascunhos && typeof salvo.rascunhos === 'object' ? salvo.rascunhos : {};
  if (salvo.rascunho) rascunhoAntigo = salvo.rascunho;
  trocarRascunho();
  lerEstado();
});
