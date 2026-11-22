// Página: kit.html — Kit Inteligente: itens, organização por tipo/rota e a rota na loja.
// Fora da "Minha lista" o kit é só consulta (com "Adicionar à minha lista"); na lista, vira checklist.
import { getProblemaById, getSetores, getProdutoById } from "../data.js";
import {
  renderHeader,
  renderBreadcrumb,
  renderFooter,
  renderJornada,
  escapeHTML,
  formatarPreco,
  iconeProdutoHTML,
  badgeDisponibilidade,
  avisarKitAtualizado,
  adicionarKitALista,
  removerKitDaLista,
  kitNaLista,
  problemaEmFrase,
  definirMetadados,
  gravarChecklist,
  lerChecklist,
  plural,
  INICIO,
} from "../components.js";
import { renderStoreMap, ordenarSetoresPorRota } from "../map.js";

/* Voltar contextual: ?de=resultados | solucoes | lista (links do site); sem parâmetro, volta pelo histórico. */
const parametros = new URLSearchParams(location.search);
const origem = parametros.get("de");
const referrerResultados = (() => {
  try {
    const r = new URL(document.referrer);
    return r.origin === location.origin && /\/resultados(\.html)?$/.test(r.pathname) ? r.pathname.split("/").pop() + r.search : null;
  } catch {
    return null;
  }
})();
const VOLTAR =
  origem === "resultados"
    ? { rotulo: "Voltar aos resultados", href: referrerResultados } // href null → history.back()
    : origem === "solucoes"
      ? { rotulo: "Voltar aos kits prontos", href: "solucoes.html" }
      : origem === "lista"
        ? { rotulo: "Voltar à minha lista", href: "lista.html" }
        : { rotulo: "Voltar" };

function trilhaDoKit(titulo) {
  const meio =
    origem === "resultados"
      ? { rotulo: "Resultados", href: referrerResultados ?? undefined }
      : origem === "lista"
        ? { rotulo: "Minha lista", href: "lista.html" }
        : { rotulo: "Kits prontos", href: "solucoes.html" };
  return [INICIO, meio, { rotulo: titulo ? `Kit: ${titulo}` : "Kit" }];
}

// Kit que já está na lista destaca "Minha lista" no menu; senão, "Kits prontos".
renderHeader({ voltar: VOLTAR, ativo: kitNaLista(parametros.get("id")) || origem === "lista" ? "lista" : "kits" });
renderBreadcrumb(trilhaDoKit(), { voltar: VOLTAR });
renderJornada(2);
renderFooter();

const GRUPOS_TIPO = [
  { tipo: "principal", titulo: "Produto principal", icone: "bi-star-fill" },
  { tipo: "ferramenta", titulo: "Ferramentas", icone: "bi-tools" },
  { tipo: "complementar", titulo: "Complementares", icone: "bi-plus-circle" },
  { tipo: "seguranca", titulo: "Segurança", icone: "bi-shield-check" },
];

const conteudo = document.getElementById("kit-conteudo");
const barra = document.getElementById("kit-barra");

/** "Corr. 04 · Prat. A" */
const localCurto = (l) => (l ? `Corr. ${l.corredor}${l.prateleira ? ` · Prat. ${l.prateleira}` : ""}` : "");

const estado = {
  problema: null,
  setores: [],
  alternativas: new Map(), // id do produto alternativo → produto
  itens: [], // { chave, tipo, motivo, original, produto, trocado }
  marcados: new Set(), // chaves (id do produto original do item)
  trocas: {}, // chave → id da alternativa escolhida
  modo: "tipo",
  naLista: false, // fora da lista: só consulta (sem checklist)
  areaParede: null, // m² da calculadora de tinta (vem de ?area= quando a IA detectou a medida)
  areaDetectada: false,
};

const areaDaUrl = Number(parametros.get("area"));
if (areaDaUrl > 0 && areaDaUrl <= 1000) {
  estado.areaParede = areaDaUrl;
  estado.areaDetectada = true;
}

/** Grava o checklist — só para kits na "Minha lista" (na consulta, as trocas ficam só nesta visita). */
function salvar() {
  if (!estado.naLista) return;
  gravarChecklist(estado.problema.id, {
    marcados: estado.marcados,
    trocas: estado.trocas,
    total: estado.problema.itens?.length ?? 0,
  });
  avisarKitAtualizado();
}

