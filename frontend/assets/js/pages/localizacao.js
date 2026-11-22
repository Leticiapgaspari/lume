// Página: localizacao.html — "Mapa do Último Metro": guia passo a passo da entrada até a prateleira.
// ?id=<produto> (obrigatório) e ?kit=<problema> (opcional: no fim, marca o item no checklist e volta ao kit).
import { getProdutoById, getProblemaById, getSetores } from "../data.js";
import {
  renderHeader,
  renderBreadcrumb,
  renderFooter,
  renderJornada,
  escapeHTML,
  formatarPreco,
  iconeProdutoHTML,
  adicionarKitALista,
  problemaEmFrase,
  definirMetadados,
  lerChecklist,
  gravarChecklist,
  itemNoKit,
  reduzirMovimento,
  INICIO,
} from "../components.js";
import { renderStoreMap, ENTRADA } from "../map.js";

const params = new URLSearchParams(location.search);
const idParam = params.get("id");
const produtoId = idParam && /^\d+$/.test(idParam) ? Number(idParam) : null;
const kitParam = params.get("kit");
const kitId = kitParam && /^\d+$/.test(kitParam) ? Number(kitParam) : null;

const sufixoKit = kitId ? `&kit=${kitId}` : "";
const URL_PRODUTO = produtoId ? `produto.html?id=${produtoId}${sufixoKit}` : null;
const VOLTAR = URL_PRODUTO ? { rotulo: "Voltar ao produto", href: URL_PRODUTO } : { rotulo: "Voltar" };

const COLUNAS = ["A", "B", "C", "D"];
const NIVEIS_PADRAO = 4;
const ZOOM_SETOR = 1.9;

renderHeader({ voltar: VOLTAR });
renderBreadcrumb([INICIO, { rotulo: "Produto", href: URL_PRODUTO ?? undefined }, { rotulo: "Como chegar" }], { voltar: VOLTAR });
renderJornada(3);
renderFooter();

const conteudo = document.getElementById("loc-conteudo");

/** Marca o item como pego; se pegou a alternativa, registra a troca. Pegar um item coloca o kit na "Minha lista". */
function marcarNoKit(problema, produto, noKit) {
  const salvo = lerChecklist(problema.id);
  const marcados = new Set(salvo.marcados);
  marcados.add(noKit.chave);
  if (noKit.alternativaDe) salvo.trocas[noKit.chave] = produto.id;
  gravarChecklist(problema.id, { marcados, trocas: salvo.trocas, total: problema.itens.length });
  adicionarKitALista(problema.id);
}

/** Onde o setor fica para quem acabou de entrar: lado (esquerda/direita/frente) e profundidade. */
function posicaoDoSetor(setor) {
  if (!setor) return null;
  const centroX = setor.x + setor.largura / 2;
  const centroY = setor.y + setor.altura / 2;
  const ocupaOsDoisLados = setor.x < ENTRADA.x && setor.x + setor.largura > ENTRADA.x;
  const lado = ocupaOsDoisLados || Math.abs(centroX - ENTRADA.x) < 30 ? "frente" : centroX < ENTRADA.x ? "esquerda" : "direita";
  const fundo = centroY < 150;
  const frente = centroY > 320;
  return { lado, profundidade: fundo ? "fundo" : frente ? "frente" : "meio" };
}

function textoReferencia(setor) {
  const pos = posicaoDoSetor(setor);
  if (!pos) return "Da entrada, siga pelo corredor central e procure as placas do setor no alto.";
  const onde = { fundo: "no fundo da loja", frente: "logo depois dos caixas", meio: "no meio da loja" }[pos.profundidade];
  if (pos.profundidade === "fundo" && pos.lado === "frente") {
    return `Da entrada, siga reto pelo corredor central até o fim: o setor ocupa todo o fundo da loja.`;
  }
  const lado = { esquerda: "à sua esquerda", direita: "à sua direita", frente: "bem à sua frente" }[pos.lado];
  return `Da entrada, siga pelo corredor central: o setor fica ${onde}, ${lado}.`;
}

