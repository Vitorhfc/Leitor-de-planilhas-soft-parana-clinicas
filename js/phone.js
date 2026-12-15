import { copyText, say } from './clipboard.js';
import { $ } from './utils.js';

function phoneDigits() {
  let d = $('ph').value.replace(/\D/g, '');
  if (d.length >= 12 && d.slice(0, 2) === '55') d = d.slice(2);
  // Remove um zero de discagem que já venha na planilha, para o DDD ficar sempre nas 2 primeiras posições.
  if (d.length >= 11 && d[0] === '0') d = d.slice(1);
  return d;
}

// Copia o telefone sem DDD (usado pelo botão e ao avançar para o próximo cliente).
export function copyPhoneLocal() {
  const d = phoneDigits();
  if (!d) {
    say('Telefone vazio.', 'phoneMsg');
    return;
  }
  copyText(d.length >= 10 ? d.slice(2) : d, 'Sem DDD', 'phoneMsg');
  bumpPhone('local');
}

export function copyPhoneDdd() {
  const d = phoneDigits();
  if (!d) {
    say('Telefone vazio.', 'phoneMsg');
    return;
  }
  const withZero = $('zeroDdd').checked && d.length >= 10 ? `0${d}` : d;
  copyText(withZero, 'Com DDD', 'phoneMsg');
  bumpPhone('ddd');
}

// Contador de cliques nos botões de telefone (por cliente; zera ao trocar de cliente).
const PHONE_BTNS = { ddd: 'copyPhoneDdd', local: 'copyPhone' };
const phoneClicks = { ddd: 0, local: 0 };

function bumpPhone(kind) {
  phoneClicks[kind] += 1;
  const btn = $(PHONE_BTNS[kind]);
  const badge = btn.querySelector('.ph-count');
  badge.textContent = phoneClicks[kind];
  badge.hidden = false;
  btn.classList.add('is-used');
  // Reinicia a animação de "pulso" a cada clique
  btn.classList.remove('is-hit');
  void btn.offsetWidth;
  btn.classList.add('is-hit');
}

export function resetPhoneClicks() {
  Object.keys(PHONE_BTNS).forEach((kind) => {
    phoneClicks[kind] = 0;
    const btn = $(PHONE_BTNS[kind]);
    btn.classList.remove('is-used', 'is-hit');
    btn.querySelector('.ph-count').hidden = true;
  });
}

