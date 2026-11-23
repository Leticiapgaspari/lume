/**
 * Camada de dados do LUME.
 * Vercel (CONFIG.USE_API false): JSON em /data. Versão integrada: API Java/Oracle, com os JSON como reserva.
 * As páginas nunca chamam fetch diretamente: usam só as funções exportadas aqui.
 */
import { CONFIG } from "./config.js";
import { buscarProblema } from "./search.js";

const ARQUIVOS = {
  setores: new URL("../../data/setores.json", import.meta.url),
  produtos: new URL("../../data/produtos.json", import.meta.url),
  problemas: new URL("../../data/problemas.json", import.meta.url),
  intencoes: new URL("../../data/intencoes.json", import.meta.url),
};

/** Uma promessa por chave; descartada em caso de erro para permitir nova tentativa. */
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

function carregarArquivo(nome) {
  return comCache(`arquivo:${nome}`, async () => {
    const resposta = await fetch(ARQUIVOS[nome]);
    if (!resposta.ok) throw new Error(`Não foi possível carregar data/${nome}.json (HTTP ${resposta.status})`);
    return resposta.json();
  });
}

/** Troca cada produtoId pelo objeto produto completo. */
function montarProblema(problema, produtosPorId) {
  const itens = (problema.itens ?? [])
    .map(({ produtoId, tipo, motivo }) => {
      const produto = produtosPorId.get(produtoId);
      if (!produto) {
        console.warn(`[LUME] Produto ${produtoId} do problema ${problema.id} não encontrado.`);
        return null;
      }
      return { tipo, motivo, produto };
    })
    .filter(Boolean);
  return { ...problema, itens };
}

/** Depois da primeira falha de rede/servidor, a página para de tentar a API e usa só os JSON locais. */
let apiIndisponivel = false;

class RespostaHttp extends Error {
  constructor(status) {
    super(`HTTP ${status}`);
    this.status = status;
  }
}

/** GET {API_BASE_URL}/api{caminho} com tempo máximo de espera. */
async function buscarNaApi(caminho) {
  const controle = new AbortController();
  const timer = setTimeout(() => controle.abort(), CONFIG.TIMEOUT_MS);
  try {
    const resposta = await fetch(`${CONFIG.API_BASE_URL}/api${caminho}`, {
      signal: controle.signal,
      headers: { Accept: "application/json" },
    });
    if (!resposta.ok) throw new RespostaHttp(resposta.status);
    return await resposta.json();
  } finally {
    clearTimeout(timer);
  }
}

const usarApi = () => CONFIG.USE_API && !apiIndisponivel;

function avisarFalha(caminho, erro) {
  if (!(erro instanceof RespostaHttp && erro.status < 500)) apiIndisponivel = true;
  console.warn(`[LUME] API indisponível em /api${caminho} (${erro.message}). Usando os dados locais.`);
}

/** Lista da API (não vazia) ou, se ela falhar, o resultado de `reserva`. */
async function listaDaApi(caminho, reserva) {
  if (usarApi()) {
    try {
      const lista = await buscarNaApi(caminho);
      if (Array.isArray(lista) && lista.length) return lista;
      throw new Error("resposta vazia");
    } catch (erro) {
      avisarFalha(caminho, erro);
    }
  }
  return reserva();
}

/** Item da API: o objeto, null se ela responder 404, ou o resultado de `reserva` se ela falhar. */
async function itemDaApi(caminho, reserva) {
  if (usarApi()) {
    try {
      return await buscarNaApi(caminho);
    } catch (erro) {
      if (erro instanceof RespostaHttp && erro.status === 404) return null;
      avisarFalha(caminho, erro);
    }
  }
  return reserva();
}

async function problemasLocais() {
  const [problemas, produtos] = await Promise.all([carregarArquivo("problemas"), carregarArquivo("produtos")]);
  const produtosPorId = new Map(produtos.map((p) => [p.id, p]));
  return problemas.map((p) => montarProblema(p, produtosPorId));
}

export function getSetores() {
  return comCache("setores", () => listaDaApi("/setores", () => carregarArquivo("setores")));
}

export function getProdutos() {
  return comCache("produtos", () => listaDaApi("/produtos", () => carregarArquivo("produtos")));
}

/** Problemas com itens[].produto completo. */
export function getProblemas() {
  return comCache("problemas", () => listaDaApi("/problemas", problemasLocais));
}

/** Produto ou null. */
export async function getProdutoById(id) {
  const n = Number(id);
  if (!Number.isInteger(n)) return null;
  const naLista = async () => (await getProdutos()).find((p) => p.id === n) ?? null;
  if (cache.has("produtos")) return naLista();
  return comCache(`produto:${n}`, () => itemDaApi(`/produtos/${n}`, naLista));
}

/** Problema com itens[].produto completo, ou null. */
export async function getProblemaById(id) {
  const n = Number(id);
  if (!Number.isInteger(n)) return null;
  const naLista = async () => (await getProblemas()).find((p) => p.id === n) ?? null;
  if (cache.has("problemas")) return naLista();
  return comCache(`problema:${n}`, () => itemDaApi(`/problemas/${n}`, naLista));
}

/**
 * Frases de treino da IA: [{ id, problemaId, frase }].
 * Vercel: data/intencoes.json. Versão integrada (CONFIG.USE_API): GET /api/intencoes, mesmo formato,
 * com o JSON local como reserva se a API falhar.
 */
export function getIntencoes() {
  return comCache("intencoes", () => listaDaApi("/intencoes", () => carregarArquivo("intencoes")));
}

/**
 * Entende o texto do cliente.
 * Usa a IA do LUME e, se ela falhar por qualquer motivo, a busca por palavras-chave (search.js).
 * @returns {Promise<{
 *   problema: object|null,   problema escolhido (null quando a IA não reconheceu)
 *   pontuacao: number,       probabilidade da 1ª hipótese (IA) ou pontos de palavras-chave
 *   ia: object|null,         resultado completo de entender() (null no modo de reserva)
 *   origem: "ia"|"palavras-chave"
 * } | null>}  null só quando o texto está vazio ou a reserva também não reconhece
 */
export async function buscar(q) {
  const texto = String(q ?? "").trim();
  if (!texto) return null;
  const problemas = await getProblemas();
  try {
    // import dinâmico: se o módulo de IA não carregar, o erro cai no catch e a reserva assume.
    const [{ entender }, intencoes] = await Promise.all([import("./ia/ia.js"), getIntencoes()]);
    const ia = entender(texto, intencoes, { problemas });
    const principal = ia.decisao === "nao_reconhecido" ? null : problemas.find((p) => p.id === ia.hipoteses[0]?.problemaId);
    return { problema: principal ?? null, pontuacao: ia.hipoteses[0]?.probabilidade ?? 0, ia, origem: "ia" };
  } catch (erro) {
    console.warn("[LUME] IA indisponível; usando a busca por palavras-chave.", erro);
    const resultado = buscarProblema(texto, problemas);
    return resultado?.problema ? { ...resultado, ia: null, origem: "palavras-chave" } : null;
  }
}