const ROTULO_LADO = { esquerda: "Lado esquerdo", direita: "Lado direito", frente: "Centro" };
const ROTULO_PROF = { fundo: "Fundo da loja", frente: "Perto da entrada", meio: "Meio da loja" };

const ORDINAIS = ["primeiro", "segundo", "terceiro", "quarto", "quinto", "sexto"];

function textoEstante(prateleira, nivel, niveis) {
  const ordinal = ORDINAIS[nivel - 1] ?? `${nivel}º`;
  return (
    `Estante vista de frente, com ${COLUNAS.length} prateleiras (A a D, da esquerda para a direita) ` +
    `e ${niveis} níveis (1 embaixo, ${niveis} no alto). O produto está na prateleira ${prateleira}, nível ${nivel}: ` +
    `${COLUNAS.indexOf(prateleira) + 1}ª coluna a partir da esquerda, ${ordinal} nível de baixo para cima.`
  );
}

function estanteSVG(prateleira, nivel) {
  const niveis = Math.max(NIVEIS_PADRAO, nivel || 0);
  const coluna = COLUNAS.indexOf(prateleira);
  const esq = 34;
  const topo = 30;
  const larg = 52;
  const alt = 34;
  const vao = 6;
  const largura = esq + COLUNAS.length * (larg + vao) + 10;
  const altura = topo + niveis * (alt + vao) + 16;
  const temAlvo = coluna >= 0 && nivel >= 1;

  const celulas = [];
  for (let n = niveis; n >= 1; n--) {
    const y = topo + (niveis - n) * (alt + vao);
    celulas.push(`<text class="loc-estante-nivel" x="${esq - 12}" y="${y + alt / 2 + 4}" text-anchor="middle">${n}</text>`);
    COLUNAS.forEach((letra, c) => {
      const x = esq + c * (larg + vao);
      const alvo = temAlvo && c === coluna && n === nivel;
      celulas.push(
        `<rect class="loc-estante-celula ${alvo ? "is-alvo" : ""}" x="${x}" y="${y}" width="${larg}" height="${alt}" rx="5"></rect>`,
      );
      if (alvo) {
        celulas.push(`<text class="loc-estante-aqui" x="${x + larg / 2}" y="${y + alt / 2 + 4.5}" text-anchor="middle">AQUI</text>`);
      }
    });
    // tábua da prateleira
    celulas.push(`<rect class="loc-estante-tabua" x="${esq - 3}" y="${y + alt}" width="${COLUNAS.length * (larg + vao) - vao + 6}" height="3" rx="1.5"></rect>`);
  }

  const letras = COLUNAS.map(
    (letra, c) =>
      `<text class="loc-estante-letra ${c === coluna ? "is-alvo" : ""}" x="${esq + c * (larg + vao) + larg / 2}" y="${topo - 10}" text-anchor="middle">${letra}</text>`,
  ).join("");

  const descricao = temAlvo
    ? textoEstante(prateleira, nivel, niveis)
    : "Estante vista de frente, com prateleiras A a D e níveis 1 a 4.";

  return `
    <figure class="loc-estante">
      <svg viewBox="0 0 ${largura} ${altura}" role="img" aria-label="${escapeHTML(descricao)}">
        <rect class="loc-estante-moldura" x="${esq - 8}" y="${topo - 6}" width="${COLUNAS.length * (larg + vao) - vao + 16}" height="${niveis * (alt + vao) + 6}" rx="8"></rect>
        ${letras}
        ${celulas.join("")}
        <rect class="loc-estante-chao" x="${esq - 14}" y="${altura - 8}" width="${COLUNAS.length * (larg + vao) + 22}" height="4" rx="2"></rect>
      </svg>
      <figcaption class="loc-estante-legenda" aria-hidden="true">
        <span><i class="loc-estante-amostra is-alvo"></i> Seu produto</span>
        <span><i class="bi bi-arrow-up" aria-hidden="true"></i> Nível 1 fica embaixo</span>
      </figcaption>
    </figure>`;
}

