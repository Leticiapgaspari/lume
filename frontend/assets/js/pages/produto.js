// Página: produto.html — detalhes do produto, onde encontrar na loja e, vindo de um kit (?kit=), o item no checklist.
import { getProdutoById, getProdutos, getProblemaById, getProblemas, getSetores } from "../data.js";
import {
  renderHeader,
  renderBreadcrumb,
  renderFooter,
  renderJornada,
  escapeHTML,
  formatarPreco,
  iconeProdutoHTML,
  badgeTipo,
  badgeDisponibilidade,
  localCompacto,
  adicionarKitALista,
  problemaEmFrase,
  definirMetadados,
  chaveKit,
  lerChecklist,
  gravarChecklist,
  itemNoKit,
  INICIO,
} from "../components.js";
import { renderStoreMap } from "../map.js";

const params = new URLSearchParams(location.search);
const kitParam = params.get("kit");
const kitId = kitParam && /^\d+$/.test(kitParam) ? Number(kitParam) : null;

const VOLTAR = kitId ? { rotulo: "Voltar ao kit", href: `kit.html?id=${kitId}` } : { rotulo: "Voltar" };

renderHeader({ voltar: VOLTAR });
renderBreadcrumb([INICIO, { rotulo: "Produto" }], { voltar: VOLTAR });
renderJornada(2);
renderFooter();

const MAX_COMPLEMENTOS = 4;
const conteudo = document.getElementById("prod-conteudo");
const barra = document.getElementById("prod-barra");

/** Link para outro produto, mantendo o ?kit= quando o produto faz parte desse kit. */
const urlProduto = (id, manterKit = false) =>
  `produto.html?id=${encodeURIComponent(id)}${manterKit && kitId ? `&kit=${kitId}` : ""}`;

/** ajuda.html com o produto, o setor dele e, vindo de um kit, o problema. */
const urlChamarVendedor = (produto, problema) => {
  const p = new URLSearchParams({ produto: produto.id });
  if (produto.localizacao?.setorId) p.set("setor", produto.localizacao.setorId);
  if (problema) p.set("problema", problema.id);
  return `ajuda.html?${p}`;
};

const capitalizar = (t) => t.charAt(0).toLocaleUpperCase("pt-BR") + t.slice(1);

/** "Tinta acrílica fosca, 3,6L, rendimento 40m²/demão." → itens da ficha (vírgula seguida de espaço ou ponto e vírgula). */
function itensFicha(texto) {
  return String(texto ?? "")
    .split(/\s*;\s*|,\s+/)
    .map((t) => t.trim().replace(/\.$/, ""))
    .filter(Boolean)
    .map(capitalizar);
}

/** Até 4 produtos dos mesmos kits (o kit atual primeiro); completa com a mesma categoria. Disponíveis primeiro. */
function complementos(produto, kits, todosProdutos) {
  const vistos = new Set([produto.id]);
  const lista = [];
  for (const kit of kits) {
    for (const item of kit.itens) {
      if (vistos.has(item.produto.id)) continue;
      vistos.add(item.produto.id);
      lista.push({ produto: item.produto, tipo: item.tipo, manterKit: kit.id === kitId });
    }
  }
  for (const p of todosProdutos) {
    if (lista.length >= MAX_COMPLEMENTOS * 2) break;
    if (vistos.has(p.id) || p.categoria !== produto.categoria) continue;
    vistos.add(p.id);
    lista.push({ produto: p, tipo: null, manterKit: false });
  }
  return lista
    .map((c, ordem) => ({ ...c, ordem }))
    .sort((a, b) => Number(b.produto.disponivel) - Number(a.produto.disponivel) || a.ordem - b.ordem)
    .slice(0, MAX_COMPLEMENTOS);
}

function visualHTML(produto, tipo) {
  return `
    <div class="prod-visual prod-visual--${escapeHTML(tipo ?? "padrao")} ${produto.disponivel ? "" : "is-indisponivel"}">
      <span class="prod-visual-badge">${badgeDisponibilidade(produto.disponivel)}</span>
      ${iconeProdutoHTML(produto, tipo, { grande: true })}
    </div>`;
}