/** Recalcula os itens exibidos aplicando as trocas pela alternativa. */
function montarItens() {
  estado.itens = (estado.problema.itens ?? []).map((item) => {
    const chave = item.produto.id;
    const alternativa = estado.alternativas.get(Number(estado.trocas[chave]));
    return {
      chave,
      tipo: item.tipo,
      motivo: item.motivo,
      original: item.produto,
      produto: alternativa ?? item.produto,
      trocado: Boolean(alternativa),
    };
  });
}

function resumo() {
  const setores = new Set(estado.itens.map((i) => i.produto.localizacao?.setorId).filter((s) => s != null));
  const total = estado.itens.reduce((soma, i) => soma + (Number(i.produto.preco) || 0), 0);
  const marcados = estado.itens.filter((i) => estado.marcados.has(i.chave)).length;
  return { qtd: estado.itens.length, setores: setores.size, total, marcados };
}

/** Setores do kit na ordem da rota (mais perto da entrada primeiro), com os itens de cada um. */
function paradasDaRota() {
  const ids = new Set(estado.itens.map((i) => i.produto.localizacao?.setorId).filter((s) => s != null));
  return ordenarSetoresPorRota(estado.setores.filter((s) => ids.has(s.id))).map((setor) => ({
    setor,
    itens: estado.itens.filter((i) => i.produto.localizacao?.setorId === setor.id),
  }));
}

function cabecalhoHTML(problema) {
  return `
    <div class="kit-cabecalho">
      <span class="kit-selo"><i class="bi bi-stars" aria-hidden="true"></i> Kit Inteligente</span>
      <div class="kit-titulo-linha">
        <span class="home-icone kit-titulo-icone" aria-hidden="true"><i class="bi ${escapeHTML(problema.icone)}"></i></span>
        <h1 class="kit-titulo">Seu kit para <span class="kit-titulo-destaque">${escapeHTML(problemaEmFrase(problema))}</span></h1>
      </div>
      <p class="kit-sub">Tudo o que você precisa para resolver, sem voltar à loja por um item esquecido.</p>
      <ul class="kit-pilulas list-unstyled" id="kit-pilulas"></ul>
      ${estado.naLista ? progressoHTML() : adicionarHTML()}
      ${tintaHTML()}
    </div>`;
}

/* ---- Calculadora de tinta (kits com produto que informa rendimentoM2PorLitro) ---- */
const DEMAOS = 2;
const formatarLitros = (n) => n.toLocaleString("pt-BR", { maximumFractionDigits: 1 });

const tintaDoKit = () => estado.itens.find((i) => Number(i.produto.rendimentoM2PorLitro) > 0)?.produto ?? null;

/** litros = área × demãos ÷ rendimento (m² por litro); latas sempre arredondadas para cima. */
function calcularTinta(area, tinta) {
  if (!(area > 0)) return null;
  const litros = (area * DEMAOS) / Number(tinta.rendimentoM2PorLitro);
  const volume = Number(tinta.volumeLitros) || 0;
  return { litros, latas: volume ? Math.ceil(litros / volume) : null, volume };
}

function textoTinta(area, tinta) {
  const conta = calcularTinta(area, tinta);
  if (!conta) return "Informe a área da parede para calcular.";
  const latas = conta.latas
    ? ` (${plural(conta.latas, "lata", "latas")} de ${formatarLitros(conta.volume)} L)`
    : "";
  return `Você vai precisar de aprox. <strong>${formatarLitros(conta.litros)} L</strong>${latas}.`;
}

function tintaHTML() {
  const tinta = tintaDoKit();
  if (!tinta) return "";
  const area = estado.areaParede;
  return `
      <section class="kit-tinta" aria-labelledby="kit-tinta-titulo">
        <h2 class="kit-tinta-titulo" id="kit-tinta-titulo"><i class="bi bi-calculator" aria-hidden="true"></i> Calcule a tinta</h2>
        <div class="kit-tinta-linha">
          <label for="kit-tinta-area" class="kit-tinta-rotulo">Área da parede (m²)</label>
          <input type="number" id="kit-tinta-area" class="form-control kit-tinta-campo" min="0.5" max="1000" step="0.5"
                 inputmode="decimal" placeholder="Ex.: 12" value="${area ?? ""}" aria-describedby="kit-tinta-nota">
        </div>
        <p class="kit-tinta-resultado" id="kit-tinta-resultado" aria-live="polite">${textoTinta(area, tinta)}</p>
        <p class="kit-tinta-nota" id="kit-tinta-nota">${
          estado.areaDetectada ? "Área que o LUME identificou na sua descrição; ajuste se precisar. " : ""
        }Conta com ${DEMAOS} demãos e rendimento de ${formatarLitros(Number(tinta.rendimentoM2PorLitro))} m² por litro (${escapeHTML(tinta.nome)}).</p>
      </section>`;
}

