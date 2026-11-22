/**
 * Camada de dados do LUME (dados mockados em /data).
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

export function getSetores() {
  return carregarArquivo("setores");
}

export function getProdutos() {
  return carregarArquivo("produtos");
}

/** Problemas com itens[].produto completo. */
export function getProblemas() {
  return comCache("problemas", async () => {
    const [problemas, produtos] = await Promise.all([carregarArquivo("problemas"), carregarArquivo("produtos")]);
    const produtosPorId = new Map(produtos.map((p) => [p.id, p]));
    return problemas.map((p) => montarProblema(p, produtosPorId));
  });
}

/** Produto ou null. */
export async function getProdutoById(id) {
  const n = Number(id);
  if (!Number.isInteger(n)) return null;
  return (await getProdutos()).find((p) => p.id === n) ?? null;
}

/** Problema com itens[].produto completo, ou null. */
export async function getProblemaById(id) {
  const n = Number(id);
  if (!Number.isInteger(n)) return null;
  return (await getProblemas()).find((p) => p.id === n) ?? null;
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
    if (!resposta.ok) throw new Error(`HTTP ${resposta.status}`);
    return await resposta.json();
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Frases de treino da IA: [{ id, problemaId, frase }].
 * Vercel: data/intencoes.json. Versão integrada (CONFIG.USE_API): GET /api/intencoes, mesmo formato,
 * com o JSON local como reserva se a API falhar.
 */
export function getIntencoes() {
  return comCache("intencoes", async () => {
    if (CONFIG.USE_API) {
      try {
        const intencoes = await buscarNaApi("/intencoes");
        if (Array.isArray(intencoes) && intencoes.length) return intencoes;
        throw new Error("resposta vazia");
      } catch (erro) {
        console.warn(`[LUME] API de intenções indisponível (${erro.message}). Usando data/intencoes.json.`);
      }
    }
    return carregarArquivo("intencoes");
  });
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
