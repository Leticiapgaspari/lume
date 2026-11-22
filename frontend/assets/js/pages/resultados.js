// Página: resultados.html — "Receba o kit": o que o LUME entendeu e os produtos recomendados.
// A decisão da IA define o que aparece: "confiante" → kit; "duvida" → o cliente escolhe entre 2 opções;
// "nao_reconhecido" → sugestões. ?problema=<id> mostra o problema escolhido pelo cliente.
import { buscar, getProblemaById, getProblemas, getProdutoById } from "../data.js";
import { nivelConfianca as nivelPorPontos } from "../search.js";
import { nivelConfianca as nivelPorProbabilidade } from "../ia/ia.js";
import { registrarSessao, salvarBuscaRecente } from "../session.js";
import {
  renderHeader,
  renderBreadcrumb,
  renderFooter,
  renderJornada,
  escapeHTML,
  formatarPreco,
  productCardHTML,
  cardProblemaHTML,
  problemaEmFrase,
  definirMetadados,
  destacarPalavras,
  textoCorrecoes,
  entidadesHTML,
  plural,
  INICIO,
} from "../components.js";

/** "Voltar à busca" (com o texto pesquisado) no chevron do celular e na linha de contexto. */
const voltarParaBusca = (q) => ({ rotulo: "Voltar à busca", href: `buscar.html?q=${encodeURIComponent(q)}` });
function trilha(q) {
  return [
    INICIO,
    { rotulo: "Descrever problema", href: voltarParaBusca(q).href },
    { rotulo: "Resultados" },
  ];
}
function atualizarContexto(q) {
  const voltar = voltarParaBusca(q);
  renderBreadcrumb(trilha(q), { voltar });
  const chevron = document.querySelector(".lume-header-voltar");
  if (chevron) chevron.setAttribute("href", voltar.href);
}
const parametros = new URLSearchParams(location.search);
const qDaUrl = String(parametros.get("q") ?? "").replace(/\s+/g, " ").trim();
renderHeader({ voltar: voltarParaBusca(qDaUrl) });
renderBreadcrumb(trilha(qDaUrl), { voltar: voltarParaBusca(qDaUrl) });
renderJornada(2);
renderFooter();

const LIMITE = 150;
/** "Não reconhecido": só sugere hipóteses claramente acima do acaso (6 intenções → ~17% cada). */
const PROBABILIDADE_SUGESTAO = 0.22;
/** Resultado confiante: outras hipóteses com chance real entram em "Também pode ser". */
const PROBABILIDADE_TAMBEM_PODE_SER = 0.1;
const FILTROS = [
  { tipo: "principal", rotulo: "Principal" },
  { tipo: "ferramenta", rotulo: "Ferramentas" },
  { tipo: "complementar", rotulo: "Complementares" },
  { tipo: "seguranca", rotulo: "Segurança" },
];

const conteudo = document.getElementById("res-conteudo");
const esqueleto = conteudo.innerHTML; // reaproveitado ao refazer a busca nesta página
const barra = document.getElementById("res-barra");

const limparTexto = (texto) => String(texto ?? "").replace(/\s+/g, " ").trim().slice(0, LIMITE);
const idValido = (v) => (v != null && /^\d+$/.test(String(v)) ? Number(v) : null);

/** Busca atual: texto e resultado da IA (usados quando o cliente escolhe uma opção). */
const atual = { q: "", ia: null };

/** Campos da IA guardados em cada sessão (para o retreino futuro). */
function camposIA(ia) {
  if (!ia) return {};
  return {
    iaHipoteseId: ia.hipoteses[0]?.problemaId ?? null,
    iaDecisao: ia.decisao,
    iaProbabilidade: Math.round((ia.hipoteses[0]?.probabilidade ?? 0) * 100) / 100,
    iaModo: ia.modo,
  };
}

/** Link do kit, levando a área detectada (para a calculadora de tinta). */
function urlKit(problemaId, ia) {
  const area = ia?.entidades?.areaM2;
  return `kit.html?id=${encodeURIComponent(problemaId)}&de=resultados${area ? `&area=${encodeURIComponent(area)}` : ""}`;
}