function faixaHTML(l) {
  const parte = (rotulo, valor) =>
    valor != null && valor !== "" ? `<span class="loc-faixa-parte">${rotulo} <strong>${escapeHTML(valor)}</strong></span>` : "";
  const partes = [parte("Corredor", l.corredor), parte("Prateleira", l.prateleira), parte("Nível", l.nivel)].filter(Boolean);
  return `
    <p class="loc-faixa">
      <i class="bi bi-geo-alt-fill loc-faixa-icone" aria-hidden="true"></i>
      <span class="loc-faixa-texto">${partes.join("")}</span>
    </p>`;
}

function cabecalhoHTML(produto, l) {
  return `
    <header class="loc-cab">
      <div class="loc-cab-linha">
        ${iconeProdutoHTML(produto)}
        <div>
          <p class="loc-cab-pre">Vamos encontrar</p>
          <h1 class="loc-cab-nome">${escapeHTML(produto.nome)}</h1>
        </div>
      </div>
      ${faixaHTML(l)}
      ${
        produto.disponivel
          ? ""
          : `<p class="loc-aviso"><i class="bi bi-exclamation-triangle-fill" aria-hidden="true"></i>
               <span><strong>Em falta nesta loja.</strong> A prateleira pode estar vazia — se não encontrar, chame um vendedor.</span></p>`
      }
    </header>`;
}

function linkVendedorHTML(produto, l, problema) {
  const p = new URLSearchParams({ produto: produto.id });
  if (l.setorId) p.set("setor", l.setorId);
  if (problema) p.set("problema", problema.id);
  const href = `ajuda.html?${p}`;
  return `<a href="${href}" class="loc-vendedor"><i class="bi bi-person-raised-hand" aria-hidden="true"></i> Não encontrei — chamar vendedor</a>`;
}

function botaoChegueiHTML() {
  return `<button type="button" class="btn btn-lume btn-lg loc-cheguei" data-cheguei><i class="bi bi-check2-circle" aria-hidden="true"></i> Cheguei</button>`;
}

function acaoFinalHTML(problema, noKit) {
  if (problema && noKit) {
    return `<button type="button" class="btn btn-lume-acento btn-lg loc-cheguei" data-peguei>
              <i class="bi bi-bag-check" aria-hidden="true"></i> Peguei! Voltar à minha lista
            </button>`;
  }
  return `<a href="${URL_PRODUTO}" class="btn btn-lume btn-lg loc-cheguei" data-final>
            <i class="bi bi-arrow-left" aria-hidden="true"></i> Voltar ao produto
          </a>`;
}

