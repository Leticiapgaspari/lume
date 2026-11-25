// Seção "Explore a loja" da página inicial: busca de produto pelo nome e mapa interativo.
import { getSetores, getProdutos } from "../data.js";
import { escapeHTML, iconeProdutoHTML, plural } from "../components.js";
import { normalizarTexto } from "../search.js";
import { renderStoreMap } from "../map.js";

const MIN_LETRAS = 2;
const MAX_SUGESTOES = 6;

const el = {
  campo: document.getElementById("explore-q"),
  sugestoes: document.getElementById("explore-sugestoes"),
  status: document.getElementById("explore-status"),
  vazio: document.getElementById("explore-vazio"),
  painel: document.getElementById("explore-painel"),
  mapa: document.getElementById("explore-mapa"),
  legenda: document.getElementById("explore-mapa-legenda"),
  setor: document.getElementById("explore-setor"),
  linkMapa: document.getElementById("explore-link-mapa"),
};

const estado = {
  setores: [],
  setoresPorId: new Map(),
  produtos: [],
  produtosPorId: new Map(),
  produtosPorSetor: new Map(),
  nomes: new Map(),
  produto: null,
  setorId: null,
  sugestoes: [],
  ativo: -1,
  mapa: null,
};

const corredor = (setor) => (setor ? `Corredor ${setor.corredor}` : "");
const setorDo = (produto) => estado.setoresPorId.get(produto?.localizacao?.setorId) ?? null;

