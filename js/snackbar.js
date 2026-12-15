// Snackbar global: sempre no canto inferior esquerdo, independente da aba ou do cliente selecionado.
// O container é criado sob demanda; os avisos se empilham e cada um some sozinho.
const DURATIONS = { success: 4500, warning: 7000, error: 8000 };
const MAX_VISIBLE = 4;
const LEAVE_MS = 200;

let host = null;

function getHost() {
  if (host?.isConnected) return host;
  host = document.createElement('div');
  host.id = 'snackbar';
  host.className = 'snackbar-host';
  host.setAttribute('role', 'status');
  host.setAttribute('aria-live', 'polite');
  document.body.appendChild(host);
  return host;
}

function dismiss(item) {
  if (!item.isConnected || item.classList.contains('is-leaving')) return;
  item.classList.add('is-leaving');
  setTimeout(() => item.remove(), LEAVE_MS);
}

// type: 'success' | 'warning' | 'error'. options.title: rótulo em destaque (ex.: "Controle externo").
// O texto entra via textContent: nomes de clientes são dados livres.
export function showSnackbar(message, type = 'success', options = {}) {
  if (!message) return;
  const root = getHost();

  const item = document.createElement('div');
  item.className = 'snack';
  item.dataset.type = type;

  const body = document.createElement('div');
  body.className = 'snack-body';
  if (options.title) {
    const title = document.createElement('strong');
    title.className = 'snack-title';
    title.textContent = options.title;
    body.appendChild(title);
  }
  const text = document.createElement('span');
  text.textContent = message;
  body.appendChild(text);

  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'snack-close';
  close.setAttribute('aria-label', 'Fechar aviso');
  close.textContent = '×';
  close.addEventListener('click', () => dismiss(item));

  item.append(body, close);
  root.appendChild(item);

  while (root.children.length > MAX_VISIBLE) root.firstElementChild.remove();

  setTimeout(() => dismiss(item), DURATIONS[type] ?? DURATIONS.success);
}