function escreveuHTML(q, { escuro = false } = {}) {
  return `
    <div class="res-escreveu ${escuro ? "res-escreveu--escuro" : ""}" data-escreveu>
      <p class="res-escreveu-linha" data-escreveu-linha>
        <span class="res-escreveu-rotulo">Você escreveu:</span>
        <q class="res-escreveu-texto">${escapeHTML(q)}</q>
        <button type="button" class="res-editar" data-editar aria-label="Editar o texto da busca">
          <i class="bi bi-pencil" aria-hidden="true"></i><span>Editar</span>
        </button>
      </p>
      <form class="res-editar-form" data-editar-form hidden novalidate role="search">
        <label class="visually-hidden" for="res-editar-campo">Edite o que você precisa resolver</label>
        <input id="res-editar-campo" class="form-control res-editar-campo" type="text" maxlength="${LIMITE}"
               value="${escapeHTML(q)}" autocomplete="off" enterkeyhint="search" aria-describedby="res-editar-erro">
        <button type="submit" class="btn btn-lume-acento res-editar-ok"><i class="bi bi-search" aria-hidden="true"></i><span>Buscar</span></button>
        <button type="button" class="btn res-editar-cancelar" data-cancelar aria-label="Cancelar edição"><i class="bi bi-x-lg" aria-hidden="true"></i></button>
        <p id="res-editar-erro" class="res-editar-erro" hidden>Conte rapidinho o que você precisa resolver.</p>
      </form>
    </div>`;
}

function ligarEdicao() {
  const bloco = conteudo.querySelector("[data-escreveu]");
  if (!bloco) return;
  const linha = bloco.querySelector("[data-escreveu-linha]");
  const form = bloco.querySelector("[data-editar-form]");
  const campo = form.querySelector("input");
  const erro = form.querySelector(".res-editar-erro");

  const abrir = () => {
    linha.hidden = true;
    form.hidden = false;
    campo.focus();
    campo.select();
  };
  const fechar = () => {
    form.hidden = true;
    linha.hidden = false;
    erro.hidden = true;
    campo.removeAttribute("aria-invalid");
    bloco.querySelector("[data-editar]").focus();
  };

  bloco.querySelector("[data-editar]").addEventListener("click", abrir);
  form.querySelector("[data-cancelar]").addEventListener("click", fechar);
  campo.addEventListener("keydown", (e) => {
    if (e.key === "Escape") fechar();
  });
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const novo = limparTexto(campo.value);
    if (!novo) {
      erro.hidden = false;
      campo.setAttribute("aria-invalid", "true");
      campo.focus();
      return;
    }
    refazerBusca(novo);
  });
}

/** Refaz a busca nesta página, atualizando a URL sem recarregar. */
function refazerBusca(q) {
  history.replaceState(null, "", `resultados.html?q=${encodeURIComponent(q)}`);
  atualizarContexto(q);
  salvarBuscaRecente(q);
  window.scrollTo({ top: 0, behavior: "smooth" });
  carregar(q);
}

function resumoKit(itens) {
  const setores = new Set(itens.map((i) => i.produto.localizacao?.setorId).filter((s) => s != null));
  const total = itens.reduce((soma, i) => soma + (Number(i.produto.preco) || 0), 0);
  return { qtd: itens.length, setores: setores.size, total };
}

/** Bloco recolhível "Por que entendi isso": palavras que mais pesaram e correções. */
function porqueHTML(ia) {
  if (!ia || (!ia.explicacao.length && !ia.correcoes.length)) return "";
  return `
    <details class="res-porque">
      <summary><i class="bi bi-lightbulb" aria-hidden="true"></i> Por que entendi isso</summary>
      <div class="res-porque-corpo">
        ${ia.explicacao.length ? `<p>As palavras que mais pesaram: <span class="res-porque-texto">${destacarPalavras(ia.textoCorrigido, ia.explicacao)}</span></p>` : ""}
        ${ia.correcoes.length ? `<p>Entendi ${textoCorrecoes(ia.correcoes)}.</p>` : ""}
      </div>
    </details>`;
}

