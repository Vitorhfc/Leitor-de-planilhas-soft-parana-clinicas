import { copyQuiet, copyText } from './clipboard.js';
import { getLastContact } from './history.js';
import { resetRequestForms } from './requests.js';
import { showSnackbar } from './snackbar.js';
import {
  externalAutoEnabled,
  getExternalSheet,
  getExternalToken,
  getExternalUrl,
  getSheetsToken,
  getSheetsUrl,
  hasAnySheetsSync,
  hasExternalSync,
  hasSheetsSync,
  internalAutoEnabled,
  sheetsAutoEnabled,
  state
} from './state.js';
import { $, dateFromInput, isoToday, pad } from './utils.js';

const INTERNAL_TREATMENT_OBS = {
  '8 - SOLICITAÇÃO DE DESCONTO': 'SOLICITAÇÃO DE DESCONTO',
  '9 - SOLICITAÇÃO DE PARCELAMENTO': 'SOLICITAÇÃO DE PARCELAMENTO'
};

const SEND_TIMEOUT_MS = 30000;

let timeTouched = false;
let dateTouched = false;
// Últimos registros gerados (interno: aba Relatório; externo: um por boleto); é o que o botão manual reenvia.
let lastPayloads = null;
let sendSeq = 0;
let genSeq = 0;

/* #region Envio para as planilhas (um destino = uma tabela = um botão e um snackbar próprios) */
const TARGETS = {
  externo: {
    label: 'planilha externa',
    title: 'Controle externo',
    buttonId: 'sendExternal',
    getUrl: getExternalUrl,
    getToken: getExternalToken,
    isEnabled: hasExternalSync,
    isAutoEnabled: externalAutoEnabled
  },
  interno: {
    label: 'planilha interna',
    title: 'Controle interno',
    buttonId: 'sendInternal',
    getUrl: getSheetsUrl,
    getToken: getSheetsToken,
    isEnabled: hasSheetsSync,
    isAutoEnabled: internalAutoEnabled
  }
};

// Cada botão só aparece se a planilha dele tiver link válido salvo.
export function updateSheetsSendUi() {
  Object.values(TARGETS).forEach((target) => {
    const btn = $(target.buttonId);
    if (btn) btn.hidden = !target.isEnabled();
  });
}

// Invalida qualquer envio em andamento (ele não deve mais escrever no status do cliente novo) e libera os botões.
// O snackbar do envio antigo continua sendo exibido: ele não depende do cliente selecionado.
function dropPendingSend() {
  Object.values(TARGETS).forEach((target) => {
    target.seq = (target.seq || 0) + 1;
    const btn = $(target.buttonId);
    if (btn) btn.disabled = false;
  });
  genSeq++;
}

// no-cors: a resposta é opaca, então só dá para saber que o pedido saiu (não o retorno do script).
function postTo(target, payload, signal) {
  const token = target.getToken();
  return fetch(target.getUrl(), {
    method: 'POST',
    mode: 'no-cors',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(token ? { ...payload, token } : payload),
    signal
  });
}

// O aviso sempre aparece (canto inferior esquerdo) e leva o nome do cliente a que o envio se refere.
function notify(key, text, type, empresa) {
  showSnackbar(empresa ? `${empresa}: ${text}` : text, type, { title: TARGETS[key].title });
}

// Envia para UM destino e mostra o aviso só dele. Retorna true quando o pedido saiu.
async function sendOne(key, payloads, note = '') {
  const target = TARGETS[key];
  if (!target.isEnabled()) return false;
  const status = $('recordStatus');
  const btn = $(target.buttonId);

  if (!payloads) {
    status.textContent = 'Gere os registros antes de enviar.';
    return false;
  }
  const empresa = payloads.interno.empresa;
  if (!payloads[key]) {
    notify(key, `Nenhum boleto marcado tem nota; nada foi enviado para a ${target.label}.`, 'warning', empresa);
    return false;
  }

  const seq = (target.seq = (target.seq || 0) + 1);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), SEND_TIMEOUT_MS);
  if (btn) btn.disabled = true;
  status.textContent = `⏳ Enviando para a ${target.label}...`;

  try {
    await postTo(target, payloads[key], ctrl.signal);
    if (seq === target.seq) status.textContent = `✅ Enviado para a ${target.label}.${note ? ` ${note}` : ''}`;
    notify(key, `Enviado para a ${target.label}.`, 'success', empresa);
    return true;
  } catch {
    const timedOut = ctrl.signal.aborted;
    const text = timedOut
      ? `Sem resposta a tempo da ${target.label} (confira antes de reenviar).`
      : `Falha ao enviar para a ${target.label}.`;
    if (seq === target.seq) status.textContent = `❌ ${text}`;
    notify(key, text, timedOut ? 'warning' : 'error', empresa);
    return false;
  } finally {
    clearTimeout(timer);
    if (btn && seq === target.seq) btn.disabled = false;
  }
}