function alertaFaltaHTML(alternativa, ajudaHref) {
  return `
    <div class="prod-alerta">
      <i class="bi bi-exclamation-triangle-fill" aria-hidden="true"></i>
      <div>
        <strong>Em falta nesta loja</strong>
        <span>${
          alternativa
            ? "Este produto acabou no estoque. Separamos uma alternativa que resolve a mesma tarefa."
            : `Este produto acabou no estoque. <a href="${ajudaHref}">Chame um vendedor</a> para saber quando chega.`
        }</span>
      </div>
    </div>`;
}

function alternativaHTML(alternativa, tipo, setores) {
  const l = alternativa.localizacao;
  const setor = setores.find((s) => s.id === l?.setorId)?.nome ?? l?.setor;
  const local = l ? [setor, localCompacto(l)].filter(Boolean).join(" · ") : "";
  return `
    <section class="prod-alt" aria-labelledby="prod-alt-titulo">
      <h2 class="prod-alt-rotulo" id="prod-alt-titulo"><i class="bi bi-lightbulb" aria-hidden="true"></i> Alternativa disponível</h2>
      <div class="prod-alt-linha">
        ${iconeProdutoHTML(alternativa, tipo)}
        <div class="prod-alt-texto">
          <strong>${escapeHTML(alternativa.nome)}</strong>
          ${local ? `<span><i class="bi bi-geo-alt" aria-hidden="true"></i> ${escapeHTML(local)}</span>` : ""}
        </div>
        <span class="prod-alt-preco">${formatarPreco(alternativa.preco)}</span>
      </div>
      <a href="${urlProduto(alternativa.id, true)}" class="btn btn-lume prod-alt-btn">
        Ver alternativa<span class="visually-hidden">: ${escapeHTML(alternativa.nome)}</span> <i class="bi bi-arrow-right" aria-hidden="true"></i>
      </a>
    </section>`;
}

function pegarHTML(problema, noKit, marcado) {
  const nota = noKit.alternativaDe
    ? `No lugar de ${escapeHTML(noKit.alternativaDe.nome)} (em falta) no kit para ${escapeHTML(problemaEmFrase(problema))}.`
    : `Marca também na lista do kit para ${escapeHTML(problemaEmFrase(problema))}.`;
  return `
    <div class="prod-pegar ${marcado ? "is-marcado" : ""}">
      <input type="checkbox" class="kit-check" id="prod-pegar" ${marcado ? "checked" : ""} aria-describedby="prod-pegar-nota">
      <label for="prod-pegar" class="prod-pegar-texto">
        <strong>Já peguei este item</strong>
        <small id="prod-pegar-nota">${nota}</small>
      </label>
    </div>`;
}

function fichaHTML(produto) {
  const itens = itensFicha(produto.descricaoTecnica);
  if (!itens.length) return "";
  const corpo =
    itens.length > 1
      ? `<ul class="prod-ficha-lista">${itens.map((t) => `<li>${escapeHTML(t)}</li>`).join("")}</ul>`
      : `<p class="mb-0">${escapeHTML(itens[0])}</p>`;
  return `
    <div class="accordion prod-ficha" id="prod-ficha">
      <div class="accordion-item">
        <h2 class="accordion-header">
          <button class="accordion-button collapsed" type="button" data-bs-toggle="collapse" data-bs-target="#prod-ficha-corpo"
                  aria-expanded="false" aria-controls="prod-ficha-corpo">
            <i class="bi bi-card-checklist" aria-hidden="true"></i> Ficha técnica
          </button>
        </h2>
        <div id="prod-ficha-corpo" class="accordion-collapse collapse">
          <div class="accordion-body">${corpo}</div>
        </div>
      </div>
    </div>`;
}