function localTexto(produto) {
  const l = produto.localizacao ?? {};
  const setor = setorDo(produto);
  return [
    setor?.nome ?? l.setor,
    l.corredor ?? setor?.corredor ? `Corredor ${l.corredor ?? setor.corredor}` : null,
    l.prateleira ? `Prateleira ${l.prateleira}` : null,
    l.nivel ? `Nível ${l.nivel}` : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

// Nomes que começam pelo texto digitado vêm antes.
function procurar(texto) {
  const q = normalizarTexto(texto);
  if (q.replace(/\s/g, "").length < MIN_LETRAS) return null;
  const termos = q.split(" ");
  const pontos = (nome) => (nome.startsWith(q) ? 0 : nome.split(" ").some((p) => p.startsWith(termos[0])) ? 1 : 2);
  return estado.produtos
    .filter((p) => termos.every((t) => estado.nomes.get(p.id).includes(t)))
    .map((p) => ({ p, pontos: pontos(estado.nomes.get(p.id)) }))
    .sort((a, b) => a.pontos - b.pontos || a.p.nome.localeCompare(b.p.nome, "pt-BR"))
    .slice(0, MAX_SUGESTOES)
    .map(({ p }) => p);
}

const idOpcao = (produto) => `explore-opcao-${produto.id}`;

function abrirLista(aberta) {
  el.sugestoes.hidden = !aberta;
  el.campo.setAttribute("aria-expanded", String(aberta));
  if (!aberta) {
    estado.ativo = -1;
    el.campo.removeAttribute("aria-activedescendant");
  }
}

function atualizarSugestoes() {
  const texto = el.campo.value;
  const achados = procurar(texto);
  estado.sugestoes = achados ?? [];
  estado.ativo = -1;
  el.campo.removeAttribute("aria-activedescendant");

  if (achados === null) {
    abrirLista(false);
    el.vazio.hidden = true;
    el.status.textContent = "";
    return;
  }
  if (!achados.length) {
    abrirLista(false);
    el.vazio.innerHTML = `
      <i class="bi bi-search" aria-hidden="true"></i>
      <p>Não encontramos esse produto.
        <a href="buscar.html?q=${encodeURIComponent(texto.trim())}">Tente descrever o que você precisa resolver</a>.</p>`;
    el.vazio.hidden = false;
    el.status.textContent = "Nenhum produto encontrado.";
    return;
  }

  el.vazio.hidden = true;
  el.sugestoes.innerHTML = achados
    .map((p) => {
      const setor = setorDo(p);
      return `
        <li id="${idOpcao(p)}" class="explore-opcao" role="option" aria-selected="false" data-produto="${p.id}">
          ${iconeProdutoHTML(p)}
          <span class="explore-opcao-nome">${escapeHTML(p.nome)}</span>
          <span class="explore-opcao-corredor">${escapeHTML(corredor(setor) || `Corredor ${p.localizacao?.corredor ?? "—"}`)}</span>
        </li>`;
    })
    .join("");
  abrirLista(true);
  el.status.textContent = `${plural(achados.length, "produto encontrado", "produtos encontrados")}. Use as setas para escolher.`;
}

function marcarAtivo(indice) {
  const opcoes = [...el.sugestoes.querySelectorAll("[role=option]")];
  if (!opcoes.length) return;
  estado.ativo = (indice + opcoes.length) % opcoes.length;
  opcoes.forEach((o, i) => o.setAttribute("aria-selected", String(i === estado.ativo)));
  const atual = opcoes[estado.ativo];
  el.campo.setAttribute("aria-activedescendant", atual.id);
  atual.scrollIntoView({ block: "nearest" });
}

function ligarBusca() {
  el.campo.disabled = false;
  el.campo.addEventListener("input", atualizarSugestoes);
  el.campo.addEventListener("focus", () => {
    if (estado.sugestoes.length && el.campo.value.trim()) abrirLista(true);
  });
  el.campo.addEventListener("blur", () => abrirLista(false));

  el.campo.addEventListener("keydown", (e) => {
    const aberta = !el.sugestoes.hidden;
    switch (e.key) {
      case "ArrowDown":
      case "ArrowUp": {
        e.preventDefault();
        if (!aberta) {
          atualizarSugestoes();
          if (el.sugestoes.hidden) return;
        }
        const passo = e.key === "ArrowDown" ? 1 : -1;
        marcarAtivo(estado.ativo === -1 ? (passo === 1 ? 0 : -1) : estado.ativo + passo);
        break;
      }
      case "Enter": {
        e.preventDefault();
        const escolhido = estado.sugestoes[estado.ativo] ?? (aberta ? estado.sugestoes[0] : null);
        if (escolhido) escolherProduto(escolhido);
        break;
      }
      case "Escape":
        if (aberta) {
          e.preventDefault();
          abrirLista(false);
        } else if (el.campo.value) {
          e.preventDefault();
          el.campo.value = "";
          atualizarSugestoes();
        }
        break;
      default:
    }
  });

  // Evita que o campo perca o foco ao tocar na sugestão.
  el.sugestoes.addEventListener("pointerdown", (e) => e.preventDefault());
  el.sugestoes.addEventListener("click", (e) => {
    const opcao = e.target.closest("[data-produto]");
    if (opcao) escolherProduto(estado.produtosPorId.get(Number(opcao.dataset.produto)));
  });
}

function setoresHTML() {
  return `
    <h3 class="explore-painel-titulo">Setores da loja</h3>
    <ul class="explore-setores list-unstyled mb-0">
      ${estado.setores
        .map((s) => {
          const qtd = estado.produtosPorSetor.get(s.id)?.length ?? 0;
          return `
          <li>
            <button type="button" class="explore-setor-btn" data-setor="${s.id}" aria-pressed="${s.id === estado.setorId}">
              <span class="home-icone home-icone-sm" aria-hidden="true"><i class="bi ${escapeHTML(s.icone ?? "bi-grid")}"></i></span>
              <span class="explore-setor-texto"><strong>${escapeHTML(s.nome)}</strong><span>${escapeHTML(corredor(s))}</span></span>
              <span class="explore-setor-qtd">${plural(qtd, "produto", "produtos")}</span>
            </button>
          </li>`;
        })
        .join("")}
    </ul>`;
}

function resultadoHTML(produto) {
  const alternativa = !produto.disponivel && produto.alternativaId ? estado.produtosPorId.get(produto.alternativaId) : null;
  const falta = produto.disponivel
    ? ""
    : `<div class="explore-alerta" role="note">
        <i class="bi bi-exclamation-triangle-fill" aria-hidden="true"></i>
        <div>
          <strong>Em falta nesta loja.</strong>
          ${
            alternativa
              ? `<span>Alternativa: <button type="button" class="explore-link" data-produto="${alternativa.id}">${escapeHTML(alternativa.nome)}</button>
                 <small>${escapeHTML(localTexto(alternativa))}</small></span>`
              : `<span><a href="ajuda.html?produto=${produto.id}">Chame um vendedor</a> para ver uma opção equivalente.</span>`
          }
        </div>
      </div>`;

  return `
    <article class="explore-resultado" aria-labelledby="explore-resultado-nome">
      <div class="explore-resultado-topo">
        ${iconeProdutoHTML(produto)}
        <div class="explore-resultado-texto">
          ${produto.categoria ? `<span class="explore-resultado-cat">${escapeHTML(produto.categoria)}</span>` : ""}
          <h3 id="explore-resultado-nome" class="explore-resultado-nome" tabindex="-1">${escapeHTML(produto.nome)}</h3>
          <p class="explore-resultado-local"><i class="bi bi-geo-alt-fill" aria-hidden="true"></i> ${escapeHTML(localTexto(produto))}</p>
        </div>
      </div>
      ${falta}
      <div class="explore-resultado-acoes">
        <a href="localizacao.html?id=${produto.id}" class="btn btn-lume-acento"><i class="bi bi-signpost-2" aria-hidden="true"></i> Como chegar</a>
        <a href="produto.html?id=${produto.id}" class="btn btn-lume-outline"><i class="bi bi-box-seam" aria-hidden="true"></i> Ver produto</a>
      </div>
    </article>
    <button type="button" class="explore-link explore-voltar" data-limpar><i class="bi bi-arrow-left" aria-hidden="true"></i> Ver todos os setores</button>`;
}

function renderPainel() {
  el.painel.innerHTML = estado.produto ? resultadoHTML(estado.produto) : setoresHTML();
}

function desenharMapa() {
  const produto = estado.produto;
  const setor = setorDo(produto);
  estado.mapa = renderStoreMap(el.mapa, {
    setores: estado.setores,
    destacados: setor ? [setor.id] : [],
    rota: setor ? [setor.id] : [],
    marcador: setor ? { setorId: setor.id, prateleira: produto.localizacao?.prateleira } : null,
    titulo: setor
      ? `Mapa da loja: ${produto.nome} no setor ${setor.nome}, com o caminho a partir da entrada`
      : "Mapa da loja. Escolha um setor para ver os produtos dele",
  });
  if (estado.setorId != null) estado.mapa.selecionar(estado.setorId);
}

function atualizarLegenda() {
  const setor = estado.setoresPorId.get(estado.setorId);
  if (estado.produto) el.legenda.textContent = `${estado.produto.nome}: ${localTexto(estado.produto)}`;
  else if (setor) el.legenda.textContent = `Setor ${setor.nome} · ${corredor(setor)}`;
  else el.legenda.textContent = "Toque em um setor para ver o que tem nele.";
  el.linkMapa.href = estado.produto ? `mapa.html?produto=${estado.produto.id}` : "mapa.html";
}

function renderProdutosDoSetor() {
  const setor = estado.setoresPorId.get(estado.setorId);
  if (!setor) {
    el.setor.hidden = true;
    el.setor.innerHTML = "";
    return;
  }
  const produtos = estado.produtosPorSetor.get(setor.id) ?? [];
  el.setor.innerHTML = `
    <p class="explore-setor-titulo"><strong>${escapeHTML(setor.nome)}</strong> · ${escapeHTML(corredor(setor))} · ${plural(produtos.length, "produto", "produtos")}</p>
    ${
      produtos.length
        ? `<div class="explore-chips">
            ${produtos
              .map(
                (p) => `<button type="button" class="explore-chip" data-produto="${p.id}" aria-pressed="${p.id === estado.produto?.id}">
                  <i class="bi ${escapeHTML(/^bi-[a-z0-9-]+$/.test(p.icone ?? "") ? p.icone : "bi-box-seam")}" aria-hidden="true"></i> ${escapeHTML(p.nome)}</button>`,
              )
              .join("")}
          </div>`
        : `<p class="small texto-apoio mb-0">Nenhum produto cadastrado neste setor.</p>`
    }`;
  el.setor.hidden = false;
}

function selecionarSetor(setorId) {
  estado.setorId = setorId;
  estado.mapa?.selecionar(setorId);
  el.painel.querySelectorAll("[data-setor]").forEach((b) => b.setAttribute("aria-pressed", String(Number(b.dataset.setor) === setorId)));
  renderProdutosDoSetor();
  atualizarLegenda();
}

function escolherProduto(produto, { focar = false } = {}) {
  if (!produto) return;
  estado.produto = produto;
  estado.setorId = setorDo(produto)?.id ?? null;
  el.campo.value = produto.nome;
  estado.sugestoes = [];
  abrirLista(false);
  el.vazio.hidden = true;
  el.status.textContent = `${produto.nome}: ${localTexto(produto)}${produto.disponivel ? "" : ". Em falta nesta loja"}.`;
  renderPainel();
  desenharMapa();
  renderProdutosDoSetor();
  atualizarLegenda();
  if (focar) document.getElementById("explore-resultado-nome")?.focus();
}

function limpar() {
  estado.produto = null;
  estado.setorId = null;
  el.campo.value = "";
  atualizarSugestoes();
  renderPainel();
  desenharMapa();
  renderProdutosDoSetor();
  atualizarLegenda();
  el.campo.focus();
}

function ligarEventos() {
  el.painel.addEventListener("click", (e) => {
    const setor = e.target.closest("[data-setor]");
    if (setor) return selecionarSetor(Number(setor.dataset.setor));
    const produto = e.target.closest("[data-produto]");
    if (produto) return escolherProduto(estado.produtosPorId.get(Number(produto.dataset.produto)), { focar: true });
    if (e.target.closest("[data-limpar]")) limpar();
  });
  el.setor.addEventListener("click", (e) => {
    const chip = e.target.closest("[data-produto]");
    if (chip) escolherProduto(estado.produtosPorId.get(Number(chip.dataset.produto)), { focar: true });
  });
  el.mapa.addEventListener("setor:selecionado", (e) => selecionarSetor(e.detail.setorId));
}

export async function iniciarExploreLoja() {
  try {
    const [setores, produtos] = await Promise.all([getSetores(), getProdutos()]);
    estado.setores = setores;
    estado.setoresPorId = new Map(setores.map((s) => [s.id, s]));
    estado.produtos = produtos;
    estado.produtosPorId = new Map(produtos.map((p) => [p.id, p]));
    estado.nomes = new Map(produtos.map((p) => [p.id, normalizarTexto(p.nome)]));
    for (const s of setores) {
      estado.produtosPorSetor.set(
        s.id,
        produtos.filter((p) => p.localizacao?.setorId === s.id).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")),
      );
    }

    renderPainel();
    desenharMapa();
    atualizarLegenda();
    ligarBusca();
    ligarEventos();
  } catch (erro) {
    console.error("[LUME] Falha ao carregar o mapa da loja.", erro);
    el.painel.innerHTML = `<div class="estado-vazio w-100"><i class="bi bi-exclamation-triangle icone-acento" aria-hidden="true"></i>
      Não foi possível carregar os produtos. <a href="ajuda.html">Chamar um vendedor</a>.</div>`;
    el.legenda.textContent = "Mapa indisponível no momento.";
  }
}
