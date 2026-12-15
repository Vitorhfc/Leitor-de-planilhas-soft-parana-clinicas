// Histórico local dos registros enviados às planilhas (interna/externa).
// Intercepta os POSTs feitos para as URLs configuradas, então não depende de records.js.
import { isInternalAuthFailure } from './internalapi.js';
import { getExternalToken, getExternalUrl, getSheetsToken, getSheetsUrl, getStorage, setStorage, state } from './state.js';

const LOG_KEY = 'rc-historico-envios';
const MAX_ENTRIES = 100;

let entries = [];
let suppress = 0;

const baseUrl = (u) => String(u || '').trim().split('?')[0];

function sanitizeLogDetail(detail) {
  let clean = String(detail || '').replace(/\s+/g, ' ').trim();
  [getSheetsToken(), getExternalToken()].forEach((tok) => {
    if (tok) clean = clean.split(tok).join('[TOKEN]');
  });
  return clean.slice(0, 90);
}

function load() {
  try {
    const raw = JSON.parse(getStorage(LOG_KEY, '[]'));
    entries = Array.isArray(raw) ? raw.slice(0, MAX_ENTRIES) : [];
  } catch {
    entries = [];
  }
}

function persist() {
  setStorage(LOG_KEY, JSON.stringify(entries));
}

/** Registra um envio. Garante que credenciais nunca sejam persistidas no histórico. */
export function addSendLog({ project, client, status, detail = '' }) {
  entries.unshift({
    t: Date.now(),
    project,
    client: client || '—',
    status,
    detail: sanitizeLogDetail(detail)
  });
  if (entries.length > MAX_ENTRIES) entries.length = MAX_ENTRIES;
  persist();
  render();
}

/** Executa fn sem registrar envios (usado nos botões "Testar script"). */
export async function withoutSendLog(fn) {
  suppress++;
  try {
    return await fn();
  } finally {
    suppress--;
  }
}

const STATUS_LABEL = {
  ok: 'Gravado com sucesso',
  rejected: 'Gravação recusada',
  auth: 'Falha de autenticação',
  invalid: 'Resposta inválida',
  opaque: 'Sem confirmação',
  error: 'Falha de comunicação',
  timeout: 'Timeout / indeterminado',
  indeterminate: 'Resultado indeterminado'
};

const STATUS_ICON = {
  ok: '✓',
  rejected: '✕',
  auth: '✕',
  invalid: '!',
  opaque: '•',
  error: '✕',
  timeout: '…',
  indeterminate: '?'
};

// Mapeia novos status para as classes CSS existentes em css/sendlog.css (is-ok, is-opaque, is-error, is-timeout).
const STATUS_CLASS = {
  ok: 'is-ok',
  rejected: 'is-error',
  auth: 'is-error',
  invalid: 'is-error',
  opaque: 'is-opaque',
  error: 'is-error',
  timeout: 'is-timeout',
  indeterminate: 'is-timeout'
};

function fmtWhen(t) {
  const d = new Date(t);
  const time = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  if (d.toDateString() === new Date().toDateString()) return time;
  return `${d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })} ${time}`;
}

function render() {
  const list = document.getElementById('sendLogList');
  if (!list) return;
  const empty = document.getElementById('sendLogEmpty');
  const count = document.getElementById('sendLogCount');
  const clear = document.getElementById('sendLogClear');
  count.textContent = String(entries.length);
  count.hidden = entries.length === 0;
  empty.hidden = entries.length > 0;
  clear.hidden = entries.length === 0;
  list.replaceChildren();
  entries.forEach((e) => {
    const li = document.createElement('li');
    li.className = `log-item ${STATUS_CLASS[e.status] || `is-${e.status}`}`;

    const ico = document.createElement('span');
    ico.className = 'log-ico';
    ico.setAttribute('aria-hidden', 'true');
    ico.textContent = STATUS_ICON[e.status] || '•';

    const body = document.createElement('div');
    body.className = 'log-body';
    const name = document.createElement('strong');
    name.className = 'log-name';
    name.textContent = e.client;
    name.title = e.client;
    const meta = document.createElement('span');
    meta.className = 'log-meta';
    meta.textContent = `${STATUS_LABEL[e.status] || e.status}${e.detail ? ' · ' + e.detail : ''}`;
    body.append(name, meta);

    const side = document.createElement('div');
    side.className = 'log-side';
    const chip = document.createElement('span');
    chip.className = `log-chip is-${e.project}`;
    chip.textContent = e.project === 'interna' ? 'Interna' : 'Externa';
    const time = document.createElement('time');
    time.className = 'log-time';
    time.dateTime = new Date(e.t).toISOString();
    time.textContent = fmtWhen(e.t);
    side.append(chip, time);

    li.append(ico, body, side);
    list.appendChild(li);
  });
}

