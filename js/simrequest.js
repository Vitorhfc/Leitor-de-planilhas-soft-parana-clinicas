/* Botão "Gerar registro e preencher pedido" do simulador. */
import { setTab } from './client-renderer.js';
import { say } from './clipboard.js';
import { generateRecords } from './records.js';
import { openRequest, submitRequest } from './requests.js';
import { calcSim } from './scriptBuilder.js';
import { calcBlocks, isBlockMode } from './simcalc.js';
import { state } from './state.js';
import { $ } from './utils.js';

function generateFromSim() {
  const c = state.clients[state.sel];
  const inc = c ? c.boletos.filter((b) => b.include) : [];
  if (!inc.length) return say('Marque ao menos um boleto na aba Cliente.', 'simPrintMsg');

  const conds = isBlockMode() ? calcBlocks(c) : [calcSim(inc)];
  const parcelado = conds.some((r) => r.n > 1);
  const desconto = conds.some((r) => r.pct > 0);

  // Registro: preenche o resultado da ligação como aceite e monta as tabelas, sem enviar nada.
  $('contactSuccess').value = 'SIM';
  $('contactSituation').value = 'CONTATO EFETIVO';
  $('contactTreatment').value =
    !parcelado && desconto ? '8 - SOLICITAÇÃO DE DESCONTO' : '9 - SOLICITAÇÃO DE PARCELAMENTO';
  $('contactObservation').value = 'ACEITE';
  generateRecords({ local: true });

  // Pedido ao setor > Parcelamento
  state.sim.touched = true;
  openRequest('PARCELAMENTO');
  const done = submitRequest('PARCELAMENTO');
  say(
    done
      ? 'Registro gerado (não enviado) e pedido copiado.'
      : 'Registro gerado (não enviado). Complete o campo destacado no pedido e clique em "Gerar e copiar mensagem".',
    'simPrintMsg'
  );
  $('requestPanel').scrollIntoView({ block: 'start' });
}

export function initSimRequest() {
  $('simGenerate').addEventListener('click', () => {
    generateFromSim();
    setTab('roteiro');
  });
}
