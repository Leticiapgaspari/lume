/**
 * Mapa 2D da loja em SVG gerado por JavaScript (planta vista de cima, entrada embaixo).
 *
 *   renderStoreMap(container, opcoes) → controlador { svg, zoom, centralizar, selecionar }
 *   ordenarSetoresPorRota(setores)    → setores do mais próximo ao mais distante da entrada
 *
 * Coordenadas da planta: as de setores.json (x, y, largura, altura) num quadro de 400 × 520.
 */
import { escapeHTML } from "./components.js";

const LARGURA = 400;
const ALTURA = 520;
/** Onde o cliente está: logo depois da entrada. */
export const ENTRADA = { x: 200, y: 486 };
const CORREDOR_CENTRAL_X = 200; // corredor vertical entre as duas colunas de setores
const RECUO_PORTA = 12; // ponto de parada: no corredor, logo abaixo do setor
const PRATELEIRAS = ["A", "B", "C", "D"];
const ZOOM_MAX = 3.2;

let contadorMapas = 0;

/** Ponto de parada em frente ao setor (meio da borda de baixo, já no corredor). */
export function portaDoSetor(setor) {
  return { x: setor.x + setor.largura / 2, y: setor.y + setor.altura + RECUO_PORTA };
}

/** Setores do mais próximo ao mais distante da entrada (empate: da esquerda para a direita). */
export function ordenarSetoresPorRota(setores) {
  const distancia = (s) => {
    const p = portaDoSetor(s);
    return Math.hypot(p.x - ENTRADA.x, p.y - ENTRADA.y);
  };
  return [...setores].sort((a, b) => distancia(a) - distancia(b) || a.x - b.x);
}

/** Posição de uma prateleira (A–D) dentro do setor. */
function posicaoPrateleira(setor, letra) {
  const i = Math.max(0, PRATELEIRAS.indexOf(String(letra ?? "").toUpperCase()));
  return { x: setor.x + (setor.largura * (i + 1)) / 5, y: setor.y + setor.altura - 13 };
}

/** Caminho em segmentos retos pelos corredores: sobe pelo corredor central e vira até cada setor. */
function caminhoRota(paradas) {
  let d = `M${ENTRADA.x} ${ENTRADA.y}`;
  for (const setor of paradas) {
    const p = portaDoSetor(setor);
    d += ` H${CORREDOR_CENTRAL_X} V${p.y} H${p.x}`;
  }
  return d;
}

function setorSVG(s, { destacado, compacto, interativo }) {
  const cx = s.x + s.largura / 2;
  const cy = s.y + s.altura / 2;
  const rotulo = `${s.nome}, corredor ${s.corredor}${destacado ? " (destacado)" : ""}`;
  const atributos = interativo
    ? `tabindex="0" role="button" aria-pressed="false" aria-label="${escapeHTML(rotulo)}"`
    : "";

  const conteudo = compacto
    ? `
        <text x="${cx}" y="${cy - 4}" text-anchor="middle" class="mapa-setor-nome">${escapeHTML(s.nome)}</text>
        <text x="${cx}" y="${cy + 15}" text-anchor="middle" class="mapa-setor-corr">Corredor ${escapeHTML(s.corredor)}</text>`
    : `
        <foreignObject x="${cx - 12}" y="${s.y + 8}" width="24" height="24" class="mapa-setor-icone">
          <i xmlns="http://www.w3.org/1999/xhtml" class="bi ${escapeHTML(s.icone ?? "bi-grid")}" aria-hidden="true"></i>
        </foreignObject>
        <text x="${cx}" y="${s.y + 46}" text-anchor="middle" class="mapa-setor-nome">${escapeHTML(s.nome)}</text>
        <text x="${cx}" y="${s.y + 60}" text-anchor="middle" class="mapa-setor-corr">Corredor ${escapeHTML(s.corredor)}</text>
        ${PRATELEIRAS.map((letra) => {
          const p = posicaoPrateleira(s, letra);
          return `
            <rect x="${p.x - 11}" y="${p.y}" width="22" height="3" rx="1.5" class="mapa-prateleira"></rect>
            <text x="${p.x}" y="${p.y - 3}" text-anchor="middle" class="mapa-prateleira-letra">${letra}</text>`;
        }).join("")}`;

  return `
    <g class="mapa-setor ${destacado ? "is-destacado" : ""}" data-setor="${s.id}" ${atributos}>
      ${destacado ? `<rect class="mapa-setor-halo" x="${s.x - 4}" y="${s.y - 4}" width="${s.largura + 8}" height="${s.altura + 8}" rx="17"></rect>` : ""}
      <rect class="mapa-setor-bloco" x="${s.x}" y="${s.y}" width="${s.largura}" height="${s.altura}" rx="14"></rect>
      ${conteudo}
    </g>`;
}

