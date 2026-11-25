/**
 * TF-IDF com similaridade de cosseno. Cada intenção é representada pela média (centróide) dos
 * vetores das suas frases de treino, e a frase do cliente é comparada com cada centróide.
 */

function normalizar(vetor) {
  let soma = 0;
  for (const v of vetor.values()) soma += v * v;
  const comprimento = Math.sqrt(soma);
  if (!comprimento) return vetor;
  for (const [termo, v] of vetor) vetor.set(termo, v / comprimento);
  return vetor;
}

function produtoEscalar(a, b) {
  const [menor, maior] = a.size <= b.size ? [a, b] : [b, a];
  let soma = 0;
  for (const [termo, v] of menor) soma += v * (maior.get(termo) ?? 0);
  return soma;
}

export function treinarTfIdf(documentos) {
  const N = documentos.length;

  const df = new Map();
  for (const { radicais } of documentos) {
    for (const termo of new Set(radicais)) df.set(termo, (df.get(termo) ?? 0) + 1);
  }

  // IDF suavizado, que nunca zera.
  const idf = new Map();
  for (const [termo, n] of df) idf.set(termo, Math.log((1 + N) / (1 + n)) + 1);

  const vetorizar = (radicais) => {
    const vetor = new Map();
    for (const termo of radicais) {
      if (!idf.has(termo)) continue;
      vetor.set(termo, (vetor.get(termo) ?? 0) + idf.get(termo));
    }
    return normalizar(vetor);
  };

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
    similaridades(radicais) {
      const vetor = vetorizar(radicais);
      const resultado = new Map();
      for (const [classe, centroide] of centroides) resultado.set(classe, produtoEscalar(vetor, centroide));
      return resultado;
    },
    contribuicoes(radicais, classe) {
      const vetor = vetorizar(radicais);
      const centroide = centroides.get(classe) ?? new Map();
      return new Map([...vetor].map(([termo, v]) => [termo, v * (centroide.get(termo) ?? 0)]));
    },
  };
}