function heroHTML(q, problema, { confianca, escolhido, ia }, resumo) {
  return `
    <section class="res-hero" aria-labelledby="res-titulo">
      ${escreveuHTML(q, { escuro: true })}
      <div class="res-hero-principal">
        <span class="res-hero-icone" aria-hidden="true"><i class="bi ${escapeHTML(problema.icone)}"></i></span>
        <div>
          <h1 id="res-titulo" class="res-hero-titulo" tabindex="-1">${escolhido ? "Combinado! Vamos" : "O LUME entendeu: você precisa de ajuda para"} <span class="res-destaque">${escapeHTML(problemaEmFrase(problema))}</span></h1>
          ${
            escolhido
              ? `<p class="res-confianca"><i class="bi bi-hand-index-thumb" aria-hidden="true"></i> Você escolheu esta opção</p>`
              : `<p class="res-confianca" data-nivel="${confianca.nivel}">
                   <span class="res-confianca-barra" aria-hidden="true"><span></span><span></span><span></span></span>
                   ${confianca.texto} no que você descreveu
                 </p>`
          }
          ${entidadesHTML(ia?.entidades, { classe: "lume-entidades--escuro" })}
        </div>
      </div>
      <ul class="res-pilulas list-unstyled">
        <li class="res-pilula"><i class="bi bi-box-seam" aria-hidden="true"></i><span><strong>${resumo.qtd}</strong> ${resumo.qtd === 1 ? "item no kit" : "itens no kit"}</span></li>
        <li class="res-pilula"><i class="bi bi-signpost-split" aria-hidden="true"></i><span><strong>${resumo.setores}</strong> ${resumo.setores === 1 ? "setor a visitar" : "setores a visitar"}</span></li>
        <li class="res-pilula"><i class="bi bi-receipt" aria-hidden="true"></i><span><strong>${formatarPreco(resumo.total)}</strong> total estimado</span></li>
      </ul>
      <div class="res-hero-acoes">
        <a href="${urlKit(problema.id, ia)}" class="btn btn-lume-acento btn-lg">Ver meu Kit Inteligente <i class="bi bi-arrow-right" aria-hidden="true"></i></a>
        <a href="mapa.html?kit=${encodeURIComponent(problema.id)}" class="btn btn-lume-header btn-lg"><i class="bi bi-map" aria-hidden="true"></i> Ver no mapa</a>
      </div>
      ${escolhido ? "" : porqueHTML(ia)}
    </section>`;
}

function filtrosHTML(itens) {
  const contagem = (tipo) => itens.filter((i) => i.tipo === tipo).length;
  const existentes = FILTROS.filter((f) => contagem(f.tipo) > 0);
  const chip = (tipo, rotulo, n, ativo) =>
    `<button type="button" class="res-filtro" data-filtro="${tipo}" aria-pressed="${ativo}">
       ${rotulo}<span class="res-filtro-qtd">${n}</span>
     </button>`;
  return `
    <div class="res-filtros-wrap" id="res-filtros-wrap">
      <div class="res-filtros" role="group" aria-label="Filtrar produtos por tipo">
        ${chip("todos", "Todos", itens.length, true)}
        ${existentes.map((f) => chip(f.tipo, f.rotulo, contagem(f.tipo), false)).join("")}
      </div>
    </div>`;
}

function produtosHTML(itens, alternativas) {
  return `
    <section class="res-secao" aria-labelledby="res-titulo-produtos">
      <h2 id="res-titulo-produtos" class="res-titulo-secao">Produtos recomendados para você</h2>
      <span class="linha-acento"></span>
      ${filtrosHTML(itens)}
      <div class="res-grade-regiao" aria-live="polite">
        <p class="visually-hidden" id="res-filtro-status"></p>
        <div class="row row-cols-1 row-cols-sm-2 row-cols-lg-3 g-3 g-lg-4" id="res-grade">
          ${itens
            .map(
              (item) => `
            <div class="col" data-tipo="${escapeHTML(item.tipo)}">
              ${productCardHTML(item.produto, item, { alternativa: alternativas.get(item.produto.alternativaId) })}
            </div>`,
            )
            .join("")}
        </div>
      </div>
    </section>`;
}

/** Card que leva ao resultado de outro problema, mantendo o texto do cliente (?problema=<id>). */
function opcaoProblemaHTML(p, rotulo) {
  return `
    <a href="resultados.html?q=${encodeURIComponent(atual.q)}&problema=${encodeURIComponent(p.id)}" class="res-talvez-card" data-escolher="${p.id}">
      <span class="home-icone" aria-hidden="true"><i class="bi ${escapeHTML(p.icone)}"></i></span>
      <span class="res-talvez-texto"><span>${rotulo}</span><strong>${escapeHTML(p.titulo)}</strong></span>
      <i class="bi bi-arrow-right res-talvez-seta" aria-hidden="true"></i>
    </a>`;
}