function caixasSVG(compacto) {
  const faixa = (x, largura) => `
    <rect class="mapa-caixas" x="${x}" y="450" width="${largura}" height="16" rx="5"></rect>
    ${[0.2, 0.4, 0.6, 0.8].map((f) => `<rect class="mapa-caixa" x="${x + largura * f - 4}" y="454" width="8" height="8" rx="2"></rect>`).join("")}`;
  return `
    <g class="mapa-checkout" aria-hidden="true">
      ${faixa(30, 140)}${faixa(230, 140)}
      ${compacto ? "" : `<text x="100" y="445" text-anchor="middle" class="mapa-caixas-rotulo">CAIXAS</text>
                         <text x="300" y="445" text-anchor="middle" class="mapa-caixas-rotulo">CAIXAS</text>`}
    </g>`;
}

function pinSVG(setor, prateleira) {
  const p = posicaoPrateleira(setor, prateleira);
  return `
    <g class="mapa-pin" transform="translate(${p.x} ${p.y}) scale(0.78)" aria-hidden="true">
      <ellipse class="mapa-pin-sombra" cx="0" cy="1" rx="6" ry="2"></ellipse>
      <path class="mapa-pin-corpo" d="M0 0 C-2 -6 -11 -12 -11 -21 A11 11 0 1 1 11 -21 C11 -12 2 -6 0 0 Z"></path>
      <circle class="mapa-pin-miolo" cx="0" cy="-21" r="4.2"></circle>
    </g>`;
}

function descricao({ setores, destacados, paradas, marcador }) {
  const nome = (id) => setores.find((s) => s.id === id)?.nome;
  const partes = [];
  const dest = destacados.map(nome).filter(Boolean);
  if (dest.length) partes.push(`Setores destacados: ${dest.join(", ")}.`);
  if (paradas.length) partes.push(`Rota a partir da entrada: ${paradas.map((s, i) => `${i + 1}. ${s.nome} (corredor ${s.corredor})`).join(", ")}.`);
  if (marcador) {
    const s = setores.find((x) => x.id === marcador.setorId);
    if (s) partes.push(`Produto no setor ${s.nome}, corredor ${s.corredor}${marcador.prateleira ? `, prateleira ${marcador.prateleira}` : ""}.`);
  }
  partes.push("Você está na entrada, na parte de baixo do mapa.");
  return partes.join(" ");
}

/**
 * Desenha o mapa da loja em `container`.
 * @param {HTMLElement} container
 * @param {object} opcoes
 * @param {Array<object>} opcoes.setores            setores (setores.json)
 * @param {Array<number>} [opcoes.destacados]       ids em amarelo
 * @param {Array<number>} [opcoes.rota]             ids na ordem da visita
 * @param {{setorId:number, prateleira?:string}|null} [opcoes.marcador]  pin na prateleira
 * @param {boolean} [opcoes.compacto]               sem ícones/prateleiras e sem interação (mini mapas)
 * @param {Array<number>} [opcoes.concluidos]       paradas já concluídas (número vira check verde)
 * @param {string} [opcoes.titulo]                  título acessível
 * @returns {{ svg: SVGSVGElement, zoom: Function, centralizar: Function, selecionar: Function }}
 */
