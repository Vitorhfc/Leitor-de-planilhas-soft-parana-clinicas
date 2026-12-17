/* Interface do simulador em blocos de parcelas. */
import { blockOf, calcBlocks, isBlockMode, newBlock, payText, pctTxt } from './simcalc.js';
import { clampPct, resetSim, state } from './state.js';
import { $, brl, fmt, money } from './utils.js';

let signature = '';

const client = () => state.clients[state.sel];

// Recria o HTML só quando a estrutura muda, para não tirar o foco de quem está digitando.
function build(c) {
  const blocks = state.sim.blocks;
  const parcelOpts = Array.from(
    { length: state.negotiation.maxParcelas },
    (_, i) => `<option value="${i + 1}">${i ? `${i + 1}x` : 'À vista (1x)'}</option>`
  ).join('');

  const rows = c.boletos
    .map((b, k) => {
      if (!b.include) return '';
      const opts = blocks.map((_, i) => `<option value="${i}">Bloco ${i + 1}</option>`).join('');
      return `<li><span>${fmt(b.venc)} · ${money(b.valor)}</span><select data-assign="${k}" aria-label="Bloco do boleto de ${fmt(b.venc)}">${opts}</select></li>`;
    })
    .join('');

  const cards = blocks
    .map(
      (_, i) => `<fieldset class="sim-block" data-block="${i}">
        <legend>Bloco ${i + 1}</legend>
        <div class="sim-block-fields">
          <div class="field"><label class="check"><input type="checkbox" data-k="discOn"> Desconto nos juros</label>
            <div class="sim-row"><input type="number" data-k="discPct" step="0.5" inputmode="decimal" aria-label="Desconto do bloco ${i + 1} (%)"><span>%</span></div></div>
          <label class="field"><span class="lbl">Parcelas</span><select data-k="parcelas">${parcelOpts}</select></label>
          <label class="field"><span class="lbl">1º vencimento</span><input type="date" data-k="venc"></label>
        </div>
        <p class="sim-block-res" data-res></p>
        ${blocks.length > 1 ? `<button type="button" class="btn sm" data-remove="${i}">Remover bloco</button>` : ''}
      </fieldset>`
    )
    .join('');

  $('simBlocks').innerHTML = `<ul class="sim-assign">${rows}</ul>${cards}
    <button type="button" class="btn sm" data-add>+ Novo bloco</button>`;
}

function sync(c) {
  const box = $('simBlocks');
  const computed = calcBlocks(c);

  box.querySelectorAll('[data-assign]').forEach((s) => (s.value = String(blockOf(+s.dataset.assign))));

  box.querySelectorAll('[data-block]').forEach((card) => {
    const i = +card.dataset.block;
    const cond = state.sim.blocks[i];
    const r = computed.find((b) => b.num === i + 1);
    const noJuros = !!r && r.jur <= 0;
    const field = (k) => card.querySelector(`[data-k="${k}"]`);

    field('discOn').checked = cond.discOn && !noJuros;
    field('discOn').disabled = noJuros;
    const pct = field('discPct');
    pct.min = state.negotiation.discMin;
    pct.max = state.negotiation.discMax;
    pct.disabled = !cond.discOn || noJuros;
    if (document.activeElement !== pct) pct.value = clampPct(cond.discPct);
    field('parcelas').value = String(Math.min(cond.parcelas, state.negotiation.maxParcelas));
    if (document.activeElement !== field('venc')) field('venc').value = cond.venc;

    card.querySelector('[data-res]').textContent = r
      ? `${r.items.length} boleto(s) · ${brl.format(r.tot)}${r.pct > 0 ? ` − ${pctTxt(r.pct)} dos juros` : ''} = ${brl.format(r.totNeg)}, ${payText(r)}`
      : 'Nenhum boleto neste bloco.';
  });
}

export function renderBlocks() {
  const c = client();
  const on = isBlockMode();
  $('simBlockMode').checked = on;
  $('simBlocks').hidden = !on;
  $('simSingle').hidden = on;
  $('simParcCard').hidden = on;
  if (!c || !on) {
    signature = '';
    $('simBlocks').innerHTML = '';
    return;
  }
  const next = [
    c.key,
    state.sim.blocks.length,
    state.negotiation.maxParcelas,
    c.boletos.map((b) => (b.include ? 1 : 0)).join('')
  ].join('|');
  if (next !== signature) {
    signature = next;
    build(c);
  }
  sync(c);
}

export function initBlocks(onChange) {
  const touch = () => {
    state.sim.touched = true;
    onChange();
  };

  $('simBlockMode').addEventListener('change', () => {
    if ($('simBlockMode').checked) {
      // O primeiro bloco herda a condição geral já simulada.
      const { discOn, discPct, parcelas } = state.sim;
      state.sim.blocks = [{ discOn, discPct, parcelas, venc: '' }, newBlock()];
      state.sim.assign = {};
    } else {
      const { key } = state.sim;
      resetSim();
      state.sim.key = key;
    }
    signature = '';
    touch();
  });

  const box = $('simBlocks');

  const update = (el) => {
    if (el.dataset.assign !== undefined) {
      state.sim.assign[el.dataset.assign] = +el.value;
      return touch();
    }
    const card = el.closest('[data-block]');
    if (!card) return;
    const cond = state.sim.blocks[+card.dataset.block];
    const k = el.dataset.k;
    if (k === 'discOn') cond.discOn = el.checked;
    else if (k === 'parcelas') cond.parcelas = +el.value || 1;
    else if (k === 'venc') cond.venc = el.value;
    else {
      const v = parseFloat(el.value);
      if (!Number.isFinite(v)) return;
      cond.discPct = clampPct(v);
    }
    touch();
  };

  box.addEventListener('change', (e) => {
    update(e.target);
    // Ao sair do campo de %, mostra o valor já ajustado aos limites.
    if (e.target.dataset.k === 'discPct') {
      const cond = state.sim.blocks[+e.target.closest('[data-block]').dataset.block];
      e.target.value = clampPct(cond.discPct);
    }
  });

  box.addEventListener('click', (e) => {
    if (e.target.closest('[data-add]')) {
      state.sim.blocks.push(newBlock());
      return touch();
    }
    const btn = e.target.closest('[data-remove]');
    if (!btn) return;
    const gone = +btn.dataset.remove;
    state.sim.blocks.splice(gone, 1);
    Object.entries(state.sim.assign).forEach(([k, v]) => {
      if (v === gone) state.sim.assign[k] = 0;
      else if (v > gone) state.sim.assign[k] = v - 1;
    });
    signature = '';
    touch();
  });
}