// only: 'externo' | 'interno' envia só aquela tabela; sem ele, envia as habilitadas no envio automático.
export async function sendToSheet(payloads = lastPayloads, note = '', only = null, isAuto = false) {
  if (!hasAnySheetsSync()) return false;
  const keys = only
    ? [only]
    : Object.keys(TARGETS).filter((k) => TARGETS[k].isEnabled() && (!isAuto || TARGETS[k].isAutoEnabled()));
  if (!keys.length) return false;
  const results = await Promise.all(keys.map((key) => sendOne(key, payloads, note)));
  return results.every(Boolean);
}
/* #endregion */

export function refreshTime() {
  // A página pode ficar aberta de um dia para o outro: data e hora seguem o relógio enquanto o operador não editar.
  if (!dateTouched) $('contactDate').value = isoToday();
  if (timeTouched) return;
  const d = new Date();
  $('contactTime').value = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function resetContact() {
  resetRequestForms();
  dateTouched = false;
  $('contactDate').value = isoToday();
  $('contactSuccess').value = 'NÃO';
  $('contactSituation').value = 'CONTATO NÃO EFETIVO';
  $('contactTreatment').value = '';
  $('contactObservation').value = 'CAIXA POSTAL';
  $('internalOutput').value = '';
  $('externalOutput').value = '';
  $('recordStatus').textContent = '';
  lastPayloads = null;
  dropPendingSend();
}

export function generateRecords() {
  const c = state.clients[state.sel];
  if (!c) {
    $('recordStatus').textContent = 'Selecione um cliente antes de gerar.';
    return;
  }

  refreshTime();
  const date = dateFromInput($('contactDate').value);
  const time = $('contactTime').value.trim() || '--:--';
  const success = $('contactSuccess').value;
  // A coluna "pessoa de contato" da planilha interna usa o nome do atendente.
  const person = $('agent').value.trim().toLocaleUpperCase('pt-BR');
  const treatment = $('contactTreatment').value.trim();
  const situation = $('contactSituation').value;
  const observation = $('contactObservation').value.trim();
  // Controle interno: com tratativa, a observação vira "TRATATIVA (sem o número) + observação".
  const treatmentText = treatment.replace(/^\d+\s*-\s*/, '').replace(/\.\s*$/, '');
  const internalObservation = treatmentText
    ? [treatmentText, observation].filter(Boolean).join(' + ')
    : observation;

  const selected = c.boletos.filter((b) => b.include);
  if (!selected.length) {
    $('recordStatus').textContent = 'Marque ao menos um boleto na tabela acima.';
    return;
  }

  const internal = selected
    .map(() => [date, success, person, treatment, observation].join('\t'))
    .join('\n');
  const external = [c.social || c.name, date.slice(0, 5), time, situation, internalObservation].join('\t');

  $('internalOutput').value = internal;
  $('externalOutput').value = external;
  const registros = selected
    .filter((b) => b.nota)
    .map((b) => ({
      titulo: b.nota,
      data: date,
      sucesso: success,
      pessoa: person,
      tratativa: treatment,
      observacao: observation
    }));
  const externalSheet = getExternalSheet();
  const payloads = {
    interno: {
      empresa: c.social || c.name,
      data: date,
      hora: time,
      situacao: situation,
      observacao: internalObservation
    },
    externo: registros.length
      ? { registros, ...(externalSheet ? { aba: externalSheet } : {}) }
      : null
  };
  lastPayloads = payloads;
  const hasAutoTarget =
    (hasSheetsSync() && internalAutoEnabled()) || (hasExternalSync() && externalAutoEnabled());
  const auto = hasAnySheetsSync() && sheetsAutoEnabled() && hasAutoTarget;
  const gen = ++genSeq;
  const summary = `${selected.length} ${selected.length === 1 ? 'linha externa gerada' : 'linhas externas geradas'} e 1 registro interno.`;
  $('recordStatus').textContent = `${summary} Copie cada bloco e cole na primeira célula da respectiva área da planilha.`;

  // O controle externo (#internalOutput, labels invertidos) já vai direto para a área de transferência.
  copyQuiet(internal).then((ok) => {
    // Só a última geração segue (evita envio duplicado em cliques seguidos ou após trocar de cliente).
    if (gen !== genSeq) return;
    if (auto) {
      sendToSheet(payloads, ok ? 'Controle externo já copiado.' : '', null, true);
      return;
    }
    if (ok) showSnackbar('Controle externo já copiado: é só colar. Para enviar às planilhas, use o botão de cada tabela.', 'success');
    else showSnackbar('Não foi possível copiar o controle externo automaticamente; use o botão “Copiar linha(s) externa(s)”.', 'error');
  });
}

function matchTreatment(treat) {
  const wanted = (treat || '').trim().toLocaleUpperCase('pt-BR');
  const prefix = wanted.match(/^\d+/);
  const options = Array.from($('contactTreatment').options);
  const found =
    options.find((o) => o.value.toLocaleUpperCase('pt-BR') === wanted) ||
    options.find((o) => prefix && o.value.indexOf(`${prefix[0]} -`) === 0);
  return found ? found.value : '';
}

function repeatLastContact(showRecordTab) {
  const c = state.clients[state.sel];
  const last = c && getLastContact(c);
  if (!last) return;

  dateTouched = false;
  refreshTime();
  $('contactSuccess').value = /^SIM/i.test(last.ok) ? 'SIM' : 'NÃO';
  $('contactSituation').value = $('contactSuccess').value === 'SIM' ? 'CONTATO EFETIVO' : 'CONTATO NÃO EFETIVO';
  $('contactTreatment').value = matchTreatment(last.treat);
  $('contactObservation').value = (last.obs || '').toLocaleUpperCase('pt-BR');
  $('recordPanel').open = true;
  generateRecords();
  // #recordPanel só aparece na aba "Registro": troca de aba antes de rolar até ele.
  showRecordTab();
  $('recordPanel').scrollIntoView({ block: 'start' });
}

export function initRecords(showRecordTab = () => {}) {
  $('contactDate').value = isoToday();
  refreshTime();

  $('contactDate').addEventListener('input', () => {
    dateTouched = $('contactDate').value !== '';
  });

  ['contactObservation'].forEach((id) => {
    const field = $(id);
    field.value = field.value.toLocaleUpperCase('pt-BR');
    field.addEventListener('input', () => {
      const { selectionStart, selectionEnd } = field;
      const upper = field.value.toLocaleUpperCase('pt-BR');
      if (field.value !== upper) {
        field.value = upper;
        field.setSelectionRange(selectionStart, selectionEnd);
      }
    });
  });

  $('contactTime').addEventListener('input', () => {
    timeTouched = $('contactTime').value.trim() !== '';
  });

  $('contactSuccess').addEventListener('change', () => {
    $('contactSituation').value =
      $('contactSuccess').value === 'SIM' ? 'CONTATO EFETIVO' : 'CONTATO NÃO EFETIVO';
  });

  $('contactSituation').addEventListener('change', () => {
    $('contactSuccess').value =
      $('contactSituation').value === 'CONTATO EFETIVO' ? 'SIM' : 'NÃO';
  });

  $('contactTreatment').addEventListener('change', () => {
    if (INTERNAL_TREATMENT_OBS[$('contactTreatment').value]) {
      $('contactObservation').value = 'ACEITE';
    }
  });

  $('generateRecords').addEventListener('click', generateRecords);
  $('sendExternal').addEventListener('click', () => sendToSheet(lastPayloads, '', 'externo'));
  $('sendInternal').addEventListener('click', () => sendToSheet(lastPayloads, '', 'interno'));
  updateSheetsSendUi();
  $('histRepeat').addEventListener('click', () => repeatLastContact(showRecordTab));

  $('copyInternal').addEventListener('click', () => {
    if (!$('internalOutput').value) {
      $('recordStatus').textContent = 'Gere os registros antes de copiar.';
      return;
    }
    copyText($('internalOutput').value, 'Linhas do controle externo', 'recordStatus');
  });

  $('copyExternal').addEventListener('click', () => {
    if (!$('externalOutput').value) {
      $('recordStatus').textContent = 'Gere os registros antes de copiar.';
      return;
    }
    copyText($('externalOutput').value, 'Registro do controle interno', 'recordStatus');
  });
}