export function renderStoreMap(container, opcoes = {}) {
  const {
    setores = [],
    destacados = [],
    rota = [],
    marcador = null,
    compacto = false,
    concluidos = [],
    titulo = "Mapa da loja",
  } = opcoes;
  const interativo = !compacto;
  const id = `mapa-${++contadorMapas}`;
  const porId = new Map(setores.map((s) => [s.id, s]));
  const paradas = rota.map((sid) => porId.get(sid)).filter(Boolean);
  const setorMarcador = marcador ? porId.get(marcador.setorId) : null;
  const d = paradas.length ? caminhoRota(paradas) : "";

  container.classList.add("mapa-container");
  container.classList.remove("is-ampliado");
  container.innerHTML = `
    <svg class="mapa-svg ${compacto ? "is-compacto" : ""}" viewBox="0 0 ${LARGURA} ${ALTURA}" preserveAspectRatio="xMidYMid meet"
         ${interativo ? 'role="group"' : 'role="img"'} aria-labelledby="${id}-titulo ${id}-desc">
      <title id="${id}-titulo">${escapeHTML(titulo)}</title>
      <desc id="${id}-desc">${escapeHTML(descricao({ setores, destacados, paradas, marcador }))}</desc>
      <defs>
        <filter id="${id}-sombra" x="-50%" y="-50%" width="200%" height="200%">
          <feDropShadow dx="0" dy="2" stdDeviation="2" flood-color="#14392b" flood-opacity="0.35"></feDropShadow>
        </filter>
        ${d ? `<mask id="${id}-revelar" maskUnits="userSpaceOnUse" x="0" y="0" width="${LARGURA}" height="${ALTURA}">
                 <path class="mapa-rota-revelar" d="${d}" pathLength="1"></path>
               </mask>` : ""}
      </defs>

      <rect class="mapa-loja" x="6" y="6" width="${LARGURA - 12}" height="494" rx="22"></rect>
      ${setores.map((s) => setorSVG(s, { destacado: destacados.includes(s.id), compacto, interativo })).join("")}
      ${caixasSVG(compacto)}

      ${d ? `<path class="mapa-rota" d="${d}" mask="url(#${id}-revelar)"></path>` : ""}
      ${paradas
        .map((s, i) => {
          const p = portaDoSetor(s);
          const feito = concluidos.includes(s.id);
          return `
            <g class="mapa-parada ${feito ? "is-feita" : ""}" aria-hidden="true">
              <circle cx="${p.x}" cy="${p.y}" r="9.5"></circle>
              <text x="${p.x}" y="${p.y + 3.6}" text-anchor="middle">${feito ? "✓" : i + 1}</text>
            </g>`;
        })
        .join("")}
      ${setorMarcador ? `<g filter="url(#${id}-sombra)">${pinSVG(setorMarcador, marcador.prateleira)}</g>` : ""}

      <g class="mapa-voce" aria-hidden="true">
        <circle class="mapa-voce-pulso" cx="${ENTRADA.x}" cy="${ENTRADA.y}" r="8"></circle>
        <circle class="mapa-voce-ponto" cx="${ENTRADA.x}" cy="${ENTRADA.y}" r="6.5"></circle>
        ${compacto ? "" : `<text x="${ENTRADA.x + 13}" y="${ENTRADA.y + 3.5}" class="mapa-voce-rotulo">Você está aqui</text>`}
      </g>
      <g class="mapa-entrada" aria-hidden="true">
        <rect x="160" y="500" width="80" height="16" rx="8"></rect>
        <text x="200" y="511" text-anchor="middle">ENTRADA</text>
      </g>
    </svg>
    ${interativo ? '<div class="mapa-tooltip" role="tooltip" hidden></div>' : ""}`;

  const svg = container.querySelector("svg");
  const controlador = criarControlador(container, svg, { interativo, porId });
  return controlador;
}

