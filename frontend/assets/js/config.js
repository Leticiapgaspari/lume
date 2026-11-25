// API_BASE_URL fica vazio quando o próprio Java serve o site na porta 8080;
// aberto por outro servidor (ex.: Live Server), o site chama http://localhost:8080
// IA_MODO: "completo" (Naive Bayes + TF-IDF) ou "conservador" (TF-IDF + palavras-chave, pergunta mais)
const PORTA_API = "8080";
const local = ["localhost", "127.0.0.1", "[::1]"].includes(globalThis.location?.hostname ?? "");
const servidoPelaApi = local && globalThis.location?.port === PORTA_API;

export const CONFIG = {
  USE_API: true,
  API_BASE_URL: servidoPelaApi ? "" : `http://localhost:${PORTA_API}`,
  TIMEOUT_MS: 5000,
  IA_MODO: "completo",
};
