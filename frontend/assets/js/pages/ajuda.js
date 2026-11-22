// Página: ajuda.html — simulação de chamada de vendedor em 3 estados: pedido → chamando → a caminho.
// Contexto opcional: ?produto=<id>, ?problema=<id>, ?setor=<id>. Uma chamada ativa fica no sessionStorage
// e é retomada (estado 3, com o tempo restante) se o cliente voltar à página.
import { getProdutoById, getProblemaById, getSetores } from "../data.js";
import {
  renderHeader,
  renderBreadcrumb,
  renderFooter,
  renderVoltar,
  escapeHTML,
  iconeProdutoHTML,
  reduzirMovimento,
  INICIO,
} from "../components.js";
import { registrarSessao } from "../session.js";

const VOLTAR = { rotulo: "Voltar" };

renderHeader({ voltar: VOLTAR });
renderBreadcrumb([INICIO, { rotulo: "Chamar vendedor" }], { voltar: VOLTAR });
renderFooter();
renderVoltar(VOLTAR); // liga o "voltar pelo histórico" usado também pelo botão Cancelar

const conteudo = document.getElementById("ajuda-conteudo");
const anuncio = document.getElementById("ajuda-anuncio");

const CHAVE_CHAMADA = "lume:chamadaAtiva";
const CHAMANDO_MS = 2000;
const ESPERA_MS = 3 * 60 * 1000; // tempo estimado ilustrativo
const VALIDADE_MS = 15 * 60 * 1000; // depois de zerar, a chamada salva expira nesse prazo
const MAX_OBS = 120;
const TRANSICAO_MS = 180;

const MOTIVOS = [
  { id: "nao-encontrei", rotulo: "Não encontrei o produto", icone: "bi-search" },
  { id: "duvida", rotulo: "Dúvida sobre qual comprar", icone: "bi-question-circle" },
  { id: "medida", rotulo: "Preciso de medida/quantidade", icone: "bi-rulers" },
  { id: "outro", rotulo: "Outro", icone: "bi-three-dots" },
];

const idValido = (v) => (v != null && /^\d+$/.test(String(v)) ? Number(v) : null);
const iconeSeguro = (icone, padrao) => (/^bi-[a-z0-9-]+$/.test(icone ?? "") ? icone : padrao);

/** Estado da página (dados carregados + escolhas do formulário). */
const estado = {
  setores: [],
  produto: null,
  problema: null,
  setor: null, // setor escolhido ou vindo do contexto
  setorDoContexto: false, // true: veio de ?setor= ou do produto (não mostra o seletor)
  motivo: null,
  observacao: "",
  aviso: "",
};
let timerContagem = null;
let timerChamando = null;

function lerChamada() {
  try {
    const c = JSON.parse(sessionStorage.getItem(CHAVE_CHAMADA) ?? "null");
    if (!c || !Number.isFinite(c.inicio) || !c.setor?.nome) return null;
    if (Date.now() - c.inicio > ESPERA_MS + VALIDADE_MS) {
      sessionStorage.removeItem(CHAVE_CHAMADA);
      return null;
    }
    return c;
  } catch {
    return null;
  }
}

function salvarChamada(chamada) {
  try {
    sessionStorage.setItem(CHAVE_CHAMADA, JSON.stringify(chamada));
  } catch {
    /* sem sessionStorage: a chamada vale só enquanto a página estiver aberta */
  }
}

function apagarChamada() {
  try {
    sessionStorage.removeItem(CHAVE_CHAMADA);
  } catch {
    /* nada a apagar */
  }
}

function pararTimers() {
  clearInterval(timerContagem);
  clearTimeout(timerChamando);
  timerContagem = null;
  timerChamando = null;
}

function trocarEstado(html, { focar = true, mensagem = "" } = {}) {
  const aplicar = () => {
    conteudo.innerHTML = html;
    conteudo.classList.remove("is-saindo");
    if (focar) conteudo.querySelector("[data-titulo-estado]")?.focus();
    if (mensagem) anuncio.textContent = mensagem;
  };
  if (reduzirMovimento() || !conteudo.children.length) return aplicar();
  conteudo.classList.add("is-saindo");
  setTimeout(aplicar, TRANSICAO_MS);
}

