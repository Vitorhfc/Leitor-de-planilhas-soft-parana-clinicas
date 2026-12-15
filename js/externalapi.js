// Cliente único da API "Relatório de Inadimplência Externo" (Google Apps Script, URL /exec).
// Operações: STATUS, TESTE, GRAVAR. Toda chamada à planilha externa passa por aqui.
// O token só é lido para montar o corpo da requisição: nunca vai para log, mensagem ou interface.

export const MAX_BATCH = 200; // limite da API por requisição
const MAX_BATCH_CHARS = 90000; // a API recusa corpo acima de 100.000 caracteres; fica com folga
const DEFAULT_TIMEOUT_MS = 30000;

const PROBLEM_LABEL = {
  ERRO: 'com erro',
  NAO_ENCONTRADO: 'não encontrado(s) na aba',
  AMBIGUO: 'ambíguo(s) (título repetido na planilha)',
  DUPLICADO_PAYLOAD: 'repetido(s) no mesmo envio',
  SEM_DADOS: 'sem dados para atualizar'
};

/**
 * Faz UMA chamada à API e devolve só o que aconteceu no transporte:
 *  { transport: 'ok', res }     resposta JSON lida
 *  { transport: 'timeout' }     sem resposta a tempo
 *  { transport: 'unreadable' }  fetch falhou (rede, URL ou resposta bloqueada pelo navegador)
 *  { transport: 'invalid' }     chegou algo, mas não é JSON de objeto (ex.: página de erro do Google)
 *  { transport: 'opaque' }      só com opaqueFallback e NUNCA em GRAVAR: pedido saiu, resposta ilegível
 * Em GRAVAR não existe reenvio nem fallback: se a resposta não chegou, a gravação pode ter ocorrido.
 */
export async function callExternalApi({
  url,
  token = '',
  operacao,
  aba = '',
  registros = null,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  opaqueFallback = false
}) {
  const payload = { operacao, token };
  const abaTrim = String(aba ?? '').trim();
  if (abaTrim) payload.aba = abaTrim;
  if (registros) payload.registros = registros;
  const init = {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' }, // evita preflight CORS no Apps Script
    body: JSON.stringify(payload)
  };

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    let resp;
    try {
      resp = await fetch(url, { ...init, signal: ctrl.signal });
    } catch {
      if (ctrl.signal.aborted) return { transport: 'timeout' };
      if (opaqueFallback && operacao !== 'GRAVAR') {
        try {
          await fetch(url, { ...init, mode: 'no-cors', signal: ctrl.signal });
          return { transport: 'opaque' };
        } catch {
          return { transport: ctrl.signal.aborted ? 'timeout' : 'unreadable' };
        }
      }
      return { transport: 'unreadable' };
    }

    let raw;
    try {
      raw = await resp.text();
    } catch {
      return { transport: ctrl.signal.aborted ? 'timeout' : 'unreadable' };
    }
    let res;
    try {
      res = JSON.parse(raw);
    } catch {
      return { transport: 'invalid' };
    }
    if (!res || typeof res !== 'object' || Array.isArray(res)) return { transport: 'invalid' };
    return { transport: 'ok', res };
  } finally {
    clearTimeout(timer);
  }
}

// A API valida o token antes de tudo e, se falhar, responde ok:false com codigo ERRO_API
// e mensagem "Não autorizado." (ou "Autenticação não configurada..."). Não há código próprio.
export function isAuthFailure(res) {
  return (
    res?.ok === false &&
    /n[ãa]o autorizado|autentica[cç][ãa]o n[ãa]o configurada/i.test(String(res.mensagem || ''))
  );
}

// Divide em lotes de até 200 registros (e ~90 mil caracteres), preservando a ordem.
export function splitBatches(registros) {
  const batches = [];
  let cur = [];
  let size = 0;
  registros.forEach((r) => {
    const len = JSON.stringify(r).length + 1;
    if (cur.length && (cur.length >= MAX_BATCH || size + len > MAX_BATCH_CHARS)) {
      batches.push(cur);
      cur = [];
      size = 0;
    }
    cur.push(r);
    size += len;
  });
  if (cur.length) batches.push(cur);
  return batches;
}

function interpretBatch(out, inicio, total) {
  if (out.transport !== 'ok') return { estado: 'SEM_RESPOSTA', transport: out.transport };
  const res = out.res;
  // Sem o indicador "comunicacao" a resposta não veio desta API.
  if (res.comunicacao !== true) return { estado: 'SEM_RESPOSTA', transport: 'invalid' };
  if (isAuthFailure(res)) return { estado: 'AUTH' };
  if (!Array.isArray(res.resultados)) {
    // API respondeu, mas recusou o lote inteiro (aba inexistente, API ocupada, cabeçalhos, limite...).
    return { estado: 'RECUSADO', codigo: String(res.codigo || ''), mensagem: String(res.mensagem || 'sem detalhes') };
  }
  const itens = res.resultados.map((it) => ({
    indice: inicio + Number(it.indice || 0),
    titulo: String(it.titulo ?? ''),
    linha: it.linha,
    status: String(it.status || '').toUpperCase(),
    mensagem: String(it.mensagem || '')
  }));
  return { estado: 'RESPONDIDO', aba: res.aba, itens, semResultado: Math.max(0, total - itens.length) };
}

/**
 * Envia GRAVAR em lotes sequenciais. Cada lote guarda a própria resposta e os próprios resultados.
 * Sem reenvio automático. Após falha de comunicação, autenticação ou recusa do lote, os lotes
 * seguintes NÃO são enviados (ficam como NAO_ENVIADO), e nenhum registro é descartado.
 */