/** Estrutura de cada passo: título, conteúdo e ação principal. */
function passos({ produto, setor, l, problema, noKit }) {
  const nomeSetor = setor?.nome ?? l.setor ?? "do produto";
  const pos = posicaoDoSetor(setor);
  const iconeSetor = /^bi-[a-z0-9-]+$/.test(setor?.icone ?? "") ? setor.icone : "bi-grid";
  const prateleira = String(l.prateleira ?? "").toUpperCase();
  const nivel = Number(l.nivel);

  return [
    {
      titulo: `Siga até o setor ${escapeHTML(nomeSetor)}`,
      corpo: `
        <div class="loc-setor">
          <span class="loc-setor-icone" aria-hidden="true"><i class="bi ${iconeSetor}"></i></span>
          <div>
            <p class="loc-passo-texto">${escapeHTML(textoReferencia(setor))}</p>
            ${
              pos
                ? `<ul class="loc-chips list-unstyled">
                     <li><i class="bi bi-signpost-split" aria-hidden="true"></i> ${ROTULO_LADO[pos.lado]}</li>
                     <li><i class="bi bi-arrows-vertical" aria-hidden="true"></i> ${ROTULO_PROF[pos.profundidade]}</li>
                   </ul>`
                : ""
            }
            ${l.referencia ? `<p class="loc-ref"><i class="bi bi-compass" aria-hidden="true"></i> ${escapeHTML(l.referencia)}</p>` : ""}
          </div>
        </div>`,
      acao: botaoChegueiHTML(),
    },
    {
      titulo: `Entre no corredor ${escapeHTML(l.corredor ?? "")}`,
      corpo: `
        <div class="loc-corredor">
          <span class="loc-corredor-badge" aria-hidden="true"><small>Corredor</small>${escapeHTML(l.corredor ?? "—")}</span>
          <p class="loc-passo-texto">Procure a placa com este número no alto, na ponta do corredor do setor ${escapeHTML(nomeSetor)}.</p>
        </div>`,
      acao: botaoChegueiHTML(),
    },
    {
      titulo: `Procure a prateleira ${escapeHTML(prateleira || "—")}, nível ${escapeHTML(Number.isFinite(nivel) ? nivel : "—")}`,
      corpo: `
        <p class="loc-passo-texto">As prateleiras vão de A a D, da esquerda para a direita. Conte os níveis a partir do chão.</p>
        ${estanteSVG(prateleira, Number.isFinite(nivel) ? nivel : 0)}`,
      acao: botaoChegueiHTML(),
    },
    {
      titulo: "Pronto! Confira o produto",
      corpo: `
        <div class="loc-final">
          ${iconeProdutoHTML(produto, null, { grande: true })}
          <div class="loc-final-texto">
            <strong class="loc-final-nome">${escapeHTML(produto.nome)}</strong>
            <span class="loc-final-local"><i class="bi bi-geo-alt" aria-hidden="true"></i>
              Corredor ${escapeHTML(l.corredor ?? "—")} · Prateleira ${escapeHTML(prateleira || "—")} · Nível ${escapeHTML(Number.isFinite(nivel) ? nivel : "—")}</span>
            <span class="loc-final-etiqueta"><i class="bi bi-tag" aria-hidden="true"></i> Na etiqueta: <strong>${formatarPreco(produto.preco)}</strong></span>
            ${produto.descricaoSimples ? `<p class="loc-final-desc">${escapeHTML(produto.descricaoSimples)}</p>` : ""}
          </div>
        </div>
        ${
          problema && noKit
            ? `<p class="loc-final-nota"><i class="bi bi-list-check" aria-hidden="true"></i> Ao confirmar, marcamos o item na lista do kit para ${escapeHTML(problemaEmFrase(problema))}.</p>`
            : ""
        }`,
      acao: acaoFinalHTML(problema, noKit),
    },
  ];
}

function passoHTML(passo, i, total, vendedor) {
  return `
    <li class="loc-passo" data-passo="${i}">
      <span class="loc-passo-marcador" aria-hidden="true">
        <span class="loc-passo-num">${i + 1}</span><i class="bi bi-check-lg loc-passo-check"></i>
      </span>
      <div class="loc-passo-conteudo">
        <h2 class="loc-passo-titulo" tabindex="-1" id="loc-passo-${i}">
          <span class="visually-hidden">Passo ${i + 1} de ${total}: </span>${passo.titulo}
          <span class="visually-hidden loc-passo-estado"></span>
        </h2>
        <div class="loc-passo-corpo">${passo.corpo}</div>
        <div class="loc-passo-acoes">
          ${passo.acao}
          ${vendedor}
        </div>
      </div>
    </li>`;
}