function ondeHTML(produto, setor) {
  const l = produto.localizacao ?? {};
  const linha = (icone, rotulo, valor) => `
    <div class="prod-onde-linha">
      <span class="prod-onde-icone" aria-hidden="true"><i class="bi ${icone}"></i></span>
      <dt>${rotulo}</dt>
      <dd>${valor != null && valor !== "" ? escapeHTML(valor) : "—"}</dd>
    </div>`;
  return `
    <section class="prod-card prod-onde" aria-labelledby="prod-onde-titulo">
      <h2 class="prod-card-titulo" id="prod-onde-titulo"><i class="bi bi-geo-alt-fill" aria-hidden="true"></i> Onde encontrar</h2>
      <div class="prod-onde-corpo">
        <div>
          <dl class="prod-onde-grade">
            ${linha("bi-grid", "Setor", setor?.nome ?? l.setor)}
            ${linha("bi-signpost", "Corredor", l.corredor)}
            ${linha("bi-bookshelf", "Prateleira", l.prateleira)}
            ${linha("bi-layers", "Nível", l.nivel)}
          </dl>
          ${l.referencia ? `<p class="prod-onde-ref"><i class="bi bi-compass" aria-hidden="true"></i> ${escapeHTML(l.referencia)}</p>` : ""}
        </div>
        ${setor ? '<div class="prod-mapa" id="prod-mapa"></div>' : ""}
      </div>
    </section>`;
}

function usadoEmHTML(kits) {
  if (!kits.length) return "";
  return `
    <section class="prod-secao" aria-labelledby="prod-usado-titulo">
      <h2 class="prod-titulo-secao" id="prod-usado-titulo">Usado em</h2>
      <span class="linha-acento"></span>
      <ul class="prod-chips list-unstyled">
        ${kits
          .map(
            (k) => `
          <li><a class="prod-chip" href="kit.html?id=${encodeURIComponent(k.id)}">
            <i class="bi ${escapeHTML(k.icone)}" aria-hidden="true"></i> ${escapeHTML(k.titulo)}
          </a></li>`,
          )
          .join("")}
      </ul>
    </section>`;
}

function completeComHTML(lista) {
  if (!lista.length) return "";
  return `
    <section class="prod-secao" aria-labelledby="prod-comp-titulo">
      <h2 class="prod-titulo-secao" id="prod-comp-titulo">Complete com</h2>
      <span class="linha-acento"></span>
      <ul class="prod-comp-lista list-unstyled">
        ${lista
          .map(
            ({ produto: p, tipo, manterKit }) => `
          <li>
            <a class="prod-comp ${p.disponivel ? "" : "is-indisponivel"}" href="${urlProduto(p.id, manterKit)}">
              ${iconeProdutoHTML(p, tipo)}
              <span class="prod-comp-nome" title="${escapeHTML(p.nome)}">${escapeHTML(p.nome)}</span>
              ${p.disponivel ? "" : `<span class="prod-comp-falta">${badgeDisponibilidade(false)}</span>`}
              <span class="prod-comp-base">
                <span class="prod-comp-preco">${formatarPreco(p.preco)}</span>
                ${p.localizacao ? `<span class="prod-comp-local"><i class="bi bi-geo-alt" aria-hidden="true"></i><span>${localCompacto(p.localizacao).split(" · ").map((parte) => `<span class="text-nowrap">${escapeHTML(parte)}</span>`).join(" · ")}</span></span>` : ""}
              </span>
            </a>
          </li>`,
          )
          .join("")}
      </ul>
    </section>`;
}

