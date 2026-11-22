// Página: lista.html — "Minha lista": os kits que o cliente adicionou, com o progresso de cada um.
// Os kits entram aqui pelo botão "Adicionar à minha lista" da página do kit (ou ao marcar um item como pego).
import { getProblemaById, getProdutoById, getSetores } from "../data.js";
import {
  renderHeader,
  renderBreadcrumb,
  renderFooter,
  escapeHTML,
  formatarPreco,
  getListaKits,
  removerKitDaLista,
  definirMetadados,
  lerChecklist,
  plural,
  INICIO,
} from "../components.js";

const VOLTAR = { rotulo: "Voltar" };
renderHeader({ voltar: VOLTAR });
renderBreadcrumb([INICIO, { rotulo: "Minha lista" }], { voltar: VOLTAR });
renderFooter();

const conteudo = document.getElementById("lista-conteudo");
const anuncio = document.getElementById("lista-anuncio");

let setoresPorId = new Map();

/** Resumo de um kit da lista: itens (com trocas aplicadas), pegos, faltando, total e setores. */
async function resumirKit(problema) {
  const salvo = lerChecklist(problema.id);
  const marcados = new Set(salvo.marcados);
  const trocas = salvo.trocas;
  const itens = await Promise.all(
    (problema.itens ?? []).map(async (item) => {
      const chave = item.produto.id;
      const altId = Number(trocas[chave]);
      const alternativa = altId && altId === item.produto.alternativaId ? await getProdutoById(altId) : null;
      return { chave, produto: alternativa ?? item.produto, pego: marcados.has(chave) };
    }),
  );
  const pegos = itens.filter((i) => i.pego).length;
  const total = itens.reduce((soma, i) => soma + (Number(i.produto.preco) || 0), 0);
  const faltandoValor = itens.filter((i) => !i.pego).reduce((soma, i) => soma + (Number(i.produto.preco) || 0), 0);
  const setores = [...new Set(itens.map((i) => i.produto.localizacao?.setorId).filter((s) => s != null))];
  return { problema, qtd: itens.length, pegos, faltam: itens.length - pegos, total, faltandoValor, setores };
}

function resumoHTML(kits) {
  const faltam = kits.reduce((s, k) => s + k.faltam, 0);
  const valor = kits.reduce((s, k) => s + k.faltandoValor, 0);
  return `
    <ul class="kit-pilulas list-unstyled lista-pilulas">
      <li class="kit-pilula"><span class="kit-pilula-icone" aria-hidden="true"><i class="bi bi-box-seam"></i></span><span><strong>${kits.length}</strong> ${kits.length === 1 ? "kit" : "kits"}</span></li>
      <li class="kit-pilula"><span class="kit-pilula-icone" aria-hidden="true"><i class="bi bi-cart"></i></span><span><strong>${faltam}</strong> ${faltam === 1 ? "item falta" : "itens faltam"}</span></li>
      <li class="kit-pilula"><span class="kit-pilula-icone" aria-hidden="true"><i class="bi bi-receipt"></i></span><span><strong>${formatarPreco(valor)}</strong> a pegar</span></li>
    </ul>`;
}

function cardHTML(k) {
  const { problema, qtd, pegos, faltam, total, setores } = k;
  const id = encodeURIComponent(problema.id);
  const completo = qtd > 0 && faltam === 0;
  const pct = qtd ? Math.round((pegos / qtd) * 100) : 0;
  const textoProgresso = `${pegos} de ${plural(qtd, "item", "itens")} pegos`;
  const nomesSetores = setores.map((s) => setoresPorId.get(s)?.nome).filter(Boolean);
  const idTitulo = `lista-kit-${problema.id}`;

  return `
    <li class="lista-kit ${completo ? "is-completo" : ""}" data-kit="${problema.id}">
      <article aria-labelledby="${idTitulo}">
        <div class="lista-kit-topo">
          <span class="home-icone lista-kit-icone" aria-hidden="true"><i class="bi ${escapeHTML(problema.icone)}"></i></span>
          <div class="lista-kit-texto">
            <h2 class="lista-kit-titulo" id="${idTitulo}">
              <a href="kit.html?id=${id}&de=lista" class="lista-kit-link">${escapeHTML(problema.titulo)}</a>
            </h2>
            <p class="lista-kit-meta">
              ${plural(qtd, "item", "itens")} · ${formatarPreco(total)}${nomesSetores.length ? ` · ${escapeHTML(nomesSetores.join(", "))}` : ""}
            </p>
          </div>
          ${
            completo
              ? `<span class="lista-kit-selo is-completo"><i class="bi bi-check-lg" aria-hidden="true"></i> Completo</span>`
              : `<span class="lista-kit-selo">${faltam} ${faltam === 1 ? "falta" : "faltam"}</span>`
          }
        </div>

        <div class="lista-kit-progresso">
          <div class="kit-progresso-topo">
            <span>${textoProgresso}</span>
            <span class="kit-progresso-pct" aria-hidden="true">${pct}%</span>
          </div>
          <div class="kit-progresso-barra ${completo ? "is-completo" : ""}" role="progressbar" aria-label="Itens de ${escapeHTML(problema.titulo)} pegos"
               aria-valuemin="0" aria-valuemax="${qtd}" aria-valuenow="${pegos}" aria-valuetext="${textoProgresso}">
            <span style="width: ${pct}%"></span>
          </div>
        </div>

        <div class="lista-kit-acoes">
          <a href="kit.html?id=${id}&de=lista" class="btn btn-lume"><i class="bi bi-list-check" aria-hidden="true"></i> ${pegos ? "Continuar" : "Abrir checklist"}<span class="visually-hidden">: ${escapeHTML(problema.titulo)}</span></a>
          <a href="mapa.html?kit=${id}" class="btn btn-lume-outline"><i class="bi bi-map" aria-hidden="true"></i> Ver no mapa<span class="visually-hidden">: ${escapeHTML(problema.titulo)}</span></a>
          <button type="button" class="btn kit-link kit-link-remover lista-kit-remover" data-remover="${problema.id}">
            <i class="bi bi-trash3" aria-hidden="true"></i> Remover<span class="visually-hidden"> ${escapeHTML(problema.titulo)} da lista</span>
          </button>
        </div>
      </article>
    </li>`;
}

