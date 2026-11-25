/**
 * IA do LUME: recebe a frase do cliente e decide qual problema ele quer resolver.
 *
 * Etapas: tokenização, correção ortográfica, radicais, classificação (Naive Bayes + TF-IDF),
 * decisão, extração de entidades (cômodo, superfície, área) e explicação.
 * O treino usa as frases de GET /api/intencoes e é feito uma vez só, em memória.
 */
import { CONFIG } from "../config.js";
import { tokenizar, radical, ehInformativa, radicaisDaFrase, STOPWORDS } from "./preprocessamento.js";
import { corrigirTokens, aplicarCorrecoes } from "./corretor.js";
import { treinarTfIdf } from "./vetorizador.js";
import { treinarNaiveBayes, softmaxLog } from "./classificador.js";
import { extrairEntidades } from "./entidades.js";

/** Classe das frases que não são problemas de casa ("que horas fecha?"). */
export const FORA_DO_ESCOPO = 0;

// Modo completo: peso de cada técnica na nota final.
const PESO_BAYES = 0.6;
const PESO_TFIDF = 0.4;
// Quanto menor a temperatura, mais a intenção mais parecida se destaca das outras.
const TEMPERATURA_TFIDF = 0.15;

// Modo conservador: sem Naive Bayes, com as palavras-chave de cada problema.
const PESO_SIMILARIDADE = 0.7;
const PESO_PALAVRAS_CHAVE = 0.3;
const TEMPERATURA_CONSERVADOR = 0.1;

// Com poucas palavras reconhecidas, o resultado é puxado para a média:
// peso = reconhecidas / (reconhecidas + CAUTELA). Com 0,5, uma palavra vale 67%; com 2, vale 33%.
const CAUTELA = { completo: 0.5, conservador: 2 };

// Com 6 classes o acaso fica em ~17% e frases claras raramente passam de 80%.
// Esses limiares foram ajustados num teste com 30 frases fora do treino, sem nenhum
// "confiante" errado; frases vagas como "luz" e "parede" continuam virando dúvida.
const LIMIAR_CONFIANTE = 0.45;
const MARGEM_CONFIANTE = 0.15; // vantagem mínima da 1ª hipótese sobre a 2ª
const LIMIAR_MINIMO = 0.3;
const MAX_HIPOTESES = 3;
const MAX_PALAVRAS_EXPLICACAO = 4;

const modelos = new WeakMap();

function treinar(intencoes) {
  if (modelos.has(intencoes)) return modelos.get(intencoes);

  const documentos = intencoes
    .filter((i) => i && typeof i.frase === "string" && Number.isInteger(Number(i.problemaId)))
    .map((i) => ({ classe: Number(i.problemaId), radicais: radicaisDaFrase(i.frase) }))
    .filter((d) => d.radicais.length);
  if (!documentos.length) throw new Error("Sem frases de treino válidas.");

  // Vocabulário do corretor, com a frequência de cada palavra e a forma como foi escrita.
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

const indicesPalavrasChave = new WeakMap();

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

/** 0 sem palavra-chave, 0,5 com uma, 0,67 com duas, e assim por diante (nunca chega a 1). */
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

const similaridadesParaProbabilidades = (notas, temperatura) =>
  softmaxLog(new Map([...notas].map(([classe, nota]) => [classe, nota / temperatura])));

function classificarCompleto(modelo, radicais) {
  const pBayes = modelo.bayes.probabilidades(radicais);
  const pTfIdf = similaridadesParaProbabilidades(modelo.tfidf.similaridades(radicais), TEMPERATURA_TFIDF);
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

function aplicarCautela(p, modelo, radicais, cautela) {
  const reconhecidas = new Set(radicais.filter((r) => modelo.tfidf.idf.has(r))).size;
  const pesoEvidencia = reconhecidas / (reconhecidas + cautela);
  const uniforme = 1 / modelo.classes.length;
  return new Map([...p].map(([c, v]) => [c, pesoEvidencia * v + (1 - pesoEvidencia) * uniforme]));
}

function normalizarDistribuicao(p) {
  const soma = [...p.values()].reduce((a, b) => a + b, 0) || 1;
  return new Map([...p].map(([c, v]) => [c, v / soma]));
}

/**
 * Interpreta o texto do cliente.
 * Retorna textoOriginal, textoCorrigido, correcoes, hipoteses (até 3, com problemaId e probabilidade),
 * decisao ("confiante", "duvida" ou "nao_reconhecido"), entidades, explicacao, modo e
 * probabilidadeForaDoEscopo.
 */
export function entender(texto, intencoes, { problemas = null, modo = CONFIG.IA_MODO } = {}) {
  const modelo = treinar(intencoes);
  const modoUsado = modo === "conservador" ? "conservador" : "completo";
  const textoOriginal = String(texto ?? "").trim();

  const { tokens, correcoes } = corrigirTokens(tokenizar(textoOriginal), modelo.vocabulario, modelo.formaEscrita);

  const informativos = tokens.filter((t) => ehInformativa(t.normalizada)).map((t) => ({ ...t, radical: radical(t.normalizada) }));
  const radicais = informativos.map((t) => t.radical);

  const bruta =
    modoUsado === "completo" ? classificarCompleto(modelo, radicais) : classificarConservador(modelo, radicais, problemas);
  const p = normalizarDistribuicao(aplicarCautela(bruta, modelo, radicais, CAUTELA[modoUsado]));
  const ordem = [...p].sort((a, b) => b[1] - a[1]);
  const hipoteses = ordem
    .filter(([c]) => c !== FORA_DO_ESCOPO)
    .slice(0, MAX_HIPOTESES)
    .map(([problemaId, probabilidade]) => ({ problemaId, probabilidade }));

  const [primeira, segunda] = hipoteses;
  let decisao;
  if (!primeira || ordem[0][0] === FORA_DO_ESCOPO || primeira.probabilidade < LIMIAR_MINIMO) decisao = "nao_reconhecido";
  else if (primeira.probabilidade >= LIMIAR_CONFIANTE && primeira.probabilidade - (segunda?.probabilidade ?? 0) >= MARGEM_CONFIANTE) decisao = "confiante";
  else decisao = "duvida";

  // Explicação: as palavras que mais pesaram a favor da hipótese principal.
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
    entidades: extrairEntidades(textoOriginal),
    explicacao,
    modo: modoUsado,
    probabilidadeForaDoEscopo: p.get(FORA_DO_ESCOPO) ?? 0,
  };
}

export function nivelConfianca(probabilidade) {
  if (probabilidade >= 0.75) return { nivel: "alta", texto: "Confiança alta" };
  if (probabilidade >= 0.5) return { nivel: "media", texto: "Confiança média" };
  return { nivel: "baixa", texto: "Confiança baixa" };
}
