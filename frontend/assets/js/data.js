/**
 * Acesso à API (GET {API_BASE_URL}/api/...). As páginas usam só as funções exportadas aqui.
 * Se a API não responder, lança ErroConexao e dispara uma vez o evento "lume:sem-conexao",
 * que o components.js usa para mostrar o aviso de erro.
 */
import { CONFIG } from "./config.js";
import { buscarProblema } from "./search.js";

export const EVENTO_SEM_CONEXAO = "lume:sem-conexao";

export class ErroConexao extends Error {
  constructor(caminho, causa) {
    super(`Não foi possível conectar à API em /api${caminho} (${causa})`);
    this.name = "ErroConexao";
  }
}

class RespostaHttp extends Error {
  constructor(status) {
    super(`HTTP ${status}`);
    this.status = status;
  }
}

let semConexaoAvisado = false;

function semConexao(caminho, causa) {
  const erro = new ErroConexao(caminho, causa);
  if (!semConexaoAvisado) {
    semConexaoAvisado = true;
    globalThis.dispatchEvent?.(new CustomEvent(EVENTO_SEM_CONEXAO, { detail: { erro } }));
  }
  return erro;
}

// Guarda a promessa de cada chave; em caso de erro ela sai do cache para poder tentar de novo
const cache = new Map();

function comCache(chave, carregar) {
  if (!cache.has(chave)) {
    const promessa = carregar().catch((erro) => {
      cache.delete(chave);
      throw erro;
    });
    cache.set(chave, promessa);
  }
  return cache.get(chave);
}

async function buscarNaApi(caminho) {
  const controle = new AbortController();
  const timer = setTimeout(() => controle.abort(), CONFIG.TIMEOUT_MS);
  let resposta;
  try {
    resposta = await fetch(`${CONFIG.API_BASE_URL}/api${caminho}`, {
      signal: controle.signal,
      headers: { Accept: "application/json" },
    });
  } catch (erro) {
    throw semConexao(caminho, erro.name === "AbortError" ? "tempo esgotado" : erro.message);
  } finally {
    clearTimeout(timer);
  }
  if (resposta.status >= 500) throw semConexao(caminho, `HTTP ${resposta.status}`);
  if (!resposta.ok) throw new RespostaHttp(resposta.status);
  return resposta.json();
}

async function itemDaApi(caminho) {
  try {
    return await buscarNaApi(caminho);
  } catch (erro) {
    if (erro instanceof RespostaHttp && erro.status === 404) return null;
    throw erro;
  }
}

export function getSetores() {
  return comCache("setores", () => buscarNaApi("/setores"));
}

export function getProdutos() {
  return comCache("produtos", () => buscarNaApi("/produtos"));
}

export function getProblemas() {
  return comCache("problemas", () => buscarNaApi("/problemas"));
}

export async function getProdutoById(id) {
  const n = Number(id);
  if (!Number.isInteger(n)) return null;
  if (cache.has("produtos")) return (await getProdutos()).find((p) => p.id === n) ?? null;
  return comCache(`produto:${n}`, () => itemDaApi(`/produtos/${n}`));
}

export async function getProblemaById(id) {
  const n = Number(id);
  if (!Number.isInteger(n)) return null;
  if (cache.has("problemas")) return (await getProblemas()).find((p) => p.id === n) ?? null;
  return comCache(`problema:${n}`, () => itemDaApi(`/problemas/${n}`));
}

export function getIntencoes() {
  return comCache("intencoes", () => buscarNaApi("/intencoes"));
}

/**
 * Interpreta o texto do cliente com a IA. Se a IA falhar, usa a busca por palavras-chave (search.js)
 * Retorna { problema, pontuacao, ia, origem } ou null quando nada foi reconhecido
 */
export async function buscar(q) {
  const texto = String(q ?? "").trim();
  if (!texto) return null;
  const problemas = await getProblemas();
  try {
    const [{ entender }, intencoes] = await Promise.all([import("./ia/ia.js"), getIntencoes()]);
    const ia = entender(texto, intencoes, { problemas });
    const principal = ia.decisao === "nao_reconhecido" ? null : problemas.find((p) => p.id === ia.hipoteses[0]?.problemaId);
    return { problema: principal ?? null, pontuacao: ia.hipoteses[0]?.probabilidade ?? 0, ia, origem: "ia" };
  } catch (erro) {
    if (erro instanceof ErroConexao) throw erro;
    console.warn("[LUME] IA indisponível; usando a busca por palavras-chave.", erro);
    const resultado = buscarProblema(texto, problemas);
    return resultado?.problema ? { ...resultado, ia: null, origem: "palavras-chave" } : null;
  }
}
