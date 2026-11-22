/** Registro das sessões de atendimento e das buscas recentes (localStorage). */

const CHAVE = "lume.sessoes";
const LIMITE = 500;

function gerarId() {
  if (globalThis.crypto?.randomUUID) return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/** Lê as sessões salvas neste navegador (mais antigas primeiro). */
export function listarSessoes() {
  try {
    const salvas = JSON.parse(localStorage.getItem(CHAVE) ?? "[]");
    return Array.isArray(salvas) ? salvas : [];
  } catch {
    return [];
  }
}

/**
 * Campos opcionais: só entram no registro quando preenchidos.
 * Os campos "ia*" e "escolha*" alimentam o RETREINO futuro: buscas não reconhecidas e as escolhas
 * do cliente no card de dúvida podem virar novas frases de treino (tabela de intenções no Oracle).
 */
const EXTRAS = [
  "setor",
  "motivo",
  "observacao",
  "evento",
  "iaHipoteseId", // 1ª hipótese da IA
  "iaDecisao", // confiante | duvida | nao_reconhecido
  "iaProbabilidade", // probabilidade da 1ª hipótese (0 a 1, duas casas)
  "iaModo", // completo | conservador
  "escolhaProblemaId", // o que o cliente escolheu no card de dúvida (ou nas sugestões)
  "escolheuOutraOpcao", // true se a escolha foi diferente da 1ª hipótese da IA
];

/**
 * @param {{ problemaDigitado?: string, problemaIdentificadoId?: number|null,
 *           produtoId?: number|null, chamouVendedor?: boolean,
 *           setor?: number|null, motivo?: string|null, observacao?: string|null,
 *           evento?: "cancelamento"|"escolha",
 *           iaHipoteseId?: number|null, iaDecisao?: string, iaProbabilidade?: number, iaModo?: string,
 *           escolhaProblemaId?: number, escolheuOutraOpcao?: boolean }} dados
 * @returns {object} a sessão registrada (com id e dataHora)
 */
export function registrarSessao(dados = {}) {
  const corpo = {
    problemaDigitado: String(dados.problemaDigitado ?? ""),
    problemaIdentificadoId: dados.problemaIdentificadoId ?? null,
    produtoId: dados.produtoId ?? null,
    chamouVendedor: Boolean(dados.chamouVendedor),
  };
  const extras = Object.fromEntries(EXTRAS.filter((k) => dados[k] != null && dados[k] !== "").map((k) => [k, dados[k]]));
  const sessao = { id: gerarId(), dataHora: new Date().toISOString(), ...corpo, ...extras };

  try {
    const sessoes = listarSessoes();
    sessoes.push(sessao);
    localStorage.setItem(CHAVE, JSON.stringify(sessoes.slice(-LIMITE)));
  } catch (erro) {
    console.warn("[LUME] Não foi possível salvar a sessão no localStorage.", erro);
  }

  return sessao;
}

const CHAVE_RECENTES = "lume.buscasRecentes";
const LIMITE_RECENTES = 10;

/** Últimas buscas digitadas, da mais nova para a mais antiga, sem repetição. */
export function listarBuscasRecentes(limite = 3) {
  try {
    const salvas = JSON.parse(localStorage.getItem(CHAVE_RECENTES) ?? "[]");
    return Array.isArray(salvas) ? salvas.filter((t) => typeof t === "string" && t.trim()).slice(0, limite) : [];
  } catch {
    return [];
  }
}

/** Guarda a busca no topo da lista (remove a repetida, ignorando maiúsculas). */
export function salvarBuscaRecente(texto) {
  const busca = String(texto ?? "").trim();
  if (!busca) return;
  try {
    const outras = listarBuscasRecentes(LIMITE_RECENTES).filter((t) => t.toLowerCase() !== busca.toLowerCase());
    localStorage.setItem(CHAVE_RECENTES, JSON.stringify([busca, ...outras].slice(0, LIMITE_RECENTES)));
  } catch (erro) {
    console.warn("[LUME] Não foi possível salvar a busca recente.", erro);
  }
}

/** Apaga só as buscas recentes (as sessões de atendimento continuam salvas). */
export function limparBuscasRecentes() {
  try {
    localStorage.removeItem(CHAVE_RECENTES);
  } catch {
    /* sem acesso ao localStorage: nada a limpar */
  }
}
