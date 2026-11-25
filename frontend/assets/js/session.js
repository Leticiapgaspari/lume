/**Sessões de atendimento e buscas recentes, guardadas no localStorage
Cada sessão também é enviada para POST /api/sessoes; se falhar, o cliente não percebe*/

import { CONFIG } from "./config.js";

const CHAVE = "lume.sessoes";
const LIMITE = 500;
const MAX_PROBLEMA_DIGITADO = 150;
const MAX_OBSERVACAO = 120;

function gerarId() {
  if (globalThis.crypto?.randomUUID) return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function listarSessoes() {
  try {
    const salvas = JSON.parse(localStorage.getItem(CHAVE) ?? "[]");
    return Array.isArray(salvas) ? salvas : [];
  } catch {
    return [];
  }
}

// Campos opcionais, gravados só quando preenchidos. Os campos da IA e a escolha do cliente
// servem para retreinar a IA depois com as buscas que ela não reconheceu
const EXTRAS = [
  "setor",
  "motivo",
  "observacao",
  "evento",
  "iaHipoteseId",
  "iaDecisao",
  "iaProbabilidade",
  "iaModo",
  "escolhaProblemaId",
  "escolheuOutraOpcao",
];

export function registrarSessao(dados = {}) {
  const corpo = {
    problemaDigitado: String(dados.problemaDigitado ?? "").slice(0, MAX_PROBLEMA_DIGITADO),
    problemaIdentificadoId: dados.problemaIdentificadoId ?? null,
    produtoId: dados.produtoId ?? null,
    chamouVendedor: Boolean(dados.chamouVendedor),
  };
  const extras = Object.fromEntries(EXTRAS.filter((k) => dados[k] != null && dados[k] !== "").map((k) => [k, dados[k]]));
  if (typeof extras.observacao === "string") extras.observacao = extras.observacao.slice(0, MAX_OBSERVACAO);
  const sessao = { id: gerarId(), dataHora: new Date().toISOString(), ...corpo, ...extras };

  try {
    const sessoes = listarSessoes();
    sessoes.push(sessao);
    localStorage.setItem(CHAVE, JSON.stringify(sessoes.slice(-LIMITE)));
  } catch (erro) {
    console.warn("[LUME] Não foi possível salvar a sessão no localStorage.", erro);
  }

  if (CONFIG.USE_API) enviarSessao(sessao);
  return sessao;
}

function enviarSessao(sessao) {
  const controle = new AbortController();
  const timer = setTimeout(() => controle.abort(), CONFIG.TIMEOUT_MS);
  fetch(`${CONFIG.API_BASE_URL}/api/sessoes`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(sessao),
    keepalive: CONFIG.API_BASE_URL === "",
    signal: controle.signal,
  })
    .then((resposta) => {
      if (!resposta.ok) console.warn(`[LUME] A API não registrou a sessão (HTTP ${resposta.status}).`);
    })
    .catch(() => {})
    .finally(() => clearTimeout(timer));
}

const CHAVE_RECENTES = "lume.buscasRecentes";
const LIMITE_RECENTES = 10;

export function listarBuscasRecentes(limite = 3) {
  try {
    const salvas = JSON.parse(localStorage.getItem(CHAVE_RECENTES) ?? "[]");
    return Array.isArray(salvas) ? salvas.filter((t) => typeof t === "string" && t.trim()).slice(0, limite) : [];
  } catch {
    return [];
  }
}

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

export function limparBuscasRecentes() {
  try {
    localStorage.removeItem(CHAVE_RECENTES);
  } catch {
    // sem acesso ao localStorage
  }
}
