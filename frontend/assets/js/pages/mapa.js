// Página: mapa.html — "Encontre na loja": produto (?produto=), rota do kit (?kit=) ou mapa geral.
import { getSetores, getProdutos, getProdutoById, getProblemaById } from "../data.js";
import {
  renderHeader,
  renderBreadcrumb,
  renderFooter,
  renderJornada,
  escapeHTML,
  formatarPreco,
  iconeProdutoHTML,
  badgeDisponibilidade,
  problemaEmFrase,
  definirMetadados,
  lerChecklist,
  plural,
  INICIO,
} from "../components.js";
import { renderStoreMap, ordenarSetoresPorRota, portaDoSetor } from "../map.js";

const VOLTAR = { rotulo: "Voltar" };
renderHeader({ voltar: VOLTAR });
renderBreadcrumb([INICIO, { rotulo: "Mapa da loja" }], { voltar: VOLTAR });
renderJornada(3);
renderFooter();

const params = new URLSearchParams(location.search);
const planta = document.getElementById("mapa-planta");
const painel = document.getElementById("mapa-painel");

let mapa = null;
let foco = null; // ponto da planta usado para aproximar (setor do produto / 1ª parada)

function cabecalho({ selo, titulo, sub, legendaSetor }) {
  if (selo) document.getElementById("mapa-selo").innerHTML = selo;
  document.getElementById("mapa-titulo").innerHTML = titulo;
  document.getElementById("mapa-sub").textContent = sub;
  document.getElementById("mapa-legenda-setor").textContent = legendaSetor;
}

function botaoVendedor(href) {
  return `<a href="${href}" class="btn btn-lume-outline w-100"><i class="bi bi-person-raised-hand" aria-hidden="true"></i> Chamar vendedor</a>`;
}

function desenhar(setores, opcoes) {
  mapa = renderStoreMap(planta, { setores, ...opcoes });
}

document.querySelectorAll("[data-zoom]").forEach((botao) =>
  botao.addEventListener("click", () => {
    if (!mapa) return;
    const acao = botao.dataset.zoom;
    if (acao === "centro") mapa.centralizar();
    else if (acao === "mais") mapa.zoom(1.5, planta.classList.contains("is-ampliado") ? undefined : foco ?? undefined);
    else mapa.zoom(1 / 1.5);
  }),
);

function modoProduto(produto, setores) {
  const l = produto.localizacao ?? {};
  const setor = setores.find((s) => s.id === l.setorId);
  const id = encodeURIComponent(produto.id);

  cabecalho({
    titulo: `Onde está <span class="mapa-titulo-destaque">${escapeHTML(produto.nome)}</span>`,
    sub: setor
      ? `Siga a rota a partir da entrada até o setor ${setor.nome}, corredor ${l.corredor}${l.prateleira ? `, prateleira ${l.prateleira}` : ""}.`
      : "A localização deste produto não está disponível no momento.",
    legendaSetor: "Setor do produto",
  });
  definirMetadados({ titulo: `Onde está: ${produto.nome}`, descricao: `Onde encontrar ${produto.nome} na loja: setor, corredor e rota a partir da entrada.` });

  if (setor) foco = portaDoSetor(setor);
  desenhar(setores, {
    destacados: setor ? [setor.id] : [],
    rota: setor ? [setor.id] : [],
    marcador: setor ? { setorId: setor.id, prateleira: l.prateleira } : null,
    titulo: `Mapa da loja: ${produto.nome}${setor ? ` no setor ${setor.nome}` : ""}`,
  });

  const dado = (icone, rotulo, valor) =>
    valor != null && valor !== ""
      ? `<div class="mapa-dado"><dt><i class="bi ${icone}" aria-hidden="true"></i>${rotulo}</dt><dd>${escapeHTML(valor)}</dd></div>`
      : "";

  painel.innerHTML = `
    <h2 id="mapa-painel-titulo" class="mapa-painel-titulo">Localização</h2>
    <div class="mapa-produto">
      ${iconeProdutoHTML(produto, "principal")}
      <div>
        <strong class="mapa-produto-nome">${escapeHTML(produto.nome)}</strong>
        <span class="mapa-produto-meta">${escapeHTML(produto.categoria ?? "")} · ${formatarPreco(produto.preco)}</span>
        ${produto.disponivel ? "" : `<div class="mt-1">${badgeDisponibilidade(false)}</div>`}
      </div>
    </div>
    <dl class="mapa-dados">
      ${dado("bi-grid", "Setor", setor?.nome ?? l.setor)}
      ${dado("bi-signpost-split", "Corredor", l.corredor)}
      ${dado("bi-bookshelf", "Prateleira", l.prateleira)}
      ${dado("bi-layers", "Nível", l.nivel != null ? `${l.nivel}º nível` : null)}
      ${dado("bi-pin-map", "Referência", l.referencia)}
    </dl>
    <div class="mapa-acoes">
      <a href="produto.html?id=${id}" class="btn btn-lume w-100"><i class="bi bi-info-circle" aria-hidden="true"></i> Ver produto</a>
      <a href="localizacao.html?id=${id}" class="btn btn-lume-acento w-100"><i class="bi bi-signpost-2" aria-hidden="true"></i> Passo a passo</a>
      ${botaoVendedor(`ajuda.html?setor=${encodeURIComponent(l.setorId ?? "")}&produto=${id}`)}
    </div>`;
}