/** Fora da lista: chamada para adicionar (o checklist só aparece depois). */
function adicionarHTML() {
  return `
      <div class="kit-adicionar">
        <button type="button" class="btn btn-lume-acento btn-lg kit-adicionar-btn" id="kit-adicionar">
          <i class="bi bi-plus-lg" aria-hidden="true"></i> Adicionar à minha lista
        </button>
        <p class="kit-adicionar-texto">Na lista, você marca o que já pegou e vê o que falta enquanto anda pela loja.</p>
      </div>`;
}

function progressoHTML() {
  return `
      <p class="kit-na-lista"><i class="bi bi-check-circle-fill" aria-hidden="true"></i> Na sua lista
        <a href="lista.html" class="kit-na-lista-link">Ver minha lista</a></p>
      <div class="kit-progresso">
        <div class="kit-progresso-topo">
          <span id="kit-progresso-texto"></span>
          <span class="kit-progresso-pct" id="kit-progresso-pct" aria-hidden="true"></span>
        </div>
        <div class="kit-progresso-barra" id="kit-progresso-barra" role="progressbar" aria-label="Itens já pegos" aria-valuemin="0">
          <span></span>
        </div>
      </div>`;
}

function rotaHTML(problema) {
  return `
    <aside class="kit-rota" aria-labelledby="kit-rota-titulo">
      <button type="button" class="kit-rota-toggle" id="kit-rota-toggle" aria-expanded="false" aria-controls="kit-rota-corpo">
        <span class="home-icone home-icone-sm" aria-hidden="true"><i class="bi bi-signpost-split"></i></span>
        <span class="kit-rota-toggle-texto"><strong>Ver rota na loja</strong><small id="kit-rota-toggle-resumo"></small></span>
        <i class="bi bi-chevron-down kit-rota-chevron" aria-hidden="true"></i>
      </button>
      <h2 id="kit-rota-titulo" class="kit-rota-titulo">Sua rota na loja</h2>
      <div id="kit-rota-corpo" class="kit-rota-corpo">
        <div class="kit-mapa" id="kit-mapa"></div>
        <ol class="kit-rota-lista list-unstyled" id="kit-rota-lista"></ol>
        <a href="mapa.html?kit=${encodeURIComponent(problema.id)}" class="btn btn-lume-outline w-100">
          <i class="bi bi-map" aria-hidden="true"></i> Abrir mapa completo
        </a>
      </div>
    </aside>`;
}

function listaHTML() {
  return `
    <section class="kit-lista" aria-label="Itens do kit">
      <div class="kit-lista-topo">
        <div class="btn-group kit-modo" role="group" aria-label="Organizar a lista">
          <button type="button" class="btn kit-modo-btn" data-modo="tipo" aria-pressed="${estado.modo === "tipo"}"><i class="bi bi-grid" aria-hidden="true"></i> Por tipo</button>
          <button type="button" class="btn kit-modo-btn" data-modo="rota" aria-pressed="${estado.modo === "rota"}"><i class="bi bi-signpost-split" aria-hidden="true"></i> Por rota na loja</button>
        </div>
        <div class="kit-lista-acoes">
          <button type="button" class="btn kit-link" id="kit-compartilhar"><i class="bi bi-share" aria-hidden="true"></i> Compartilhar ${estado.naLista ? "lista" : "kit"}</button>
          ${estado.naLista ? `<button type="button" class="btn kit-link kit-link-remover" id="kit-remover"><i class="bi bi-trash3" aria-hidden="true"></i> Remover da lista</button>` : ""}
        </div>
      </div>
      <div id="kit-grupos"></div>
    </section>`;
}