function talvezHTML(outros, { titulo = "Também pode ser", centralizado = false } = {}) {
  if (!outros.length) return "";
  return `
    <section class="res-secao" aria-labelledby="res-titulo-talvez">
      <h2 id="res-titulo-talvez" class="res-titulo-secao ${centralizado ? "text-center" : ""}">${titulo}</h2>
      <span class="linha-acento ${centralizado ? "mx-auto" : ""}"></span>
      <div class="res-talvez">${outros.map((p) => opcaoProblemaHTML(p, "Talvez você queira:")).join("")}</div>
    </section>`;
}

function ajudaHTML(q, problemaId) {
  const ajuda = problemaId != null ? `ajuda.html?problema=${encodeURIComponent(problemaId)}` : "ajuda.html";
  return `
    <aside class="res-ajuda" aria-label="Precisa de outra ajuda?">
      <p><i class="bi bi-arrow-counterclockwise" aria-hidden="true"></i> Não era isso?
        <a href="buscar.html?q=${encodeURIComponent(q)}">Refazer busca</a></p>
      <p><i class="bi bi-person-raised-hand" aria-hidden="true"></i> Prefere falar com alguém?
        <a href="${ajuda}">Chamar vendedor</a></p>
    </aside>`;
}

function ligarFiltros() {
  const grade = document.getElementById("res-grade");
  const status = document.getElementById("res-filtro-status");
  const botoes = [...conteudo.querySelectorAll("[data-filtro]")];

  botoes.forEach((botao) =>
    botao.addEventListener("click", () => {
      const tipo = botao.dataset.filtro;
      botoes.forEach((b) => b.setAttribute("aria-pressed", String(b === botao)));
      let visiveis = 0;
      grade.querySelectorAll("[data-tipo]").forEach((col) => {
        const mostrar = tipo === "todos" || col.dataset.tipo === tipo;
        col.hidden = !mostrar;
        if (mostrar) visiveis++;
      });
      const rotulo = botao.childNodes[0].textContent.trim();
      status.textContent = `Mostrando ${plural(visiveis, "produto", "produtos")}${tipo === "todos" ? "" : ` em ${rotulo}`}.`;
    }),
  );

  // Fade nas bordas da fileira de filtros (celular), só onde há mais conteúdo.
  const wrap = document.getElementById("res-filtros-wrap");
  const trilho = wrap.querySelector(".res-filtros");
  const atualizarFade = () => {
    const max = trilho.scrollWidth - trilho.clientWidth;
    wrap.classList.toggle("tem-antes", trilho.scrollLeft > 4);
    wrap.classList.toggle("tem-depois", max > 4 && trilho.scrollLeft < max - 4);
  };
  trilho.addEventListener("scroll", atualizarFade, { passive: true });
  window.addEventListener("resize", atualizarFade);
  atualizarFade();
}

function renderResultado(q, problema, contexto, alternativas, outros) {
  const itens = problema.itens ?? [];
  const resumo = resumoKit(itens);

  conteudo.innerHTML = `
    ${heroHTML(q, problema, contexto, resumo)}
    ${produtosHTML(itens, alternativas)}
    ${talvezHTML(outros)}
    ${ajudaHTML(q, problema.id)}`;

  definirMetadados({ titulo: `Resultados: ${problema.titulo}`, descricao: `O kit que o LUME montou para ${problemaEmFrase(problema)}, com a localização de cada item na loja.` });
  document.getElementById("res-barra-resumo").innerHTML =
    `<strong>${plural(resumo.qtd, "item", "itens")}</strong> · ${formatarPreco(resumo.total)}`;
  document.getElementById("res-barra-kit").href = urlKit(problema.id, contexto.ia);
  barra.hidden = false;

  ligarEdicao();
  ligarFiltros();
}

