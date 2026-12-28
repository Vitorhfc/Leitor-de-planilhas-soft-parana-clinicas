import { getStorage, setStorage } from './state.js';

/* Atalhos de teclado configuráveis (Preferências > Atalhos de teclado).
   Usa event.code, então o teclado numérico funciona com Num Lock ligado ou desligado. */

const PREF_KEY = 'rc-atalhos';

const ACTIONS = [
  { id: 'tabCliente', label: 'Aba Cliente', key: 'Numpad1', target: '.tab[data-tab="cliente"]' },
  { id: 'tabRoteiro', label: 'Aba Roteiro', key: 'Numpad2', target: '.tab[data-tab="roteiro"]' },
  { id: 'tabRegistro', label: 'Aba Registro', key: 'Numpad3', target: '.tab[data-tab="registro"]' },
  { id: 'prev', label: 'Cliente anterior', key: 'Numpad4', target: '.workbar .js-prev' },
  { id: 'generate', label: 'Gerar registros', key: 'Numpad5', target: '#quickGenerate' },
  { id: 'next', label: 'Próximo cliente', key: 'Numpad6', target: '.workbar .js-next' }
];

const list = document.getElementById('shortcutList');
let keys = load();
let capturing = null; // id da ação aguardando uma tecla

function defaults() {
  return Object.fromEntries(ACTIONS.map((a) => [a.id, a.key]));
}

function load() {
  try {
    return { ...defaults(), ...JSON.parse(getStorage(PREF_KEY, '{}')) };
  } catch {
    return defaults();
  }
}

function save() {
  setStorage(PREF_KEY, JSON.stringify(keys));
}

function comboOf(e) {
  if (/^(Control|Shift|Alt|Meta|OS)/.test(e.code)) return '';
  return [e.ctrlKey && 'Ctrl', e.altKey && 'Alt', e.shiftKey && 'Shift', e.metaKey && 'Meta', e.code]
    .filter(Boolean)
    .join('+');
}

function format(combo) {
  if (!combo) return 'Sem atalho';
  return combo.replace(/Numpad(\d)/, 'Num $1').replace(/Key([A-Z])$/, '$1').replace(/Digit(\d)$/, '$1');
}

function render() {
  list.innerHTML = ACTIONS.map(
    (a) => `<div class="shortcut-row">
      <span>${a.label}</span>
      <button type="button" class="btn sm shortcut-key" data-action="${a.id}"
        aria-label="Atalho de ${a.label}: ${format(keys[a.id])}. Clique para alterar">
        ${capturing === a.id ? 'Pressione a tecla…' : format(keys[a.id])}
      </button>
    </div>`
  ).join('');
}

function stopCapture() {
  const id = capturing;
  capturing = null;
  render();
  list.querySelector(`[data-action="${id}"]`)?.focus();
}

function capture(e) {
  if (e.code === 'Tab') return stopCapture();
  e.preventDefault();
  e.stopPropagation();
  if (e.code === 'Escape') return stopCapture();

  if (e.code === 'Backspace' || e.code === 'Delete') {
    keys[capturing] = '';
  } else {
    const combo = comboOf(e);
    if (!combo) return;
    // Uma tecla só pode ter uma ação: tira da anterior.
    ACTIONS.forEach((a) => {
      if (keys[a.id] === combo) keys[a.id] = '';
    });
    keys[capturing] = combo;
  }
  save();
  stopCapture();
}

// Enquanto o operador digita, ou com modal/tela sobreposta aberta, os atalhos não disparam.
function isBlocked(target) {
  if (target.closest?.('textarea, select, [contenteditable="true"], input:not([type="checkbox"], [type="radio"], [type="button"])')) return true;
  if (document.querySelector('dialog[open]')) return true;
  return ['viewer', 'welcome'].some((id) => document.getElementById(id)?.checkVisibility());
}

function onKeydown(e) {
  if (capturing) return capture(e);
  if (e.repeat || e.defaultPrevented || isBlocked(e.target)) return;

  const combo = comboOf(e);
  const action = combo && ACTIONS.find((a) => keys[a.id] === combo);
  if (!action) return;

  e.preventDefault();
  document.querySelector(action.target)?.click();
}

if (list) {
  render();
  list.addEventListener('click', (e) => {
    const b = e.target.closest('.shortcut-key');
    if (!b) return;
    capturing = b.dataset.action;
    render();
    list.querySelector(`[data-action="${capturing}"]`).focus();
  });
  document.getElementById('shortcutReset').addEventListener('click', () => {
    keys = defaults();
    capturing = null;
    save();
    render();
  });
  document.getElementById('settingsDlg').addEventListener('close', () => {
    capturing = null;
    render();
  });
  document.addEventListener('keydown', onKeydown, true);
}
