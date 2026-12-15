import { testInternalConnection } from './internalapi.js';
import { updateSheetsSendUi } from './records.js';
import { showSnackbar } from './snackbar.js';
import { withoutSendLog } from './sendlog.js';
import { testExternalScript } from './sheettest.js';
import {
  EXTERNAL_URL_KEY,
  SHEETS_URL_KEY,
  clearExternalSync,
  clearSheetsSync,
  externalAutoEnabled,
  getExternalSheet,
  getExternalToken,
  getExternalUrl,
  getSheetsToken,
  getSheetsUrl,
  hasAnySheetsSync,
  internalAutoEnabled,
  isValidSheetsUrl,
  saveExternalSync,
  saveSheetsSync,
  sheetsAutoEnabled,
  state
} from './state.js';
import { $ } from './utils.js';

// Indicador do botão no topo + botão manual da aba Registro refletem se há link salvo.
function refreshSheetsUi() {
  const on = hasAnySheetsSync();
  const btn = $('btnSheetsSync');
  const label = `Integração com a planilha (${on ? 'ativa' : 'desativada'})`;
  btn.classList.toggle('is-on', on);
  btn.title = label;
  btn.setAttribute('aria-label', label);
  updateSheetsSendUi();
}

// Desliga o preenchimento/salvamento do navegador em todos os campos do projeto
function disableBrowserAutofill() {
  document.querySelectorAll('input, textarea, select').forEach((el) => {
    if (el.type === 'checkbox' || el.type === 'radio' || el.type === 'file') return;
    el.setAttribute('autocomplete', 'off');
    el.setAttribute('data-lpignore', 'true');
    el.setAttribute('data-1p-ignore', '');
  });
  document.querySelectorAll('form').forEach((f) => f.setAttribute('autocomplete', 'off'));
}

