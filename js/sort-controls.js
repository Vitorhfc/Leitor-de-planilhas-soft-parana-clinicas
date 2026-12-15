import { selectClient } from './client-controller.js';
import { renderClient } from './client-renderer.js';
import { SORT_OPTIONS, SORTS, WORKED_OPTIONS, computeOrder, firstInOrder, renderClientList } from './queue.js';
import { getStorage, setStorage, state } from './state.js';
import { $ } from './utils.js';
import { buildView } from './viewer.js';

export function initSortControls() {
  const fillSelect = (selEl, pairs) => {
    selEl.innerHTML = pairs.map((p) => `<option value="${p[0]}">${p[1]}</option>`).join('');
  };

  document.querySelectorAll('.js-sort').forEach((s) => fillSelect(s, SORT_OPTIONS));
  document.querySelectorAll('.js-worked').forEach((s) => fillSelect(s, WORKED_OPTIONS));

  const syncSortControls = () => {
    document.querySelectorAll('.js-sort').forEach((s) => (s.value = state.sortBy));
    document.querySelectorAll('.js-worked').forEach((s) => (s.value = state.workedMode));
  };

  const savedSort = getStorage('rc-ordem');
  const savedWorked = getStorage('rc-trabalhados');
  if (savedSort && SORTS[savedSort]) state.sortBy = savedSort;
  if (savedWorked === 'last' || savedWorked === 'hide') state.workedMode = savedWorked;
  syncSortControls();

  document.querySelectorAll('.js-sort').forEach((s) => {
    s.addEventListener('change', () => {
      state.sortBy = s.value;
      syncSortControls();
      setStorage('rc-ordem', state.sortBy);
      if (state.clients.length) {
        state.navHistory = [];
        computeOrder(-1);
        selectClient(firstInOrder());
        $('clients').scrollTop = 0;
      }
      if (!$('viewer').hidden) buildView();
    });
  });

  document.querySelectorAll('.js-worked').forEach((s) => {
    s.addEventListener('change', () => {
      state.workedMode = s.value;
      syncSortControls();
      setStorage('rc-trabalhados', state.workedMode);
      computeOrder();
      renderClientList();
      renderClient();
      if (!$('viewer').hidden) buildView();
    });
  });
}

