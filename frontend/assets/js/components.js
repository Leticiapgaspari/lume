/** Componentes e utilitários de interface usados por todas as páginas. */

/** Escapa texto para uso seguro dentro de HTML. */
export function escapeHTML(valor) {
  return String(valor ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Texto com as palavras indicadas envolvidas em <mark> (comparação sem acento e sem maiúsculas).
 * Usado para mostrar ao cliente quais palavras mais pesaram na decisão da IA.
 */
export function destacarPalavras(texto, palavras = []) {
  const chave = (p) => p.toLocaleLowerCase("pt-BR").normalize("NFD").replace(/[̀-ͯ]/g, "");
  const alvos = new Set(palavras.map(chave));
  return String(texto ?? "")
    .split(/([\p{L}\p{N}]+)/u) // partes ímpares = palavras; pares = espaços e pontuação
    .map((parte, i) => {
      const seguro = escapeHTML(parte);
      return i % 2 && alvos.has(chave(parte)) ? `<mark class="lume-destaque-ia">${seguro}</mark>` : seguro;
    })
    .join("");
}

/** “torneira” em vez de “tornera” (lista de correções do corretor ortográfico da IA). */
export function textoCorrecoes(correcoes = []) {
  return correcoes.map(({ de, para }) => `“${escapeHTML(para)}” em vez de “${escapeHTML(de)}”`).join(", ");
}

/** "12 m²", "2,5 m²" */
export const formatarArea = (m2) => `${Number(m2).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} m²`;

/** Chips de entidades: "Cômodo: Banheiro", "Superfície: Parede", "Área: 12 m²". */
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

/** plural(2, "item", "itens") → "2 itens" */
export const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

export const reduzirMovimento = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

const formatadorBRL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

/** 129.9 → "R$ 129,90" */
export function formatarPreco(valor) {
  const numero = Number(valor);
  return Number.isFinite(numero) ? formatadorBRL.format(numero) : "Preço indisponível";
}

/**
 * Atualiza <title> ("Kit: Pintar quarto · LUME") e, se informada, a meta description da página.
 * @param {{ titulo: string, descricao?: string }} metadados
 */
export function definirMetadados({ titulo, descricao }) {
  document.title = `${titulo} · LUME`;
  if (descricao) document.querySelector('meta[name="description"]')?.setAttribute("content", descricao);
}

/**
 * Nome do problema para usar no meio de uma frase, depois de "para":
 * "Seu kit para pintar o quarto", "Você precisa de ajuda para consertar a torneira vazando".
 * Usa `problema.frase` quando existe; senão, o título com a inicial minúscula
 * (preservando siglas como "LED"). O `titulo` continua sendo usado em rótulos (cards, breadcrumb, <title>).
 * @param {{ titulo?: string, frase?: string }} problema
 */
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

/** Badge do papel do item no kit: principal | ferramenta | complementar | seguranca */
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

/**
 * Miniatura do produto com ícone do Bootstrap Icons, colorida pelo papel do item no kit.
 * @param {object} produto              objeto Produto (usa produto.icone)
 * @param {string} [tipo]               principal | ferramenta | complementar | seguranca
 * @param {{ grande?: boolean }} [opcoes]  grande: versão de ~120px para cards e página de produto
 */
export function iconeProdutoHTML(produto, tipo, { grande = false } = {}) {
  const icone = /^bi-[a-z0-9-]+$/.test(produto?.icone ?? "") ? produto.icone : ICONE_PADRAO;
  const classeTipo = TIPOS[tipo] ? ` produto-icone--${tipo}` : "";
  const imagem = urlImagem(produto?.imagem);
  // Com imagem, ela cobre o ícone no mesmo quadro (o tamanho não muda); se não carregar, é removida e o ícone volta.
  const foto = imagem ? `<img class="produto-icone-img" src="${escapeHTML(imagem)}" alt="" loading="lazy" decoding="async">` : "";
  return `<span class="produto-icone${classeTipo}${grande ? " produto-icone--grande" : ""}${foto ? " tem-imagem" : ""}"><i class="bi ${icone}" aria-hidden="true"></i>${foto}</span>`;
}

/** `produto.imagem` é opcional (hoje null nos mocks). Aceita caminho ou URL http(s); recusa esquemas perigosos. */
function urlImagem(valor) {
  if (typeof valor !== "string") return null;
  const url = valor.trim();
  if (!url || /^(javascript|vbscript):/i.test(url) || (/^data:/i.test(url) && !/^data:image\//i.test(url))) return null;
  return url;
}

// Imagem de produto que não carregou: sai de cena e o ícone, que está por baixo, aparece.
// (eventos "error" de <img> não sobem pelo DOM, por isso a escuta é na fase de captura)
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

/** "Corredor 04 · Prat. A" (forma compacta da localização). */
export function localCompacto(local) {
  if (!local) return "";
  const partes = [`Corredor ${local.corredor}`];
  if (local.prateleira) partes.push(`Prat. ${local.prateleira}`);
  return partes.join(" · ");
}

/**
 * Card de produto (<article>, sem link envolvendo tudo: as ações do rodapé são links próprios).
 * @param {object} produto  objeto Produto do contrato
 * @param {{ tipo?: string, motivo?: string }} [item]  dados do item do kit, quando houver
 * @param {{ alternativa?: object }} [opcoes]  produto alternativo, para quando este estiver em falta
 */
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

/** Página atual → item destacado no menu (páginas de contexto herdam "Kits prontos" ou "Minha lista"). */
const ATIVO_POR_PAGINA = {
  "": "inicio",
  "index.html": "inicio",
  "solucoes.html": "kits",
  "buscar.html": "kits",
  "resultados.html": "kits",
  "produto.html": "kits",
  "localizacao.html": "kits",
  "kit.html": "kits", // kit.js destaca "Minha lista" quando o kit já está na lista
  "lista.html": "lista",
  "mapa.html": "mapa",
  "ajuda.html": "vendedor",
};

/*
 * "Minha lista" no localStorage:
 *   lume:lista     → ids dos kits, na ordem em que foram adicionados
 *   lume:kit:<id>  → checklist do kit { marcados, trocas, total }
 */
const CHAVE_LISTA = "lume:lista";

export const chaveKit = (id) => `lume:kit:${id}`;

/** Checklist salvo do kit. `marcados` = ids dos produtos originais pegos; `trocas` = id original → id da alternativa. */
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

/** `marcados` pode ser array ou Set. */
export function gravarChecklist(id, { marcados, trocas, total }) {
  try {
    localStorage.setItem(chaveKit(id), JSON.stringify({ marcados: [...marcados], trocas, total }));
  } catch {
    /* sem localStorage: vale só nesta visita */
  }
}

/**
 * Como o produto entra no kit: item direto ou alternativa de um item em falta.
 * `chave` é o id do produto original do item (é o que o checklist guarda).
 */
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
    /* sem localStorage: vale só nesta visita */
  }
}

/** Ids dos kits na "Minha lista" (ordem de adição). */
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

/** Adiciona o kit ao fim da "Minha lista" (sem repetir). Devolve true se ele ainda não estava lá. */
export function adicionarKitALista(id) {
  const ids = getListaKits();
  const novo = !ids.includes(Number(id));
  if (novo) gravarLista([...ids, Number(id)]);
  avisarKitAtualizado();
  return novo;
}

/**
 * Tira o kit da "Minha lista" e apaga o checklist dele.
 * Devolve uma função que desfaz a remoção (mesma posição na lista e o checklist como estava).
 */
export function removerKitDaLista(id) {
  const chave = chaveKit(id);
  const ids = getListaKits();
  const posicao = ids.indexOf(Number(id));
  let checklist = null;
  try {
    checklist = localStorage.getItem(chave);
    localStorage.removeItem(chave);
  } catch {
    /* sem localStorage: não há checklist salvo */
  }
  gravarLista(ids.filter((k) => k !== Number(id)));
  avisarKitAtualizado();

  return function desfazer() {
    try {
      if (checklist != null) localStorage.setItem(chave, checklist);
    } catch {
      /* idem */
    }
    const atual = getListaKits().filter((k) => k !== Number(id));
    if (posicao >= 0) atual.splice(Math.min(posicao, atual.length), 0, Number(id));
    gravarLista(atual);
    avisarKitAtualizado();
  };
}

/** Avisa o cabeçalho que a lista ou um checklist mudou (atualiza o badge de "Minha lista"). */
export function avisarKitAtualizado() {
  document.dispatchEvent(new CustomEvent("lume:kit-atualizado"));
}

/** { kits, faltam } da lista inteira. `faltam` soma os itens não marcados (null se nenhum kit tem o total salvo). */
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
      /* checklist ilegível: o kit não entra na conta */
    }
  }
  return { kits: ids.length, faltam };
}

