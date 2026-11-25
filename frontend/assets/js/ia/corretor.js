/**
 * Corretor ortográfico: troca palavras desconhecidas pela palavra do treino mais próxima
 * pela distância de Levenshtein ("tornera" vira "torneira").
 */
import { radical } from "./preprocessamento.js";

const TAMANHO_MINIMO = 4; // palavras curtas têm vizinhos demais
const DISTANCIA_MAXIMA = 2;

export function distanciaLevenshtein(a, b) {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  let anterior = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const atual = [i];
    for (let j = 1; j <= b.length; j++) {
      const troca = a[i - 1] === b[j - 1] ? 0 : 1;
      atual[j] = Math.min(anterior[j] + 1, atual[j - 1] + 1, anterior[j - 1] + troca);
    }
    anterior = atual;
  }
  return anterior[b.length];
}

// Até 7 letras aceitamos só 1 edição: com 2, "feriado" já viraria "fechado".
const limitePara = (palavra) => (palavra.length <= 7 ? 1 : DISTANCIA_MAXIMA);

// Outra forma da mesma palavra ("precisa" e "preciso") não é erro de digitação.
// O prefixo precisa ter 5 letras ou mais, senão "lampda" deixaria de ser corrigido para "lâmpada".
function mesmaFamilia(a, b) {
  if (a === b) return true;
  const [curto, longo] = a.length <= b.length ? [a, b] : [b, a];
  return curto.length >= 5 && longo.startsWith(curto);
}

/**
 * Retorna a palavra do vocabulário mais próxima, ou null. No empate, vence a mais frequente.
 * Nunca corrige para uma stopword (frequência 0), para "parar" não virar "para".
 */
export function sugerirCorrecao(palavra, vocabulario) {
  if (palavra.length < TAMANHO_MINIMO || vocabulario.has(palavra) || /\d/.test(palavra)) return null;
  const limite = limitePara(palavra);
  const raiz = radical(palavra);
  let melhor = null;
  for (const [candidata, frequencia] of vocabulario) {
    if (!frequencia) continue;
    if (Math.abs(candidata.length - palavra.length) > limite) continue;
    if (mesmaFamilia(raiz, radical(candidata))) continue;
    const d = distanciaLevenshtein(palavra, candidata);
    if (d > limite) continue;
    if (!melhor || d < melhor.d || (d === melhor.d && frequencia > melhor.frequencia)) {
      melhor = { candidata, d, frequencia };
    }
  }
  return melhor?.candidata ?? null;
}

/** formaEscrita guarda a palavra com acento, como apareceu no treino, para mostrar ao cliente. */
export function corrigirTokens(tokens, vocabulario, formaEscrita) {
  const correcoes = [];
  const corrigidos = tokens.map((t) => {
    const sugestao = sugerirCorrecao(t.normalizada, vocabulario);
    if (!sugestao) return t;
    const exibicao = formaEscrita.get(sugestao) ?? sugestao;
    correcoes.push({ de: t.original, para: exibicao });
    return { original: exibicao, normalizada: sugestao, corrigidaDe: t.original };
  });
  return { tokens: corrigidos, correcoes };
}

export function aplicarCorrecoes(texto, correcoes) {
  if (!correcoes.length) return texto;
  const mapa = new Map(correcoes.map(({ de, para }) => [de, para]));
  return String(texto).replace(/[\p{L}\p{N}]+/gu, (palavra) => mapa.get(palavra.toLocaleLowerCase("pt-BR")) ?? palavra);
}