/** "Só para eu acertar": as duas hipóteses mais prováveis como botões grandes. */
function renderDuvida(q, ia, problemas) {
  const opcoes = ia.hipoteses
    .slice(0, 2)
    .map((h) => problemas.find((p) => p.id === h.problemaId))
    .filter(Boolean);

  conteudo.innerHTML = `
    <section class="res-duvida" aria-labelledby="res-titulo">
      ${escreveuHTML(q)}
      <span class="res-duvida-icone" aria-hidden="true"><i class="bi bi-signpost-split"></i></span>
      <h1 id="res-titulo" class="res-duvida-titulo" tabindex="-1">Só para eu acertar: você quer…</h1>
      ${ia.correcoes.length ? `<p class="res-duvida-nota">Entendi ${textoCorrecoes(ia.correcoes)}.</p>` : ""}
      ${entidadesHTML(ia.entidades, { classe: "justify-content-center" })}
      <div class="res-duvida-opcoes">
        ${opcoes
          .map(
            (p) => `
          <button type="button" class="res-duvida-opcao" data-escolher="${p.id}">
            <span class="home-icone" aria-hidden="true"><i class="bi ${escapeHTML(p.icone)}"></i></span>
            <span class="res-duvida-texto"><strong>${escapeHTML(p.titulo)}</strong><small>${escapeHTML(p.descricao ?? "")}</small></span>
            <i class="bi bi-arrow-right res-talvez-seta" aria-hidden="true"></i>
          </button>`,
          )
          .join("")}
      </div>
      <p class="res-duvida-nota">Não é nenhum dos dois? <a href="buscar.html?q=${encodeURIComponent(q)}">Descreva de outro jeito</a> ou
        <a href="ajuda.html">chame um vendedor</a>.</p>
    </section>`;

  definirMetadados({ titulo: "Só para confirmar" });
  barra.hidden = true;
  ligarEdicao();
}

function renderSemResultado(q, problemas, ia) {
  const foraDoEscopo = ia && ia.probabilidadeForaDoEscopo > (ia.hipoteses[0]?.probabilidade ?? 0);
  const sugeridos = (ia?.hipoteses ?? [])
    .filter((h) => h.probabilidade >= PROBABILIDADE_SUGESTAO)
    .map((h) => problemas.find((p) => p.id === h.problemaId))
    .filter(Boolean);

  conteudo.innerHTML = `
    <section class="res-vazio" aria-labelledby="res-titulo">
      <span class="res-vazio-icone" aria-hidden="true"><i class="bi bi-search"></i></span>
      <h1 id="res-titulo" class="res-vazio-titulo" tabindex="-1">Ainda não reconheci esse problema</h1>
      <p class="res-vazio-texto">${
        foraDoEscopo
          ? "Isso não parece um reparo ou projeto de casa. Para outras dúvidas sobre a loja, chame um vendedor."
          : "Tente descrever de outro jeito, escolha um dos problemas comuns abaixo ou chame um vendedor."
      }</p>
      ${escreveuHTML(q)}
    </section>
    ${talvezHTML(sugeridos, { titulo: "Pode ser um destes?", centralizado: true })}
    ${
      problemas.length
        ? `<section class="res-secao" aria-labelledby="res-titulo-comuns">
             <h2 id="res-titulo-comuns" class="res-titulo-secao text-center">Problemas comuns</h2>
             <span class="linha-acento mx-auto"></span>
             <div class="row row-cols-2 row-cols-md-3 row-cols-xl-5 g-3 justify-content-center res-comuns">
               ${problemas.map(cardProblemaHTML).join("")}
             </div>
           </section>`
        : ""
    }
    <div class="res-vazio-acoes">
      <a href="ajuda.html" class="btn btn-lume btn-lg"><i class="bi bi-person-raised-hand" aria-hidden="true"></i> Chamar vendedor</a>
    </div>`;

  definirMetadados({ titulo: "Não reconheci" });
  barra.hidden = true;
  ligarEdicao();
}

function renderErro() {
  conteudo.innerHTML = `
    <section class="res-vazio">
      <span class="res-vazio-icone" aria-hidden="true"><i class="bi bi-wifi-off"></i></span>
      <h1 class="res-vazio-titulo">Não foi possível carregar os resultados</h1>
      <p class="res-vazio-texto">Tente de novo em instantes ou use o botão Chamar vendedor no menu.</p>
      <div class="res-vazio-acoes"><a href="ajuda.html" class="btn btn-lume btn-lg">Chamar vendedor</a></div>
    </section>`;
  barra.hidden = true;
}

let buscaAtual = 0;

/**
 * Mostra o kit de um problema.
 * @param {{ ia: object|null, pontuacao?: number, escolhido?: boolean }} contexto
 */