function itemHTML(item) {
  const { chave, tipo, motivo, produto, original, trocado } = item;
  const marcado = estado.marcados.has(chave);
  const id = encodeURIComponent(produto.id);
  const idCheck = `kit-chk-${chave}`;
  const local = localCurto(produto.localizacao);
  const alternativa = !trocado && !original.disponivel ? estado.alternativas.get(original.alternativaId) : null;

  const comCheck = estado.naLista;
  return `
    <li class="kit-item ${comCheck && marcado ? "is-marcado" : ""}" data-chave="${chave}">
      <div class="kit-item-linha ${comCheck ? "" : "sem-check"}">
        ${
          comCheck
            ? `<label class="kit-check-area" for="${idCheck}">
                 <input type="checkbox" class="kit-check" id="${idCheck}" data-check="${chave}" ${marcado ? "checked" : ""} aria-checked="${marcado}">
               </label>`
            : ""
        }
        ${iconeProdutoHTML(produto, tipo)}
        <div class="kit-item-texto">
          <div class="kit-item-nome-linha">
            ${
              comCheck
                ? `<label class="kit-item-nome" for="${idCheck}"><span class="visually-hidden">Já peguei: </span>${escapeHTML(produto.nome)}</label>`
                : `<span class="kit-item-nome">${escapeHTML(produto.nome)}</span>`
            }
            ${produto.disponivel ? "" : badgeDisponibilidade(false)}
          </div>
          ${produto.descricaoSimples ? `<p class="kit-item-desc">${escapeHTML(produto.descricaoSimples)}</p>` : ""}
          ${motivo ? `<p class="kit-item-motivo"><strong>Por que levar:</strong> ${escapeHTML(motivo)}</p>` : ""}
          ${
            trocado
              ? `<p class="kit-item-trocado"><i class="bi bi-arrow-repeat" aria-hidden="true"></i>
                   <span>No lugar de ${escapeHTML(original.nome)} (em falta).</span>
                   <button type="button" class="kit-desfazer" data-desfazer="${chave}">Desfazer</button></p>`
              : ""
          }
        </div>
        <div class="kit-item-valor">
          <span class="kit-item-preco">${formatarPreco(produto.preco)}</span>
          ${local ? `<span class="kit-item-local"><i class="bi bi-geo-alt" aria-hidden="true"></i>${escapeHTML(local)}</span>` : ""}
        </div>
        <div class="kit-item-acoes-celular">
          <a href="produto.html?id=${id}&kit=${encodeURIComponent(estado.problema.id)}" class="btn btn-sm btn-lume-outline">Detalhes<span class="visually-hidden">: ${escapeHTML(produto.nome)}</span></a>
          <a href="localizacao.html?id=${id}&kit=${encodeURIComponent(estado.problema.id)}" class="btn btn-sm btn-lume"><i class="bi bi-geo-alt" aria-hidden="true"></i> Onde está<span class="visually-hidden">: ${escapeHTML(produto.nome)}</span></a>
        </div>
        <div class="dropdown kit-item-menu">
          <button type="button" class="btn kit-item-menu-btn" data-bs-toggle="dropdown" aria-expanded="false" aria-label="Mais ações para ${escapeHTML(produto.nome)}">
            <i class="bi bi-three-dots-vertical" aria-hidden="true"></i>
          </button>
          <ul class="dropdown-menu dropdown-menu-end">
            <li><a class="dropdown-item" href="produto.html?id=${id}&kit=${encodeURIComponent(estado.problema.id)}"><i class="bi bi-info-circle" aria-hidden="true"></i> Detalhes</a></li>
            <li><a class="dropdown-item" href="localizacao.html?id=${id}&kit=${encodeURIComponent(estado.problema.id)}"><i class="bi bi-geo-alt" aria-hidden="true"></i> Onde está</a></li>
          </ul>
        </div>
      </div>
      ${
        alternativa
          ? `<div class="kit-alt">
               <p class="kit-alt-rotulo"><i class="bi bi-lightbulb" aria-hidden="true"></i> Sugerimos esta alternativa</p>
               <div class="kit-alt-linha">
                 ${iconeProdutoHTML(alternativa, tipo)}
                 <div class="kit-alt-texto">
                   <strong>${escapeHTML(alternativa.nome)}</strong>
                   ${alternativa.localizacao ? `<span><i class="bi bi-geo-alt" aria-hidden="true"></i> ${escapeHTML(localCurto(alternativa.localizacao))}</span>` : ""}
                 </div>
                 <span class="kit-alt-preco">${formatarPreco(alternativa.preco)}</span>
                 <button type="button" class="btn btn-lume kit-alt-trocar" data-trocar="${chave}">
                   <i class="bi bi-arrow-repeat" aria-hidden="true"></i> Trocar pela alternativa
                 </button>
               </div>
             </div>`
          : ""
      }
    </li>`;
}

