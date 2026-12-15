import { registerClientProgress } from './counters.js';
import { renderClient, setTab } from './client-renderer.js';
import { copyPhoneLocal, resetPhoneClicks } from './phone.js';
import { computeHidden, computeOrder, firstInOrder, nextIndex, prevIndex, renderClientList } from './queue.js';
import { refreshTime, resetContact } from './records.js';
import { renderScript } from './scriptBuilder.js';
import { resetSim, state } from './state.js';
import { $ } from './utils.js';
import { buildView, syncFilterForm } from './viewer.js';

export function selectClient(i) {
  state.sel = i;
  state.histOpen = false;
  resetPhoneClicks();
  computeOrder();
  refreshTime();
  resetContact();
  renderClientList();
  renderClient();
  resetSim();
  renderScript();
}

export function nextClient() {
  const n = nextIndex();
  if (n < 0) return;
  const cur = state.clients[state.sel];
  cur.worked = true;
  registerClientProgress(cur.key);
  state.navHistory.push(state.sel);
  selectClient(n);
  showClientPanel();
  copyPhoneLocal();
}

function showClientPanel() {
  setTab('cliente');
  $('clientPanel').open = true;
  $('clientPanel').scrollIntoView({ block: 'start' });
}

// Abre um cliente escolhido na modal "Ver tabela" (duplo clique), mantendo o "Cliente anterior" funcional.
export function pickClient(ci) {
  if (ci !== state.sel) state.navHistory.push(state.sel);
  selectClient(ci);
  showClientPanel();
}

export function prevClient() {
  const p = prevIndex();
  if (p < 0) return;
  if (state.navHistory.length) state.navHistory.pop();
  selectClient(p);
  showClientPanel();
}

// Recalcula ocultos/fila após aplicar ou limpar filtros, preservando o cliente atual quando possível.
export function onFiltersChanged() {
  const stats = computeHidden();
  state.navHistory = state.navHistory.filter((i) => !state.filterHidden.has(i));
  computeOrder();

  let moved = false;
  if (state.filterHidden.has(state.sel)) {
    state.sel = firstInOrder();
    computeOrder();
    state.histOpen = false;
    moved = true;
  }

  if (moved && state.ord.length) {
    selectClient(state.sel);
  } else {
    renderClientList();
    renderClient();
    renderScript();
  }
  syncFilterForm(stats);
  if (!$('viewer').hidden) buildView();
}