function vazioHTML() {
  return `
    <section class="kit-vazio lista-vazio">
      <span class="kit-vazio-icone" aria-hidden="true"><i class="bi bi-list-check"></i></span>
      <h2 class="kit-vazio-titulo" tabindex="-1">Sua lista está vazia</h2>
      <p class="kit-vazio-texto">Escolha um kit pronto, abra e toque em <strong>Adicionar à minha lista</strong>. Você pode juntar vários kits aqui.</p>
      <div class="kit-vazio-acoes">
        <a href="solucoes.html" class="btn btn-lume-acento btn-lg"><i class="bi bi-box-seam" aria-hidden="true"></i> Ver kits prontos</a>
        <a href="buscar.html" class="btn btn-lume-outline btn-lg"><i class="bi bi-chat-dots" aria-hidden="true"></i> Descrever meu problema</a>
      </div>
    </section>`;
}

async function render({ focarVazio = false } = {}) {
  const ids = getListaKits();
  const problemas = (await Promise.all(ids.map((id) => getProblemaById(id)))).filter((p) => p?.itens?.length);
  const kits = await Promise.all(problemas.map(resumirKit));

  document.getElementById("lista-sub").textContent = kits.length
    ? "Os kits que você adicionou, com o que já pegou e o que ainda falta."
    : "Junte aqui os kits que você vai comprar.";
  definirMetadados({ titulo: kits.length ? `Minha lista (${kits.length})` : "Minha lista" });

  if (!kits.length) {
    conteudo.innerHTML = vazioHTML();
    if (focarVazio) conteudo.querySelector(".kit-vazio-titulo").focus();
    return;
  }

  conteudo.innerHTML = `
    ${resumoHTML(kits)}
    <ul class="lista-kits list-unstyled">${kits.map(cardHTML).join("")}</ul>
    <a href="solucoes.html" class="lista-mais">
      <span class="lista-mais-icone" aria-hidden="true"><i class="bi bi-plus-lg"></i></span>
      <span><strong>Adicionar outro kit</strong><small>Veja os kits prontos e junte mais um à sua lista</small></span>
      <i class="bi bi-chevron-right lista-mais-seta" aria-hidden="true"></i>
    </a>`;
}

let acaoDoAviso = null;

function avisar(texto, acao = null) {
  const el = document.getElementById("lista-toast");
  document.getElementById("lista-toast-texto").textContent = texto;
  acaoDoAviso = acao?.aoClicar ?? null;
  const botao = document.getElementById("lista-toast-acao");
  botao.hidden = !acao;
  if (acao) botao.textContent = acao.rotulo;
  const Toast = window.bootstrap?.Toast;
  if (Toast) {
    Toast.getInstance(el)?.dispose();
    new Toast(el, { delay: acao ? 6000 : 3000 }).show();
  } else anuncio.textContent = texto;
}

document.getElementById("lista-toast-acao").addEventListener("click", () => {
  const acao = acaoDoAviso;
  acaoDoAviso = null;
  window.bootstrap?.Toast.getInstance(document.getElementById("lista-toast"))?.hide();
  acao?.();
});

conteudo.addEventListener("click", async (e) => {
  const botao = e.target.closest("[data-remover]");
  if (!botao) return;
  const id = Number(botao.dataset.remover);
  const titulo = botao.closest(".lista-kit")?.querySelector(".lista-kit-link")?.textContent.trim() ?? "Kit";

  // Foco vai para o próximo kit (ou o anterior); sem kits, para o título da lista vazia.
  const cards = [...conteudo.querySelectorAll(".lista-kit")];
  const indice = cards.findIndex((c) => Number(c.dataset.kit) === id);
  const vizinho = cards[indice + 1] ?? cards[indice - 1];
  const idVizinho = vizinho?.dataset.kit;

  const desfazer = removerKitDaLista(id);
  await render({ focarVazio: true });
  if (idVizinho) conteudo.querySelector(`.lista-kit[data-kit="${idVizinho}"] .lista-kit-link`)?.focus();
  anuncio.textContent = `${titulo} removido da sua lista.`;

  avisar(`${titulo} removido da lista`, {
    rotulo: "Desfazer",
    aoClicar: async () => {
      desfazer();
      await render();
      conteudo.querySelector(`.lista-kit[data-kit="${id}"] .lista-kit-link`)?.focus();
      anuncio.textContent = `${titulo} de volta à sua lista.`;
    },
  });
});

// Lista ou checklist alterados em outra aba (ex.: kit.html): redesenha.
window.addEventListener("storage", (e) => {
  if (e.key === "lume:lista" || e.key?.startsWith("lume:kit:")) render();
});

async function iniciar() {
  try {
    const setores = await getSetores();
    setoresPorId = new Map(setores.map((s) => [s.id, s]));
    await render();
  } catch (erro) {
    console.error("[LUME] Falha ao carregar a lista.", erro);
    conteudo.innerHTML = `<p class="lista-erro">Não foi possível carregar sua lista agora. Tente recarregar a página.</p>`;
  } finally {
    conteudo.setAttribute("aria-busy", "false");
  }
}

iniciar();
