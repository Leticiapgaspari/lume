/**
 * Configuração global do front-end LUME.
 *
 * USE_API      false → dados dos JSON em /data (versão hospedada na Vercel).
 *              true  → setores, produtos, problemas e intenções vêm de GET {API_BASE_URL}/api/... (API Java/Oracle),
 *                      com os JSON locais como reserva se a API falhar, e cada sessão também é enviada por
 *                      POST /api/sessoes.
 *              Ligado automaticamente quando o site roda em localhost (servido pelo Java ou pelo Live Server).
 * API_BASE_URL endereço do back-end, sem barra no final: "" quando o próprio Java serve o site (porta 8080),
 *              "http://localhost:8080" no Live Server.
 * TIMEOUT_MS   tempo máximo de espera pela API, em milissegundos.
 * IA_MODO      "completo"    → Naive Bayes + similaridade TF-IDF (padrão).
 *              "conservador" → só similaridade TF-IDF + palavras-chave; pergunta mais ao cliente.
 */
const PORTA_API = "8080";
const local = ["localhost", "127.0.0.1", "[::1]"].includes(globalThis.location?.hostname ?? "");
const servidoPelaApi = local && globalThis.location?.port === PORTA_API;

export const CONFIG = {
  USE_API: local,
  API_BASE_URL: servidoPelaApi ? "" : `http://localhost:${PORTA_API}`,
  TIMEOUT_MS: 5000,
  IA_MODO: "completo",
};