function grupoHTML({ titulo, icone, rotuloExtra, itens }, indice) {
  return `
    <section class="kit-grupo" aria-labelledby="kit-grupo-${indice}">
      <h2 class="kit-grupo-titulo" id="kit-grupo-${indice}">
        <span class="kit-grupo-icone" aria-hidden="true">${icone}</span>
        <span>${escapeHTML(titulo)}</span>
        ${rotuloExtra ? `<span class="kit-grupo-extra">${escapeHTML(rotuloExtra)}</span>` : ""}
        <span class="kit-grupo-qtd">${plural(itens.length, "item", "itens")}</span>
      </h2>
      <ul class="kit-itens list-unstyled">${itens.map(itemHTML).join("")}</ul>
    </section>`;
}

function renderGrupos() {
  let grupos;
  if (estado.modo === "rota") {
    grupos = paradasDaRota().map(({ setor, itens }, i) => ({
      titulo: setor.nome,
      icone: `<span class="kit-grupo-num">${i + 1}</span>`,
      rotuloExtra: `Corredor ${setor.corredor}`,
      itens,
    }));
    const semLocal = estado.itens.filter((i) => i.produto.localizacao?.setorId == null);
    if (semLocal.length) grupos.push({ titulo: "Sem localização", icone: '<i class="bi bi-question-circle"></i>', itens: semLocal });
  } else {
    grupos = GRUPOS_TIPO.map((g) => ({
      titulo: g.titulo,
      icone: `<i class="bi ${g.icone}"></i>`,
      itens: estado.itens.filter((i) => i.tipo === g.tipo),
    })).filter((g) => g.itens.length);
  }
  document.getElementById("kit-grupos").innerHTML = grupos.map(grupoHTML).join("");
}

function renderRota() {
  const paradas = paradasDaRota();
  const concluidas = paradas
    .filter(({ itens }) => itens.length && itens.every((i) => estado.marcados.has(i.chave)))
    .map(({ setor }) => setor.id);

  renderStoreMap(document.getElementById("kit-mapa"), {
    setores: estado.setores,
    destacados: paradas.map(({ setor }) => setor.id),
    rota: paradas.map(({ setor }) => setor.id),
    concluidos: concluidas,
    compacto: true,
    titulo: `Mapa da loja com a rota: ${paradas.map(({ setor }, i) => `${i + 1}. ${setor.nome}`).join(", ")}`,
  });

  document.getElementById("kit-rota-lista").innerHTML = paradas
    .map(({ setor, itens }, i) => {
      const feito = concluidas.includes(setor.id);
      return `
        <li class="kit-rota-parada ${feito ? "is-feita" : ""}">
          <span class="kit-rota-num" aria-hidden="true">${feito ? '<i class="bi bi-check-lg"></i>' : i + 1}</span>
          <span class="kit-rota-texto">
            <strong>${escapeHTML(setor.nome)} · Corredor ${escapeHTML(setor.corredor)}</strong>
            <span>${plural(itens.length, "item", "itens")}${feito ? " · tudo pego" : ""}</span>
          </span>
          ${feito ? '<span class="visually-hidden">(concluído)</span>' : ""}
        </li>`;
    })
    .join("");

  document.getElementById("kit-rota-toggle-resumo").textContent =
    `${plural(paradas.length, "parada", "paradas")} · ${paradas.map(({ setor }) => setor.nome).join(" → ")}`;
}

