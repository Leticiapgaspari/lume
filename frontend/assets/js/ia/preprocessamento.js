/**
 * Pré-processamento: normaliza, separa em palavras, tira stopwords e reduz cada palavra ao radical,
 * para que "pingando", "pingar" e "pinga" virem todos "ping".
 */
import { normalizarTexto } from "../search.js";

export { normalizarTexto };

// Palavras comuns que não ajudam a descobrir a intenção. Já normalizadas (sem acento).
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

/** Cada token guarda a forma original (para exibir) e a normalizada (para comparar). */
export function tokenizar(texto) {
  const palavras = String(texto ?? "").toLocaleLowerCase("pt-BR").match(/[\p{L}\p{N}]+/gu) ?? [];
  return palavras
    .map((original) => ({ original, normalizada: normalizarTexto(original) }))
    .filter((t) => t.normalizada && !t.normalizada.includes(" "));
}

// Stemmer simples, feito para o vocabulário da loja. A ordem importa: o primeiro final que servir é usado.
const PLURAIS = [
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
  "amente", "mente",
  "mento",
  "cao",
  "ando", "endo", "indo",
  "inho", "inha",
  "ado", "ada", "ido", "ida",
  "ura",
  "ar", "er", "ir",
  "ou", "ei", "eu", "iu",
];

const TAMANHO_MINIMO = 3; // "luz" e "pia" ficam inteiros

export function radical(palavra) {
  let r = palavra;
  if (r.length <= TAMANHO_MINIMO || /\d/.test(r)) return r;

  for (const [de, para] of PLURAIS) {
    if (r.endsWith(de) && r.length - de.length + para.length >= TAMANHO_MINIMO) {
      r = r.slice(0, -de.length) + para;
      break;
    }
  }

  for (const sufixo of SUFIXOS) {
    if (r.endsWith(sufixo) && r.length - sufixo.length >= TAMANHO_MINIMO) {
      r = r.slice(0, -sufixo.length);
      break;
    }
  }

  // Tira a vogal final para "quadro" e "quadros" chegarem ao mesmo radical.
  if (/[aeo]$/.test(r) && r.length > TAMANHO_MINIMO) r = r.slice(0, -1);

  return r;
}

export const ehInformativa = (normalizada) => !STOPWORDS.has(normalizada) && !/^\d+$/.test(normalizada);

export function radicaisDaFrase(texto) {
  return tokenizar(texto)
    .map((t) => t.normalizada)
    .filter(ehInformativa)
    .map(radical);
}
