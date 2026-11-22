/**
 * IA DO LUME — entende a frase do cliente e decide qual problema ele quer resolver.
 *
 * Fluxo de entender("tornera pingando na cozinha"):
 *   1. Pré-processamento   tokeniza e normaliza                 → tornera, pingando, na, cozinha
 *   2. Corretor            Levenshtein contra o vocabulário     → torneira, pingando, na, cozinha
 *   3. Radicais            tira stopwords e radicaliza          → torneir, ping, coz
 *   4. Classificação       Naive Bayes + TF-IDF (modo completo) → Torneira 0,9 · Pintar 0,03 …
 *   5. Decisão             confiante / duvida / nao_reconhecido
 *   6. Entidades           cômodo, superfície e área            → Cozinha
 *   7. Explicação          palavras que mais pesaram            → torneira, pingando
 *
 * Os módulos de IA NUNCA buscam dados: recebem as frases de treino prontas (do JSON na Vercel ou
 * da API Java/Oracle na versão integrada) e treinam uma única vez, com o modelo guardado em memória.
 */
import { CONFIG } from "../config.js";
import { tokenizar, radical, ehInformativa, radicaisDaFrase, STOPWORDS } from "./preprocessamento.js";
import { corrigirTokens, aplicarCorrecoes } from "./corretor.js";
import { treinarTfIdf } from "./vetorizador.js";
import { treinarNaiveBayes, softmaxLog } from "./classificador.js";
import { extrairEntidades } from "./entidades.js";

/** problemaId reservado para frases que não são problemas de casa ("que horas fecha?"). */
export const FORA_DO_ESCOPO = 0;

/* ---- Modo "completo": quanto cada técnica vale na nota final (os pesos somam 1) ---- */
const PESO_BAYES = 0.6; // Naive Bayes: bom em juntar a evidência de várias palavras
const PESO_TFIDF = 0.4; // TF-IDF: bom em medir o quanto a frase "se parece" com os exemplos
/**
 * Temperatura que transforma as similaridades (0 a 1) em probabilidades. Quanto menor, mais a
 * intenção mais parecida "ganha"; quanto maior, mais as probabilidades ficam divididas.
 */
const TEMPERATURA_TFIDF = 0.15;

/* ---- Modo "conservador": sem Naive Bayes ---- */
const PESO_SIMILARIDADE = 0.7; // similaridade de cosseno TF-IDF
const PESO_PALAVRAS_CHAVE = 0.3; // palavras-chave cadastradas em cada problema
const TEMPERATURA_CONSERVADOR = 0.1;

/* ---- Cautela com pouca evidência (os dois modos) ----
 * Uma palavra só ("luz") é pouca informação: a IA "puxa" as probabilidades para a média (todas iguais).
 *   peso da evidência = palavras reconhecidas / (palavras reconhecidas + CAUTELA)
 *   com CAUTELA 0,5: 1 palavra → 67% do resultado do modelo; 3 palavras → 86%.
 * O modo conservador é mais cauteloso (CAUTELA 2: 1 palavra → 33%): prefere perguntar a arriscar,
 * e assim uma palavra solta como "luz" continua virando dúvida mesmo com o limiar de 45%.
 */
const CAUTELA = { completo: 0.5, conservador: 2 };

/* ---- Regras de decisão ----
 * Com 6 intenções (5 problemas + "fora do escopo"), a probabilidade se distribui entre todas: mesmo uma
 * frase clara raramente passa de 80%, e o acaso fica em ~17% (1/6). Por isso "confiante" pede 45% e
 * 15 pontos de vantagem — não 55% e 20 —, para a IA perguntar menos em frases claras. Esses valores
 * foram validados num teste de acurácia com 30 frases novas, fora do treino, sem gerar
 * "confiante" em nenhuma resposta errada; frases vagas como "luz" e "parede" continuam virando dúvida.
 */
const LIMIAR_CONFIANTE = 0.45; // a 1ª hipótese precisa de pelo menos 45%…
const MARGEM_CONFIANTE = 0.15; // …e 15 pontos de vantagem sobre a 2ª
const LIMIAR_MINIMO = 0.3; // abaixo de 30%, não reconhecemos o problema
const MAX_HIPOTESES = 3;
const MAX_PALAVRAS_EXPLICACAO = 4;

/* ------------------------------------------------------------------ */
/* Treino (uma vez por conjunto de frases)                              */
/* ------------------------------------------------------------------ */
const modelos = new WeakMap(); // array de intenções → modelo treinado (cache em memória)