function renderProgresso({ anunciar = false } = {}) {
  const r = resumo();
  const pct = r.qtd ? Math.round((r.marcados / r.qtd) * 100) : 0;

  document.getElementById("kit-pilulas").innerHTML = `
    <li class="kit-pilula"><span class="kit-pilula-icone" aria-hidden="true"><i class="bi bi-box-seam"></i></span><span><strong>${r.qtd}</strong> ${r.qtd === 1 ? "item" : "itens"}</span></li>
    <li class="kit-pilula"><span class="kit-pilula-icone" aria-hidden="true"><i class="bi bi-signpost-split"></i></span><span><strong>${r.setores}</strong> ${r.setores === 1 ? "setor" : "setores"}</span></li>
    <li class="kit-pilula"><span class="kit-pilula-icone" aria-hidden="true"><i class="bi bi-receipt"></i></span><span><strong>${formatarPreco(r.total)}</strong> estimado</span></li>`;

  const texto = `${r.marcados} de ${plural(r.qtd, "item", "itens")} pegos`;
  const progresso = document.getElementById("kit-progresso-barra");
  if (progresso) {
    document.getElementById("kit-progresso-texto").textContent = texto;
    document.getElementById("kit-progresso-pct").textContent = `${pct}%`;
    progresso.setAttribute("aria-valuemax", String(r.qtd));
    progresso.setAttribute("aria-valuenow", String(r.marcados));
    progresso.setAttribute("aria-valuetext", texto);
    progresso.querySelector("span").style.width = `${pct}%`;
    progresso.classList.toggle("is-completo", r.qtd > 0 && r.marcados === r.qtd);
  }

  document.getElementById("kit-barra-resumo").innerHTML = estado.naLista
    ? `<strong>${r.marcados}/${r.qtd}</strong> itens · ${formatarPreco(r.total)}`
    : `<strong>${r.qtd}</strong> ${r.qtd === 1 ? "item" : "itens"} · ${formatarPreco(r.total)}`;

  if (anunciar) document.getElementById("kit-anuncio").textContent = texto;
  return r;
}

function renderTudo() {
  renderGrupos();
  renderRota();
  renderProgresso();
}

let acaoDoAviso = null;

/**
 * Mostra um aviso. Com `acao` ({ rotulo, aoClicar }), o aviso ganha um botão (ex.: "Desfazer")
 * e fica mais tempo na tela.
 */
function avisar(texto, { festa = false, acao = null } = {}) {
  const el = document.getElementById("kit-toast");
  document.getElementById("kit-toast-texto").textContent = texto;
  el.classList.toggle("kit-toast--festa", festa);
  acaoDoAviso = acao?.aoClicar ?? null;
  const botao = document.getElementById("kit-toast-acao");
  botao.hidden = !acao;
  if (acao) botao.textContent = acao.rotulo;
  const Toast = window.bootstrap?.Toast;
  if (Toast) {
    Toast.getInstance(el)?.dispose(); // recria para aplicar o novo delay
    new Toast(el, { delay: acao ? 6000 : festa ? 5000 : 3000 }).show();
  } else document.getElementById("kit-anuncio").textContent = texto;
}

/** Redesenha o kit no outro modo (consulta ↔ lista), mantendo a organização escolhida. */
function trocarModoLista(naLista) {
  estado.naLista = naLista;
  renderKit();
}

/** "Adicionar à minha lista": o kit entra na lista e a página vira checklist. */
function adicionarALista() {
  estado.marcados.clear();
  trocarModoLista(true);
  adicionarKitALista(estado.problema.id);
  salvar(); // grava total e trocas já escolhidas (badge de "Minha lista")
  conteudo.querySelector("[data-check]")?.focus();
  document.getElementById("kit-anuncio").textContent = `Kit ${estado.problema.titulo} adicionado à sua lista. Marque os itens conforme pegar.`;
  avisar("Kit adicionado à sua lista", { acao: { rotulo: "Ver lista", aoClicar: () => (location.href = "lista.html") } });
}

/** "Remover da lista": o kit volta a ser só consulta; o aviso permite desfazer. */
function removerDaLista() {
  const marcadosAntes = new Set(estado.marcados);
  const desfazerRemocao = removerKitDaLista(estado.problema.id);
  trocarModoLista(false);
  document.getElementById("kit-adicionar")?.focus();
  avisar("Kit removido da sua lista", {
    acao: {
      rotulo: "Desfazer",
      aoClicar: () => {
        desfazerRemocao();
        estado.marcados = marcadosAntes;
        trocarModoLista(true);
        document.getElementById("kit-remover")?.focus();
        document.getElementById("kit-anuncio").textContent = `Kit ${estado.problema.titulo} de volta à sua lista.`;
      },
    },
  });
}

function alternarMarcacao(chave, marcado) {
  const antes = resumo();
  if (marcado) estado.marcados.add(chave);
  else estado.marcados.delete(chave);
  salvar();

  // Atualiza só a linha (sem redesenhar a lista, para manter o foco no checkbox).
  const linha = conteudo.querySelector(`.kit-item[data-chave="${chave}"]`);
  linha?.classList.toggle("is-marcado", marcado);
  linha?.querySelector("[data-check]")?.setAttribute("aria-checked", String(marcado));

  renderRota();
  const depois = renderProgresso({ anunciar: true });
  if (depois.qtd && depois.marcados === depois.qtd && antes.marcados < antes.qtd) {
    avisar("Kit completo! Agora é só passar no caixa.", { festa: true });
  }
}

