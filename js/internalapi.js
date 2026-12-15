// Cliente HTTP dedicado à API do Relatório Interno (Google Apps Script /exec).
// Usa CORS padrão com text/plain para evitar preflight OPTIONS e ler o JSON de confirmação.
// Nunca usa no-cors nem reenvio automático em gravações para evitar registros duplicados.

const DEFAULT_TIMEOUT_MS = 30000;
const TEST_TIMEOUT_MS = 20000;

export function isInternalAuthFailure(mensagem) {
  return /n[ãa]o autorizado|token|autentica|acesso negado|permiss[ãa]o/i.test(String(mensagem || ''));
}

function sanitizeDetail(text, token) {
  let clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (token) {
    clean = clean.split(token).join('[TOKEN]');
  }
  return clean.slice(0, 140);
}

async function postInternalApi({ url, payload, token, timeoutMs = DEFAULT_TIMEOUT_MS }) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);

  let res;
  try {
    res = await fetch(url, {
      method: 'POST',
      mode: 'cors',
      credentials: 'omit',
      redirect: 'follow',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
      signal: ctrl.signal
    });
  } catch (err) {
    clearTimeout(timer);
    if (err?.name === 'AbortError' || ctrl.signal.aborted) {
      return {
        category: 'timeout',
        ok: false,
        comunicacao: false,
        mensagem: 'Tempo limite esgotado sem resposta da API interna. A gravação pode ter ocorrido; confira a planilha antes de reenviar.'
      };
    }
    return {
      category: 'network_error',
      ok: false,
      comunicacao: false,
      mensagem: 'Falha de comunicação com a API interna (rede indisponível ou CORS bloqueado pelo Web App).'
    };
  } finally {
    clearTimeout(timer);
  }

  if (res.type === 'opaque') {
    return {
      category: 'invalid_response',
      ok: false,
      comunicacao: false,
      mensagem: 'Resposta opaca recebida; não foi possível confirmar a gravação.'
    };
  }

  let rawText = '';
  try {
    rawText = await res.text();
  } catch {
    return {
      category: 'indeterminate',
      ok: false,
      comunicacao: false,
      mensagem: 'A conexão foi interrompida antes de ler a confirmação da API. Confira a planilha antes de reenviar.'
    };
  }

  const lower = rawText.slice(0, 4000).toLowerCase();
  if (/accounts\.google\.com|fazer login|sign in|servicelogin/.test(lower)) {
    return {
      category: 'invalid_response',
      ok: false,
      comunicacao: false,
      mensagem: 'O Web App exigiu login do Google. Publique com acesso para “Qualquer pessoa”.'
    };
  }

  let data = null;
  try {
    data = JSON.parse(rawText);
  } catch {
    const httpInfo = !res.ok ? ` (HTTP ${res.status})` : '';
    return {
      category: 'invalid_response',
      ok: false,
      comunicacao: false,
      mensagem: `Resposta inválida da API interna${httpInfo}: retorno não é um JSON válido.`
    };
  }

  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return {
      category: 'invalid_response',
      ok: false,
      comunicacao: false,
      mensagem: 'Resposta inválida da API interna: estrutura JSON inesperada.'
    };
  }

  const comunicacao = data.comunicacao === true;
  const ok = data.ok === true;
  const mensagemApi = sanitizeDetail(data.mensagem || data.message || data.error || '', token);

  if (!res.ok && !comunicacao && !mensagemApi) {
    return {
      category: 'network_error',
      ok: false,
      comunicacao: false,
      mensagem: `Falha HTTP ${res.status} na API interna.`
    };
  }

  if (ok) {
    return {
      category: 'ok',
      ok: true,
      comunicacao: true,
      operacao: String(data.operacao || ''),
      linha: Number.isFinite(Number(data.linha)) ? Number(data.linha) : null,
      planilhaNome: sanitizeDetail(data.planilhaNome || data.planilha || '', token),
      abaNome: sanitizeDetail(data.abaNome || data.aba || '', token),
      mensagem: mensagemApi || 'Registro inserido com sucesso.'
    };
  }

  if (isInternalAuthFailure(mensagemApi) || res.status === 401 || res.status === 403) {
    return {
      category: 'auth_error',
      ok: false,
      comunicacao,
      operacao: String(data.operacao || ''),
      mensagem: mensagemApi || 'Não autorizado (verifique o token da planilha interna).'
    };
  }

  if (comunicacao) {
    return {
      category: 'rejected',
      ok: false,
      comunicacao: true,
      operacao: String(data.operacao || ''),
      mensagem: mensagemApi || 'A API respondeu, mas recusou a operação.'
    };
  }

  return {
    category: 'invalid_response',
    ok: false,
    comunicacao: false,
    mensagem: mensagemApi || 'A API não confirmou comunicação válida.'
  };
}

/**
 * Envia um único registro de contato para a API do Relatório Interno.
 * Payload exato exigido: { empresa, data, hora, situacao, observacao, token }
 */
export async function sendInternalRecord({ url, token, registro, timeoutMs = DEFAULT_TIMEOUT_MS }) {
  const payload = {
    empresa: String(registro?.empresa ?? ''),
    data: String(registro?.data ?? ''),
    hora: String(registro?.hora ?? ''),
    situacao: String(registro?.situacao ?? ''),
    observacao: String(registro?.observacao ?? ''),
    token: String(token ?? '')
  };

  return postInternalApi({ url, payload, token, timeoutMs });
}

/**
 * Executa teste somente leitura na API do Relatório Interno sem gravar linhas.
 * Payload: { operacao: "TESTE", token }
 */
export async function testInternalConnection({ url, token, timeoutMs = TEST_TIMEOUT_MS }) {
  const payload = {
    operacao: 'TESTE',
    token: String(token ?? '')
  };

  return postInternalApi({ url, payload, token, timeoutMs });
}