function contextoHTML() {
  const { produto, problema, setor, setorDoContexto } = estado;
  if (!produto && !problema) return "";
  const l = produto?.localizacao;
  const linhas = [];

  if (produto) {
    linhas.push(`
      <li class="ajuda-ctx-item">
        ${iconeProdutoHTML(produto)}
        <span class="ajuda-ctx-texto">
          <strong>${escapeHTML(produto.nome)}</strong>
          ${l?.corredor ? `<small><i class="bi bi-geo-alt" aria-hidden="true"></i> Corredor ${escapeHTML(l.corredor)}${l.prateleira ? ` · Prateleira ${escapeHTML(l.prateleira)}` : ""}</small>` : ""}
        </span>
      </li>`);
  }
  if (problema) {
    linhas.push(`
      <li class="ajuda-ctx-item">
        <span class="ajuda-ctx-icone" aria-hidden="true"><i class="bi ${iconeSeguro(problema.icone, "bi-box-seam")}"></i></span>
        <span class="ajuda-ctx-texto">
          <strong>${escapeHTML(problema.titulo)}</strong>
          <small><i class="bi bi-list-check" aria-hidden="true"></i> Kit com ${problema.itens?.length ?? 0} itens</small>
        </span>
      </li>`);
  }

  return `
    <section class="ajuda-card ajuda-ctx" aria-labelledby="ajuda-ctx-titulo">
      <h2 class="ajuda-rotulo" id="ajuda-ctx-titulo">Você precisa de ajuda com</h2>
      <ul class="list-unstyled ajuda-ctx-lista">${linhas.join("")}</ul>
      ${
        setor && setorDoContexto
          ? `<p class="ajuda-ctx-setor"><i class="bi ${iconeSeguro(setor.icone, "bi-grid")}" aria-hidden="true"></i>
               Vamos chamar alguém do setor <strong>${escapeHTML(setor.nome)}</strong> · Corredor ${escapeHTML(setor.corredor)}</p>`
          : ""
      }
    </section>`;
}

/** Setores do kit primeiro (marcados), depois os demais na ordem do arquivo. */
function setoresOrdenados() {
  const doKit = new Set((estado.problema?.itens ?? []).map((i) => i.produto?.localizacao?.setorId).filter(Boolean));
  return {
    doKit,
    lista: [...estado.setores].sort((a, b) => Number(doKit.has(b.id)) - Number(doKit.has(a.id))),
  };
}

function seletorSetorHTML() {
  const { doKit, lista } = setoresOrdenados();
  if (!lista.length) {
    return `<p class="ajuda-vazio"><i class="bi bi-exclamation-triangle" aria-hidden="true"></i>
              Não conseguimos carregar os setores agora. Procure um colaborador da loja ou vá até o atendimento.</p>`;
  }
  return `
    <fieldset class="ajuda-campo">
      <legend class="ajuda-rotulo">Em qual setor você está?</legend>
      <div class="ajuda-setores">
        ${lista
          .map(
            (s) => `
          <div class="ajuda-setor">
            <input type="radio" class="ajuda-radio" name="setor" id="ajuda-setor-${s.id}" value="${s.id}"
                   ${estado.setor?.id === s.id ? "checked" : ""}>
            <label for="ajuda-setor-${s.id}" class="ajuda-setor-card">
              <span class="ajuda-setor-icone" aria-hidden="true"><i class="bi ${iconeSeguro(s.icone, "bi-grid")}"></i></span>
              <span class="ajuda-setor-nome">${escapeHTML(s.nome)}</span>
              <span class="ajuda-setor-corr">Corredor ${escapeHTML(s.corredor)}</span>
              ${doKit.has(s.id) ? '<span class="ajuda-setor-tag">No seu kit</span>' : ""}
              <i class="bi bi-check-circle-fill ajuda-setor-check" aria-hidden="true"></i>
            </label>
          </div>`,
          )
          .join("")}
      </div>
    </fieldset>`;
}

function motivosHTML() {
  return `
    <fieldset class="ajuda-campo">
      <legend class="ajuda-rotulo">Qual o motivo? <span class="ajuda-opcional">(opcional)</span></legend>
      <div class="ajuda-chips">
        ${MOTIVOS.map(
          (m) => `
          <span class="ajuda-chip">
            <input type="radio" class="ajuda-radio" name="motivo" id="ajuda-motivo-${m.id}" value="${m.id}"
                   ${estado.motivo === m.id ? "checked" : ""}>
            <label for="ajuda-motivo-${m.id}"><i class="bi ${m.icone}" aria-hidden="true"></i> ${m.rotulo}</label>
          </span>`,
        ).join("")}
      </div>
    </fieldset>`;
}