function textoCompartilhar() {
  const linhas = estado.itens.map((i) => {
    const l = i.produto.localizacao;
    const onde = l ? ` — Corredor ${l.corredor}${l.prateleira ? `, prateleira ${l.prateleira}` : ""}` : "";
    return `${estado.marcados.has(i.chave) ? "✓" : "•"} ${i.produto.nome}${onde}`;
  });
  return `Kit LUME — ${estado.problema.titulo}\n${linhas.join("\n")}`;
}

async function copiarTexto(texto) {
  try {
    await navigator.clipboard.writeText(texto);
    return true;
  } catch {
    // Alternativa para navegadores sem a API de área de transferência.
    const area = document.createElement("textarea");
    area.value = texto;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.append(area);
    area.select();
    const ok = document.execCommand?.("copy") ?? false;
    area.remove();
    return ok;
  }
}

async function compartilhar() {
  const texto = textoCompartilhar();
  if (navigator.share) {
    try {
      await navigator.share({ title: `Kit LUME — ${estado.problema.titulo}`, text: texto });
      return;
    } catch (erro) {
      if (erro?.name === "AbortError") return; // o cliente cancelou
      // qualquer outro erro: cai para copiar
    }
  }
  avisar((await copiarTexto(texto)) ? "Lista copiada" : "Não foi possível copiar a lista");
}

/** Eventos ligados uma única vez (delegação em #kit-conteudo e o "Desfazer" do aviso). */
function ligarEventosFixos() {
  conteudo.addEventListener("change", (e) => {
    const check = e.target.closest("[data-check]");
    if (check) alternarMarcacao(Number(check.dataset.check), check.checked);
  });

  // Calculadora de tinta: recalcula a cada tecla (o valor fica no estado e sobrevive aos redesenhos).
  conteudo.addEventListener("input", (e) => {
    if (e.target.id !== "kit-tinta-area") return;
    const valor = Number(String(e.target.value).replace(",", "."));
    estado.areaParede = valor > 0 ? Math.min(valor, 1000) : null;
    const tinta = tintaDoKit();
    if (tinta) document.getElementById("kit-tinta-resultado").innerHTML = textoTinta(estado.areaParede, tinta);
  });

  conteudo.addEventListener("click", (e) => {
    const trocar = e.target.closest("[data-trocar]");
    if (trocar) {
      const chave = Number(trocar.dataset.trocar);
      const original = estado.itens.find((i) => i.chave === chave)?.original;
      estado.trocas[chave] = original.alternativaId;
      salvar();
      montarItens();
      renderTudo();
      conteudo.querySelector(`.kit-item[data-chave="${chave}"] [data-check]`)?.focus();
      avisar("Item trocado pela alternativa");
      return;
    }
    const desfazer = e.target.closest("[data-desfazer]");
    if (desfazer) {
      const chave = Number(desfazer.dataset.desfazer);
      delete estado.trocas[chave];
      salvar();
      montarItens();
      renderTudo();
      conteudo.querySelector(`[data-trocar="${chave}"]`)?.focus();
    }
  });

  document.getElementById("kit-toast-acao").addEventListener("click", () => {
    const acao = acaoDoAviso;
    acaoDoAviso = null;
    window.bootstrap?.Toast.getInstance(document.getElementById("kit-toast"))?.hide();
    acao?.();
  });

  document.getElementById("kit-barra-adicionar").addEventListener("click", adicionarALista);
}

/** Eventos dos botões que são redesenhados junto com o kit. */
function ligarEventosDoKit() {
  conteudo.querySelectorAll("[data-modo]").forEach((botao) =>
    botao.addEventListener("click", () => {
      if (estado.modo === botao.dataset.modo) return;
      estado.modo = botao.dataset.modo;
      conteudo.querySelectorAll("[data-modo]").forEach((b) => b.setAttribute("aria-pressed", String(b === botao)));
      renderGrupos();
    }),
  );

  document.getElementById("kit-remover")?.addEventListener("click", removerDaLista);
  document.getElementById("kit-adicionar")?.addEventListener("click", adicionarALista);

  document.getElementById("kit-compartilhar").addEventListener("click", compartilhar);

  const toggle = document.getElementById("kit-rota-toggle");
  toggle.addEventListener("click", () => {
    const aberto = toggle.getAttribute("aria-expanded") !== "true";
    toggle.setAttribute("aria-expanded", String(aberto));
    document.getElementById("kit-rota-corpo").classList.toggle("is-aberto", aberto);
  });
}

