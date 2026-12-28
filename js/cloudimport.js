// Baixa uma aba do Google Sheets (API externa: LISTAR_ABAS e BAIXAR_ABA) e a importa como um arquivo.
import { openDialog } from './dialogs.js';
import { callExternalApi, isAuthFailure } from './externalapi.js';
import { parseSheetText } from './parser.js';
import { withoutSendLog } from './sendlog.js';
import { importSheet } from './sheet-data.js';
import { IMPORTED_SHEETS_KEY, getExternalToken, getExternalUrl, hasExternalSync, setStorage, state } from './state.js';
import { $ } from './utils.js';

const TIMEOUT_MS = 90000; // abas grandes demoram mais que uma gravação

const TRANSPORT_ERROR = {
  timeout: 'A planilha não respondeu a tempo. Tente novamente.',
  unreadable: 'Sem comunicação com a API. Confira o link (/exec) e a conexão.',
  invalid: 'A API não devolveu uma resposta válida. Confira a implantação e o acesso do Web App.'
};

let request = 0; // respostas de pedidos antigos (modal fechado ou reaberto) são ignoradas

function setMsg(text, isError = false) {
  $('cloudMsg').textContent = text;
  $('cloudMsg').classList.toggle('is-error', isError);
}

// Somente leitura: não entra no histórico de envios.
async function call(operacao, aba = '') {
  const out = await withoutSendLog(() =>
    callExternalApi({ url: getExternalUrl(), token: getExternalToken(), operacao, aba, timeoutMs: TIMEOUT_MS })
  );
  if (out.transport !== 'ok') throw new Error(TRANSPORT_ERROR[out.transport] || 'Falha na comunicação.');
  const res = out.res;
  if (isAuthFailure(res)) throw new Error('A API recusou o token. Confira a integração com a planilha.');
  if (res.codigo === 'OPERACAO_INVALIDA') {
    throw new Error('A implantação do Apps Script ainda não tem a leitura de abas. Publique uma nova versão.');
  }
  if (res.ok !== true) throw new Error(res.mensagem || 'A API recusou o pedido.');
  return res;
}

function renderTabs(abas) {
  $('cloudList').replaceChildren(
    ...abas.map((aba, i) => {
      const label = document.createElement('label');
      label.className = 'opt';

      const input = document.createElement('input');
      input.type = 'radio';
      input.name = 'cloudChoice';
      input.value = aba.nome;
      input.checked = i === 0;

      const text = document.createElement('span');
      text.className = 'opt-t';
      const small = document.createElement('small');
      small.textContent = `${aba.linhas} ${aba.linhas === 1 ? 'linha' : 'linhas'}`;
      text.append(aba.nome, small);

      label.append(input, text);
      return label;
    })
  );
}

async function open() {
  if (!hasExternalSync()) {
    $('btnSheetsSync').click(); // abre a integração já preenchida com o que está salvo
    $('sheetsMsg').textContent = 'Para baixar uma aba, salve o link da planilha externa.';
    return;
  }
  const current = ++request;
  $('cloudList').replaceChildren();
  $('cloudOk').disabled = true;
  setMsg('Buscando as abas…');
  openDialog('cloudDlg');
  try {
    const res = await call('LISTAR_ABAS');
    if (current !== request) return;
    const abas = (res.abas || []).filter((a) => a.linhas > 0);
    if (!abas.length) throw new Error('Nenhuma aba visível com dados.');
    renderTabs(abas);
    $('cloudOk').disabled = false;
    setMsg(res.planilhaNome ? `Planilha: ${res.planilhaNome}` : '');
  } catch (error) {
    if (current === request) setMsg(error.message, true);
  }
}

async function download() {
  const chosen = $('cloudList').querySelector('input:checked');
  if (!chosen) return;
  const current = ++request;
  $('cloudOk').disabled = true;
  setMsg(`Baixando a aba “${chosen.value}”…`);
  try {
    const res = await call('BAIXAR_ABA', chosen.value);
    if (current !== request) return;
    const tsv = (res.linhas || []).map((row) => row.join('\t')).join('\n');
    // Confere antes de importar, para não trocar os dados atuais por uma aba sem clientes.
    if (!parseSheetText(tsv).clients.length) {
      throw new Error('Não encontrei clientes nessa aba. Escolha a aba com a planilha de inadimplência.');
    }
    const names = [...$('cloudList').querySelectorAll('input')].map((el) => el.value);
    state.importedSheets = names;
    setStorage(IMPORTED_SHEETS_KEY, JSON.stringify(names));
    $('cloudDlg').close();
    importSheet(tsv);
  } catch (error) {
    if (current !== request) return;
    setMsg(error.message, true);
    $('cloudOk').disabled = false;
  }
}

export function initCloudImport() {
  $('btnCloud').addEventListener('click', open);
  $('wCloud').addEventListener('click', open);
  $('cloudOk').addEventListener('click', download);
  $('cloudDlg').addEventListener('close', () => {
    request++;
  });
}