function criarControlador(container, svg, { interativo, porId }) {
  const vb = { x: 0, y: 0, w: LARGURA, h: ALTURA };
  const aplicar = () => svg.setAttribute("viewBox", `${vb.x} ${vb.y} ${vb.w} ${vb.h}`);
  const limitar = () => {
    vb.x = Math.min(Math.max(vb.x, 0), LARGURA - vb.w);
    vb.y = Math.min(Math.max(vb.y, 0), ALTURA - vb.h);
  };

  /** fator > 1 aproxima; < 1 afasta. `centro` em coordenadas da planta (padrão: centro atual). */
  function zoom(fator, centro) {
    const c = centro ?? { x: vb.x + vb.w / 2, y: vb.y + vb.h / 2 };
    const w = Math.min(LARGURA, Math.max(LARGURA / ZOOM_MAX, vb.w / fator));
    vb.w = w;
    vb.h = (w * ALTURA) / LARGURA;
    vb.x = c.x - vb.w / 2;
    vb.y = c.y - vb.h / 2;
    limitar();
    aplicar();
    container.classList.toggle("is-ampliado", vb.w < LARGURA - 0.5);
    return LARGURA / vb.w;
  }

  function centralizar() {
    Object.assign(vb, { x: 0, y: 0, w: LARGURA, h: ALTURA });
    aplicar();
    container.classList.remove("is-ampliado");
  }

  function selecionar(setorId) {
    svg.querySelectorAll(".mapa-setor").forEach((g) => {
      const ativo = Number(g.dataset.setor) === Number(setorId);
      g.classList.toggle("is-selecionado", ativo);
      if (interativo) g.setAttribute("aria-pressed", String(ativo));
    });
  }

  // Arraste para mover o mapa quando ampliado (útil no celular).
  let arraste = null;
  let arrastou = false;
  svg.addEventListener("pointerdown", (e) => {
    if (vb.w >= LARGURA - 0.5) return;
    arraste = { x: e.clientX, y: e.clientY, vx: vb.x, vy: vb.y, escala: vb.w / svg.clientWidth };
    arrastou = false;
  });
  svg.addEventListener("pointermove", (e) => {
    if (!arraste) return;
    const dx = e.clientX - arraste.x;
    const dy = e.clientY - arraste.y;
    if (!arrastou && Math.hypot(dx, dy) < 5) return;
    if (!arrastou) svg.setPointerCapture?.(e.pointerId);
    arrastou = true;
    vb.x = arraste.vx - dx * arraste.escala;
    vb.y = arraste.vy - dy * arraste.escala;
    limitar();
    aplicar();
  });
  const soltar = () => {
    arraste = null;
  };
  svg.addEventListener("pointerup", soltar);
  svg.addEventListener("pointercancel", soltar);

  if (interativo) {
    const tooltip = container.querySelector(".mapa-tooltip");

    const mostrarTooltip = (g) => {
      const s = porId.get(Number(g.dataset.setor));
      if (!s || !tooltip) return;
      tooltip.innerHTML = `<strong>${escapeHTML(s.nome)}</strong><span>Corredor ${escapeHTML(s.corredor)}</span>`;
      tooltip.hidden = false;
      // Mede o próprio tooltip para mantê-lo inteiro dentro do mapa (o contêiner recorta o que sobra):
      // fica acima do setor; se não couber (setores da primeira fileira), vai para baixo dele.
      const folga = 8;
      const caixa = container.getBoundingClientRect();
      const alvo = g.querySelector(".mapa-setor-bloco").getBoundingClientRect();
      const largura = tooltip.offsetWidth;
      const altura = tooltip.offsetHeight;
      const centro = alvo.left + alvo.width / 2 - caixa.left;
      const x = Math.min(Math.max(centro - largura / 2, folga), caixa.width - largura - folga);
      let y = alvo.top - caixa.top - altura - folga;
      if (y < folga) y = alvo.bottom - caixa.top + folga;
      y = Math.min(Math.max(y, folga), caixa.height - altura - folga);
      tooltip.style.left = `${x}px`;
      tooltip.style.top = `${y}px`;
    };
    const esconderTooltip = () => {
      if (tooltip) tooltip.hidden = true;
    };

    const disparar = (g) => {
      const setorId = Number(g.dataset.setor);
      selecionar(setorId);
      container.dispatchEvent(
        new CustomEvent("setor:selecionado", { bubbles: true, detail: { setorId, setor: porId.get(setorId) } }),
      );
    };

    svg.querySelectorAll(".mapa-setor[role='button']").forEach((g) => {
      g.addEventListener("click", () => {
        if (arrastou) return; // foi um arraste, não um toque
        disparar(g);
      });
      g.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          disparar(g);
        }
      });
      g.addEventListener("pointerenter", () => mostrarTooltip(g));
      g.addEventListener("pointerleave", esconderTooltip);
      g.addEventListener("focus", () => mostrarTooltip(g));
      g.addEventListener("blur", esconderTooltip);
    });
  }

  return { svg, zoom, centralizar, selecionar };
}