function treinar(intencoes) {
  if (modelos.has(intencoes)) return modelos.get(intencoes);

  const documentos = intencoes
    .filter((i) => i && typeof i.frase === "string" && Number.isInteger(Number(i.problemaId)))
    .map((i) => ({ classe: Number(i.problemaId), radicais: radicaisDaFrase(i.frase) }))
    .filter((d) => d.radicais.length);
  if (!documentos.length) throw new Error("Sem frases de treino válidas.");

  // Vocabulário do corretor: palavras normalizadas do treino (com frequência) e como foram escritas.
  const vocabulario = new Map([...STOPWORDS].map((s) => [s, 0]));
  const formaEscrita = new Map();
  for (const { frase } of intencoes) {
    for (const { original, normalizada } of tokenizar(frase)) {
      vocabulario.set(normalizada, (vocabulario.get(normalizada) ?? 0) + 1);
      if (!formaEscrita.has(normalizada)) formaEscrita.set(normalizada, original);
    }
  }

  const modelo = {
    vocabulario,
    formaEscrita,
    tfidf: treinarTfIdf(documentos),
    bayes: treinarNaiveBayes(documentos),
    classes: [...new Set(documentos.map((d) => d.classe))],
  };
  modelos.set(intencoes, modelo);
  return modelo;
}

/* ------------------------------------------------------------------ */
/* Palavras-chave dos problemas (modo conservador)                      */
/* ------------------------------------------------------------------ */
const indicesPalavrasChave = new WeakMap();

/** Cada palavra-chave vira uma lista de radicais ("torneira pingando" → ["torneir", "ping"]). */
function indicePalavrasChave(problemas) {
  if (!Array.isArray(problemas)) return new Map();
  if (!indicesPalavrasChave.has(problemas)) {
    indicesPalavrasChave.set(
      problemas,
      new Map(problemas.map((p) => [Number(p.id), (p.palavrasChave ?? []).map(radicaisDaFrase).filter((r) => r.length)])),
    );
  }
  return indicesPalavrasChave.get(problemas);
}

/** 0 = nenhuma palavra-chave; 0,5 = uma; 0,67 = duas… (cresce, mas nunca passa de 1). */
function pontuarPalavrasChave(radicais, problemas, classes) {
  const presentes = new Set(radicais);
  const indice = indicePalavrasChave(problemas);
  return new Map(
    classes.map((classe) => {
      const chaves = indice.get(classe) ?? [];
      const achadas = chaves.filter((chave) => chave.every((r) => presentes.has(r))).length;
      return [classe, achadas ? 1 - 1 / (1 + achadas) : 0];
    }),
  );
}

/* ------------------------------------------------------------------ */
/* Classificação nos dois modos                                         */
/* ------------------------------------------------------------------ */
/** Similaridades → probabilidades (softmax com temperatura). */
const similaridadesParaProbabilidades = (notas, temperatura) =>
  softmaxLog(new Map([...notas].map(([classe, nota]) => [classe, nota / temperatura])));

function classificarCompleto(modelo, radicais) {
  const pBayes = modelo.bayes.probabilidades(radicais);
  const pTfIdf = similaridadesParaProbabilidades(modelo.tfidf.similaridades(radicais), TEMPERATURA_TFIDF);
  // Média ponderada de duas distribuições que já somam 1 → o resultado também soma 1.
  return new Map(modelo.classes.map((c) => [c, PESO_BAYES * pBayes.get(c) + PESO_TFIDF * pTfIdf.get(c)]));
}

function classificarConservador(modelo, radicais, problemas) {
  const similaridades = modelo.tfidf.similaridades(radicais);
  const palavrasChave = pontuarPalavrasChave(radicais, problemas, modelo.classes);
  const notas = new Map(
    modelo.classes.map((c) => [c, PESO_SIMILARIDADE * similaridades.get(c) + PESO_PALAVRAS_CHAVE * palavrasChave.get(c)]),
  );
  return similaridadesParaProbabilidades(notas, TEMPERATURA_CONSERVADOR);
}

/** Mistura com a distribuição uniforme, proporcional à quantidade de palavras reconhecidas. */
function aplicarCautela(p, modelo, radicais, cautela) {
  const reconhecidas = new Set(radicais.filter((r) => modelo.tfidf.idf.has(r))).size;
  const pesoEvidencia = reconhecidas / (reconhecidas + cautela);
  const uniforme = 1 / modelo.classes.length;
  return new Map([...p].map(([c, v]) => [c, pesoEvidencia * v + (1 - pesoEvidencia) * uniforme]));
}

