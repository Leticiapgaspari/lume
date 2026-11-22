/**
 * EXTRAÇÃO DE ENTIDADES — encontra no texto informações concretas que completam a intenção:
 * ONDE (cômodo), EM QUÊ (superfície) e QUANTO (medidas → área em m²).
 *
 * Técnica: EXPRESSÕES REGULARES (regex), que descrevem padrões de texto.
 *   \b         = borda de palavra (assim "sala" não casa dentro de "salada")
 *   s?         = "s" opcional (singular ou plural)
 *   (\d+)      = um ou mais dígitos, capturados para usar depois
 *   (?:x|por)  = "x" ou "por", sem capturar
 */

/**
 * Normalização LEVE: minúsculas e sem acentos, mas mantendo vírgula e ponto (para "2,5")
 * e trocando "²" por "2" (para "12 m²"). A normalização da IA apagaria esses sinais.
 */
function normalizarParaEntidades(texto) {
  return String(texto ?? "")
    .toLowerCase()
    .replace(/²/g, "2")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
}

const COMODOS = [
  { nome: "Quarto", padrao: /\bquartos?\b/ },
  { nome: "Sala", padrao: /\bsalas?\b/ },
  { nome: "Cozinha", padrao: /\bcozinhas?\b/ },
  { nome: "Banheiro", padrao: /\b(banheiros?|lavabo|wc)\b/ },
  { nome: "Lavanderia", padrao: /\b(lavanderia|area de servico|tanque)\b/ },
  { nome: "Varanda", padrao: /\b(varandas?|sacadas?|terraco)\b/ },
  { nome: "Garagem", padrao: /\bgarage(m|ns)\b/ },
  { nome: "Escritório", padrao: /\b(escritorio|home office)\b/ },
];

const SUPERFICIES = [
  { nome: "Parede", padrao: /\bparedes?\b/ },
  { nome: "Teto", padrao: /\btetos?\b/ },
  { nome: "Piso", padrao: /\b(pisos?|chao)\b/ },
  { nome: "Madeira", padrao: /\bmadeiras?\b/ },
  { nome: "Azulejo", padrao: /\b(azulejos?|ceramicas?)\b/ },
  { nome: "Metal", padrao: /\b(metal|metais|ferro|grades?|portao)\b/ },
];

/** Entre vários padrões, o que aparece PRIMEIRO no texto. */
function primeiroEncontrado(texto, lista) {
  let melhor = null;
  for (const { nome, padrao } of lista) {
    const achado = padrao.exec(texto);
    if (achado && (!melhor || achado.index < melhor.posicao)) melhor = { nome, posicao: achado.index };
  }
  return melhor?.nome ?? null;
}

const NUMERO = String.raw`(\d+(?:[.,]\d+)?)`; // 3 · 2,5 · 2.5
const UNIDADE = String.raw`(?:\s*(?:m|mt|mts|metros?)\b)?`; // unidade opcional depois do número

/** "3x4", "3 por 4", "2,5 x 3 m" → duas dimensões */
const PADRAO_DIMENSOES = new RegExp(`${NUMERO}${UNIDADE}\\s*(?:x|por)\\s*${NUMERO}${UNIDADE}`);
/** "12 m2", "12m2", "12 metros quadrados" → área direta */
const PADRAO_AREA = new RegExp(`${NUMERO}\\s*(?:m\\s?2|metros? quadrados?)\\b`);
/** "3 metros", "3m" → medida linear (sozinha não dá área) */
const PADRAO_LINEAR = new RegExp(`${NUMERO}\\s*(?:m|mt|mts|metros?)\\b(?!\\s*(?:2|quadrad))`);

const paraNumero = (texto) => Number(texto.replace(",", "."));
const arredondar = (n) => Math.round(n * 100) / 100;
const plausivel = (area) => Number.isFinite(area) && area > 0 && area <= 1000;

/**
 * @returns {{ comodo: string|null, superficie: string|null, areaM2: number|null, medidaLinearM: number|null }}
 */
export function extrairEntidades(texto) {
  const t = normalizarParaEntidades(texto);
  let areaM2 = null;
  let medidaLinearM = null;

  const dimensoes = PADRAO_DIMENSOES.exec(t);
  const area = PADRAO_AREA.exec(t);
  if (dimensoes) {
    const calculada = paraNumero(dimensoes[1]) * paraNumero(dimensoes[2]); // área = largura × altura
    if (plausivel(calculada)) areaM2 = arredondar(calculada);
  } else if (area) {
    const direta = paraNumero(area[1]);
    if (plausivel(direta)) areaM2 = arredondar(direta);
  } else {
    const linear = PADRAO_LINEAR.exec(t);
    if (linear) medidaLinearM = paraNumero(linear[1]);
  }

  return {
    comodo: primeiroEncontrado(t, COMODOS),
    superficie: primeiroEncontrado(t, SUPERFICIES),
    areaM2,
    medidaLinearM,
  };
}