/** Badge de "Minha lista": "<n> faltando" ou check verde "completa" (sem badge com a lista vazia). */
function badgeLista(lista) {
  if (!lista.kits || lista.faltam == null) return "";
  return lista.faltam === 0
    ? `<span class="lume-nav-badge is-completo"><i class="bi bi-check-lg" aria-hidden="true"></i><span class="lume-nav-badge-texto">completa</span></span>`
    : `<span class="lume-nav-badge">${lista.faltam}<span class="lume-nav-badge-texto"> faltando</span></span>`;
}

/**
 * Botão do menu no celular (<992px). "Minha lista" fica dentro do menu; o botão só leva o badge
 * de itens faltando (ou ✓ com a lista completa) para o aviso não sumir do header.
 */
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

/** Volta pelo histórico quando veio do próprio site; senão segue o href (index.html). */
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

/** Normaliza a opção `voltar` das páginas: true → "Voltar" pelo histórico; objeto → { rotulo, href }. */
function normalizarVoltar(voltar) {
  if (!voltar) return null;
  if (voltar === true) return { rotulo: "Voltar", href: null };
  return { rotulo: voltar.rotulo ?? "Voltar", href: voltar.href ?? null };
}

/**
 * HTML do "voltar" — a mesma função para o chevron do header (celular) e o link de texto do conteúdo.
 * @param {{ rotulo?: string, href?: string|null }} destino  href null = history.back() (com fallback para index.html)
 * @param {{ variante?: "icone"|"link" }} [opcoes]
 */