export async function sendRecordsInBatches({ url, token, aba, registros, timeoutMs }) {
  const batches = splitBatches(registros || []);
  const lotes = [];
  let offset = 0;
  let parou = false;

  for (let i = 0; i < batches.length; i++) {
    const lote = batches[i];
    const base = { numero: i + 1, inicio: offset, total: lote.length, registros: lote };
    offset += lote.length;
    if (parou) {
      lotes.push({ ...base, estado: 'NAO_ENVIADO' });
      continue;
    }
    const out = await callExternalApi({ url, token, aba, operacao: 'GRAVAR', registros: lote, timeoutMs });
    const lt = { ...base, ...interpretBatch(out, base.inicio, base.total) };
    lotes.push(lt);
    if (lt.estado !== 'RESPONDIDO') parou = true;
  }

  const contagem = {};
  let gravados = 0;
  let problemas = 0;
  let indeterminados = 0; // lotes sem resposta: podem ou não ter sido gravados
  let naoProcessados = 0; // recusados, com token inválido ou nem enviados: nada foi gravado
  let abaUsada = '';
  lotes.forEach((l) => {
    if (l.estado === 'RESPONDIDO') {
      abaUsada = abaUsada || l.aba || '';
      l.itens.forEach((it) => {
        contagem[it.status] = (contagem[it.status] || 0) + 1;
        if (it.status === 'GRAVADO') gravados++;
        else problemas++;
      });
      indeterminados += l.semResultado;
    } else if (l.estado === 'SEM_RESPOSTA') indeterminados += l.total;
    else naoProcessados += l.total;
  });

  const total = lotes.reduce((n, l) => n + l.total, 0);
  const incompleto = indeterminados + naoProcessados > 0;
  let kind;
  if (!total) kind = 'validation';
  else if (!incompleto && problemas === 0) kind = 'total';
  else if (gravados > 0) kind = 'partial';
  else if (lotes.some((l) => l.estado === 'AUTH')) kind = 'auth';
  else if (lotes.some((l) => l.estado === 'SEM_RESPOSTA')) kind = 'communication';
  else kind = 'validation';

  return { kind, total, gravados, problemas, indeterminados, naoProcessados, contagem, aba: abaUsada, lotes };
}

function titlesOf(lotes, status, max = 3) {
  const t = [];
  lotes.forEach((l) =>
    (l.itens || []).forEach((it) => {
      if (it.status === status && it.titulo) t.push(it.titulo);
    })
  );
  return t.length > max ? `${t.slice(0, max).join(', ')}…` : t.join(', ');
}

// Texto curto e tipo de snackbar ('success' | 'warning' | 'error') para o resultado do envio.
export function summarizeSend(s) {
  const details = [];
  Object.keys(PROBLEM_LABEL).forEach((st) => {
    if (!s.contagem[st]) return;
    const titles = titlesOf(s.lotes, st);
    details.push(`${s.contagem[st]} ${PROBLEM_LABEL[st]}${titles ? ` (${titles})` : ''}`);
  });
  Object.keys(s.contagem).forEach((st) => {
    if (st !== 'GRAVADO' && !PROBLEM_LABEL[st]) details.push(`${s.contagem[st]} com status ${st || 'desconhecido'}`);
  });

  const firstSemResposta = s.lotes.find((l) => l.estado === 'SEM_RESPOSTA');
  const recusado = s.lotes.find((l) => l.estado === 'RECUSADO');
  const checkNote = 'Podem ter sido gravados: confira a planilha antes de reenviar.';

  if (s.kind === 'total') {
    return {
      type: 'success',
      text: `Enviado para a planilha externa: ${s.gravados} de ${s.total} registro(s) gravado(s)${s.aba ? ` na aba “${s.aba}”` : ''}.`
    };
  }
  if (s.kind === 'auth') {
    return { type: 'error', text: 'A planilha externa recusou o token. Confira o token na integração. Nada foi gravado.' };
  }
  if (s.kind === 'communication') {
    const t = firstSemResposta?.transport;
    if (t === 'invalid') {
      return {
        type: 'error',
        text: `A planilha externa não devolveu uma resposta válida (confira a implantação /exec e o acesso “Qualquer pessoa”). ${checkNote}`
      };
    }
    const why =
      t === 'timeout'
        ? 'Sem resposta a tempo da planilha externa.'
        : 'Não foi possível confirmar o envio para a planilha externa (rede ou resposta bloqueada pelo navegador).';
    return { type: 'warning', text: `${why} ${checkNote}` };
  }

  const parts = [...details];
  if (recusado) parts.push(`lote recusado pela API${recusado.codigo ? ` (${recusado.codigo})` : ''}: ${recusado.mensagem}`);
  const unsent = s.naoProcessados - (recusado ? recusado.total : 0);
  if (unsent > 0) parts.push(`${unsent} não enviado(s)`);
  if (s.indeterminados > 0) parts.push(`${s.indeterminados} sem confirmação (${checkNote.toLowerCase()})`);
  if (s.kind === 'partial') {
    return { type: 'warning', text: `Gravação parcial: ${s.gravados} de ${s.total} gravado(s). ${parts.join('; ')}.` };
  }
  return { type: 'error', text: `Nada foi gravado na planilha externa. ${parts.join('; ') || 'Sem detalhes da API.'}.` };
}