async function modoKit(problema, setores) {
  // Itens exibidos = itens do kit com as trocas pela alternativa feitas na página do kit.
  const altPorId = new Map();
  const montar = async () => {
    const salvo = lerChecklist(problema.id);
    const marcados = new Set(salvo.marcados);
    const trocas = salvo.trocas;
    const faltam = Object.values(trocas).map(Number).filter((a) => !altPorId.has(a));
    (await Promise.all(faltam.map((a) => getProdutoById(a)))).filter(Boolean).forEach((p) => altPorId.set(p.id, p));
    const itens = problema.itens.map((i) => ({
      chave: i.produto.id,
      tipo: i.tipo,
      produto: altPorId.get(Number(trocas[i.produto.id])) ?? i.produto,
    }));
    return { itens, marcados };
  };

  cabecalho({
    selo: '<i class="bi bi-stars" aria-hidden="true"></i> Rota do Kit Inteligente',
    titulo: `Rota do seu kit para <span class="mapa-titulo-destaque">${escapeHTML(problemaEmFrase(problema))}</span>`,
    sub: "Siga os números do mais perto ao mais longe da entrada. Os itens que você já pegou aparecem com check.",
    legendaSetor: "Setores do kit",
  });
  definirMetadados({ titulo: `Rota do kit: ${problema.titulo}`, descricao: `Rota na loja para ${problemaEmFrase(problema)}: os setores do kit em ordem, a partir da entrada.` });

  async function render() {
    const { itens, marcados } = await montar();
    const ids = new Set(itens.map((i) => i.produto.localizacao?.setorId).filter((s) => s != null));
    const paradas = ordenarSetoresPorRota(setores.filter((s) => ids.has(s.id))).map((setor) => ({
      setor,
      itens: itens.filter((i) => i.produto.localizacao?.setorId === setor.id),
    }));
    const concluidas = paradas.filter((p) => p.itens.every((i) => marcados.has(i.chave))).map((p) => p.setor.id);
    const pegos = itens.filter((i) => marcados.has(i.chave)).length;

    if (paradas[0]) foco = portaDoSetor(paradas[0].setor);
    desenhar(setores, {
      destacados: paradas.map((p) => p.setor.id),
      rota: paradas.map((p) => p.setor.id),
      concluidos: concluidas,
      titulo: `Rota do kit para ${problemaEmFrase(problema)}`,
    });

    painel.innerHTML = `
      <h2 id="mapa-painel-titulo" class="mapa-painel-titulo">Ordem da rota</h2>
      <p class="mapa-painel-resumo"><strong>${pegos} de ${plural(itens.length, "item", "itens")}</strong> já pegos · ${plural(paradas.length, "parada", "paradas")}</p>
      <ol class="mapa-rota-lista list-unstyled">
        ${paradas
          .map(({ setor, itens: doSetor }, i) => {
            const feito = concluidas.includes(setor.id);
            return `
            <li class="mapa-rota-parada ${feito ? "is-feita" : ""}" data-parada="${setor.id}" tabindex="-1">
              <div class="mapa-rota-topo">
                <span class="mapa-rota-num" aria-hidden="true">${feito ? '<i class="bi bi-check-lg"></i>' : i + 1}</span>
                <span class="mapa-rota-nome"><strong>${escapeHTML(setor.nome)}</strong> · Corredor ${escapeHTML(setor.corredor)}</span>
                <span class="mapa-rota-qtd">${plural(doSetor.length, "item", "itens")}</span>
              </div>
              <ul class="mapa-rota-itens list-unstyled">
                ${doSetor
                  .map((item) => {
                    const pego = marcados.has(item.chave);
                    return `
                  <li class="mapa-rota-item ${pego ? "is-pego" : ""}">
                    ${iconeProdutoHTML(item.produto, item.tipo)}
                    <span class="mapa-rota-item-nome">${escapeHTML(item.produto.nome)}</span>
                    ${pego ? '<i class="bi bi-check-circle-fill mapa-rota-check" aria-hidden="true"></i><span class="visually-hidden">(já pego)</span>' : ""}
                  </li>`;
                  })
                  .join("")}
              </ul>
            </li>`;
          })
          .join("")}
      </ol>
      <div class="mapa-acoes">
        <a href="kit.html?id=${encodeURIComponent(problema.id)}" class="btn btn-lume w-100"><i class="bi bi-list-check" aria-hidden="true"></i> Abrir o checklist do kit</a>
        ${botaoVendedor(`ajuda.html?problema=${encodeURIComponent(problema.id)}`)}
      </div>`;
  }

  await render();

  // Clique no setor: leva até o grupo correspondente na lista.
  planta.addEventListener("setor:selecionado", (e) => {
    const alvo = painel.querySelector(`[data-parada="${e.detail.setorId}"]`);
    painel.querySelectorAll(".mapa-rota-parada").forEach((li) => li.classList.toggle("is-selecionada", li === alvo));
    alvo?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  });

  // Checklist alterado em outra aba (kit.html): atualiza mapa e lista.
  window.addEventListener("storage", (e) => {
    if (e.key === `lume:kit:${problema.id}`) render();
  });
}