function produtoHTML({ produto, setor, setores, problema, noKit, alternativa, marcado, kitsDoProduto, lista }) {
  const id = encodeURIComponent(produto.id);
  const tipo = noKit?.tipo ?? null;
  const urlAjuda = urlChamarVendedor(produto, noKit ? problema : null);
  return `
    <div class="row g-4 g-lg-5">
      <div class="col-lg-5 prod-coluna-visual">
        <div class="prod-visual-coluna">${visualHTML(produto, tipo)}</div>
      </div>

      <div class="col-lg-7 prod-info">
        ${produto.disponivel ? "" : alertaFaltaHTML(alternativa, urlAjuda)}

        <div class="prod-topo">
          <div class="prod-topo-linha">
            ${produto.categoria ? `<span class="prod-categoria">${escapeHTML(produto.categoria)}</span>` : ""}
            ${tipo ? badgeTipo(tipo) : ""}
          </div>
          <h1 class="prod-nome">${escapeHTML(produto.nome)}</h1>
          <p class="prod-preco">${formatarPreco(produto.preco)}</p>
          ${noKit?.motivo ? `<p class="prod-motivo"><i class="bi bi-lightbulb" aria-hidden="true"></i><span><strong>Por que levar:</strong> ${escapeHTML(noKit.motivo)}</span></p>` : ""}
        </div>

        ${noKit ? pegarHTML(problema, noKit, marcado) : ""}

        <div class="prod-acoes">
          <a href="localizacao.html?id=${id}${noKit ? `&kit=${problema.id}` : ""}" class="btn btn-lume-acento btn-lg"><i class="bi bi-signpost-split" aria-hidden="true"></i> Como chegar</a>
          <a href="mapa.html?produto=${id}" class="btn btn-lume-outline btn-lg"><i class="bi bi-map" aria-hidden="true"></i> Ver no mapa</a>
          <a href="${urlAjuda}" class="prod-link-vendedor"><i class="bi bi-person-raised-hand" aria-hidden="true"></i> Chamar vendedor</a>
        </div>

        ${!produto.disponivel && alternativa ? alternativaHTML(alternativa, tipo, setores) : ""}

        ${
          produto.descricaoSimples
            ? `<section class="prod-card prod-simples" aria-labelledby="prod-simples-titulo">
                 <h2 class="prod-card-titulo" id="prod-simples-titulo"><i class="bi bi-chat-heart" aria-hidden="true"></i> Em linguagem simples</h2>
                 <p class="mb-0">${escapeHTML(produto.descricaoSimples)}</p>
               </section>`
            : ""
        }

        ${fichaHTML(produto)}
        ${ondeHTML(produto, setor)}
      </div>
    </div>

    ${usadoEmHTML(kitsDoProduto)}
    ${completeComHTML(lista)}
    <p class="visually-hidden" id="prod-anuncio" aria-live="polite"></p>`;
}

function renderNaoEncontrado() {
  conteudo.innerHTML = `
    <section class="kit-vazio">
      <span class="kit-vazio-icone" aria-hidden="true"><i class="bi bi-search"></i></span>
      <h1 class="kit-vazio-titulo">Produto não encontrado</h1>
      <p class="kit-vazio-texto">O link pode estar incompleto ou o produto saiu do catálogo. Veja os kits prontos ou comece de novo pelo início.</p>
      <div class="kit-vazio-acoes">
        <a href="index.html" class="btn btn-lume-acento btn-lg"><i class="bi bi-house-door" aria-hidden="true"></i> Voltar ao início</a>
        <a href="solucoes.html" class="btn btn-lume-outline btn-lg"><i class="bi bi-box-seam" aria-hidden="true"></i> Ver kits prontos</a>
      </div>
    </section>`;
  renderBreadcrumb([INICIO, { rotulo: "Produto não encontrado" }], { voltar: VOLTAR });
  definirMetadados({ titulo: "Produto não encontrado" });
  mostrarBarra(null);
}

function mostrarBarra(produto, kitDoItem = null) {
  barra.hidden = !produto;
  document.body.classList.toggle("prod-com-barra", Boolean(produto));
  if (!produto) return;
  document.getElementById("prod-barra-nome").textContent = produto.nome;
  document.getElementById("prod-barra-preco").textContent = formatarPreco(produto.preco);
  document.getElementById("prod-barra-chegar").href = `localizacao.html?id=${encodeURIComponent(produto.id)}${kitDoItem ? `&kit=${kitDoItem}` : ""}`;
}

function renderMapa(produto, setor, setores) {
  const alvo = document.getElementById("prod-mapa");
  if (!alvo || !setor) return;
  const prateleira = produto.localizacao?.prateleira;
  renderStoreMap(alvo, {
    setores,
    destacados: [setor.id],
    marcador: { setorId: setor.id, prateleira },
    compacto: true,
    titulo: `Mapa da loja: ${produto.nome} no setor ${setor.nome}${prateleira ? `, prateleira ${prateleira}` : ""}`,
  });
}

