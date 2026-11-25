/**Componentes de interface usados por todas as páginas*/
import { EVENTO_SEM_CONEXAO } from "./data.js";

export function escapeHTML(valor) {
  return String(valor ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Destaca com <mark> as palavras que mais pesaram na decisão da IA. */
export function destacarPalavras(texto, palavras = []) {
  const chave = (p) => p.toLocaleLowerCase("pt-BR").normalize("NFD").replace(/[̀-ͯ]/g, "");
  const alvos = new Set(palavras.map(chave));
  return String(texto ?? "")
    .split(/([\p{L}\p{N}]+)/u)
    .map((parte, i) => {
      const seguro = escapeHTML(parte);
      return i % 2 && alvos.has(chave(parte)) ? `<mark class="lume-destaque-ia">${seguro}</mark>` : seguro;
    })
    .join("");
}

export function textoCorrecoes(correcoes = []) {
  return correcoes.map(({ de, para }) => `“${escapeHTML(para)}” em vez de “${escapeHTML(de)}”`).join(", ");
}

export const formatarArea = (m2) => `${Number(m2).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} m²`;

export function entidadesHTML(entidades, { classe = "" } = {}) {
  if (!entidades) return "";
  const chips = [
    entidades.comodo && { icone: "bi-house-door", texto: `Cômodo: ${entidades.comodo}` },
    entidades.superficie && { icone: "bi-bricks", texto: `Superfície: ${entidades.superficie}` },
    entidades.areaM2 && { icone: "bi-rulers", texto: `Área: ${formatarArea(entidades.areaM2)}` },
  ].filter(Boolean);
  if (!chips.length) return "";
  return `<ul class="lume-entidades list-unstyled ${classe}" aria-label="O que mais o LUME identificou">
      ${chips.map((c) => `<li class="lume-entidade"><i class="bi ${c.icone}" aria-hidden="true"></i>${escapeHTML(c.texto)}</li>`).join("")}
    </ul>`;
}

export const INICIO = { rotulo: "Início", href: "index.html" };

export const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

export const reduzirMovimento = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

const formatadorBRL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

export function formatarPreco(valor) {
  const numero = Number(valor);
  return Number.isFinite(numero) ? formatadorBRL.format(numero) : "Preço indisponível";
}

export function definirMetadados({ titulo, descricao }) {
  if (document.body?.classList.contains(CLASSE_SEM_CONEXAO)) return;
  document.title = `${titulo} · LUME`;
  if (descricao) document.querySelector('meta[name="description"]')?.setAttribute("content", descricao);
}

/**Nome do problema no meio de uma frase ("Seu kit para pintar o quarto"), mantendo siglas como "LED"*/
export function problemaEmFrase(problema) {
  const frase = problema?.frase?.trim();
  if (frase) return frase;
  const titulo = problema?.titulo?.trim() ?? "";
  const ehSigla = /^\p{Lu}{2}/u.test(titulo);
  return ehSigla ? titulo : titulo.charAt(0).toLocaleLowerCase("pt-BR") + titulo.slice(1);
}

const TIPOS = {
  principal: { rotulo: "Principal", icone: "bi-star-fill", classe: "badge-tipo-principal" },
  ferramenta: { rotulo: "Ferramenta", icone: "bi-tools", classe: "badge-tipo-ferramenta" },
  complementar: { rotulo: "Complementar", icone: "bi-plus-circle", classe: "badge-tipo-complementar" },
  seguranca: { rotulo: "Segurança", icone: "bi-shield-check", classe: "badge-tipo-seguranca" },
};

export function badgeTipo(tipo) {
  const t = TIPOS[tipo];
  if (!t) return "";
  return `<span class="badge badge-lume ${t.classe}"><i class="bi ${t.icone}" aria-hidden="true"></i> ${t.rotulo}</span>`;
}

export function badgeDisponibilidade(disponivel) {
  return disponivel
    ? `<span class="badge badge-lume badge-disponivel"><i class="bi bi-check-circle-fill" aria-hidden="true"></i> Disponível</span>`
    : `<span class="badge badge-lume badge-indisponivel"><i class="bi bi-x-circle-fill" aria-hidden="true"></i> Em falta</span>`;
}

const ICONE_PADRAO = "bi-box-seam";

export function iconeProdutoHTML(produto, tipo, { grande = false } = {}) {
  const icone = /^bi-[a-z0-9-]+$/.test(produto?.icone ?? "") ? produto.icone : ICONE_PADRAO;
  const classeTipo = TIPOS[tipo] ? ` produto-icone--${tipo}` : "";
  const imagem = urlImagem(produto?.imagem);
  // A imagem fica por cima do ícone; se não carregar, é removida e o ícone aparece.
  const foto = imagem ? `<img class="produto-icone-img" src="${escapeHTML(imagem)}" alt="" loading="lazy" decoding="async">` : "";
  return `<span class="produto-icone${classeTipo}${grande ? " produto-icone--grande" : ""}${foto ? " tem-imagem" : ""}"><i class="bi ${icone}" aria-hidden="true"></i>${foto}</span>`;
}

// Recusa javascript:, vbscript: e data: que não seja imagem.
function urlImagem(valor) {
  if (typeof valor !== "string") return null;
  const url = valor.trim();
  if (!url || /^(javascript|vbscript):/i.test(url) || (/^data:/i.test(url) && !/^data:image\//i.test(url))) return null;
  return url;
}

// O evento "error" de <img> não sobe pelo DOM, por isso a escuta é na fase de captura
document.addEventListener(
  "error",
  (e) => {
    const img = e.target;
    if (!(img instanceof HTMLImageElement) || !img.classList.contains("produto-icone-img")) return;
    img.closest(".produto-icone")?.classList.remove("tem-imagem");
    img.remove();
  },
  true,
);

/**"Corredor 04 · Prat. A"*/
export function localCompacto(local) {
  if (!local) return "";
  const partes = [`Corredor ${local.corredor}`];
  if (local.prateleira) partes.push(`Prat. ${local.prateleira}`);
  return partes.join(" · ");
}

export function productCardHTML(produto, item = {}, { alternativa = null } = {}) {
  if (!produto) return "";
  const tipo = item.tipo ?? produto.tipo;
  const motivo = item.motivo ?? produto.motivo;
  const local = produto.localizacao;
  const id = encodeURIComponent(produto.id);

  return `
    <article class="card card-lume card-produto h-100 ${produto.disponivel ? "" : "is-indisponivel"}">
      <div class="card-produto-img">${iconeProdutoHTML(produto, tipo, { grande: true })}</div>
      <div class="card-body card-produto-corpo">
        <div class="card-produto-badges">${badgeTipo(tipo)}${produto.disponivel ? "" : badgeDisponibilidade(false)}</div>
        <h3 class="card-produto-nome">${escapeHTML(produto.nome)}</h3>
        ${produto.descricaoSimples ? `<p class="card-produto-desc">${escapeHTML(produto.descricaoSimples)}</p>` : ""}
        ${motivo ? `<p class="card-produto-motivo"><i class="bi bi-lightbulb" aria-hidden="true"></i><span><strong>Por que levar:</strong> ${escapeHTML(motivo)}</span></p>` : ""}
        ${
          !produto.disponivel && alternativa
            ? `<p class="card-produto-alt"><i class="bi bi-arrow-repeat" aria-hidden="true"></i><span>Alternativa:
                 <a href="produto.html?id=${encodeURIComponent(alternativa.id)}">${escapeHTML(alternativa.nome)}</a></span></p>`
            : ""
        }
        <div class="card-produto-base">
          <span class="preco">${formatarPreco(produto.preco)}</span>
          ${local ? `<span class="card-produto-local"><i class="bi bi-geo-alt" aria-hidden="true"></i>${escapeHTML(localCompacto(local))}</span>` : ""}
        </div>
      </div>
      <div class="card-produto-acoes">
        <a href="produto.html?id=${id}" class="btn btn-lume-outline">Ver detalhes<span class="visually-hidden">: ${escapeHTML(produto.nome)}</span></a>
        <a href="localizacao.html?id=${id}" class="btn btn-lume"><i class="bi bi-geo-alt" aria-hidden="true"></i> Onde está<span class="visually-hidden">: ${escapeHTML(produto.nome)}</span></a>
      </div>
    </article>`;
}

export function cardProblemaHTML(problema) {
  return `
    <div class="col">
      <a href="resultados.html?q=${encodeURIComponent(problema.titulo)}" class="home-problema">
        <span class="home-icone"><i class="bi ${escapeHTML(problema.icone)}" aria-hidden="true"></i></span>
        <span class="home-problema-titulo">${escapeHTML(problema.titulo)}</span>
        <span class="home-problema-desc">${escapeHTML(problema.descricao)}</span>
        <span class="home-problema-link">Resolver agora <i class="bi bi-arrow-right" aria-hidden="true"></i></span>
      </a>
    </div>`;
}

const NAV = [
  { id: "inicio", rotulo: "Início", icone: "bi-house", href: "index.html" },
  { id: "kits", rotulo: "Kits prontos", icone: "bi-box-seam", href: "solucoes.html", dica: "Listas prontas por tarefa" },
  { id: "mapa", rotulo: "Mapa da loja", icone: "bi-map", href: "mapa.html", dica: "Veja onde fica cada setor" },
  { id: "lista", rotulo: "Minha lista", icone: "bi-list-check", href: "lista.html", dica: "Os kits que você vai comprar" },
  { id: "vendedor", rotulo: "Chamar vendedor", icone: "bi-person-raised-hand", href: "ajuda.html", dica: "Um vendedor vem até você" },
];

// Item do menu destacado em cada página.
const ATIVO_POR_PAGINA = {
  "": "inicio",
  "index.html": "inicio",
  "solucoes.html": "kits",
  "buscar.html": "kits",
  "resultados.html": "kits",
  "produto.html": "kits",
  "localizacao.html": "kits",
  "kit.html": "kits",
  "lista.html": "lista",
  "mapa.html": "mapa",
  "ajuda.html": "vendedor",
};

// "Minha lista" no localStorage: "lume:lista" guarda os ids dos kits e
// "lume:kit:<id>" guarda o checklist de cada kit ({ marcados, trocas, total })
const CHAVE_LISTA = "lume:lista";

export const chaveKit = (id) => `lume:kit:${id}`;

// trocas: id do produto original -> id da alternativa escolhida.
export function lerChecklist(id) {
  try {
    const salvo = JSON.parse(localStorage.getItem(chaveKit(id)) ?? "{}");
    return {
      marcados: Array.isArray(salvo.marcados) ? salvo.marcados.map(Number) : [],
      trocas: salvo.trocas && typeof salvo.trocas === "object" ? salvo.trocas : {},
    };
  } catch {
    return { marcados: [], trocas: {} };
  }
}

export function gravarChecklist(id, { marcados, trocas, total }) {
  try {
    localStorage.setItem(chaveKit(id), JSON.stringify({ marcados: [...marcados], trocas, total }));
  } catch {
    // sem localStorage: vale só nesta visita
  }
}

// chave é o id do produto original do item, que é o que o checklist guarda
export function itemNoKit(problema, produto) {
  if (!problema?.itens?.length) return null;
  const direto = problema.itens.find((i) => i.produto.id === produto.id);
  if (direto) return { tipo: direto.tipo, motivo: direto.motivo, chave: direto.produto.id, alternativaDe: null };
  const original = problema.itens.find((i) => i.produto.alternativaId === produto.id);
  if (original) return { tipo: original.tipo, motivo: original.motivo, chave: original.produto.id, alternativaDe: original.produto };
  return null;
}

function gravarLista(ids) {
  try {
    localStorage.setItem(CHAVE_LISTA, JSON.stringify(ids));
  } catch {
    // sem localStorage: vale só nesta visita
  }
}

export function getListaKits() {
  try {
    const ids = JSON.parse(localStorage.getItem(CHAVE_LISTA) ?? "[]");
    return Array.isArray(ids) ? [...new Set(ids.map(Number).filter((n) => Number.isInteger(n) && n > 0))] : [];
  } catch {
    return [];
  }
}

export function kitNaLista(id) {
  return getListaKits().includes(Number(id));
}

/** Devolve true se o kit ainda não estava na lista. */
export function adicionarKitALista(id) {
  const ids = getListaKits();
  const novo = !ids.includes(Number(id));
  if (novo) gravarLista([...ids, Number(id)]);
  avisarKitAtualizado();
  return novo;
}

/** Remove o kit e o checklist dele. Devolve uma função que desfaz a remoção*/
export function removerKitDaLista(id) {
  const chave = chaveKit(id);
  const ids = getListaKits();
  const posicao = ids.indexOf(Number(id));
  let checklist = null;
  try {
    checklist = localStorage.getItem(chave);
    localStorage.removeItem(chave);
  } catch {
    // sem localStorage
  }
  gravarLista(ids.filter((k) => k !== Number(id)));
  avisarKitAtualizado();

  return function desfazer() {
    try {
      if (checklist != null) localStorage.setItem(chave, checklist);
    } catch {
      // sem localStorage
    }
    const atual = getListaKits().filter((k) => k !== Number(id));
    if (posicao >= 0) atual.splice(Math.min(posicao, atual.length), 0, Number(id));
    gravarLista(atual);
    avisarKitAtualizado();
  };
}

export function avisarKitAtualizado() {
  document.dispatchEvent(new CustomEvent("lume:kit-atualizado"));
}

// faltam é null quando nenhum kit da lista tem o total salvo.
function resumoLista() {
  const ids = getListaKits();
  let faltam = null;
  for (const id of ids) {
    try {
      const salvo = JSON.parse(localStorage.getItem(chaveKit(id)) ?? "{}");
      const total = Number(salvo.total);
      if (!Number.isFinite(total) || total <= 0) continue;
      const marcados = Array.isArray(salvo.marcados) ? salvo.marcados.length : 0;
      faltam = (faltam ?? 0) + Math.max(total - marcados, 0);
    } catch {
      // checklist ilegível: o kit não entra na conta
    }
  }
  return { kits: ids.length, faltam };
}

function badgeLista(lista) {
  if (!lista.kits || lista.faltam == null) return "";
  return lista.faltam === 0
    ? `<span class="lume-nav-badge is-completo"><i class="bi bi-check-lg" aria-hidden="true"></i><span class="lume-nav-badge-texto">completa</span></span>`
    : `<span class="lume-nav-badge">${lista.faltam}<span class="lume-nav-badge-texto"> faltando</span></span>`;
}

// No celular, "Minha lista" fica dentro do menu, então o botão do menu mostra o badge dela
function conteudoBotaoMenu(lista) {
  const completa = lista.faltam === 0;
  const temBadge = lista.kits && lista.faltam != null;
  const rotulo = !temBadge
    ? "Abrir menu"
    : completa
      ? "Abrir menu. Minha lista: completa"
      : `Abrir menu. Minha lista: ${lista.faltam} ${lista.faltam === 1 ? "item faltando" : "itens faltando"}`;
  const badge = !temBadge
    ? ""
    : completa
      ? `<span class="lume-header-lista-badge is-completo" aria-hidden="true"><i class="bi bi-check-lg"></i></span>`
      : `<span class="lume-header-lista-badge" aria-hidden="true">${lista.faltam > 99 ? "99+" : lista.faltam}</span>`;
  return { rotulo, html: `<i class="bi bi-list" aria-hidden="true"></i>${badge}` };
}

function itensNav(ativo, lista, { grande = false } = {}) {
  const prefixo = grande ? "menu" : "nav";
  return NAV
    .map((item) => {
      const atual = item.id === ativo;
      const idDica = item.dica ? `lume-${prefixo}-dica-${item.id}` : "";
      const badge = item.id === "lista" ? badgeLista(lista) : "";
      const comum = `href="${item.href}" ${atual ? 'aria-current="page"' : ""} data-nav="${item.id}" ${idDica ? `aria-describedby="${idDica}"` : ""}`;

      if (grande) {
        return `
        <li>
          <a ${comum} class="lume-menu-link ${atual ? "is-ativo" : ""}">
            <i class="bi ${item.icone}" aria-hidden="true"></i>
            <span class="lume-menu-texto">
              <span class="lume-menu-nome">${item.rotulo}</span>
              ${item.dica ? `<small class="lume-menu-dica" id="${idDica}">${item.dica}</small>` : ""}
            </span>
            ${badge}
          </a>
        </li>`;
      }
      return `
        <li>
          <a ${comum} class="lume-nav-link ${atual ? "is-ativo" : ""}" ${item.dica ? `title="${item.dica}"` : ""}>
            <i class="bi ${item.icone}" aria-hidden="true"></i><span>${item.rotulo}</span>${badge}
            ${item.dica ? `<span class="visually-hidden" id="${idDica}">${item.dica}</span>` : ""}
          </a>
        </li>`;
    })
    .join("");
}

// Usa o histórico quando a visita veio do próprio site; senão segue o href
function ligarVoltarHistorico() {
  if (document.documentElement.dataset.voltarLigado) return;
  document.documentElement.dataset.voltarLigado = "1";
  document.addEventListener("click", (e) => {
    const link = e.target.closest("[data-voltar-historico]");
    if (!link) return;
    const veioDoSite = document.referrer && new URL(document.referrer).origin === location.origin;
    if (veioDoSite && history.length > 1) {
      e.preventDefault();
      history.back();
    }
  });
}

function normalizarVoltar(voltar) {
  if (!voltar) return null;
  if (voltar === true) return { rotulo: "Voltar", href: null };
  return { rotulo: voltar.rotulo ?? "Voltar", href: voltar.href ?? null };
}

// Com href null, volta pelo histórico.
export function renderVoltar(destino, { variante = "link" } = {}) {
  const v = normalizarVoltar(destino ?? true);
  ligarVoltarHistorico();
  const alvo = v.href ? `href="${escapeHTML(v.href)}"` : 'href="index.html" data-voltar-historico';
  return variante === "icone"
    ? `<a ${alvo} class="lume-header-voltar" aria-label="${escapeHTML(v.rotulo)}"><i class="bi bi-chevron-left" aria-hidden="true"></i></a>`
    : `<a ${alvo} class="lume-contexto-voltar"><i class="bi bi-chevron-left" aria-hidden="true"></i>${escapeHTML(v.rotulo)}</a>`;
}

/** Link de voltar e trilha (breadcrumb) no topo do conteúdo. O último item da trilha é a página atual */
export function renderBreadcrumb(trilha = [], { voltar = null, id = "contexto" } = {}) {
  const alvo = document.getElementById(id);
  if (!alvo) return;
  const v = normalizarVoltar(voltar);
  // No celular aparece só o item anterior
  const anterior = trilha.slice(0, -1).reverse().find((item) => item.href);
  alvo.innerHTML = `
    <div class="lume-contexto">
      ${v ? renderVoltar(v) : ""}
      ${anterior
        ? `<a href="${escapeHTML(anterior.href)}" class="lume-trilha-curta d-sm-none"><i class="bi bi-chevron-left" aria-hidden="true"></i><span class="text-truncate">${escapeHTML(anterior.rotulo)}</span></a>`
        : ""}
      <nav class="lume-trilha d-none d-sm-block" aria-label="Você está em">
        <ol class="breadcrumb">
          ${trilha
            .map((item, i) => {
              const atual = i === trilha.length - 1;
              return atual || !item.href
                ? `<li class="breadcrumb-item ${atual ? "active" : ""}" ${atual ? 'aria-current="page"' : ""}>${escapeHTML(item.rotulo)}</li>`
                : `<li class="breadcrumb-item"><a href="${escapeHTML(item.href)}">${escapeHTML(item.rotulo)}</a></li>`;
            })
            .join("")}
        </ol>
      </nav>
    </div>`;
}

/** Cabeçalho em #header. voltar define o botão de voltar no celular; ativo força o item destacado */
export function renderHeader({ voltar: voltarOpcao = false, ativo } = {}) {
  const alvo = document.getElementById("header");
  if (!alvo) return;

  const voltar = normalizarVoltar(voltarOpcao);
  const ultimoSegmento = location.pathname.split("/").pop();
  // O servidor Java também aceita URLs sem extensão (/kit abre kit.html)
  const pagina = ultimoSegmento && !ultimoSegmento.endsWith(".html") ? `${ultimoSegmento}.html` : ultimoSegmento;
  const itemAtivo = ativo ?? ATIVO_POR_PAGINA[pagina] ?? "";

  const desenhar = () => {
    const lista = resumoLista();
    const botaoMenu = conteudoBotaoMenu(lista);
    alvo.innerHTML = `
      <a class="visually-hidden-focusable pular-conteudo" href="#conteudo">Pular para o conteúdo</a>
      <header class="lume-header">
        <div class="container lume-header-barra ${voltar ? "com-voltar" : "sem-voltar"}">
          ${voltar ? `<div class="lume-header-esquerda">${renderVoltar(voltar, { variante: "icone" })}</div>` : ""}
          <a href="index.html" class="lume-logo lume-header-logo" aria-label="LUME by Leroy Merlin – página inicial">
            <span class="lume-logo-nome">LUME</span>
            <span class="lume-logo-sub">by Leroy Merlin</span>
          </a>
          <nav class="lume-nav" aria-label="Navegação principal">
            <ul class="lume-nav-lista">${itensNav(itemAtivo, lista)}</ul>
          </nav>
          <div class="lume-header-direita">
            <a href="buscar.html" class="btn btn-lume-acento lume-header-comecar" aria-label="Descrever problema">
              <i class="bi bi-search" aria-hidden="true"></i><span class="lume-comecar-longo">Descrever problema</span><span class="lume-comecar-curto">Buscar</span>
            </a>
            <button type="button" class="btn btn-lume-header lume-header-btn lume-header-menu position-relative" data-bs-toggle="offcanvas"
                    data-bs-target="#lume-menu" aria-controls="lume-menu" aria-label="${botaoMenu.rotulo}">${botaoMenu.html}</button>
          </div>
        </div>
      </header>

      <div class="offcanvas offcanvas-end lume-menu" tabindex="-1" id="lume-menu" aria-labelledby="lume-menu-titulo">
        <div class="offcanvas-header">
          <a href="index.html" class="lume-logo" aria-label="LUME by Leroy Merlin – página inicial">
            <span class="lume-logo-nome">LUME</span>
            <span class="lume-logo-sub">by Leroy Merlin</span>
          </a>
          <h2 class="visually-hidden" id="lume-menu-titulo">Menu</h2>
          <button type="button" class="btn lume-menu-fechar" data-bs-dismiss="offcanvas" aria-label="Fechar menu">
            <i class="bi bi-x-lg" aria-hidden="true"></i>
          </button>
        </div>
        <div class="offcanvas-body">
          <nav aria-label="Menu principal">
            <ul class="lume-menu-lista list-unstyled">${itensNav(itemAtivo, lista, { grande: true })}</ul>
          </nav>
          <a href="buscar.html" class="btn btn-lume-acento btn-lg w-100 mt-3"><i class="bi bi-search" aria-hidden="true"></i> Descrever problema</a>
        </div>
      </div>`;
  };

  desenhar();

  // Atualiza o badge quando a lista muda nesta aba ou em outra
  const atualizarLista = () => {
    const lista = resumoLista();
    const listas = alvo.querySelectorAll(".lume-nav-lista, .lume-menu-lista");
    listas.forEach((ul) => {
      const grande = ul.classList.contains("lume-menu-lista");
      ul.innerHTML = itensNav(itemAtivo, lista, { grande });
    });
    const botao = alvo.querySelector(".lume-header-menu");
    if (botao) {
      const { rotulo, html } = conteudoBotaoMenu(lista);
      botao.innerHTML = html;
      botao.setAttribute("aria-label", rotulo);
    }
  };
  document.addEventListener("lume:kit-atualizado", atualizarLista);
  window.addEventListener("storage", (e) => {
    if (e.key === CHAVE_LISTA || e.key?.startsWith(chaveKit(""))) atualizarLista();
  });
  const main = document.querySelector("main");
  if (main && !main.id) main.id = "conteudo";
}

const ETAPAS_JORNADA = ["Descreva", "Receba o kit", "Encontre na loja"];

/** Indicador das etapas do atendimento (1, 2 ou 3). */
export function renderJornada(etapaAtiva, idAlvo = "jornada") {
  const alvo = document.getElementById(idAlvo);
  if (!alvo) return;
  alvo.innerHTML = `
    <nav aria-label="Etapas do atendimento">
      <ol class="lume-jornada">
        ${ETAPAS_JORNADA.map((nome, i) => {
          const n = i + 1;
          const estado = n < etapaAtiva ? "is-feita" : n === etapaAtiva ? "is-ativa" : "";
          return `<li class="lume-jornada-etapa ${estado}" ${n === etapaAtiva ? 'aria-current="step"' : ""}>
            <span class="lume-jornada-num" aria-hidden="true">${n < etapaAtiva ? '<i class="bi bi-check-lg"></i>' : n}</span>
            <span class="lume-jornada-nome"><span class="visually-hidden">Etapa ${n}: </span>${nome}</span>
          </li>`;
        }).join("")}
      </ol>
    </nav>`;
}

export function renderFooter() {
  const alvo = document.getElementById("footer");
  if (!alvo) return;

  const time = [
    "Cristian Rezende de Almeida",
    "Felipe Vieira Espindola",
    "Letícia Santana Peixoto Gaspari",
    "Lucas Leite Tegner",
    "Marina Araujo T. Muniz Trindade",
  ];

  alvo.innerHTML = `
    <footer class="home-footer">
      <div class="container">
        <div class="row g-4 g-lg-5">
          <div class="col-lg-5">
            <a href="index.html" class="lume-logo" aria-label="LUME by Leroy Merlin – página inicial">
              <span class="lume-logo-nome">LUME</span>
              <span class="lume-logo-sub">by Leroy Merlin</span>
            </a>
            <p class="lume-footer-slogan mt-3 mb-1">Encontre. Entenda. Resolva.</p>
            <p class="home-footer-texto mb-0">Tecnologia que guia. Soluções que transformam.</p>
          </div>
          <div class="col-sm-6 col-lg-3">
            <h2 class="home-footer-titulo">Links rápidos</h2>
            <ul class="list-unstyled home-footer-links mb-0">
              <li><a href="index.html">Início</a></li>
              <li><a href="solucoes.html">Kits prontos</a></li>
              <li><a href="lista.html">Minha lista</a></li>
              <li><a href="buscar.html">Descrever problema</a></li>
              <li><a href="mapa.html">Mapa da loja</a></li>
              <li><a href="ajuda.html">Chamar vendedor</a></li>
            </ul>
          </div>
          <div class="col-12 col-sm-6 col-lg-4">
            <h2 class="home-footer-titulo">Time LUME</h2>
            <ul class="list-unstyled home-footer-time mb-0">
              ${time.map((nome) => `<li>${nome}</li>`).join("")}
            </ul>
          </div>
        </div>
        <div class="home-footer-base">
          <span>Projeto acadêmico – Challenge FIAP 2026 · Leroy Merlin</span>
        </div>
      </div>
    </footer>`;
}

// Sem conexão com a API

const CLASSE_SEM_CONEXAO = "lume-sem-conexao";

// Quando data.js avisa que a API não respondeu, o conteúdo do <main> é trocado por este aviso.
// Cabeçalho e rodapé continuam visíveis.
function mostrarSemConexao() {
  const main = document.querySelector("main");
  if (!main || document.body.classList.contains(CLASSE_SEM_CONEXAO)) return;

  const secao = document.createElement("div");
  secao.className = "container sem-conexao";
  secao.setAttribute("role", "alert");
  secao.innerHTML = `
    <section class="kit-vazio">
      <span class="kit-vazio-icone" aria-hidden="true"><i class="bi bi-wifi-off"></i></span>
      <h1 class="kit-vazio-titulo" tabindex="-1">Não foi possível conectar ao servidor do LUME</h1>
      <p class="kit-vazio-texto">Verifique se o back-end está rodando e tente de novo.</p>
      <div class="kit-vazio-acoes">
        <button type="button" class="btn btn-lume-acento btn-lg" data-tentar-de-novo>
          <i class="bi bi-arrow-clockwise" aria-hidden="true"></i> Tentar de novo
        </button>
      </div>
    </section>`;
  secao.querySelector("[data-tentar-de-novo]").addEventListener("click", () => location.reload());

  document.title = "Sem conexão · LUME";
  document.body.classList.add(CLASSE_SEM_CONEXAO);
  main.querySelectorAll("[aria-busy]").forEach((el) => el.setAttribute("aria-busy", "false"));
  main.prepend(secao);
  secao.querySelector("h1").focus({ preventScroll: true });
}

globalThis.addEventListener?.(EVENTO_SEM_CONEXAO, mostrarSemConexao);