function paginaHTML(dados) {
  const { produto, l, problema } = dados;
  const lista = passos(dados);
  const vendedor = linkVendedorHTML(produto, l, problema);
  return `
    <div class="row g-4 g-lg-5 loc-layout">
      <div class="col-lg-7 loc-coluna-passos">
        ${cabecalhoHTML(produto, l)}

        <section class="loc-passos" aria-labelledby="loc-passos-titulo">
          <div class="loc-passos-topo">
            <h2 class="loc-passos-rotulo" id="loc-passos-titulo">Passo a passo</h2>
            <span class="loc-progresso" id="loc-progresso" aria-hidden="true"></span>
            <button type="button" class="btn btn-sm btn-lume-outline loc-recomecar" id="loc-recomecar">
              <i class="bi bi-arrow-counterclockwise" aria-hidden="true"></i> Recomeçar
            </button>
          </div>
          <ol class="loc-stepper list-unstyled">
            ${lista.map((p, i) => passoHTML(p, i, lista.length, vendedor)).join("")}
          </ol>
        </section>
      </div>

      <div class="col-lg-5 loc-coluna-mapa">
        <section class="loc-mapa-card" aria-labelledby="loc-mapa-titulo">
          <div class="loc-mapa-topo">
            <h2 class="loc-mapa-titulo" id="loc-mapa-titulo"><i class="bi bi-map" aria-hidden="true"></i> Seu caminho</h2>
            <a href="mapa.html?produto=${encodeURIComponent(produto.id)}" class="btn btn-sm btn-lume-outline d-none d-lg-inline-flex">
              <i class="bi bi-arrows-fullscreen" aria-hidden="true"></i> Abrir mapa completo
            </a>
            <button type="button" class="btn btn-sm btn-lume-outline loc-mapa-alternar d-lg-none collapsed" data-bs-toggle="collapse"
                    data-bs-target="#loc-mapa-corpo" aria-expanded="false" aria-controls="loc-mapa-corpo">
              <i class="bi bi-map" aria-hidden="true"></i><span class="loc-mapa-alternar-abrir">Ver no mapa</span><span class="loc-mapa-alternar-fechar">Esconder mapa</span>
              <i class="bi bi-chevron-down loc-mapa-alternar-seta" aria-hidden="true"></i>
            </button>
          </div>
          <div class="collapse loc-mapa-recolhivel" id="loc-mapa-corpo">
            <div class="loc-mapa" id="loc-mapa"></div>
            <ul class="loc-mapa-legenda list-unstyled" aria-hidden="true">
              <li><span class="loc-leg-voce"></span> Você</li>
              <li><span class="loc-leg-rota"></span> Rota</li>
              <li><i class="bi bi-geo-alt-fill"></i> Prateleira</li>
            </ul>
            <a href="mapa.html?produto=${encodeURIComponent(produto.id)}" class="btn btn-sm btn-lume-outline w-100 mt-2 d-lg-none">
              <i class="bi bi-arrows-fullscreen" aria-hidden="true"></i> Abrir mapa completo
            </a>
          </div>
        </section>
      </div>
    </div>
    <p class="visually-hidden" id="loc-anuncio" aria-live="polite"></p>`;
}

function renderNaoEncontrado() {
  conteudo.innerHTML = `
    <section class="kit-vazio">
      <span class="kit-vazio-icone" aria-hidden="true"><i class="bi bi-signpost-2"></i></span>
      <h1 class="kit-vazio-titulo">Não achamos esse produto</h1>
      <p class="kit-vazio-texto">O link pode estar incompleto ou o produto saiu do catálogo. Escolha um kit pronto e use o “Onde está” de cada item para chegar à prateleira.</p>
      <div class="kit-vazio-acoes">
        <a href="solucoes.html" class="btn btn-lume-acento btn-lg"><i class="bi bi-box-seam" aria-hidden="true"></i> Kits prontos</a>
        <a href="mapa.html" class="btn btn-lume-outline btn-lg"><i class="bi bi-map" aria-hidden="true"></i> Mapa da loja</a>
      </div>
    </section>`;
  renderBreadcrumb([INICIO, { rotulo: "Como chegar" }], { voltar: { rotulo: "Voltar" } });
  definirMetadados({ titulo: "Produto não encontrado" });
}