function pedidoHTML() {
  const temSetor = Boolean(estado.setor);
  return `
    <header class="ajuda-cab">
      <span class="ajuda-cab-icone" aria-hidden="true"><i class="bi bi-person-raised-hand"></i></span>
      <h1 class="ajuda-titulo" tabindex="-1" data-titulo-estado>Chamar um vendedor</h1>
      <p class="ajuda-sub">Um vendedor do setor vem até você.</p>
    </header>

    ${
      estado.aviso
        ? `<p class="ajuda-aviso" role="status"><i class="bi bi-info-circle-fill" aria-hidden="true"></i> ${escapeHTML(estado.aviso)}</p>`
        : ""
    }

    <form id="ajuda-form" class="ajuda-form" novalidate>
      ${contextoHTML()}
      ${estado.setorDoContexto ? "" : seletorSetorHTML()}
      ${motivosHTML()}

      <div class="ajuda-campo">
        <div class="ajuda-obs-topo">
          <label for="ajuda-obs" class="ajuda-rotulo">Observação <span class="ajuda-opcional">(opcional)</span></label>
          <small id="ajuda-obs-contador" class="ajuda-contador">${estado.observacao.length}/${MAX_OBS}</small>
        </div>
        <textarea id="ajuda-obs" class="form-control ajuda-obs" rows="2" maxlength="${MAX_OBS}"
                  placeholder="Ex.: preciso de 3 metros de cano" aria-describedby="ajuda-obs-contador">${escapeHTML(estado.observacao)}</textarea>
      </div>

      <div class="ajuda-acoes">
        <button type="submit" class="btn btn-lume-acento btn-lg" id="ajuda-chamar" ${temSetor ? "" : "disabled"}
                aria-describedby="ajuda-dica-setor">
          <i class="bi bi-person-raised-hand" aria-hidden="true"></i> Chamar vendedor
        </button>
        <a href="index.html" class="btn btn-lume-outline btn-lg" data-voltar-historico>Cancelar</a>
      </div>
      <p class="ajuda-dica" id="ajuda-dica-setor" ${temSetor ? "hidden" : ""}>
        <i class="bi bi-arrow-up-circle" aria-hidden="true"></i> Escolha o setor para chamar o vendedor.
      </p>
    </form>`;
}

function renderPedido(opcoes = {}) {
  pararTimers();
  trocarEstado(pedidoHTML(), opcoes);
}

/** Eventos do formulário (delegados no contêiner: sobrevivem às trocas de estado). */
function ligarFormulario() {
  conteudo.addEventListener("change", (e) => {
    const alvo = e.target;
    if (alvo.name === "setor") {
      estado.setor = estado.setores.find((s) => s.id === Number(alvo.value)) ?? null;
      const botao = document.getElementById("ajuda-chamar");
      botao.disabled = !estado.setor;
      document.getElementById("ajuda-dica-setor").hidden = Boolean(estado.setor);
    }
    if (alvo.name === "motivo") estado.motivo = alvo.value;
  });

  conteudo.addEventListener("input", (e) => {
    if (e.target.id !== "ajuda-obs") return;
    estado.observacao = e.target.value.slice(0, MAX_OBS);
    const contador = document.getElementById("ajuda-obs-contador");
    contador.textContent = `${estado.observacao.length}/${MAX_OBS}`;
    contador.classList.toggle("is-limite", estado.observacao.length >= MAX_OBS - 10);
    if (estado.observacao.length >= MAX_OBS) anuncio.textContent = `Limite de ${MAX_OBS} caracteres atingido.`;
  });

  conteudo.addEventListener("submit", (e) => {
    e.preventDefault();
    if (estado.setor) confirmar();
  });

  conteudo.addEventListener("click", (e) => {
    if (e.target.closest("[data-cancelar-chamada]")) cancelarChamada();
  });
}

function dadosDaSessao() {
  const motivo = MOTIVOS.find((m) => m.id === estado.motivo)?.rotulo ?? null;
  return {
    problemaIdentificadoId: estado.problema?.id ?? null,
    produtoId: estado.produto?.id ?? null,
    setor: estado.setor?.id ?? null,
    motivo,
    observacao: estado.observacao.trim() || null,
    chamouVendedor: true,
  };
}

