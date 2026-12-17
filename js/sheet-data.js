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

const SHEET_DB_NAME = 'rc-sheet-storage';
const SHEET_DB_VERSION = 1;
const SHEET_STORE_NAME = 'sheets';
const SHEET_DB_RECORD = 'main';

function openSheetDB() {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) {
      reject(new Error('IndexedDB não está disponível neste navegador.'));
      return;
    }
    const request = indexedDB.open(SHEET_DB_NAME, SHEET_DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(SHEET_STORE_NAME)) db.createObjectStore(SHEET_STORE_NAME);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Não foi possível abrir o armazenamento.'));
  });
}

async function saveSheetToDB(value) {
  const db = await openSheetDB();
  try {
    await new Promise((resolve, reject) => {
      const tx = db.transaction(SHEET_STORE_NAME, 'readwrite');
      tx.objectStore(SHEET_STORE_NAME).put(value, SHEET_DB_RECORD);
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error || new Error('Falha ao salvar a planilha.'));
      tx.onabort = () => reject(tx.error || new Error('Gravação da planilha cancelada.'));
    });
  } finally {
    db.close();
  }
}

async function readSheetFromDB() {
  const db = await openSheetDB();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(SHEET_STORE_NAME, 'readonly');
      const request = tx.objectStore(SHEET_STORE_NAME).get(SHEET_DB_RECORD);
      request.onsuccess = () => resolve(request.result ?? null);
      request.onerror = () => reject(request.error || new Error('Falha ao ler a planilha salva.'));
    });
  } finally {
    db.close();
  }
}

export async function deleteSavedSheet() {
  const db = await openSheetDB();
  try {
    await new Promise((resolve, reject) => {
      const tx = db.transaction(SHEET_STORE_NAME, 'readwrite');
      tx.objectStore(SHEET_STORE_NAME).delete(SHEET_DB_RECORD);
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error || new Error('Falha ao apagar a planilha salva.'));
      tx.onabort = () => reject(tx.error || new Error('Remoção da planilha cancelada.'));
    });
  } finally {
    db.close();
  }
}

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

// Grava (ou apaga) a planilha no IndexedDB, adequado para arquivos grandes.
export async function persistSheet() {
  if (!$('keepSheet').checked) return;
  const txt = $('paste').value;
  if (!txt.trim()) {
    try {
      await deleteSavedSheet();
      removeStorage(SHEET_SRC_KEY);
    } catch {
      $('status').textContent += ' · Não foi possível remover a planilha salva.';
    }
    return;
  }
  try {
    await saveSheetToDB(txt);
    setStorage(SHEET_SRC_KEY, sheetSource);
    // Remove eventual cópia antiga do Local Storage (pode estar ausente ou ser pequena).
    removeStorage(SHEET_KEY);
  } catch (error) {
    $('status').textContent += ` · Não foi possível salvar a planilha: ${error.message}`;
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

// Restaura a planilha salva no IndexedDB. Também migra uma eventual cópia legada.
export async function restoreSavedSheet() {
  if (!$('keepSheet').checked) return false;
  try {
    let savedSheet = await readSheetFromDB();
    if (!savedSheet) {
      const legacySheet = getStorage(SHEET_KEY);
      if (legacySheet) {
        await saveSheetToDB(legacySheet);
        savedSheet = legacySheet;
        removeStorage(SHEET_KEY);
      }
    }
    if (!savedSheet) return false;
    $('paste').value = savedSheet;
    sheetSource = getStorage(SHEET_SRC_KEY) === 'import' ? 'import' : 'paste';
    try {
      const savedTabList = JSON.parse(getStorage(IMPORTED_SHEETS_KEY, '[]'));
      if (Array.isArray(savedTabList)) state.importedSheets = savedTabList;
    } catch {}
    return true;
  } catch (error) {
    $('status').textContent = `Não foi possível restaurar a planilha salva: ${error.message}`;
    return false;
  }
}

export function initialParse(restored) {
  doParse();
  if (restored) {
    collapseSheetIfLoaded();
    state.sheetRestored = true;
  }
}
