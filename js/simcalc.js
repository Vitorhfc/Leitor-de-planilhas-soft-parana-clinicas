/* Cálculo da simulação: usado pelo modo "todas juntas" e por cada bloco de parcelas. */
import { clampPct, state } from './state.js';
import { brl, fmt, listJoin, sumOf } from './utils.js';

const round2 = (n) => Math.round(n * 100) / 100;
export const pctTxt = (p) => `${+Number(p).toFixed(2)}`.replace('.', ',') + '%';
export const dateBr = (iso) => (iso ? iso.split('-').reverse().join('/') : '');

// Desconto incide SOMENTE sobre os juros. Total negociado = títulos + juros com desconto.
export function calcCond(inc, cond) {
  const jur = sumOf(inc, 'juros');
  const soma = sumOf(inc, 'titulo') + jur;
  const tot = soma > 0 ? soma : sumOf(inc);
  const tit = round2(tot - jur);
  const pct = cond.discOn && jur > 0 ? clampPct(cond.discPct) : 0;
  const desc = round2((jur * pct) / 100);
  const jurFinal = round2(jur - desc);
  const totNeg = round2(tit + jurFinal);
  const n = Math.min(Math.max(1, Math.floor(cond.parcelas) || 1), state.negotiation.maxParcelas);
  return { tit, jur, tot, pct, desc, jurFinal, totNeg, n, parcela: totNeg / n };
}

export const newBlock = () => ({ discOn: false, discPct: state.negotiation.discMin, parcelas: 1, venc: '' });

export const isBlockMode = () => Array.isArray(state.sim.blocks);

export function blockOf(index) {
  const b = state.sim.assign[index] || 0;
  return b < state.sim.blocks.length ? b : 0;
}

// Blocos com ao menos um boleto marcado, já calculados. Vazio fora do modo blocos.
export function calcBlocks(c) {
  if (!c || !isBlockMode()) return [];
  return state.sim.blocks
    .map((cond, i) => {
      const items = c.boletos.filter((b, k) => b.include && blockOf(k) === i);
      return { num: i + 1, items, venc: cond.venc, ...calcCond(items, cond) };
    })
    .filter((b) => b.items.length);
}

export function sumBlocks(blocks) {
  const add = (k) => round2(blocks.reduce((s, b) => s + b[k], 0));
  return { desc: add('desc'), jurFinal: add('jurFinal'), totNeg: add('totNeg') };
}

export const payText = (r) =>
  r.n > 1 ? `em ${r.n}x de ${brl.format(r.parcela)}` : `à vista (${brl.format(r.parcela)})`;

// Uma linha de texto por bloco (roteiro e mensagem ao setor).
export function blockText(b) {
  const venc = listJoin(b.items.map((i) => fmt(i.venc)));
  const disc = b.pct > 0 ? `${pctTxt(b.pct)} de desconto nos juros (${brl.format(b.desc)})` : 'sem desconto';
  const first = b.venc ? `, ${b.n > 1 ? '1º vencimento' : 'vencimento'} ${dateBr(b.venc)}` : '';
  return `Bloco ${b.num} (venc. ${venc}): ${disc}; total ${brl.format(b.totNeg)}, ${payText(b)}${first}`;
}