function confirmar() {
  const sessao = dadosDaSessao();
  registrarSessao(sessao);
  const s = estado.setor;
  const chamada = {
    inicio: Date.now() + CHAMANDO_MS, // a contagem começa quando a equipe é "avisada"
    setor: { id: s.id, nome: s.nome, corredor: s.corredor },
    contexto: {
      produtoId: estado.produto?.id ?? null,
      problemaId: estado.problema?.id ?? null,
      setorId: estado.setorDoContexto ? s.id : null,
    },
    motivo: estado.motivo,
    observacao: sessao.observacao,
  };
  salvarChamada(chamada);
  estado.aviso = "";
  mostrarChamada(chamada);
}

function cancelarChamada() {
  const chamada = lerChamada();
  pararTimers();
  apagarChamada();
  registrarSessao({ ...dadosDaSessao(), setor: chamada?.setor?.id ?? estado.setor?.id ?? null, evento: "cancelamento" });
  estado.aviso = "Chamada cancelada. Se precisar, é só chamar de novo.";
  renderPedido({ mensagem: "Chamada cancelada." });
}

/** Mostra "chamando" pelo tempo que falta até `inicio` e depois "a caminho". */
function mostrarChamada(chamada, { focar = true } = {}) {
  pararTimers();
  const falta = chamada.inicio - Date.now();
  if (falta > 0) {
    renderChamando(chamada, { focar });
    timerChamando = setTimeout(() => renderACaminho(chamada), falta);
  } else {
    renderACaminho(chamada, { focar });
  }
}

function renderChamando(chamada, { focar = true } = {}) {
  const texto = `Avisando a equipe do setor ${chamada.setor.nome}…`;
  trocarEstado(
    `
    <div class="ajuda-chamando">
      <div class="ajuda-ondas" aria-hidden="true">
        <span class="ajuda-onda"></span><span class="ajuda-onda"></span><span class="ajuda-onda"></span>
        <span class="ajuda-ondas-icone"><i class="bi bi-person-raised-hand"></i></span>
      </div>
      <h1 class="ajuda-titulo" tabindex="-1" data-titulo-estado>${escapeHTML(texto)}</h1>
      <p class="ajuda-sub">Só um instante.</p>
    </div>`,
    { focar, mensagem: texto },
  );
}

function destinoVolta(contexto) {
  if (contexto?.problemaId) return { href: `kit.html?id=${contexto.problemaId}`, rotulo: "Voltar à minha lista", icone: "bi-list-check" };
  if (contexto?.produtoId) return { href: `produto.html?id=${contexto.produtoId}`, rotulo: "Voltar ao produto", icone: "bi-arrow-left" };
  return { href: "index.html", rotulo: "Voltar ao início", icone: "bi-house-door" };
}

