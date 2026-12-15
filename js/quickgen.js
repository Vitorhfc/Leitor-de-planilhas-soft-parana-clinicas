import { getStorage, setStorage, state } from './state.js';

/* Botão "Gerar registros" da barra de abas: dispara o mesmo fluxo do botão
   #generateRecords da aba Registro, usando os valores já preenchidos lá. */

const PREF_KEY = 'rc-botao-gerar-rapido'; // '1' (padrão) mostra, '0' oculta
const LABEL = 'Gerar registros';

const btn = document.getElementById('quickGenerate');
const pref = document.getElementById('showQuickGen');
const main = document.querySelector('.main');
let resetTimer = 0;

function applyVisibility() {
  btn.hidden = !pref.checked;
}

function generate() {
  const source = document.getElementById('generateRecords');
  if (!source || !state.clients.length) return;

  const tabBefore = main.dataset.tab;
  source.click(); // mesmo caminho do botão da aba Registro (funciona com a aba oculta)

  // Se o fluxo existente trocar para a aba Registro, volta para a aba onde o operador estava.
  if (main.dataset.tab !== tabBefore) {
    document.querySelector(`.tab[data-tab="${tabBefore}"]`)?.click();
  }

  btn.textContent = 'Gerado ✓';
  clearTimeout(resetTimer);
  resetTimer = setTimeout(() => (btn.textContent = LABEL), 1500);
}

if (btn && pref && main) {
  pref.checked = getStorage(PREF_KEY, '1') !== '0';
  applyVisibility();
  pref.addEventListener('change', () => {
    setStorage(PREF_KEY, pref.checked ? '1' : '0');
    applyVisibility();
  });
  btn.addEventListener('click', generate);
}
