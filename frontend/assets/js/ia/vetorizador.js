/**
 * VETORIZADOR TF-IDF + SIMILARIDADE DE COSSENO
 *
 * Ideia: transformar cada frase em uma lista de números (um VETOR), com uma posição para cada radical
 * do vocabulário. Frases parecidas viram vetores que "apontam para o mesmo lado".
 *
 *  - TF (term frequency): quantas vezes o radical aparece na frase.
 *  - IDF (inverse document frequency): quão RARO o radical é no treino. "torneir" aparece em poucas
 *    frases → peso alto (é muito informativo). "pared" aparece em pintar, prateleira e quadro → peso
 *    menor (sozinho não decide nada).
 *  - Peso final de cada radical = TF × IDF.
 *
 * Cada intenção é representada pelo CENTRÓIDE (a média) dos vetores das suas frases de treino.
 * A frase do cliente é comparada com cada centróide pela SIMILARIDADE DE COSSENO:
 *   cos = (A · B) / (|A| × |B|) → 1 = mesma direção (muito parecidas), 0 = nada em comum.
 */

/** Divide o vetor pelo seu comprimento: depois disso, cosseno = produto escalar (mais rápido). */
function normalizar(vetor) {
  let soma = 0;
  for (const v of vetor.values()) soma += v * v;
  const comprimento = Math.sqrt(soma);
  if (!comprimento) return vetor;
  for (const [termo, v] of vetor) vetor.set(termo, v / comprimento);
  return vetor;
}

/** Produto escalar entre dois vetores esparsos (Map radical → peso). */
function produtoEscalar(a, b) {
  const [menor, maior] = a.size <= b.size ? [a, b] : [b, a];
  let soma = 0;
  for (const [termo, v] of menor) soma += v * (maior.get(termo) ?? 0);
  return soma;
}

/**
 * Treina o vetorizador.
 * @param {Array<{ radicais: string[], classe: number }>} documentos  frases de treino já pré-processadas
 */
export function treinarTfIdf(documentos) {
  const N = documentos.length;

  // DF: em quantas frases cada radical aparece (contado uma vez por frase).
  const df = new Map();
  for (const { radicais } of documentos) {
    for (const termo of new Set(radicais)) df.set(termo, (df.get(termo) ?? 0) + 1);
  }

  // IDF suavizado: log((1 + N) / (1 + df)) + 1 → nunca zera e nunca divide por zero.
  const idf = new Map();
  for (const [termo, n] of df) idf.set(termo, Math.log((1 + N) / (1 + n)) + 1);

  const vetorizar = (radicais) => {
    const vetor = new Map();
    for (const termo of radicais) {
      if (!idf.has(termo)) continue; // radical que nunca apareceu no treino não tem peso
      vetor.set(termo, (vetor.get(termo) ?? 0) + idf.get(termo)); // soma TF × IDF a cada ocorrência
    }
    return normalizar(vetor);
  };

  // Centróide de cada intenção = média dos vetores das suas frases (depois normalizada).
  const somas = new Map();
  const quantidades = new Map();
  for (const { radicais, classe } of documentos) {
    const soma = somas.get(classe) ?? new Map();
    for (const [termo, v] of vetorizar(radicais)) soma.set(termo, (soma.get(termo) ?? 0) + v);
    somas.set(classe, soma);
    quantidades.set(classe, (quantidades.get(classe) ?? 0) + 1);
  }
  const centroides = new Map();
  for (const [classe, soma] of somas) {
    const n = quantidades.get(classe);
    for (const [termo, v] of soma) soma.set(termo, v / n);
    centroides.set(classe, normalizar(soma));
  }

  return {
    idf,
    centroides,
    vetorizar,
    /** Similaridade de cosseno da frase com cada intenção: Map classe → número entre 0 e 1. */
    similaridades(radicais) {
      const vetor = vetorizar(radicais);
      const resultado = new Map();
      for (const [classe, centroide] of centroides) resultado.set(classe, produtoEscalar(vetor, centroide));
      return resultado;
    },
    /** Quanto cada radical da frase contribuiu para a similaridade com uma intenção. */
    contribuicoes(radicais, classe) {
      const vetor = vetorizar(radicais);
      const centroide = centroides.get(classe) ?? new Map();
      return new Map([...vetor].map(([termo, v]) => [termo, v * (centroide.get(termo) ?? 0)]));
    },
  };
}
