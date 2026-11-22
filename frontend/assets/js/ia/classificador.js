/**
 * CLASSIFICADOR NAIVE BAYES MULTINOMIAL
 *
 * Pergunta que ele responde: "dado que o cliente escreveu estes radicais, qual intenção é mais provável?"
 *
 * Teorema de Bayes:  P(intenção | palavras) ∝ P(intenção) × P(palavras | intenção)
 *  - P(intenção): a PRIORI — fração das frases de treino que são dessa intenção.
 *  - P(palavras | intenção): a VEROSSIMILHANÇA. O "ingênuo" (naive) é supor que as palavras são
 *    independentes entre si; assim basta multiplicar a probabilidade de cada uma:
 *        P(torneir, ping | Torneira) = P(torneir | Torneira) × P(ping | Torneira)
 *
 * Dois cuidados:
 *  1. SUAVIZAÇÃO DE LAPLACE (+1): se "ping" nunca apareceu em "Pintar quarto", a conta daria 0 e
 *     uma única palavra zeraria a intenção inteira. Somando 1 em toda contagem, nada é impossível,
 *     só improvável:  P(w | c) = (contagem(w, c) + 1) / (total de palavras de c + tamanho do vocabulário)
 *  2. LOGARITMOS: multiplicar muitos números pequenos (0,01 × 0,002 × …) dá algo tão perto de zero
 *     que o computador arredonda para 0 (underflow). Como log(a × b) = log(a) + log(b), somamos logs.
 *     No fim, voltamos para probabilidades com "softmax" (log-sum-exp), que dá números que somam 1.
 */

/**
 * @param {Array<{ radicais: string[], classe: number }>} documentos
 */
export function treinarNaiveBayes(documentos) {
  const classes = [...new Set(documentos.map((d) => d.classe))];
  const vocabulario = new Set(documentos.flatMap((d) => d.radicais));
  const V = vocabulario.size;

  const logPriori = new Map();
  const logVerossimilhanca = new Map(); // classe → Map(radical → log P(radical | classe))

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

    const denominador = total + V; // Laplace: +1 para cada palavra do vocabulário
    const tabela = new Map();
    for (const termo of vocabulario) tabela.set(termo, Math.log(((contagem.get(termo) ?? 0) + 1) / denominador));
    logVerossimilhanca.set(classe, tabela);
  }

  /** log P(classe) + Σ log P(radical | classe) — só com radicais que existem no vocabulário. */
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
    /** Probabilidade de cada classe (somam 1). */
    probabilidades(radicais) {
      return softmaxLog(pontuacoesLog(radicais));
    },
    /**
     * Peso de cada radical a favor de `classe`: log P(w | classe) − média de log P(w | outras).
     * Positivo = a palavra puxa para essa intenção; usado para explicar a decisão ao cliente.
     */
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

/**
 * SOFTMAX com o truque log-sum-exp: subtrai o maior valor antes de exponenciar
 * (e^-1000 vira 0, mas e^(−1000 + 1000) = 1), o que evita underflow/overflow.
 * @param {Map<number, number>} logs
 * @returns {Map<number, number>} probabilidades que somam 1
 */
export function softmaxLog(logs) {
  const maior = Math.max(...logs.values());
  const exps = new Map([...logs].map(([k, v]) => [k, Math.exp(v - maior)]));
  const soma = [...exps.values()].reduce((a, b) => a + b, 0);
  return new Map([...exps].map(([k, v]) => [k, v / soma]));
}
