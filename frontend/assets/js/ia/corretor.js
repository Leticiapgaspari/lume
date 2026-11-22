/**
 * CORRETOR ORTOGRÁFICO — conserta erros de digitação comparando cada palavra desconhecida com as
 * palavras que a IA viu no treino ("tornera" → "torneira").
 *
 * Técnica: DISTÂNCIA DE LEVENSHTEIN = o menor número de edições de UMA letra (inserir, apagar ou
 * trocar) para transformar uma palavra na outra.
 *   tornera  → torneira   distância 1 (inserir "i")
 *   lampda   → lampada    distância 1 (inserir "a")
 *   prateleria → prateleira  distância 2 (trocar o "r" e o "i" de lugar = 2 trocas)
 */
import { radical } from "./preprocessamento.js";

const TAMANHO_MINIMO = 4; // palavras curtas ("sal", "cor") têm vizinhos demais: não corrigimos
const DISTANCIA_MAXIMA = 2;

/**
 * Levenshtein por PROGRAMAÇÃO DINÂMICA: monta uma tabela em que cada célula guarda o custo para
 * transformar o começo de `a` no começo de `b`. Guardamos só duas linhas por vez (economiza memória).
 */
export function distanciaLevenshtein(a, b) {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  let anterior = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const atual = [i];
    for (let j = 1; j <= b.length; j++) {
      const troca = a[i - 1] === b[j - 1] ? 0 : 1;
      atual[j] = Math.min(
        anterior[j] + 1, // apagar uma letra de `a`
        atual[j - 1] + 1, // inserir uma letra em `a`
        anterior[j - 1] + troca, // trocar (ou manter, se forem iguais)
      );
    }
    anterior = atual;
  }
  return anterior[b.length];
}

/**
 * Limite de edições conforme o tamanho: em palavras curtas, 2 edições já trocam a palavra por outra
 * que existe ("feriado" → "fechado"), então até 7 letras aceitamos só 1. A partir de 8, até 2.
 */
const limitePara = (palavra) => (palavra.length <= 7 ? 1 : DISTANCIA_MAXIMA);

/**
 * Mesma família = mesmo radical, ou um radical é o começo do outro e tem pelo menos 5 letras
 * ("entreg" × "entregam"). Com radicais curtos isso seria arriscado: "lamp" é o começo de "lampd",
 * mas "lampda" é erro de digitação de "lâmpada" e precisa ser corrigido.
 */
function mesmaFamilia(a, b) {
  if (a === b) return true;
  const [curto, longo] = a.length <= b.length ? [a, b] : [b, a];
  return curto.length >= 5 && longo.startsWith(curto);
}

/**
 * Procura a palavra conhecida mais parecida. Em caso de empate na distância, vence a mais frequente
 * no treino (é a explicação mais provável para o erro).
 *
 * Duas proteções contra "correções" erradas:
 *  - nunca corrige PARA uma stopword (frequência 0 no vocabulário): "parar" não vira "para";
 *  - não troca uma palavra por outra forma da MESMA palavra ("precisa" × "preciso", "entrega" ×
 *    "entregam"): não é erro de digitação, é só outra conjugação.
 * @param {string} palavra normalizada
 * @param {Map<string, number>} vocabulario palavra normalizada → quantas vezes apareceu no treino
 * @returns {string|null}
 */
export function sugerirCorrecao(palavra, vocabulario) {
  if (palavra.length < TAMANHO_MINIMO || vocabulario.has(palavra) || /\d/.test(palavra)) return null;
  const limite = limitePara(palavra);
  const raiz = radical(palavra);
  let melhor = null;
  for (const [candidata, frequencia] of vocabulario) {
    if (!frequencia) continue; // stopword
    if (Math.abs(candidata.length - palavra.length) > limite) continue; // atalho: não tem como ficar perto
    if (mesmaFamilia(raiz, radical(candidata))) continue;
    const d = distanciaLevenshtein(palavra, candidata);
    if (d > limite) continue;
    if (!melhor || d < melhor.d || (d === melhor.d && frequencia > melhor.frequencia)) {
      melhor = { candidata, d, frequencia };
    }
  }
  return melhor?.candidata ?? null;
}

/**
 * Corrige os tokens da frase do cliente.
 * @param {Array<{ original: string, normalizada: string }>} tokens  saída de tokenizar()
 * @param {Map<string, number>} vocabulario
 * @param {Map<string, string>} formaEscrita  normalizada → como apareceu no treino (com acento), para exibir
 * @returns {{ tokens: Array<{ original, normalizada, corrigidaDe? }>, correcoes: Array<{ de, para }> }}
 */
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

/**
 * Reescreve o texto do cliente trocando só as palavras corrigidas (mantém o resto como ele escreveu).
 */
export function aplicarCorrecoes(texto, correcoes) {
  if (!correcoes.length) return texto;
  const mapa = new Map(correcoes.map(({ de, para }) => [de, para]));
  return String(texto).replace(/[\p{L}\p{N}]+/gu, (palavra) => mapa.get(palavra.toLocaleLowerCase("pt-BR")) ?? palavra);
}