async function modoGeral(setores, aviso = "") {
  cabecalho({
    titulo: "Mapa da loja",
    sub: "Toque em um setor para ver os produtos que estão nele.",
    legendaSetor: "Setor selecionado",
  });
  foco = null;
  desenhar(setores, { titulo: "Mapa geral da loja com todos os setores" });

  const produtos = await getProdutos().catch(() => []);
  const ordenados = ordenarSetoresPorRota(setores);

  const listaSetores = () => `
    <ul class="mapa-setores list-unstyled">
      ${ordenados
        .map((s) => {
          const qtd = produtos.filter((p) => p.localizacao?.setorId === s.id).length;
          return `<li><button type="button" class="mapa-setor-btn" data-escolher="${s.id}">
            <span class="home-icone home-icone-sm" aria-hidden="true"><i class="bi ${escapeHTML(s.icone)}"></i></span>
            <span><strong>${escapeHTML(s.nome)}</strong><small>Corredor ${escapeHTML(s.corredor)} · ${plural(qtd, "produto", "produtos")}</small></span>
            <i class="bi bi-chevron-right" aria-hidden="true"></i></button></li>`;
        })
        .join("")}
    </ul>`;

  function mostrarInicio() {
    painel.innerHTML = `
      <h2 id="mapa-painel-titulo" class="mapa-painel-titulo">Setores da loja</h2>
      ${aviso ? `<p class="mapa-aviso"><i class="bi bi-info-circle" aria-hidden="true"></i> ${escapeHTML(aviso)}</p>` : ""}
      <p class="mapa-painel-resumo">Escolha um setor no mapa ou na lista.</p>
      ${listaSetores()}
      <div class="mapa-acoes">${botaoVendedor("ajuda.html")}</div>`;
  }

  function mostrarSetor(setorId) {
    const s = setores.find((x) => x.id === setorId);
    if (!s) return;
    mapa?.selecionar(setorId);
    const doSetor = produtos.filter((p) => p.localizacao?.setorId === setorId);
    painel.innerHTML = `
      <button type="button" class="btn mapa-voltar" data-inicio><i class="bi bi-arrow-left" aria-hidden="true"></i> Todos os setores</button>
      <div class="mapa-setor-cab">
        <span class="home-icone" aria-hidden="true"><i class="bi ${escapeHTML(s.icone)}"></i></span>
        <div>
          <h2 id="mapa-painel-titulo" class="mapa-painel-titulo mb-0">${escapeHTML(s.nome)}</h2>
          <span class="mapa-produto-meta">Corredor ${escapeHTML(s.corredor)} · ${plural(doSetor.length, "produto", "produtos")}</span>
        </div>
      </div>
      <ul class="mapa-produtos list-unstyled">
        ${doSetor
          .map(
            (p) => `
          <li><a class="mapa-produto-link" href="mapa.html?produto=${encodeURIComponent(p.id)}">
            ${iconeProdutoHTML(p)}
            <span><strong>${escapeHTML(p.nome)}</strong><small>Prateleira ${escapeHTML(p.localizacao?.prateleira ?? "—")} · ${formatarPreco(p.preco)}</small></span>
            <i class="bi bi-geo-alt" aria-hidden="true"></i>
          </a></li>`,
          )
          .join("") || '<li class="mapa-painel-resumo">Nenhum produto cadastrado neste setor.</li>'}
      </ul>
      <div class="mapa-acoes">${botaoVendedor(`ajuda.html?setor=${encodeURIComponent(setorId)}`)}</div>`;
    painel.querySelector("[data-inicio]").focus({ preventScroll: true });
  }

  painel.addEventListener("click", (e) => {
    const escolher = e.target.closest("[data-escolher]");
    if (escolher) mostrarSetor(Number(escolher.dataset.escolher));
    if (e.target.closest("[data-inicio]")) {
      mapa?.selecionar(null);
      mostrarInicio();
    }
  });
  planta.addEventListener("setor:selecionado", (e) => mostrarSetor(e.detail.setorId));

  mostrarInicio();
}

async function iniciar() {
  try {
    const setores = await getSetores();

    if (params.has("produto")) {
      const produto = await getProdutoById(params.get("produto"));
      if (produto) return modoProduto(produto, setores);
      return modoGeral(setores, "Não encontramos esse produto. Veja o mapa geral da loja.");
    }

    if (params.has("kit")) {
      const problema = await getProblemaById(params.get("kit"));
      if (problema?.itens?.length) return modoKit(problema, setores);
      return modoGeral(setores, "Não encontramos esse kit. Veja o mapa geral da loja.");
    }

    return modoGeral(setores);
  } catch (erro) {
    console.error("[LUME] Falha ao carregar o mapa.", erro);
    document.getElementById("mapa-sub").textContent = "Não foi possível carregar o mapa. Use o botão Chamar vendedor no menu.";
    planta.innerHTML = "";
    painel.innerHTML = `<h2 id="mapa-painel-titulo" class="mapa-painel-titulo">Mapa indisponível</h2>${botaoVendedor("ajuda.html")}`;
  }
}

iniciar();