export function initSheetsSync() {
  disableBrowserAutofill();
  const dlg = $('sheetsSyncDlg');
  const urlEl = $('sheetsWebhookUrl');
  const tokenEl = $('sheetsToken');
  const extUrlEl = $('externalWebhookUrl');
  const extSheetEl = $('externalSheetName');
  const extSheetToggle = $('externalSheetToggle');
  const extSheetList = $('externalSheetList');
  const extTokenEl = $('externalToken');
  const autoEl = $('sheetsAutoSend');
  const autoIntEl = $('sheetsAutoInternal');
  const autoExtEl = $('sheetsAutoExternal');
  const msg = $('sheetsMsg');
  const extMsg = $('externalMsg');
  const testBtn = $('externalTest');
  const intTestBtn = $('sheetsTest');

  const showMsg = (text, isError = false) => {
    msg.textContent = text;
    msg.classList.toggle('is-error', isError);
  };

  // Teste da planilha interna via POST { operacao: "TESTE", token } sem gravar registros.
  const testInternalScript = async (url, token) => {
    const res = await testInternalConnection({ url, token });
    if (res.ok) {
      const extras = [
        res.planilhaNome ? `Planilha: ${res.planilhaNome}` : '',
        res.abaNome ? `Aba: ${res.abaNome}` : ''
      ]
        .filter(Boolean)
        .join(' · ');
      return {
        status: 'ok',
        text: extras ? `${res.mensagem} (${extras})` : res.mensagem
      };
    }
    if (res.category === 'timeout' || res.category === 'indeterminate') {
      return { status: 'warning', text: res.mensagem };
    }
    return { status: 'error', text: res.mensagem };
  };

  // Sincroniza o estado dos switches individuais com a chave geral
  const syncAutoHierarchy = () => {
    const masterOn = autoEl.checked;
    autoIntEl.disabled = !masterOn;
    autoExtEl.disabled = !masterOn;
    autoIntEl.closest('.mini-toggle')?.classList.toggle('is-disabled', !masterOn);
    autoExtEl.closest('.mini-toggle')?.classList.toggle('is-disabled', !masterOn);
  };

  autoEl.addEventListener('change', syncAutoHierarchy);

  // Combobox híbrido (input livre + dropdown das abas importadas)
  const renderSheetOptions = (filter = '') => {
    const sheets = Array.isArray(state.importedSheets) ? state.importedSheets : [];
    extSheetToggle.hidden = sheets.length === 0;
    if (!sheets.length) {
      extSheetList.hidden = true;
      extSheetList.replaceChildren();
      return;
    }
    const q = filter.trim().toLowerCase();
    const matches = q ? sheets.filter((s) => s.toLowerCase().includes(q)) : sheets;
    if (!matches.length) {
      extSheetList.hidden = true;
      extSheetList.replaceChildren();
      return;
    }
    extSheetList.replaceChildren();
    matches.forEach((name) => {
      const li = document.createElement('li');
      li.className = 'combo-item';
      li.setAttribute('role', 'option');
      li.setAttribute('aria-selected', String(extSheetEl.value.trim() === name));
      li.textContent = name;
      li.addEventListener('mousedown', (e) => {
        e.preventDefault();
        extSheetEl.value = name;
        extSheetList.hidden = true;
      });
      extSheetList.appendChild(li);
    });
  };

  const openSheetList = (showAll = false) => {
    const sheets = Array.isArray(state.importedSheets) ? state.importedSheets : [];
    if (!sheets.length) return;
    renderSheetOptions(showAll ? '' : extSheetEl.value);
    if (extSheetList.children.length > 0) extSheetList.hidden = false;
  };

  extSheetEl.addEventListener('focus', () => openSheetList(true));
  extSheetEl.addEventListener('input', () => openSheetList(false));
  extSheetEl.addEventListener('blur', () => {
    setTimeout(() => {
      extSheetList.hidden = true;
    }, 120);
  });
  extSheetToggle.addEventListener('mousedown', (e) => {
    e.preventDefault();
    if (!extSheetList.hidden) {
      extSheetList.hidden = true;
    } else {
      extSheetEl.focus();
      openSheetList(true);
    }
  });

  const fillForm = () => {
    urlEl.value = getSheetsUrl();
    tokenEl.value = getSheetsToken();
    extUrlEl.value = getExternalUrl();
    extSheetEl.value = getExternalSheet();
    extTokenEl.value = getExternalToken();
    autoEl.checked = sheetsAutoEnabled();
    autoIntEl.checked = internalAutoEnabled();
    autoExtEl.checked = externalAutoEnabled();
    syncAutoHierarchy();
    renderSheetOptions('');
    extSheetList.hidden = true;
    showMsg('');
    extMsg.textContent = '';
    extMsg.classList.remove('is-error');
  };

  const invalidField = () =>
    [urlEl, extUrlEl].find((el) => el.value.trim() && !isValidSheetsUrl(el.value));

  // Reabrir a modal sempre mostra o que está realmente salvo (descarta digitação não salva).
  $('btnSheetsSync').addEventListener('click', fillForm);

  const save = () => {
    if (!urlEl.value.trim() && !extUrlEl.value.trim()) {
      showMsg('Cole ao menos um link do Web App ou use “Remover / Desativar”.', true);
      urlEl.focus();
      return;
    }
    const invalid = invalidField();
    if (invalid) {
      showMsg('Link inválido. Use o endereço https://script.google.com/macros/s/.../exec.', true);
      invalid.focus();
      return;
    }
    saveSheetsSync(urlEl.value, autoEl.checked, tokenEl.value, autoIntEl.checked, autoExtEl.checked);
    saveExternalSync(extUrlEl.value, extTokenEl.value, extSheetEl.value);
    refreshSheetsUi();
    dlg.close();
  };

  // Testa o link digitado (mesmo antes de salvar), sem gravar nada na planilha externa.
  testBtn.addEventListener('click', async () => {
    const url = extUrlEl.value.trim();
    extMsg.classList.remove('is-error');
    if (!isValidSheetsUrl(url)) {
      extMsg.textContent = 'Cole o link https://script.google.com/macros/s/.../exec da planilha externa para testar.';
      extMsg.classList.add('is-error');
      extUrlEl.focus();
      return;
    }
    testBtn.disabled = true;
    extMsg.textContent = '⏳ Testando o script...';
    try {
      const r = await withoutSendLog(() => testExternalScript(url, extTokenEl.value.trim(), extSheetEl.value.trim()));
      const icon = { ok: '✅', warning: '⚠️', opaque: 'ℹ️', error: '❌' }[r.status];
      extMsg.textContent = `${icon} ${r.text}`;
      extMsg.classList.toggle('is-error', r.status === 'error' || r.status === 'warning');
      showSnackbar(r.text, r.status === 'ok' ? 'success' : r.status === 'error' ? 'error' : 'warning', {
        title: 'Teste · planilha externa'
      });
    } catch {
      extMsg.textContent = '❌ Não foi possível executar o teste (rede indisponível ou link incorreto).';
      extMsg.classList.add('is-error');
    } finally {
      testBtn.disabled = false;
    }
  });

  intTestBtn.addEventListener('click', async () => {
    const url = urlEl.value.trim();
    msg.classList.remove('is-error');
    if (!isValidSheetsUrl(url)) {
      showMsg('Cole o link https://script.google.com/macros/s/.../exec da planilha interna para testar.', true);
      urlEl.focus();
      return;
    }
    intTestBtn.disabled = true;
    showMsg('⏳ Testando o script...');
    try {
      const r = await withoutSendLog(() => testInternalScript(url, tokenEl.value.trim()));
      const icon = { ok: '✅', warning: '⚠️', opaque: 'ℹ️', error: '❌' }[r.status];
      showMsg(`${icon} ${r.text}`, r.status === 'error' || r.status === 'warning');
      showSnackbar(r.text, r.status === 'ok' ? 'success' : r.status === 'error' ? 'error' : 'warning', {
        title: 'Teste · planilha interna'
      });
    } catch {
      showMsg('❌ Não foi possível executar o teste.', true);
    } finally {
      intTestBtn.disabled = false;
    }
  });

  $('sheetsSaveUrl').addEventListener('click', save);
  [urlEl, tokenEl, extUrlEl, extSheetEl, extTokenEl].forEach((el) =>
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        save();
      }
    })
  );
  $('sheetsClearUrl').addEventListener('click', () => {
    clearSheetsSync();
    clearExternalSync();
    fillForm();
    refreshSheetsUi();
    dlg.close();
  });

  // Alteração feita em outra aba do navegador
  window.addEventListener('storage', (e) => {
    if (e.key === null || e.key === SHEETS_URL_KEY || e.key === EXTERNAL_URL_KEY) refreshSheetsUi();
  });

  refreshSheetsUi();
}

