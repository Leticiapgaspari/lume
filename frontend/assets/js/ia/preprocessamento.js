/**
 * PRÉ-PROCESSAMENTO — transforma uma frase em uma lista de "radicais" que a IA consegue comparar.
 *
 *   "As torneiras da cozinha estão pingando!"
 *     1. normalização  → "as torneiras da cozinha estao pingando"
 *     2. tokenização   → ["as", "torneiras", "da", "cozinha", "estao", "pingando"]
 *     3. stopwords     → ["torneiras", "cozinha", "pingando"]
 *     4. radicalização → ["torneir", "coz", "ping"]
 *
 * O objetivo é que jeitos diferentes de escrever a mesma ideia virem os MESMOS radicais:
 * "pingando", "pingar" e "pinga" viram todos "ping".
 */
import { normalizarTexto } from "../search.js";

export { normalizarTexto };

/**
 * STOPWORDS: palavras muito comuns que aparecem em qualquer frase e não ajudam a descobrir a intenção
 * (artigos, preposições, pronomes, verbos genéricos como "quero" e "preciso").
 * Estão normalizadas (minúsculas e sem acento), do mesmo jeito que o texto do cliente.
 */
export const STOPWORDS = new Set([
  "a", "o", "as", "os", "um", "uma", "uns", "umas", "de", "do", "da", "dos", "das", "d",
  "em", "no", "na", "nos", "nas", "num", "numa", "ao", "aos", "por", "pra", "pro", "pras", "pros",
  "para", "pelo", "pela", "com", "sem", "e", "ou", "mas", "que", "se", "eu", "meu", "minha", "meus",
  "minhas", "me", "mim", "voce", "vc", "ele", "ela", "eles", "elas", "seu", "sua", "isso", "isto",
  "esse", "essa", "este", "esta", "aqui", "ali", "la", "ai", "ta", "to", "tou", "estou", "estao",
  "tem", "tenho", "ter", "ja", "mais", "muito", "muita", "bem", "so", "tambem", "como", "quando",
  "qual", "quais", "nao", "sim", "ate", "entao", "tipo", "ne", "quero", "queria", "preciso",
  "precisando", "vou", "vai", "dar", "fazer", "acho", "favor", "oi", "ola", "bom", "dia",
]);

/**
 * TOKENIZAÇÃO: separa o texto em palavras e guarda, para cada uma, a forma que o cliente escreveu
 * (com acento) e a forma normalizada. A forma original é usada para mostrar ao cliente as palavras
 * que mais pesaram ("torneira", e não "torneir").
 * @returns {Array<{ original: string, normalizada: string }>}
 */
export function tokenizar(texto) {
  const palavras = String(texto ?? "").toLocaleLowerCase("pt-BR").match(/[\p{L}\p{N}]+/gu) ?? [];
  return palavras
    .map((original) => ({ original, normalizada: normalizarTexto(original) }))
    .filter((t) => t.normalizada && !t.normalizada.includes(" "));
}

/**
 * RADICALIZAÇÃO (stemmer leve): corta finais de palavra que só mudam a forma, não o sentido.
 * Não é um stemmer completo de português — é um conjunto pequeno de regras, suficiente para o
 * vocabulário de uma loja. O que importa é ser CONSISTENTE: a mesma palavra sempre vira o mesmo radical.
 */
const PLURAIS = [
  // [final do plural, final do singular]  — "coes" antes de "oes" porque é mais específico
  ["coes", "cao"],
  ["oes", "ao"],
  ["aes", "ao"],
  ["ais", "al"],
  ["eis", "el"],
  ["zes", "z"],
  ["res", "r"],
  ["ns", "m"],
  ["s", ""],
];

const SUFIXOS = [
  // do mais longo para o mais curto: o primeiro que servir é removido
  "amente", "mente", // advérbios: rapidamente → rapid
  "mento", // vazamento → vaza
  "cao", // instalacao → instala (o "ção" já chega sem acento)
  "ando", "endo", "indo", // gerúndio: pingando → ping
  "inho", "inha", // diminutivo: quadrinho → quadr
  "ado", "ada", "ido", "ida", // particípio: queimada → queim
  "ura", // pintura → pint
  "ar", "er", "ir", // infinitivo: pintar → pint
  "ou", "ei", "eu", "iu", // passado: queimou → queim
];

const TAMANHO_MINIMO = 3; // nunca deixa um radical com menos de 3 letras ("luz" e "pia" ficam inteiros)

export function radical(palavra) {
  let r = palavra;
  if (r.length <= TAMANHO_MINIMO || /\d/.test(r)) return r;

  // 1. Plural → singular
  for (const [de, para] of PLURAIS) {
    if (r.endsWith(de) && r.length - de.length + para.length >= TAMANHO_MINIMO) {
      r = r.slice(0, -de.length) + para;
      break;
    }
  }

  // 2. Sufixos de verbo, advérbio, diminutivo…
  for (const sufixo of SUFIXOS) {
    if (r.endsWith(sufixo) && r.length - sufixo.length >= TAMANHO_MINIMO) {
      r = r.slice(0, -sufixo.length);
      break;
    }
  }

  // 3. Vogal temática final: torneira → torneir, quadro → quadr (assim "quadro" e "quadros" se encontram)
  if (/[aeo]$/.test(r) && r.length > TAMANHO_MINIMO) r = r.slice(0, -1);

  return r;
}

/** Tokens que carregam significado (sem stopwords e sem números soltos). */
export const ehInformativa = (normalizada) => !STOPWORDS.has(normalizada) && !/^\d+$/.test(normalizada);

/** Frase de treino → lista de radicais. */
export function radicaisDaFrase(texto) {
  return tokenizar(texto)
    .map((t) => t.normalizada)
    .filter(ehInformativa)
    .map(radical);
}
