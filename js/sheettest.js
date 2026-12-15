import { callExternalApi, isAuthFailure } from './externalapi.js';
import { state } from './state.js';

const TEST_TIMEOUT_MS = 20000;

// Notas dos boletos marcados do cliente atual (mantida por compatibilidade; a nova API não confere notas no teste).
export function currentNotes() {
  const c = state.clients[state.sel];
  if (!c) return [];
  return c.boletos.filter((b) => b.include && b.nota).map((b) => String(b.nota));
}

/**
 * Testa a planilha externa SEM gravar nada.
 *  - Com aba informada: operação TESTE (comunicação, token, planilha e existência da aba).
 *  - Sem aba: operação STATUS (comunicação e token); a aba será detectada pela API na gravação.
 * Resultado: { status: 'ok' | 'warning' | 'error' | 'opaque', text }
 */
export async function testExternalScript(url, token = '', aba = '') {
  const abaTrim = String(aba ?? '').trim();
  const operacao = abaTrim ? 'TESTE' : 'STATUS';
  const out = await callExternalApi({
    url,
    token,
    operacao,
    aba: abaTrim,
    timeoutMs: TEST_TIMEOUT_MS,
    opaqueFallback: true // seguro aqui: STATUS e TESTE não gravam
  });

  switch (out.transport) {
    case 'timeout':
      return { status: 'error', text: 'A API não respondeu em 20 segundos.' };
    case 'unreadable':
      return { status: 'error', text: 'Sem comunicação com a API. Confira a URL (/exec) e a conexão.' };
    case 'invalid':
      return {
        status: 'error',
        text: 'A API não devolveu JSON. Confira se a URL é a da implantação (/exec) e se o acesso está como “Qualquer pessoa”.'
      };
    case 'opaque':
      return {
        status: 'opaque',
        text: 'O pedido de teste saiu, mas o navegador não deixou ler a resposta. Veja o resultado em Apps Script > Execuções.'
      };
    default:
  }

  const res = out.res;
  if (res.comunicacao !== true) {
    return { status: 'error', text: 'A resposta não é da API de inadimplência. Confira a URL de implantação (/exec).' };
  }
  if (isAuthFailure(res)) {
    return { status: 'error', text: 'Comunicação OK, mas a API recusou o token.' };
  }

  if (operacao === 'STATUS') {
    if (res.ok !== true) {
      return { status: 'error', text: `Comunicação OK, mas a API recusou a verificação: ${res.mensagem || 'sem detalhes'}.` };
    }
    return {
      status: 'warning',
      text: 'Comunicação e token OK. Nenhuma aba informada: a API detectará a aba da semana na gravação, e a planilha e a aba não foram verificadas.'
    };
  }

  const nome = res.aba || abaTrim;
  if (res.ok === true && res.autenticado && res.conexao && res.planilha && res.abaExiste) {
    return {
      status: 'ok',
      text: `Comunicação, token, planilha${res.planilhaNome ? ` “${res.planilhaNome}”` : ''} e aba “${nome}” verificados. Nada foi gravado.`
    };
  }
  if (!res.conexao || !res.planilha) {
    return { status: 'error', text: `Token aceito, mas a API não acessou a planilha: ${res.mensagem || 'sem detalhes'}.` };
  }
  if (!res.abaExiste) {
    return { status: 'error', text: `Planilha acessada, mas a aba “${nome}” não existe.` };
  }
  return { status: 'error', text: `A API recusou o teste: ${res.mensagem || 'sem detalhes'}.` };
}