function clientNameFrom(body) {
  let parsed = null;
  try {
    parsed = typeof body === 'string' ? JSON.parse(body) : null;
  } catch {}
  const fromBody = parsed && (parsed.empresa || parsed.cliente || parsed.nome || parsed.name);
  if (fromBody) return String(fromBody);
  const c = state.clients?.[state.sel];
  return c?.name || c?.social || '—';
}

function installFetchHook() {
  if (window.__rcFetchHooked) return;
  window.__rcFetchHooked = true;
  const original = window.fetch.bind(window);

  window.fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : input?.url;
    const method = String(init?.method || (typeof input === 'object' && input?.method) || 'GET').toUpperCase();
    const target = baseUrl(url);
    const internal = baseUrl(getSheetsUrl());
    const external = baseUrl(getExternalUrl());
    const project = target && target === internal ? 'interna' : target && target === external ? 'externa' : null;

    if (!project || method !== 'POST' || suppress > 0) return original(input, init);

    const client = clientNameFrom(init?.body);
    try {
      const res = await original(input, init);
      if (res.type === 'opaque') {
        addSendLog({ project, client, status: project === 'interna' ? 'invalid' : 'opaque', detail: 'resposta opaca' });
        return res;
      }

      let rawText = '';
      try {
        rawText = await res.clone().text();
      } catch {
        addSendLog({ project, client, status: 'indeterminate', detail: 'conexão interrompida' });
        return res;
      }

      if (/accounts\.google\.com|fazer login|sign in|servicelogin/i.test(rawText.slice(0, 4000))) {
        addSendLog({ project, client, status: 'invalid', detail: 'login Google exigido' });
        return res;
      }

      let json = null;
      try {
        json = JSON.parse(rawText);
      } catch {
        if (!res.ok) {
          addSendLog({ project, client, status: 'error', detail: `HTTP ${res.status}` });
        } else {
          addSendLog({ project, client, status: 'invalid', detail: 'JSON inválido' });
        }
        return res;
      }

      if (!json || typeof json !== 'object' || Array.isArray(json)) {
        addSendLog({ project, client, status: 'invalid', detail: 'estrutura inválida' });
        return res;
      }

      const msg = String(json.mensagem || json.message || json.error || '');

      if (project === 'interna') {
        if (json.ok === true) {
          const lineTag = Number.isFinite(Number(json.linha)) ? `linha ${json.linha}` : '';
          addSendLog({ project, client, status: 'ok', detail: [lineTag, msg].filter(Boolean).join(' · ') });
        } else if (isInternalAuthFailure(msg) || res.status === 401 || res.status === 403) {
          addSendLog({ project, client, status: 'auth', detail: msg || 'Não autorizado' });
        } else if (json.comunicacao === true) {
          addSendLog({ project, client, status: 'rejected', detail: msg || 'recusado pela API' });
        } else {
          addSendLog({ project, client, status: 'invalid', detail: msg || 'sem confirmação' });
        }
        return res;
      }

      // Fluxo da planilha externa preservado
      if (!res.ok && json.comunicacao !== true) {
        addSendLog({ project, client, status: 'error', detail: `HTTP ${res.status}` });
      } else if (json.ok === false) {
        const st = isInternalAuthFailure(msg) ? 'auth' : 'rejected';
        addSendLog({ project, client, status: st, detail: msg });
      } else {
        addSendLog({ project, client, status: 'ok', detail: msg });
      }
      return res;
    } catch (err) {
      const isTimeout = err?.name === 'AbortError';
      addSendLog({
        project,
        client,
        status: isTimeout ? 'timeout' : 'error',
        detail: isTimeout ? 'conferir planilha antes de reenviar' : 'falha de rede'
      });
      throw err;
    }
  };
}

export function initSendLog() {
  load();
  render();
  installFetchHook();

  const clear = document.getElementById('sendLogClear');
  let armed = null;
  clear.addEventListener('click', () => {
    if (!armed) {
      clear.textContent = 'Confirmar limpeza?';
      armed = setTimeout(() => {
        clear.textContent = 'Limpar histórico';
        armed = null;
      }, 3000);
      return;
    }
    clearTimeout(armed);
    armed = null;
    clear.textContent = 'Limpar histórico';
    entries = [];
    persist();
    render();
  });

  // Mudanças feitas em outra aba do navegador
  window.addEventListener('storage', (e) => {
    if (e.key === LOG_KEY) {
      load();
      render();
    }
  });
}