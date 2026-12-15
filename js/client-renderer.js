import { renderHistory } from './history.js';
import { nextIndex, prevIndex } from './queue.js';
import { state } from './state.js';
import { $, brl, daysLate, esc, fmt, hasJuros, money, sumOf } from './utils.js';

export function setTab(name) {
  document.querySelector('.main').dataset.tab = name;
  document.querySelectorAll('.tab').forEach((t) => t.setAttribute('aria-selected', String(t.dataset.tab === name)));
}

export function renderTotals() {
  const c = state.clients[state.sel];
  if (!c) return;
  const inc = c.boletos.filter((b) => b.include);
  if (!c.boletos.length) {
    $('totals').textContent = 'Nenhuma data de vencimento foi encontrada nas linhas deste cliente.';
    return;
  }
  const labelBoleto = c.boletos.length === 1 ? 'boleto' : 'boletos';
  const jurosTxt = hasJuros(inc)
    ? ` (título ${brl.format(sumOf(inc, 'titulo'))} + juros ${brl.format(sumOf(inc, 'juros'))})`
    : '';
  $('totals').textContent = `${inc.length} de ${c.boletos.length} ${labelBoleto} no roteiro · ${brl.format(sumOf(inc))} em aberto${jurosTxt}`;
}

export function renderClient() {
  const hiddenByFilter = state.filterHidden.has(state.sel);
  const c = hiddenByFilter ? null : state.clients[state.sel];
  const empty = $('emptyState');
  if (!empty.dataset.def) empty.dataset.def = empty.textContent;
  empty.textContent = hiddenByFilter
    ? 'Todos os clientes estão ocultos pelos filtros ativos. Ajuste ou limpe os filtros.'
    : empty.dataset.def;
  $('histPanel').hidden = hiddenByFilter;
  empty.hidden = !!c;
  $('clientBody').hidden = !c;
  $('rotTab').hidden = !c;
  $('wbName').hidden = !c;
  $('wbName').textContent = c ? c.name : '';
  $('wbName').title = c ? c.name : '';
  renderHistory();

  const hasNext = nextIndex() >= 0;
  document.querySelectorAll('.js-next').forEach((b) => (b.disabled = !hasNext));
  document.querySelectorAll('.js-prev').forEach((b) => (b.disabled = prevIndex() < 0));
  if (!c) {
    const tab = document.querySelector('.main').dataset.tab;
    if (tab === 'roteiro') setTab('cliente');
    return;
  }

  $('cWorked').hidden = !c.worked;
  $('cPos').textContent = `${state.ord.indexOf(state.sel) + 1} de ${state.ord.length}`;
  $('requestPreview').hidden = true;
  $('cName').textContent = c.name;
  $('cDoc').textContent = c.doc || `Sem CPF/CNPJ${c.code ? ` · cód. ${c.code}` : ''}`;
  $('nm').value = c.nm;
  $('em').value = c.email;
  $('ph').value = c.phone;

  // Coluna Tipo só ocupa espaço quando algum boleto traz esse dado
  $('boletos').closest('table').classList.toggle('no-tipo', !c.boletos.some((b) => b.tipo));
  $('boletos').innerHTML = c.boletos
    .map((b, i) => {
      const d = daysLate(b);
      let chip;
      if (d > 0) chip = `<span class="chip late">${d} ${d === 1 ? 'dia' : 'dias'} em atraso</span>`;
      else if (d === 0) chip = '<span class="chip soon">vence hoje</span>';
      else chip = `<span class="chip soon">vence em ${-d} ${d === -1 ? 'dia' : 'dias'}</span>`;

      return `<tr><td class="c-inc"><input type="checkbox" data-i="${i}"${b.include ? ' checked' : ''} aria-label="Incluir boleto de ${fmt(b.venc)}"></td><td data-l="Vencimento">${fmt(b.venc)}</td><td data-l="Tipo">${esc(b.tipo || '—')}</td><td class="mono" data-l="Nota">${esc(b.nota || '—')}</td><td class="num" data-l="Título">${money(b.titulo)}</td><td class="num" data-l="Juros">${money(b.juros)}</td><td class="num" data-l="Atualizado">${money(b.valor)}</td><td class="c-sit">${chip}</td></tr>`;
    })
    .join('');

  renderTotals();
}