function ligarPegar(problema, produto, noKit) {
  const check = document.getElementById("prod-pegar");
  if (!check) return;
  const caixa = check.closest(".prod-pegar");
  const anuncio = document.getElementById("prod-anuncio");

  const refletir = (marcado) => {
    check.checked = marcado;
    caixa.classList.toggle("is-marcado", marcado);
  };

  check.addEventListener("change", () => {
    const salvo = lerChecklist(problema.id);
    const marcados = new Set(salvo.marcados);
    if (check.checked) {
      marcados.add(noKit.chave);
      // Pegou a alternativa: o kit passa a mostrar a troca.
      if (noKit.alternativaDe) salvo.trocas[noKit.chave] = produto.id;
    } else {
      marcados.delete(noKit.chave);
    }
    gravarChecklist(problema.id, { marcados, trocas: salvo.trocas, total: problema.itens.length });
    adicionarKitALista(problema.id);
    refletir(check.checked);
    anuncio.textContent = check.checked ? `${produto.nome} marcado como pego na sua lista.` : `${produto.nome} desmarcado da sua lista.`;
  });

  // Mantém sincronizado se o checklist mudar em outra aba ou ao voltar pelo histórico.
  const sincronizar = () => refletir(lerChecklist(problema.id).marcados.includes(noKit.chave));
  window.addEventListener("storage", (e) => {
    if (e.key === chaveKit(problema.id)) sincronizar();
  });
  window.addEventListener("pageshow", (e) => {
    if (e.persisted) sincronizar();
  });
}

async function iniciar() {
  try {
    const produto = await getProdutoById(params.get("id"));
    if (!produto) return renderNaoEncontrado();

    const [setores, problemas, todosProdutos, kitAtual, alternativa] = await Promise.all([
      getSetores(),
      getProblemas(),
      getProdutos(),
      kitId ? getProblemaById(kitId) : null,
      !produto.disponivel && produto.alternativaId ? getProdutoById(produto.alternativaId) : null,
    ]);

    const problema = kitAtual?.itens?.length ? kitAtual : null;
    const noKit = itemNoKit(problema, produto);
    const marcado = noKit ? lerChecklist(problema.id).marcados.includes(noKit.chave) : false;
    const kitsDoProduto = problemas.filter((p) => p.itens?.some((i) => i.produto.id === produto.id));
    const fontes = [problema, ...kitsDoProduto.filter((k) => k.id !== problema?.id)].filter(Boolean);
    const setor = setores.find((s) => s.id === produto.localizacao?.setorId) ?? null;

    conteudo.innerHTML = produtoHTML({
      produto,
      setor,
      setores,
      problema,
      noKit,
      alternativa,
      marcado,
      kitsDoProduto,
      lista: complementos(produto, fontes, todosProdutos),
    });

    renderBreadcrumb(
      problema
        ? [INICIO, { rotulo: "Kits prontos", href: "solucoes.html" }, { rotulo: problema.titulo, href: `kit.html?id=${problema.id}` }, { rotulo: produto.nome }]
        : [INICIO, { rotulo: produto.categoria ?? "Produto" }, { rotulo: produto.nome }],
      { voltar: VOLTAR },
    );
    const l = produto.localizacao;
    definirMetadados({
      titulo: produto.nome,
      descricao: `${produto.nome} por ${formatarPreco(produto.preco)}${produto.disponivel ? "" : " (em falta)"}${
        l ? ` · setor ${setor?.nome ?? l.setor}, corredor ${l.corredor}${l.prateleira ? `, prateleira ${l.prateleira}` : ""}` : ""
      }.`,
    });

    renderMapa(produto, setor, setores);
    mostrarBarra(produto, noKit ? problema.id : null);
    if (noKit) ligarPegar(problema, produto, noKit);
  } catch (erro) {
    console.error("[LUME] Falha ao carregar o produto.", erro);
    renderNaoEncontrado();
  } finally {
    conteudo.setAttribute("aria-busy", "false");
  }
}

iniciar();
