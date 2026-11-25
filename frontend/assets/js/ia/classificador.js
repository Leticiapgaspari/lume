/**
 * Naive Bayes multinomial: P(intenção | palavras) é proporcional a P(intenção) × produto de P(palavra | intenção).
 * Usa suavização de Laplace (+1) para nenhuma palavra zerar uma intenção, e soma logaritmos em vez
 * de multiplicar probabilidades para evitar underflow.
 */

export function treinarNaiveBayes(documentos) {
  const classes = [...new Set(documentos.map((d) => d.classe))];
  const vocabulario = new Set(documentos.flatMap((d) => d.radicais));
  const V = vocabulario.size;

  const logPriori = new Map();
  const logVerossimilhanca = new Map(); // classe -> Map(radical -> log P(radical | classe))

  for (const classe of classes) {
    const frases = documentos.filter((d) => d.classe === classe);
    logPriori.set(classe, Math.log(frases.length / documentos.length));

    const contagem = new Map();
    let total = 0;
    for (const { radicais } of frases) {
      for (const termo of radicais) {
        contagem.set(termo, (contagem.get(termo) ?? 0) + 1);
        total++;
      }
    }

    const denominador = total + V;
    const tabela = new Map();
    for (const termo of vocabulario) tabela.set(termo, Math.log(((contagem.get(termo) ?? 0) + 1) / denominador));
    logVerossimilhanca.set(classe, tabela);
  }

  function pontuacoesLog(radicais) {
    const conhecidos = radicais.filter((r) => vocabulario.has(r));
    const resultado = new Map();
    for (const classe of classes) {
      let soma = logPriori.get(classe);
      for (const termo of conhecidos) soma += logVerossimilhanca.get(classe).get(termo);
      resultado.set(classe, soma);
    }
    return resultado;
  }

  return {
    classes,
    vocabulario,
    probabilidades(radicais) {
      return softmaxLog(pontuacoesLog(radicais));
    },
    // Peso de cada radical a favor da classe: log P(w | classe) menos a média nas outras classes.
    // Usado para mostrar ao cliente quais palavras decidiram o resultado.
    contribuicoes(radicais, classe) {
      const resultado = new Map();
      const outras = classes.filter((c) => c !== classe);
      for (const termo of new Set(radicais)) {
        if (!vocabulario.has(termo)) continue;
        const aqui = logVerossimilhanca.get(classe).get(termo);
        const media = outras.reduce((s, c) => s + logVerossimilhanca.get(c).get(termo), 0) / outras.length;
        resultado.set(termo, aqui - media);
      }
      return resultado;
    },
  };
}

/** Softmax sobre logaritmos. Subtrai o maior valor antes de exponenciar para não estourar. */
export function softmaxLog(logs) {
  const maior = Math.max(...logs.values());
  const exps = new Map([...logs].map(([k, v]) => [k, Math.exp(v - maior)]));
  const soma = [...exps.values()].reduce((a, b) => a + b, 0);
  return new Map([...exps].map(([k, v]) => [k, v / soma]));
}
