import { renderClient } from './client-renderer.js';
import { HIDE_PASTE_KEY, KEEP_SHEET_KEY, SHEET_SRC_KEY, deleteSavedSheet, persistSheet, syncPastePanel } from './sheet-data.js';
import { renderScript } from './scriptBuilder.js';
import { getStorage, removeStorage, setStorage } from './state.js';
import { $ } from './utils.js';

const ZERO_DDD_KEY = 'rc-zero-ddd';

export function initThemeAndCollapsibles() {
  const root = document.documentElement;
  const savedTheme = getStorage('rc-tema');
  if (savedTheme === 'dark' || savedTheme === 'light') {
    root.setAttribute('data-theme', savedTheme);
  }

  $('btnTheme').addEventListener('click', () => {
    const isDark =
      root.getAttribute('data-theme') === 'dark' ||
      (!root.hasAttribute('data-theme') && window.matchMedia('(prefers-color-scheme: dark)').matches);
    const next = isDark ? 'light' : 'dark';
    root.setAttribute('data-theme', next);
    setStorage('rc-tema', next);
  });

  let closedGroups = [];
  try {
    closedGroups = JSON.parse(getStorage('rc-grupos-fechados')) || [];
  } catch {}

  document.querySelectorAll('details.collapsible').forEach((d) => {
    if (closedGroups.indexOf(d.id) >= 0) d.open = false;
    d.addEventListener('toggle', () => {
      const i = closedGroups.indexOf(d.id);
      if (d.open && i >= 0) closedGroups.splice(i, 1);
      else if (!d.open && i < 0) closedGroups.push(d.id);
      setStorage('rc-grupos-fechados', JSON.stringify(closedGroups));
    });
  });

  document.querySelectorAll('details.collapsible > summary').forEach((summary) => {
    summary.addEventListener('click', (e) => {
      if (e.target.closest('input')) e.preventDefault();
    });
    summary.addEventListener('keyup', (e) => {
      if (e.target !== summary) e.preventDefault();
    });
  });
}

// Aplica na interface as preferências salvas (deve rodar antes de restaurar a planilha).
export function loadPreferences() {
  const savedAgent = getStorage('rc-agente');
  if (savedAgent) $('agent').value = savedAgent;
  $('skipWorked').checked = getStorage('rc-pular-trabalhados') === '1';
  $('keepSheet').checked = getStorage(KEEP_SHEET_KEY) === '1';
  $('zeroDdd').checked = getStorage(ZERO_DDD_KEY) === '1';
  $('hidePaste').checked = getStorage(HIDE_PASTE_KEY, '1') === '1';
}

export function bindPreferenceEvents() {
  $('skipWorked').addEventListener('change', () => {
    setStorage('rc-pular-trabalhados', $('skipWorked').checked ? '1' : '0');
    renderClient();
  });

  $('keepSheet').addEventListener('change', () => {
    const on = $('keepSheet').checked;
    setStorage(KEEP_SHEET_KEY, on ? '1' : '0');
    if (on) persistSheet();
    else {
      deleteSavedSheet().catch(() => {
        $('status').textContent = 'Não foi possível apagar a planilha salva do navegador.';
      });
      removeStorage(SHEET_SRC_KEY);
    }
  });

  $('zeroDdd').addEventListener('change', () => setStorage(ZERO_DDD_KEY, $('zeroDdd').checked ? '1' : '0'));

  $('hidePaste').addEventListener('change', () => {
    setStorage(HIDE_PASTE_KEY, $('hidePaste').checked ? '1' : '0');
    syncPastePanel();
  });

  $('agent').addEventListener('input', () => {
    setStorage('rc-agente', $('agent').value);
    renderScript();
  });
}