async function mostrarProblema(q, problemaId, { ia, pontuacao = 0, escolhido = false }, minhaBusca) {
  const problema = await getProblemaById(problemaId);
  if (!problema) return false;

  // Alternativas dos produtos em falta.
  const idsAlternativas = [
    ...new Set((problema.itens ?? []).filter((i) => !i.produto.disponivel && i.produto.alternativaId).map((i) => i.produto.alternativaId)),
  ];
  const alternativas = new Map(
    (await Promise.all(idsAlternativas.map((id) => getProdutoById(id)))).filter(Boolean).map((p) => [p.id, p]),
  );

  // Outras hipóteses da IA com chance real (até 2).
  const todos = await getProblemas().catch(() => []);
  const outros = (ia?.hipoteses ?? [])
    .filter((h) => h.problemaId !== problema.id && h.probabilidade >= PROBABILIDADE_TAMBEM_PODE_SER)
    .slice(0, 2)
    .map((h) => todos.find((p) => p.id === h.problemaId))
    .filter(Boolean);

  if (minhaBusca !== buscaAtual) return true;
  const confianca = ia ? nivelPorProbabilidade(pontuacao) : nivelPorPontos(pontuacao);
  renderResultado(q, problema, { confianca, escolhido, ia }, alternativas, outros);
  return true;
}

async function carregar(q, { escolhidoId = null } = {}) {
  const minhaBusca = ++buscaAtual;
  conteudo.innerHTML = esqueleto;
  conteudo.setAttribute("aria-busy", "true");
  barra.hidden = true;

  try {
    const resultado = await buscar(q);
    if (minhaBusca !== buscaAtual) return; // uma busca mais nova já começou
    const ia = resultado?.ia ?? null;
    atual.q = q;
    atual.ia = ia;

    // O cliente já escolheu uma opção (card de dúvida ou sugestão): mostra direto esse problema.
    if (escolhidoId && (await mostrarProblema(q, escolhidoId, { ia, escolhido: true }, minhaBusca))) return;

    if (!resultado?.problema) {
      registrarSessao({ problemaDigitado: q, problemaIdentificadoId: null, chamouVendedor: false, ...camposIA(ia) });
      const problemas = await getProblemas().catch(() => []);
      if (minhaBusca !== buscaAtual) return;
      renderSemResultado(q, problemas, ia);
      return;
    }

    if (ia?.decisao === "duvida") {
      registrarSessao({ problemaDigitado: q, problemaIdentificadoId: null, chamouVendedor: false, ...camposIA(ia) });
      const problemas = await getProblemas();
      if (minhaBusca !== buscaAtual) return;
      renderDuvida(q, ia, problemas);
      return;
    }

    registrarSessao({ problemaDigitado: q, problemaIdentificadoId: resultado.problema.id, chamouVendedor: false, ...camposIA(ia) });
    await mostrarProblema(q, resultado.problema.id, { ia, pontuacao: resultado.pontuacao }, minhaBusca);
  } catch (erro) {
    console.error("[LUME] Falha ao carregar resultados.", erro);
    if (minhaBusca === buscaAtual) renderErro();
  } finally {
    if (minhaBusca === buscaAtual) conteudo.setAttribute("aria-busy", "false");
  }
}

/**
 * O cliente escolheu um problema (card de dúvida ou sugestão). Registra a escolha — ela vira
 * sinal de treino: se for diferente da 1ª hipótese, a IA errou e a frase pode ser reaproveitada.
 */
async function escolher(problemaId) {
  const { q, ia } = atual;
  registrarSessao({
    problemaDigitado: q,
    problemaIdentificadoId: problemaId,
    chamouVendedor: false,
    evento: "escolha",
    escolhaProblemaId: problemaId,
    escolheuOutraOpcao: ia ? problemaId !== ia.hipoteses[0]?.problemaId : false,
    ...camposIA(ia),
  });
  history.replaceState(null, "", `resultados.html?q=${encodeURIComponent(q)}&problema=${problemaId}`);
  window.scrollTo({ top: 0, behavior: "smooth" });

  const minhaBusca = ++buscaAtual;
  conteudo.setAttribute("aria-busy", "true");
  try {
    await mostrarProblema(q, problemaId, { ia, escolhido: true }, minhaBusca);
    document.getElementById("res-titulo")?.focus({ preventScroll: true });
  } catch (erro) {
    console.error("[LUME] Falha ao mostrar o problema escolhido.", erro);
    if (minhaBusca === buscaAtual) renderErro();
  } finally {
    if (minhaBusca === buscaAtual) conteudo.setAttribute("aria-busy", "false");
  }
}

conteudo.addEventListener("click", (e) => {
  const opcao = e.target.closest("[data-escolher]");
  if (!opcao) return;
  e.preventDefault();
  escolher(Number(opcao.dataset.escolher));
});

const qInicial = limparTexto(qDaUrl);
if (!qInicial) location.replace("buscar.html");
else carregar(qInicial, { escolhidoId: idValido(parametros.get("problema")) });
