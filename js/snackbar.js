// Snackbar global: sempre no canto inferior esquerdo, independente da aba ou do cliente selecionado.
// Não depende de nenhum elemento do index.html: o container é criado sob demanda.
const DURATION = { success: 4500, error: 7000 };
const MAX_VISIBLE = 3;
const LEAVE_MS = 200;

let host = null;

function getHost() {
  if (host && host.isConnected) return host;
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

// kind: 'success' | 'error'. O texto entra via textContent (nomes de clientes são dados sensíveis/livres).
export function showSnack(message, kind = 'success') {
  if (!message) return;
  const root = getHost();
  const item = document.createElement('div');
  item.className = `snack ${kind === 'error' ? 'error' : 'success'}`;

  const text = document.createElement('span');
  text.textContent = message;

  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'snack-close';
  close.setAttribute('aria-label', 'Fechar aviso');
  close.textContent = '×';
  close.addEventListener('click', () => dismiss(item));

  item.append(text, close);
  root.appendChild(item);

  // Mantém no máximo MAX_VISIBLE avisos empilhados (o mais antigo sai primeiro).
  while (root.children.length > MAX_VISIBLE) root.firstElementChild.remove();

  setTimeout(() => dismiss(item), DURATION[kind] || DURATION.success);
}
