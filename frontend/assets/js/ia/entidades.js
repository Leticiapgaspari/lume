/** Extrai do texto o cômodo, a superfície e as medidas (área em m²) usando expressões regulares. */

// Diferente da normalização da IA: mantém vírgula e ponto ("2,5") e troca "²" por "2" ("12 m²").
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

function primeiroEncontrado(texto, lista) {
  let melhor = null;
  for (const { nome, padrao } of lista) {
    const achado = padrao.exec(texto);
    if (achado && (!melhor || achado.index < melhor.posicao)) melhor = { nome, posicao: achado.index };
  }
  return melhor?.nome ?? null;
}

const NUMERO = String.raw`(\d+(?:[.,]\d+)?)`;
const UNIDADE = String.raw`(?:\s*(?:m|mt|mts|metros?)\b)?`;

// "3x4", "3 por 4", "2,5 x 3 m"
const PADRAO_DIMENSOES = new RegExp(`${NUMERO}${UNIDADE}\\s*(?:x|por)\\s*${NUMERO}${UNIDADE}`);
// "12 m2", "12 metros quadrados"
const PADRAO_AREA = new RegExp(`${NUMERO}\\s*(?:m\\s?2|metros? quadrados?)\\b`);
// "3 metros": medida linear, sozinha não dá a área
const PADRAO_LINEAR = new RegExp(`${NUMERO}\\s*(?:m|mt|mts|metros?)\\b(?!\\s*(?:2|quadrad))`);

const paraNumero = (texto) => Number(texto.replace(",", "."));
const arredondar = (n) => Math.round(n * 100) / 100;
const plausivel = (area) => Number.isFinite(area) && area > 0 && area <= 1000;

export function extrairEntidades(texto) {
  const t = normalizarParaEntidades(texto);
  let areaM2 = null;
  let medidaLinearM = null;

  const dimensoes = PADRAO_DIMENSOES.exec(t);
  const area = PADRAO_AREA.exec(t);
  if (dimensoes) {
    const calculada = paraNumero(dimensoes[1]) * paraNumero(dimensoes[2]);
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
