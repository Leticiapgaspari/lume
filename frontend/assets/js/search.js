/** Busca de problemas por palavras-chave, usada quando a IA não está disponível */

export function normalizarTexto(texto) {
  return String(texto ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function contemPalavra(chave, tokens, textoComBordas) {
  if (chave.includes(" ")) return textoComBordas.includes(` ${chave} `);

  // Aceita singular e plural simples
  if (tokens.has(chave) || tokens.has(`${chave}s`)) return true;
  return chave.endsWith("s") && tokens.has(chave.slice(0, -1));
}

// Palavra única vale 1 ponto e expressão com várias palavras vale 2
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

export function nivelConfianca(pontuacao) {
  const p = Number(pontuacao) || 0;
  if (p >= 4) return { nivel: "alta", texto: "Confiança alta" };
  if (p >= 2) return { nivel: "media", texto: "Confiança média" };
  return { nivel: "baixa", texto: "Confiança baixa" };
}
