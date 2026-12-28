// Agendar retorno: lembrete salvo só neste navegador (não envia nada às planilhas).
import { openDialog } from './dialogs.js';
import { state } from './state.js';
import { showSnackbar } from './snackbar.js';
import { $ } from './utils.js';

const KEY = 'rc_retornos';
const ANTES_MS = 2 * 60 * 1000;
const avisados = new Set();
let alvo = null;
let abrirCliente = null;

function ler() {
  try {
    const l = JSON.parse(localStorage.getItem(KEY));
    return Array.isArray(l) ? l : [];
  } catch {
    return [];
  }
}

function salvar(lista) {
  try {
    localStorage.setItem(KEY, JSON.stringify(lista));
    return true;
  } catch {
    showSnackbar('Não foi possível salvar o retorno neste navegador.', 'error');
    return false;
  }
}

const quando = (at) =>
  new Date(at).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

function el(tag, text, cls) {
  const n = document.createElement(tag);
  if (text) n.textContent = text;
  if (cls) n.className = cls;
  return n;
}

function botao(texto, cls, acao) {
  const b = el('button', texto, cls);
  b.type = 'button';
  b.addEventListener('click', acao);
  return b;
}

function remover(id) {
  salvar(ler().filter((r) => r.id !== id));
  $(`ret-${id}`)?.remove();
  listar();
}

function listar() {
  const lista = ler().sort((a, b) => a.at - b.at);
  $('retList').replaceChildren(
    ...lista.map((r) => {
      const li = el('li');
      li.append(el('span', `${quando(r.at)}  ${r.name}`), botao('Excluir', 'btn sm', () => remover(r.id)));
      return li;
    })
  );
  $('retEmpty').hidden = lista.length > 0;
}

function abrir(r) {
  const i = state.clients.findIndex((c) => c.key === r.key);
  if (i < 0) {
    showSnackbar('Cliente não está na planilha carregada. Importe a planilha dele e tente de novo.', 'warning');
    return;
  }
  document.querySelectorAll('dialog[open]').forEach((d) => d.close());
  $('viewer').hidden = true;
  abrirCliente(i);
  remover(r.id);
}

function avisar(r) {
  let host = $('retAlerts');
  if (!host) {
    host = el('div', '', 'ret-alerts');
    host.id = 'retAlerts';
    document.body.appendChild(host);
  }
  const card = el('div', '', 'ret-alert');
  card.id = `ret-${r.id}`;
  card.setAttribute('role', 'alert');
  const acoes = el('div', '', 'ret-acoes');
  acoes.append(
    botao('Abrir cliente', 'btn sm primary', () => abrir(r)),
    botao('Concluir', 'btn sm', () => remover(r.id))
  );
  card.append(el('strong', `Retorno às ${quando(r.at)}`), el('span', r.name), el('span', r.phone), acoes);
  host.appendChild(card);
  if (window.Notification?.permission === 'granted') {
    try {
      new Notification('Retorno de cliente', { body: `${r.name} · ${quando(r.at)}`, tag: r.id });
    } catch {}
  }
}

function verificar() {
  ler().forEach((r) => {
    if (Date.now() >= r.at - ANTES_MS && !avisados.has(r.id)) {
      avisados.add(r.id);
      avisar(r);
    }
  });
}

export function initReturns(onOpen) {
  abrirCliente = onOpen;
  $('btnReturn').addEventListener('click', () => {
    alvo = state.clients[state.sel];
    if (!alvo) return showSnackbar('Selecione um cliente antes de agendar.', 'warning');
    $('retClient').textContent = alvo.name;
    $('retWhen').value = '';
    listar();
    openDialog('returnDlg');
  });
  $('retSave').addEventListener('click', () => {
    const at = new Date($('retWhen').value).getTime();
    if (!(at > Date.now())) return showSnackbar('Escolha uma data e um horário futuros.', 'warning');
    const novo = { id: `${Date.now()}`, key: alvo.key, name: alvo.name, phone: alvo.phone || '', at };
    if (!salvar([...ler(), novo])) return;
    if (window.Notification?.permission === 'default') Notification.requestPermission();
    $('returnDlg').close();
    showSnackbar(`Retorno de ${alvo.name} agendado para ${quando(at)}.`);
    verificar();
  });
  // Retorno excluído ou concluído em outra aba some daqui também
  window.addEventListener('storage', (e) => {
    if (e.key !== KEY) return;
    const ids = new Set(ler().map((r) => `ret-${r.id}`));
    document.querySelectorAll('.ret-alert').forEach((c) => !ids.has(c.id) && c.remove());
  });
  document.addEventListener('visibilitychange', verificar);
  setInterval(verificar, 15000);
  verificar();
}
