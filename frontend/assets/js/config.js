/**
 * Configuração global do front-end LUME.
 *
 * USE_API      false → dados dos JSON em /data (versão hospedada na Vercel).
 *              true  → getIntencoes() busca GET {API_BASE_URL}/api/intencoes (versão integrada com
 *                      a API Java/Oracle) e, se a API falhar, volta para o JSON local.
 * API_BASE_URL endereço do back-end, sem barra no final.
 * TIMEOUT_MS   tempo máximo de espera pela API, em milissegundos.
 * IA_MODO      "completo"    → Naive Bayes + similaridade TF-IDF (padrão).
 *              "conservador" → só similaridade TF-IDF + palavras-chave; pergunta mais ao cliente.
 */
export const CONFIG = {
  USE_API: false,
  API_BASE_URL: "http://localhost:8080",
  TIMEOUT_MS: 5000,
  IA_MODO: "completo",
};
