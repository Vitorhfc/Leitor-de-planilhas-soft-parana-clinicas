import { copyText } from './clipboard.js';
import { nextClient, onFiltersChanged, prevClient, selectClient } from './client-controller.js';
import { renderTotals, setTab } from './client-renderer.js';
import { openDialog } from './dialogs.js';
import { renderHistory } from './history.js';
import { copyPhoneDdd, copyPhoneLocal } from './phone.js';
import { clearFilters, renderClientList } from './queue.js';
import { getScriptPlainText, renderScript } from './scriptBuilder.js';
import { clearSheet, onPasteInput } from './sheet-data.js';
import { state } from './state.js';
import { $ } from './utils.js';

export function initDialogs() {
  // Modais nativos (<dialog>): centralizados, com fundo escurecido, foco preso e Esc para fechar
  document.querySelectorAll('[data-dialog]').forEach((btn) => {
    btn.addEventListener('click', () => openDialog(btn.dataset.dialog));
  });
  document.querySelectorAll('dialog.dlg').forEach((dlg) => {
    dlg.querySelectorAll('[data-dialog-close]').forEach((b) => b.addEventListener('click', () => dlg.close()));
    // Clique no fundo escurecido (fora do cartão) fecha
    dlg.addEventListener('mousedown', (e) => {
      if (e.target === dlg) dlg.close();
    });
  });
}

export function bindEvents() {
  $('paste').addEventListener('input', onPasteInput);
  document.querySelector('.tabs').addEventListener('click', (e) => {
    const t = e.target.closest('.tab');
    if (t) setTab(t.dataset.tab);
  });
  $('btnClear').addEventListener('click', clearSheet);

  $('clientSearch').addEventListener('input', renderClientList);
  $('filterClear').addEventListener('click', () => {
    clearFilters();
    onFiltersChanged();
  });
  $('clients').addEventListener('click', (e) => {
    const b = e.target.closest('.client');
    if (b) selectClient(+b.getAttribute('data-i'));
  });

  $('nm').addEventListener('input', () => {
    state.clients[state.sel].nm = $('nm').value;
    renderScript();
  });
  $('em').addEventListener('input', () => {
    state.clients[state.sel].email = $('em').value;
    renderScript();
  });
  $('ph').addEventListener('input', () => {
    state.clients[state.sel].phone = $('ph').value;
  });

  $('boletos').addEventListener('change', (e) => {
    const cb = e.target;
    if (!cb.matches('input[type="checkbox"]')) return;
    state.clients[state.sel].boletos[+cb.getAttribute('data-i')].include = cb.checked;
    renderTotals();
    renderScript();
  });

  $('withNF').addEventListener('change', renderScript);
  $('histToggle').addEventListener('click', () => {
    state.histOpen = !state.histOpen;
    renderHistory();
  });

  $('copyAll').addEventListener('click', () => copyText(getScriptPlainText(false), 'Roteiro'));
  $('copyOpen').addEventListener('click', () => copyText(getScriptPlainText(true), 'Abertura'));
  $('copyPhoneDdd').addEventListener('click', copyPhoneDdd);
  $('copyPhone').addEventListener('click', copyPhoneLocal);

  document.addEventListener('click', (e) => {
    if (e.target.closest('.js-next')) nextClient();
    else if (e.target.closest('.js-prev')) prevClient();
  });
}
