import { renderClient } from './client-renderer.js';
import { parseSheetText } from './parser.js';
import { computeHidden, computeOrder, firstInOrder, renderClientList } from './queue.js';
import { resetContact } from './records.js';
import { renderScript } from './scriptBuilder.js';
import { IMPORTED_SHEETS_KEY, getStorage, removeStorage, setStorage, state } from './state.js';
import { $ } from './utils.js';
import { syncFilterForm } from './viewer.js';

export const SHEET_KEY = 'rc-planilha';
export const KEEP_SHEET_KEY = 'rc-manter-planilha';
export const SHEET_SRC_KEY = 'rc-planilha-origem';
export const HIDE_PASTE_KEY = 'rc-ocultar-colar';

// 'import' quando os dados vieram de um arquivo; 'paste' quando foram colados (ou não há dados).
let sheetSource = 'paste';
let welcome;

export function attachWelcome(w) {
  welcome = w;
}

export function failImport(msg) {
  welcome.fail(msg);
}

export function collapseSheetIfLoaded() {
  if (state.clients.length) $('sheetPanel').open = false;
}

function setSheetSource(src) {
  sheetSource = src;
  if ($('keepSheet').checked) setStorage(SHEET_SRC_KEY, src);
}

// Puramente visual: o <textarea> continua existindo e sendo usado pelo importador.
export function syncPastePanel() {
  const hide = $('hidePaste').checked && sheetSource === 'import' && state.clients.length > 0;
  $('sheetPanel').hidden = hide;
}

// Grava (ou apaga) a planilha colada/importada no localStorage, conforme a opção das preferências.
export function persistSheet() {
  if (!$('keepSheet').checked) return;
  const txt = $('paste').value;
  if (!txt.trim()) {
    removeStorage(SHEET_KEY);
    removeStorage(SHEET_SRC_KEY);
    return;
  }
  try {
    localStorage.setItem(SHEET_KEY, txt);
    setStorage(SHEET_SRC_KEY, sheetSource);
  } catch {
    $('status').textContent += ' · Planilha grande demais para salvar no navegador.';
  }
}

export function withBusy(fn) {
  const sp = $('spinner');
  sp.hidden = false;
  $('status').textContent = 'Processando dados…';
  // Dois frames: garante que o spinner seja pintado antes do parse (síncrono) travar a thread.
  requestAnimationFrame(() =>
    setTimeout(() => {
      try {
        fn();
      } finally {
        sp.hidden = true;
      }
    }, 0)
  );
}

export function doParse() {
  state.sheetRestored = false;
  const prevKey = state.clients[state.sel] ? state.clients[state.sel].key : null;
  const res = parseSheetText($('paste').value);

  state.clients = res.clients;
  state.lastLines = res.lines;
  state.lastCols = res.maxCols;

  $('btnView').disabled = !state.lastLines.some((L) => L.st !== 'blank');
  $('clientSearch').disabled = state.clients.length === 0;
  if (!state.clients.length) $('clientSearch').value = '';

  const filterStats = computeHidden();
  const idx = state.clients.findIndex((c) => c.key === prevKey);
  state.navHistory = [];
  state.histOpen = false;

  if (idx >= 0 && !state.filterHidden.has(idx)) {
    state.sel = idx;
    computeOrder();
  } else {
    computeOrder(-1);
    state.sel = firstInOrder();
    computeOrder();
  }

  $('status').textContent = '';

  renderClientList();
  renderClient();
  renderScript();
  syncFilterForm(filterStats);
  if (!state.clients.length) $('sheetPanel').open = true;
  persistSheet();
  syncPastePanel();
  welcome.sync(state.clients.length);
}

// Fluxos de entrada de dados (antes inline em bindEvents/init).
export function onPasteInput() {
  setSheetSource('paste');
  withBusy(() => {
    doParse();
    collapseSheetIfLoaded();
  });
}

export function clearSheet() {
  const hadData = state.clients.length > 0;
  $('paste').value = '';
  $('clientSearch').value = '';
  state.importedSheets = [];
  removeStorage(IMPORTED_SHEETS_KEY);
  setSheetSource('paste');
  if (hadData) welcome.reopen();
  doParse();
  if (!hadData) $('paste').focus();
}

export function startManualPaste() {
  setSheetSource('paste');
  syncPastePanel();
  $('sheetPanel').open = true;
  $('paste').focus();
}

export function importSheet(tsv) {
  $('paste').value = tsv;
  setSheetSource('import');
  state.clients = [];
  state.sel = 0;
  $('clientSearch').value = '';
  withBusy(() => {
    doParse();
    resetContact();
    collapseSheetIfLoaded();
  });
}

// Restaura a planilha salva (se a preferência estiver ativa). Retorna true quando havia dados.
export function restoreSavedSheet() {
  const savedSheet = $('keepSheet').checked ? getStorage(SHEET_KEY) : null;
  if (!savedSheet) return false;
  $('paste').value = savedSheet;
  sheetSource = getStorage(SHEET_SRC_KEY) === 'import' ? 'import' : 'paste';
  try {
    const savedTabList = JSON.parse(getStorage(IMPORTED_SHEETS_KEY, '[]'));
    if (Array.isArray(savedTabList)) state.importedSheets = savedTabList;
  } catch {}
  return true;
}

export function initialParse(restored) {
  doParse();
  if (restored) {
    collapseSheetIfLoaded();
    state.sheetRestored = true;
  }
}