const formatarTempo = (ms) => {
  const s = Math.ceil(Math.max(ms, 0) / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

function aCaminhoHTML(chamada) {
  const { setor } = chamada;
  const volta = destinoVolta(chamada.contexto);
  const motivo = MOTIVOS.find((m) => m.id === chamada.motivo);
  const resumo = [motivo?.rotulo, chamada.observacao ? `“${chamada.observacao}”` : null].filter(Boolean);
  return `
    <div class="ajuda-ok">
      <span class="ajuda-ok-icone" aria-hidden="true"><i class="bi bi-check-lg"></i></span>
      <h1 class="ajuda-titulo" tabindex="-1" data-titulo-estado>Pronto! Um vendedor do setor ${escapeHTML(setor.nome)} foi avisado.</h1>
    </div>

    <section class="ajuda-card ajuda-espera" aria-label="Enquanto o vendedor vem">
      <p class="ajuda-espera-local">
        <span class="ajuda-espera-pino" aria-hidden="true"><i class="bi bi-geo-alt-fill"></i></span>
        <span>Fique perto do <strong>Corredor ${escapeHTML(setor.corredor)}</strong></span>
      </p>

      <div class="ajuda-relogio">
        <svg class="ajuda-anel" viewBox="0 0 120 120" aria-hidden="true">
          <circle class="ajuda-anel-fundo" cx="60" cy="60" r="52"></circle>
          <circle class="ajuda-anel-progresso" id="ajuda-anel" cx="60" cy="60" r="52" pathLength="1"></circle>
        </svg>
        <div class="ajuda-relogio-texto">
          <span class="ajuda-tempo" id="ajuda-tempo" role="timer" aria-label="Tempo estimado restante">${formatarTempo(chamada.inicio + ESPERA_MS - Date.now())}</span>
          <small>tempo estimado</small>
        </div>
      </div>
      <p class="ajuda-chegando" id="ajuda-chegando" hidden>
        <i class="bi bi-person-walking" aria-hidden="true"></i> O vendedor deve estar chegando
      </p>

      ${resumo.length ? `<p class="ajuda-resumo"><i class="bi bi-chat-left-text" aria-hidden="true"></i> ${resumo.map(escapeHTML).join(" · ")}</p>` : ""}
    </section>

    <div class="ajuda-acoes">
      <a href="${volta.href}" class="btn btn-lume btn-lg"><i class="bi ${volta.icone}" aria-hidden="true"></i> ${volta.rotulo}</a>
      <button type="button" class="btn btn-lume-outline btn-lg" data-cancelar-chamada>
        <i class="bi bi-x-circle" aria-hidden="true"></i> Cancelar chamada
      </button>
    </div>
    <p class="ajuda-nota">Simulação do MVP: no projeto final, o aviso chega ao vendedor do setor.</p>`;
}

function renderACaminho(chamada, { focar = true } = {}) {
  pararTimers();
  trocarEstado(aCaminhoHTML(chamada), {
    focar,
    mensagem: `Pronto! Um vendedor do setor ${chamada.setor.nome} foi avisado. Fique perto do corredor ${chamada.setor.corredor}.`,
  });

  const fim = chamada.inicio + ESPERA_MS;
  let ultimoMinuto = null;
  const tique = () => {
    const tempo = document.getElementById("ajuda-tempo");
    if (!tempo) return; // ainda na transição
    const restante = Math.max(fim - Date.now(), 0);
    tempo.textContent = formatarTempo(restante);
    document.getElementById("ajuda-anel").style.strokeDashoffset = String(1 - restante / ESPERA_MS);

    const minuto = Math.ceil(restante / 60000);
    if (ultimoMinuto !== null && minuto !== ultimoMinuto && restante > 0) {
      anuncio.textContent = `Faltam cerca de ${minuto} ${minuto === 1 ? "minuto" : "minutos"}.`;
    }
    ultimoMinuto = minuto;

    if (restante === 0) {
      clearInterval(timerContagem);
      timerContagem = null;
      document.getElementById("ajuda-chegando").hidden = false;
      tempo.closest(".ajuda-relogio").classList.add("is-zerado");
      anuncio.textContent = "O vendedor deve estar chegando.";
    }
  };
  setTimeout(tique, reduzirMovimento() ? 0 : TRANSICAO_MS + 10);
  timerContagem = setInterval(tique, 1000);
}

async function iniciar() {
  const params = new URLSearchParams(location.search);
  const chamada = lerChamada();
  // Chamada em andamento: o contexto salvo vale mais que o da URL.
  const ctx = chamada?.contexto ?? {
    produtoId: idValido(params.get("produto")),
    problemaId: idValido(params.get("problema")),
    setorId: idValido(params.get("setor")),
  };

  try {
    const [setores, produto, problema] = await Promise.all([
      getSetores(),
      ctx.produtoId ? getProdutoById(ctx.produtoId) : null,
      ctx.problemaId ? getProblemaById(ctx.problemaId) : null,
    ]);
    estado.setores = setores;
    estado.produto = produto;
    estado.problema = problema;
    const setorId = ctx.setorId ?? produto?.localizacao?.setorId ?? null;
    estado.setor = setores.find((s) => s.id === setorId) ?? null;
    estado.setorDoContexto = Boolean(estado.setor);
  } catch (erro) {
    console.error("[LUME] Falha ao carregar os dados da ajuda.", erro);
  }

  if (chamada) {
    estado.motivo = chamada.motivo ?? null;
    estado.observacao = chamada.observacao ?? "";
    if (!estado.setor) estado.setor = estado.setores.find((s) => s.id === chamada.setor.id) ?? null;
  }

  ligarFormulario();
  conteudo.innerHTML = "";
  if (chamada) mostrarChamada(chamada, { focar: false });
  else renderPedido({ focar: false });
  conteudo.setAttribute("aria-busy", "false");
}

iniciar();
