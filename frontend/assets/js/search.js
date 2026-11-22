/** Busca de problemas por palavras-chave (usada por data.js). */

/** Minúsculas, sem acentos, sem pontuação e com espaços simples. */
export function normalizarTexto(texto) {
  return String(texto ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Verifica se uma palavra-chave (já normalizada) aparece no texto. */
function contemPalavra(chave, tokens, textoComBordas) {
  // Expressões com mais de uma palavra: procura a frase inteira.
  if (chave.includes(" ")) return textoComBordas.includes(` ${chave} `);

  // Palavra única: aceita também singular/plural simples ("lampada" ↔ "lampadas").
  if (tokens.has(chave) || tokens.has(`${chave}s`)) return true;
  return chave.endsWith("s") && tokens.has(chave.slice(0, -1));
}

/**
 * Pontua cada problema pelas palavras-chave encontradas no texto digitado.
 * Palavra única vale 1 ponto; expressão com várias palavras vale 2.
 * @returns {{ problema: object, pontuacao: number } | null}
 */
export function buscarProblema(texto, problemas) {
  const normalizado = normalizarTexto(texto);
  if (!normalizado || !Array.isArray(problemas)) return null;

  const tokens = new Set(normalizado.split(" "));
  const textoComBordas = ` ${normalizado} `;

  let melhor = null;
  for (const problema of problemas) {
    const chaves = new Set((problema.palavrasChave ?? []).map(normalizarTexto).filter(Boolean));
    let pontuacao = 0;
    for (const chave of chaves) {
      if (contemPalavra(chave, tokens, textoComBordas)) pontuacao += chave.includes(" ") ? 2 : 1;
    }
    if (pontuacao > 0 && (!melhor || pontuacao > melhor.pontuacao)) {
      melhor = { problema, pontuacao };
    }
  }
  return melhor;
}

/**
 * Pontuação da busca → nível qualitativo de confiança (sem porcentagem inventada).
 * 1 ponto = baixa · 2–3 = média · 4 ou mais = alta.
 * @returns {{ nivel: "baixa"|"media"|"alta", texto: string }}
 */
export function nivelConfianca(pontuacao) {
  const p = Number(pontuacao) || 0;
  if (p >= 4) return { nivel: "alta", texto: "Confiança alta" };
  if (p >= 2) return { nivel: "media", texto: "Confiança média" };
  return { nivel: "baixa", texto: "Confiança baixa" };
}