function renderKit() {
  const { problema } = estado;
  conteudo.innerHTML = `
    <div class="kit-layout">
      <div class="kit-area-cabecalho">${cabecalhoHTML(problema)}</div>
      <div class="kit-area-rota">${rotaHTML(problema)}</div>
      <div class="kit-area-lista">${listaHTML()}</div>
    </div>`;

  definirMetadados({ titulo: `Kit: ${problema.titulo}`, descricao: `Kit Inteligente para ${problemaEmFrase(problema)}: todos os itens, com checklist e a rota na loja.` });
  renderBreadcrumb(trilhaDoKit(problema.titulo), { voltar: VOLTAR });
  document.getElementById("kit-barra-mapa").href = `mapa.html?kit=${encodeURIComponent(problema.id)}`;
  document.getElementById("kit-barra-ajuda").href = `ajuda.html?problema=${encodeURIComponent(problema.id)}`;
  // Barra: na consulta, "Adicionar à lista" no lugar de "Ver no mapa" (o mapa continua no painel de rota).
  document.getElementById("kit-barra-adicionar").hidden = estado.naLista;
  document.getElementById("kit-barra-mapa").hidden = !estado.naLista;
  barra.hidden = false;

  renderTudo();
  ligarEventosDoKit();
}

function renderNaoEncontrado() {
  conteudo.innerHTML = `
    <section class="kit-vazio">
      <span class="kit-vazio-icone" aria-hidden="true"><i class="bi bi-box-seam"></i></span>
      <h1 class="kit-vazio-titulo">Kit não encontrado</h1>
      <p class="kit-vazio-texto">O link pode estar incompleto ou o kit não existe mais. Conte o que você precisa resolver e montamos um kit novo.</p>
      <div class="kit-vazio-acoes">
        <a href="buscar.html" class="btn btn-lume-acento btn-lg"><i class="bi bi-chat-dots" aria-hidden="true"></i> Descrever meu problema</a>
        <a href="solucoes.html" class="btn btn-lume-outline btn-lg"><i class="bi bi-box-seam" aria-hidden="true"></i> Ver kits prontos</a>
      </div>
    </section>`;
  definirMetadados({ titulo: "Kit não encontrado" });
  barra.hidden = true;
}

async function iniciar() {
  const id = new URLSearchParams(location.search).get("id");
  try {
    const [problema, setores] = await Promise.all([getProblemaById(id), getSetores()]);
    if (!problema || !problema.itens?.length) return renderNaoEncontrado();

    const idsAlternativas = [
      ...new Set(problema.itens.filter((i) => !i.produto.disponivel && i.produto.alternativaId).map((i) => i.produto.alternativaId)),
    ];
    const alternativas = (await Promise.all(idsAlternativas.map((a) => getProdutoById(a)))).filter(Boolean);

    estado.problema = problema;
    estado.setores = setores;
    estado.alternativas = new Map(alternativas.map((p) => [p.id, p]));

    // Checklist salvo só vale para kits na lista (fora dela, o kit abre limpo, só para consulta).
    estado.naLista = kitNaLista(problema.id);
    const salvo = estado.naLista ? lerChecklist(estado.problema.id) : { marcados: [], trocas: {} };
    const chavesValidas = new Set(problema.itens.map((i) => i.produto.id));
    estado.marcados = new Set(salvo.marcados.filter((c) => chavesValidas.has(c)));
    estado.trocas = Object.fromEntries(
      Object.entries(salvo.trocas).filter(([c, alt]) => chavesValidas.has(Number(c)) && estado.alternativas.has(Number(alt))),
    );

    salvar(); // na lista: grava o total de itens (badge de "Minha lista")
    montarItens();
    ligarEventosFixos();
    renderKit();
  } catch (erro) {
    console.error("[LUME] Falha ao carregar o kit.", erro);
    renderNaoEncontrado();
  } finally {
    conteudo.setAttribute("aria-busy", "false");
  }
}

iniciar();