export function renderVoltar(destino, { variante = "link" } = {}) {
  const v = normalizarVoltar(destino ?? true);
  ligarVoltarHistorico();
  const alvo = v.href ? `href="${escapeHTML(v.href)}"` : 'href="index.html" data-voltar-historico';
  return variante === "icone"
    ? `<a ${alvo} class="lume-header-voltar" aria-label="${escapeHTML(v.rotulo)}"><i class="bi bi-chevron-left" aria-hidden="true"></i></a>`
    : `<a ${alvo} class="lume-contexto-voltar"><i class="bi bi-chevron-left" aria-hidden="true"></i>${escapeHTML(v.rotulo)}</a>`;
}

/**
 * Linha de contexto no topo do conteúdo: "‹ Voltar ao …" à esquerda (tablet/desktop) e a trilha à direita.
 * @param {Array<{ rotulo: string, href?: string }>} trilha  o último item é a página atual
 * @param {{ voltar?: boolean|{rotulo:string, href?:string|null}, id?: string }} [opcoes]
 */
export function renderBreadcrumb(trilha = [], { voltar = null, id = "contexto" } = {}) {
  const alvo = document.getElementById(id);
  if (!alvo) return;
  const v = normalizarVoltar(voltar);
  // Celular (<576px): só "‹ <item anterior>" (o último item com link antes da página atual).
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

/**
 * Injeta o cabeçalho global em #header (idêntico em todas as páginas no desktop).
 * Desktop: logo · links · "Descrever problema".  Celular: [‹] · logo · "Buscar" + menu (offcanvas).
 * @param {{ voltar?: boolean|{rotulo:string, href?:string|null}, ativo?: string }} [opcoes]
 *   voltar: destino do chevron do celular (ex.: { rotulo: "Voltar ao kit", href: "kit.html?id=2" }).
 *   ativo: força o item destacado (inicio, kits, mapa, lista, vendedor).
 */
export function renderHeader({ voltar: voltarOpcao = false, ativo } = {}) {
  const alvo = document.getElementById("header");
  if (!alvo) return;

  const voltar = normalizarVoltar(voltarOpcao);
  const ultimoSegmento = location.pathname.split("/").pop();
  // Com cleanUrls (Vercel) o caminho chega sem extensão: /kit → "kit.html".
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

  // "Minha lista" acompanha a lista e os checklists (nesta aba e em outras).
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

/**
 * Indicador das etapas do atendimento.
 * @param {number} etapaAtiva  1, 2 ou 3
 * @param {string} [idAlvo]    id do elemento onde desenhar (padrão: "jornada")
 */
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

/** Injeta em #footer o rodapé completo (o mesmo em todas as páginas). */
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