/** Garante que as probabilidades somem exatamente 1. */
function normalizarDistribuicao(p) {
  const soma = [...p.values()].reduce((a, b) => a + b, 0) || 1;
  return new Map([...p].map(([c, v]) => [c, v / soma]));
}

/* ------------------------------------------------------------------ */
/* API pública                                                          */
/* ------------------------------------------------------------------ */

/**
 * @param {string} texto  o que o cliente escreveu
 * @param {Array<{ id, problemaId, frase }>} intencoes  frases de treino (JSON ou API)
 * @param {{ problemas?: object[], modo?: "completo"|"conservador" }} [opcoes]
 *   problemas: usados pelas palavras-chave do modo conservador
 * @returns {{
 *   textoOriginal: string, textoCorrigido: string, correcoes: Array<{ de: string, para: string }>,
 *   hipoteses: Array<{ problemaId: number, probabilidade: number }>,
 *   decisao: "confiante"|"duvida"|"nao_reconhecido",
 *   entidades: { comodo: string|null, superficie: string|null, areaM2: number|null, medidaLinearM: number|null },
 *   explicacao: string[], modo: string, probabilidadeForaDoEscopo: number
 * }}
 */
export function entender(texto, intencoes, { problemas = null, modo = CONFIG.IA_MODO } = {}) {
  const modelo = treinar(intencoes);
  const modoUsado = modo === "conservador" ? "conservador" : "completo";
  const textoOriginal = String(texto ?? "").trim();

  // 1–2. Tokens e correção ortográfica
  const { tokens, correcoes } = corrigirTokens(tokenizar(textoOriginal), modelo.vocabulario, modelo.formaEscrita);

  // 3. Radicais das palavras que carregam significado
  const informativos = tokens.filter((t) => ehInformativa(t.normalizada)).map((t) => ({ ...t, radical: radical(t.normalizada) }));
  const radicais = informativos.map((t) => t.radical);

  // 4. Probabilidade de cada intenção (inclusive "fora do escopo")
  const bruta =
    modoUsado === "completo" ? classificarCompleto(modelo, radicais) : classificarConservador(modelo, radicais, problemas);
  const p = normalizarDistribuicao(aplicarCautela(bruta, modelo, radicais, CAUTELA[modoUsado]));
  const ordem = [...p].sort((a, b) => b[1] - a[1]);
  const hipoteses = ordem
    .filter(([c]) => c !== FORA_DO_ESCOPO)
    .slice(0, MAX_HIPOTESES)
    .map(([problemaId, probabilidade]) => ({ problemaId, probabilidade }));

  // 5. Decisão
  const [primeira, segunda] = hipoteses;
  let decisao;
  if (!primeira || ordem[0][0] === FORA_DO_ESCOPO || primeira.probabilidade < LIMIAR_MINIMO) decisao = "nao_reconhecido";
  else if (primeira.probabilidade >= LIMIAR_CONFIANTE && primeira.probabilidade - (segunda?.probabilidade ?? 0) >= MARGEM_CONFIANTE) decisao = "confiante";
  else decisao = "duvida"; // as duas primeiras estão próximas, ou a primeira não tem força suficiente

  // 7. Palavras que mais puxaram para a hipótese principal
  let explicacao = [];
  if (primeira && radicais.length) {
    const pesos =
      modoUsado === "completo"
        ? modelo.bayes.contribuicoes(radicais, primeira.problemaId)
        : modelo.tfidf.contribuicoes(radicais, primeira.problemaId);
    const vistas = new Set();
    explicacao = informativos
      .map((t) => ({ palavra: t.original, radical: t.radical, peso: pesos.get(t.radical) ?? 0 }))
      .filter((x) => x.peso > 0 && !vistas.has(x.radical) && vistas.add(x.radical))
      .sort((a, b) => b.peso - a.peso)
      .slice(0, MAX_PALAVRAS_EXPLICACAO)
      .map((x) => x.palavra);
  }

  return {
    textoOriginal,
    textoCorrigido: aplicarCorrecoes(textoOriginal, correcoes),
    correcoes,
    hipoteses,
    decisao,
    entidades: extrairEntidades(textoOriginal), // 6.
    explicacao,
    modo: modoUsado,
    probabilidadeForaDoEscopo: p.get(FORA_DO_ESCOPO) ?? 0,
  };
}

/** Probabilidade → nível em palavras (a interface nunca mostra porcentagem com casas decimais). */
export function nivelConfianca(probabilidade) {
  if (probabilidade >= 0.75) return { nivel: "alta", texto: "Confiança alta" };
  if (probabilidade >= 0.5) return { nivel: "media", texto: "Confiança média" };
  return { nivel: "baixa", texto: "Confiança baixa" };
}
