import { state } from './state.js';

const TEST_TIMEOUT_MS = 20000;

// Notas dos boletos marcados do cliente atual: o script confere se cada uma existe na planilha.
export function currentNotes() {
  const c = state.clients[state.sel];
  if (!c) return [];
  return c.boletos.filter((b) => b.include && b.nota).map((b) => String(b.nota));
}

function describe(res) {
  const lines = [];
  if (res.aba) lines.push(`aba “${res.aba}”`);
  if (res.linhaCabecalho) lines.push(`cabeçalho na linha ${res.linhaCabecalho}`);
  const found = res.notasEncontradas?.length ?? 0;
  const missing = res.notasNaoEncontradas?.length ?? 0;
  if (found || missing) lines.push(`notas: ${found} encontrada(s), ${missing} não encontrada(s)`);
  return lines.join(', ');
}

/**
 * Executa o script da planilha externa em modo de teste (nada é gravado).
 * Envia { teste: true, registros: [], notas } — "registros" vazio garante que um script
 * antigo, sem suporte a teste, também não escreva nada.
 * Resultado: { status: 'ok' | 'warning' | 'error' | 'opaque', text }
 */
export async function testExternalScript(url, token = '', aba = '') {
  const notas = currentNotes();
  const abaTrim = String(aba ?? '').trim();
  const body = JSON.stringify({
    teste: true,
    registros: [],
    notas,
    ...(token ? { token } : {}),
    ...(abaTrim ? { aba: abaTrim } : {})
  });
  const init = { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body };

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TEST_TIMEOUT_MS);
  try {
    let resp;
    try {
      resp = await fetch(url, { ...init, signal: ctrl.signal });
    } catch (err) {
      if (ctrl.signal.aborted) return { status: 'error', text: 'O script não respondeu em 20 segundos.' };
      // Sem CORS legível: ainda dá para disparar o pedido, só não dá para ler o retorno.
      await fetch(url, { ...init, mode: 'no-cors', signal: ctrl.signal });
      return {
        status: 'opaque',
        text: 'O pedido de teste saiu, mas o navegador não deixou ler a resposta. Veja o resultado em Apps Script > Execuções.'
      };
    }

    const raw = await resp.text();
    let res;
    try {
      res = JSON.parse(raw);
    } catch {
      return {
        status: 'error',
        text: 'O script não devolveu JSON. Confira se a implantação está com acesso “Qualquer pessoa” e se o código de teste (docs/apps-script-externo.gs) foi adicionado e reimplantado.'
      };
    }

    if (res.ok === false) {
      return { status: 'error', text: `Script recusou o teste: ${res.erro || res.mensagem || 'sem detalhes'}.` };
    }
    const problems = Array.isArray(res.problemas) ? res.problemas : [];
    const summary = describe(res);
    if (problems.length) {
      return {
        status: 'warning',
        text: `Layout fora do padrão${summary ? ` (${summary})` : ''}: ${problems.join('; ')}.`
      };
    }
    if (!res.teste) {
      return {
        status: 'warning',
        text: 'O script respondeu, mas não reconhece o modo de teste. Adicione o código de docs/apps-script-externo.gs e reimplante.'
      };
    }
    return { status: 'ok', text: `Script executou e o layout foi reconhecido${summary ? `: ${summary}` : ''}.` };
  } finally {
    clearTimeout(timer);
  }
}
