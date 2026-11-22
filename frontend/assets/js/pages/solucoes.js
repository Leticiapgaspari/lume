// Página: solucoes.html — "Kits prontos": todos os kits, com filtro por texto e por setor.
import { getProblemas, getSetores } from "../data.js";
import { normalizarTexto } from "../search.js";
import { renderHeader, renderBreadcrumb, renderFooter, renderJornada, escapeHTML, formatarPreco, getListaKits, plural, INICIO } from "../components.js";

const VOLTAR = { rotulo: "Voltar" };
renderHeader({ voltar: VOLTAR });
renderBreadcrumb([INICIO, { rotulo: "Kits prontos" }], { voltar: VOLTAR });
renderJornada(1);
renderFooter();

const grade = document.getElementById("sol-grade");
const campo = document.getElementById("sol-filtro");
const limpar = document.getElementById("sol-limpar");
const chips = document.getElementById("sol-chips");
const status = document.getElementById("sol-status");
const vazio = document.getElementById("sol-vazio");

const filtro = { texto: "", setor: "todos" };
let kits = []; // { problema, setores:Set, total, indice }

function resumirKit(problema) {
  const itens = problema.itens ?? [];
  const setores = new Set(itens.map((i) => i.produto.localizacao?.setorId).filter((s) => s != null));
  const total = itens.reduce((soma, i) => soma + (Number(i.produto.preco) || 0), 0);
  const indice = normalizarTexto(
    [problema.titulo, problema.descricao, ...(problema.palavrasChave ?? []), ...itens.map((i) => i.produto.nome)].join(" "),
  );
  return { problema, setores, total, indice };
}

function cardHTML({ problema, setores, total }, nomesSetores, naLista) {
  const id = encodeURIComponent(problema.id);
  const qtd = problema.itens?.length ?? 0;
  return `
    <div class="col" data-kit="${problema.id}">
      <article class="sol-card">
        ${naLista ? `<span class="sol-card-na-lista"><i class="bi bi-check-circle-fill" aria-hidden="true"></i> Na sua lista</span>` : ""}
        <span class="home-icone sol-card-icone" aria-hidden="true"><i class="bi ${escapeHTML(problema.icone)}"></i></span>
        <h2 class="sol-card-titulo">${escapeHTML(problema.titulo)}</h2>
        <p class="sol-card-desc">${escapeHTML(problema.descricao)}</p>
        <p class="sol-card-meta">
          <span><i class="bi bi-list-check" aria-hidden="true"></i>${plural(qtd, "item", "itens")}</span>
          <span aria-hidden="true">·</span>
          <span>${plural(setores.size, "setor", "setores")}</span>
          <span aria-hidden="true">·</span>
          <span>${formatarPreco(total)}</span>
        </p>
        <ul class="sol-card-setores list-unstyled" aria-label="Setores do kit">
          ${[...setores].map((s) => `<li>${escapeHTML(nomesSetores.get(s) ?? "")}</li>`).join("")}
        </ul>
        <div class="sol-card-acoes">
          <a href="kit.html?id=${id}&de=solucoes" class="btn btn-lume"><i class="bi bi-list-check" aria-hidden="true"></i> Ver kit<span class="visually-hidden">: ${escapeHTML(problema.titulo)}</span></a>
          <a href="mapa.html?kit=${id}" class="btn btn-lume-outline"><i class="bi bi-map" aria-hidden="true"></i> Ver no mapa<span class="visually-hidden">: ${escapeHTML(problema.titulo)}</span></a>
        </div>
      </article>
    </div>`;
}

function chipsHTML(setores) {
  const chip = (valor, rotulo, n, ativo) =>
    `<button type="button" class="res-filtro" data-setor="${valor}" aria-pressed="${ativo}">${escapeHTML(rotulo)}<span class="res-filtro-qtd">${n}</span></button>`;
  return [
    chip("todos", "Todos", kits.length, true),
    ...setores.map((s) => chip(s.id, s.nome, kits.filter((k) => k.setores.has(s.id)).length, false)),
  ].join("");
}

function aplicarFiltro() {
  const termos = normalizarTexto(filtro.texto).split(" ").filter(Boolean);
  let visiveis = 0;
  kits.forEach((k) => {
    const porTexto = termos.every((t) => k.indice.includes(t));
    const porSetor = filtro.setor === "todos" || k.setores.has(Number(filtro.setor));
    const mostrar = porTexto && porSetor;
    grade.querySelector(`[data-kit="${k.problema.id}"]`).hidden = !mostrar;
    if (mostrar) visiveis++;
  });

  const texto = filtro.texto.trim();
  vazio.hidden = visiveis > 0;
  grade.hidden = visiveis === 0;
  if (!visiveis) {
    document.getElementById("sol-vazio-texto").innerHTML = texto
      ? `Nenhum kit pronto para “${escapeHTML(texto)}”. Descreva com suas palavras que o LUME procura para você.`
      : "Nenhum kit neste filtro. Tente outro setor ou descreva o problema com suas palavras.";
    document.getElementById("sol-vazio-link").href = texto ? `buscar.html?q=${encodeURIComponent(texto)}` : "buscar.html";
  }
  status.textContent = visiveis === kits.length ? `${plural(kits.length, "kit pronto", "kits prontos")}` : `Mostrando ${visiveis} de ${plural(kits.length, "kit", "kits")}`;
  limpar.hidden = !texto;
}

campo.addEventListener("input", () => {
  filtro.texto = campo.value;
  aplicarFiltro();
});

limpar.addEventListener("click", () => {
  campo.value = "";
  filtro.texto = "";
  aplicarFiltro();
  campo.focus();
});

chips.addEventListener("click", (e) => {
  const chip = e.target.closest("[data-setor]");
  if (!chip) return;
  filtro.setor = chip.dataset.setor;
  chips.querySelectorAll("[data-setor]").forEach((b) => b.setAttribute("aria-pressed", String(b === chip)));
  aplicarFiltro();
});

/** Fade nas bordas dos chips (celular), só onde há mais conteúdo para rolar. */
function atualizarFade() {
  const wrap = document.getElementById("sol-chips-wrap");
  const max = chips.scrollWidth - chips.clientWidth;
  wrap.classList.toggle("tem-antes", chips.scrollLeft > 4);
  wrap.classList.toggle("tem-depois", max > 4 && chips.scrollLeft < max - 4);
}
chips.addEventListener("scroll", atualizarFade, { passive: true });
window.addEventListener("resize", atualizarFade);

async function iniciar() {
  try {
    const [problemas, setores] = await Promise.all([getProblemas(), getSetores()]);
    kits = problemas.map(resumirKit);
    const nomesSetores = new Map(setores.map((s) => [s.id, s.nome]));
    const setoresUsados = setores.filter((s) => kits.some((k) => k.setores.has(s.id)));

    const naLista = new Set(getListaKits());
    grade.innerHTML = kits.map((k) => cardHTML(k, nomesSetores, naLista.has(k.problema.id))).join("");
    chips.innerHTML = chipsHTML(setoresUsados);
    atualizarFade();

    // ?q= preenche o filtro (ex.: vindo de outro link do site).
    const q = new URLSearchParams(location.search).get("q");
    if (q) {
      campo.value = q;
      filtro.texto = q;
    }
    aplicarFiltro();
  } catch (erro) {
    console.error("[LUME] Falha ao carregar os kits prontos.", erro);
    grade.innerHTML = "";
    status.textContent = "Não foi possível carregar os kits agora.";
    vazio.hidden = false;
  }
}

iniciar();