function ligarStepper({ produto, setor, setores, problema, noKit }) {
  const itens = [...conteudo.querySelectorAll(".loc-passo")];
  const total = itens.length;
  const anuncio = document.getElementById("loc-anuncio");
  const progresso = document.getElementById("loc-progresso");
  const caixaMapa = document.getElementById("loc-mapa");
  let atual = 0;

  const mapa = renderStoreMap(caixaMapa, {
    setores,
    destacados: setor ? [setor.id] : [],
    rota: setor ? [setor.id] : [],
    marcador: setor ? { setorId: setor.id, prateleira: produto.localizacao?.prateleira } : null,
    titulo: `Caminho da entrada até ${produto.nome}${setor ? `, no setor ${setor.nome}` : ""}`,
  });

  // Celular: o mapa fica recolhido; ao abrir, reaplica o zoom do passo atual.
  document.getElementById("loc-mapa-corpo")?.addEventListener("shown.bs.collapse", () => atualizarMapa());

  const centroSetor = setor ? { x: setor.x + setor.largura / 2, y: setor.y + setor.altura / 2 + 20 } : null;

  function atualizarMapa() {
    caixaMapa.classList.toggle("is-pulsando", atual === 0);
    if (!centroSetor) return;
    if (atual === 0) mapa.centralizar();
    else {
      mapa.centralizar();
      mapa.zoom(ZOOM_SETOR, centroSetor);
    }
  }

  function desenhar() {
    itens.forEach((li, i) => {
      const feito = i < atual;
      const corrente = i === atual;
      li.classList.toggle("is-feito", feito);
      li.classList.toggle("is-atual", corrente);
      li.classList.toggle("is-futuro", i > atual);
      if (corrente) li.setAttribute("aria-current", "step");
      else li.removeAttribute("aria-current");
      li.querySelector(".loc-passo-estado").textContent = feito ? " (concluído)" : corrente ? " (passo atual)" : "";
      // Ações só no passo atual (inclui o link "Não encontrei").
      li.querySelector(".loc-passo-acoes").hidden = !corrente;
    });
    progresso.textContent = atual >= total ? "Concluído" : `${atual + 1} de ${total}`;
    atualizarMapa();
  }

  function irPara(indice, { focar = true } = {}) {
    atual = Math.min(Math.max(indice, 0), total);
    desenhar();
    const alvo = itens[Math.min(atual, total - 1)];
    if (!focar || !alvo) return;
    alvo.scrollIntoView({ behavior: reduzirMovimento() ? "auto" : "smooth", block: "center" });
    alvo.querySelector(".loc-passo-titulo").focus({ preventScroll: true });
  }

  conteudo.addEventListener("click", (e) => {
    if (e.target.closest("[data-cheguei]")) {
      const concluido = atual;
      irPara(atual + 1);
      anuncio.textContent = `Passo ${concluido + 1} concluído. Agora: passo ${atual + 1} de ${total}.`;
      return;
    }
    if (e.target.closest("[data-peguei]")) {
      marcarNoKit(problema, produto, noKit);
      atual = total;
      desenhar();
      anuncio.textContent = `${produto.nome} marcado como pego. Voltando para a sua lista.`;
      location.href = `kit.html?id=${encodeURIComponent(problema.id)}`;
      return;
    }
    if (e.target.closest("#loc-recomecar")) {
      irPara(0);
      anuncio.textContent = "Recomeçando do passo 1.";
    }
  });

  desenhar();
}

async function iniciar() {
  try {
    const produto = produtoId ? await getProdutoById(produtoId) : null;
    if (!produto) return renderNaoEncontrado();

    const [setores, kitAtual] = await Promise.all([getSetores(), kitId ? getProblemaById(kitId) : null]);
    const l = produto.localizacao ?? {};
    const setor = setores.find((s) => s.id === l.setorId) ?? null;
    const noKit = itemNoKit(kitAtual, produto);
    const problema = noKit ? kitAtual : null;
    const dados = { produto, setor, setores, l, problema, noKit };

    conteudo.innerHTML = paginaHTML(dados);
    renderBreadcrumb([INICIO, { rotulo: produto.nome, href: URL_PRODUTO }, { rotulo: "Como chegar" }], { voltar: VOLTAR });
    definirMetadados({
      titulo: `Como chegar: ${produto.nome}`,
      descricao: `${produto.nome}: setor ${setor?.nome ?? l.setor ?? "—"}, corredor ${l.corredor ?? "—"}, prateleira ${l.prateleira ?? "—"}, nível ${l.nivel ?? "—"}.`,
    });
    ligarStepper(dados);
  } catch (erro) {
    console.error("[LUME] Falha ao carregar a localização.", erro);
    renderNaoEncontrado();
  } finally {
    conteudo.setAttribute("aria-busy", "false");
  }
}

iniciar();
