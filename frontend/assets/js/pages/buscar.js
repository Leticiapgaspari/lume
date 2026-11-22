// Página: buscar.html — "Tenho um problema": o cliente descreve o que precisa resolver.
import { getProblemas, buscar } from "../data.js";
import { nivelConfianca as nivelPorPontos } from "../search.js";
import { nivelConfianca as nivelPorProbabilidade } from "../ia/ia.js";
import { listarBuscasRecentes, salvarBuscaRecente, limparBuscasRecentes } from "../session.js";
import {
  renderHeader,
  renderBreadcrumb,
  renderFooter,
  renderJornada,
  escapeHTML,
  iconeProdutoHTML,
  problemaEmFrase,
  destacarPalavras,
  textoCorrecoes,
  INICIO,
} from "../components.js";

const VOLTAR = { rotulo: "Voltar ao início", href: "index.html" };
renderHeader({ voltar: VOLTAR });
renderBreadcrumb([INICIO, { rotulo: "Descrever problema" }], { voltar: VOLTAR });
renderJornada(1);
renderFooter();

const LIMITE = 150;
const ALTURA_MAXIMA = 168; // ~6 linhas; depois disso o campo rola
const PLACEHOLDERS = ["minha torneira está pingando", "quero pintar o quarto", "a lâmpada queimou"];
const ORDEM_PREVIA = ["principal", "ferramenta", "complementar", "seguranca"];

const form = document.getElementById("form-busca");
const campo = document.getElementById("busca-q");
const caixa = document.getElementById("busca-campo");
const contador = document.getElementById("busca-contador");
const botao = document.getElementById("busca-enviar");
const textoBotao = botao.querySelector(".busca-enviar-texto");
const carregando = botao.querySelector(".busca-enviar-carregando");

/** Remove espaços extras (inclusive quebras de linha) do texto digitado. */
const limparTexto = (texto) => String(texto ?? "").replace(/\s+/g, " ").trim();

/** Problemas com itens completos, carregados uma vez (para o painel ao vivo e as sugestões). */
let problemas = [];

function ajustarAltura() {
  campo.style.height = "auto";
  campo.style.height = `${Math.min(campo.scrollHeight, ALTURA_MAXIMA)}px`;
  campo.style.overflowY = campo.scrollHeight > ALTURA_MAXIMA ? "auto" : "hidden";
}

function atualizarContador() {
  const total = campo.value.length;
  contador.firstChild.textContent = `${total}/${LIMITE}`;
  contador.classList.toggle("is-perto", total >= LIMITE - 20);
}

function marcarInvalido(invalido) {
  campo.classList.toggle("is-invalid", invalido);
  caixa.classList.toggle("is-invalid", invalido);
  if (invalido) campo.setAttribute("aria-invalid", "true");
  else campo.removeAttribute("aria-invalid");
}

function preencher(texto) {
  campo.value = String(texto ?? "").slice(0, LIMITE);
  ajustarAltura();
  atualizarContador();
  marcarInvalido(false);
  atualizarPainel();
}

let temporizadorPainel = null;
campo.addEventListener("input", () => {
  ajustarAltura();
  atualizarContador();
  if (limparTexto(campo.value)) marcarInvalido(false);
  clearTimeout(temporizadorPainel);
  temporizadorPainel = setTimeout(atualizarPainel, 300);
});

// Enter envia; Shift+Enter quebra a linha (ignora Enter durante composição de acentos/IME).
campo.addEventListener("keydown", (evento) => {
  if (evento.key === "Enter" && !evento.shiftKey && !evento.isComposing) {
    evento.preventDefault();
    form.requestSubmit();
  }
});

let indicePlaceholder = 0;
setInterval(() => {
  if (campo.value || document.activeElement === campo || document.hidden) return;
  indicePlaceholder = (indicePlaceholder + 1) % PLACEHOLDERS.length;
  campo.placeholder = `Ex.: ${PLACEHOLDERS[indicePlaceholder]}`;
}, 3000);

function definirCarregando(ativo) {
  botao.disabled = ativo;
  textoBotao.hidden = ativo;
  carregando.hidden = !ativo;
  botao.setAttribute("aria-busy", String(ativo));
}

function enviar(texto) {
  const q = limparTexto(texto).slice(0, LIMITE);
  if (!q) {
    marcarInvalido(true);
    campo.focus();
    return;
  }
  definirCarregando(true);
  salvarBuscaRecente(q);
  // Pequena pausa só para o cliente perceber que o pedido foi recebido.
  setTimeout(() => {
    location.href = `resultados.html?q=${encodeURIComponent(q)}`;
  }, 350);
}

form.addEventListener("submit", (evento) => {
  evento.preventDefault();
  if (botao.disabled) return;
  enviar(campo.value);
});

// Ao voltar pelo histórico (cache do navegador), o botão precisa estar ativo de novo.
window.addEventListener("pageshow", () => {
  definirCarregando(false);
  renderRecentes();
});

/** Preenche o campo com o texto do atalho e envia. */
function usarAtalho(texto) {
  if (botao.disabled) return;
  preencher(texto);
  enviar(texto);
}

function manterBotaoVisivel() {
  const vv = window.visualViewport;
  if (!vv || document.activeElement !== campo) return;
  const limite = vv.offsetTop + vv.height - 12;
  const base = botao.getBoundingClientRect().bottom;
  if (base > limite) window.scrollBy({ top: base - limite, behavior: "smooth" });
}

window.visualViewport?.addEventListener("resize", manterBotaoVisivel);
campo.addEventListener("focus", () => setTimeout(manterBotaoVisivel, 300));

const painel = document.getElementById("busca-painel");
const statusPainel = document.getElementById("busca-painel-status");

/** Até 3 itens do kit, priorizando um de cada papel (principal, ferramenta, complementar…). */
function previaKit(problema) {
  const itens = problema.itens ?? [];
  const escolhidos = ORDEM_PREVIA.map((tipo) => itens.find((i) => i.tipo === tipo)).filter(Boolean);
  for (const item of itens) {
    if (escolhidos.length >= 3) break;
    if (!escolhidos.includes(item)) escolhidos.push(item);
  }
  return escolhidos.slice(0, 3);
}

let ultimoAnunciado = "";
function definirEstado(estado, anuncio = "") {
  painel.dataset.estado = estado;
  if (anuncio !== ultimoAnunciado) {
    statusPainel.textContent = anuncio;
    ultimoAnunciado = anuncio;
  }
}

/** Linha opcional do painel: some quando não há conteúdo. */
function linha(id, html) {
  const el = document.getElementById(id);
  el.innerHTML = html;
  el.hidden = !html;
}

let consultaAtual = 0;

async function atualizarPainel() {
  clearTimeout(temporizadorPainel);
  const texto = limparTexto(campo.value);
  if (!texto) return definirEstado("inicial");
  if (!problemas.length) return; // dados ainda carregando

  const minhaConsulta = ++consultaAtual;
  const resultado = await buscar(texto);
  if (minhaConsulta !== consultaAtual) return; // o cliente já digitou outra coisa
  if (!resultado?.problema) return definirEstado("sem-resultado", "Ainda não reconheci esse problema.");

  const { problema, ia } = resultado;
  const principal = problemas.find((p) => p.id === problema.id) ?? problema;
  const confianca = ia ? nivelPorProbabilidade(resultado.pontuacao) : nivelPorPontos(resultado.pontuacao);
  const duvida = ia?.decisao === "duvida";

  // O que a IA viu: alternativa (na dúvida), correções e as palavras que mais pesaram.
  const segunda = duvida ? problemas.find((p) => p.id === ia.hipoteses[1]?.problemaId) : null;
  linha("busca-alternativa", segunda ? `<i class="bi bi-signpost-split" aria-hidden="true"></i><span>Ou será: <strong>${escapeHTML(segunda.titulo)}</strong>?</span>` : "");
  linha(
    "busca-correcoes",
    ia?.correcoes.length ? `<i class="bi bi-spellcheck" aria-hidden="true"></i><span>Entendi ${textoCorrecoes(ia.correcoes)}</span>` : "",
  );
  linha(
    "busca-destaque",
    ia?.explicacao.length
      ? `<i class="bi bi-lightbulb" aria-hidden="true"></i><span>O que mais pesou: ${destacarPalavras(ia.textoCorrigido, ia.explicacao)}</span>`
      : "",
  );
  document.getElementById("busca-entendi-rotulo").textContent = duvida ? "O LUME acha que é:" : "O LUME entendeu:";

  renderPrevia(principal, confianca, duvida);
}

function renderPrevia(problema, confianca, duvida) {
  document.getElementById("busca-painel-titulo").textContent = problema.titulo;
  document.getElementById("busca-entendi-icone").innerHTML = `<i class="bi ${escapeHTML(problema.icone)}"></i>`;
  document.getElementById("busca-confianca").dataset.nivel = confianca.nivel;
  document.getElementById("busca-confianca-texto").textContent = confianca.texto;

  const itens = previaKit(problema);
  document.getElementById("busca-previa").innerHTML = itens
    .map(
      ({ produto, tipo }) => `
      <li class="busca-previa-item">
        ${iconeProdutoHTML(produto, tipo)}
        <span>${escapeHTML(produto.nome)}</span>
      </li>`,
    )
    .join("");

  const principal = (problema.itens ?? []).find((i) => i.tipo === "principal")?.produto ?? itens[0]?.produto;
  const local = principal?.localizacao;
  document.getElementById("busca-setor").innerHTML = local
    ? `<i class="bi bi-signpost-split" aria-hidden="true"></i>
       <span>Você vai passar por: <strong>${escapeHTML(local.setor)} · Corredor ${escapeHTML(local.corredor)}</strong></span>`
    : "";

  definirEstado(
    "entendido",
    `${duvida ? "Talvez" : "Entendi:"} você quer ${problemaEmFrase(problema)}. ${confianca.texto}.`,
  );
}

const secaoRecentes = document.getElementById("busca-recentes");
const listaRecentes = document.getElementById("busca-recentes-lista");

function renderRecentes() {
  const recentes = listarBuscasRecentes(3);
  secaoRecentes.hidden = recentes.length === 0;
  listaRecentes.innerHTML = recentes
    .map(
      (texto) => `<li><button type="button" class="busca-recente" data-recente="${escapeHTML(texto)}">
        <i class="bi bi-clock-history" aria-hidden="true"></i><span>${escapeHTML(texto)}</span></button></li>`,
    )
    .join("");
}

listaRecentes.addEventListener("click", (evento) => {
  const item = evento.target.closest("[data-recente]");
  if (item) usarAtalho(item.dataset.recente);
});

document.getElementById("busca-limpar").addEventListener("click", () => {
  limparBuscasRecentes();
  renderRecentes();
  campo.focus({ preventScroll: true });
});

document.querySelectorAll("[data-exemplo]").forEach((exemplo) =>
  exemplo.addEventListener("click", () => usarAtalho(exemplo.textContent)),
);

/** Fade nas bordas da fileira de chips (celular) só onde ainda há conteúdo para rolar. */
function atualizarFadeChips() {
  const wrap = document.getElementById("busca-chips-wrap");
  const trilho = document.getElementById("busca-sugestoes");
  const max = trilho.scrollWidth - trilho.clientWidth;
  wrap.classList.toggle("tem-antes", trilho.scrollLeft > 4);
  wrap.classList.toggle("tem-depois", max > 4 && trilho.scrollLeft < max - 4);
}

async function carregarSugestoes() {
  const alvo = document.getElementById("busca-sugestoes");
  try {
    problemas = await getProblemas();
    if (!problemas.length) {
      alvo.closest(".busca-secao").hidden = true;
      return;
    }
    alvo.innerHTML = problemas
      .map(
        (p) => `<button type="button" class="busca-chip" data-sugestao="${escapeHTML(p.titulo)}">
          <i class="bi ${escapeHTML(p.icone)}" aria-hidden="true"></i><span>${escapeHTML(p.titulo)}</span></button>`,
      )
      .join("");
    alvo.addEventListener("click", (evento) => {
      const chip = evento.target.closest("[data-sugestao]");
      if (chip) usarAtalho(chip.dataset.sugestao);
    });
    alvo.addEventListener("scroll", atualizarFadeChips, { passive: true });
    window.addEventListener("resize", atualizarFadeChips);
    atualizarFadeChips();
    atualizarPainel(); // caso já haja texto (ex.: chegou com ?q=)
  } catch (erro) {
    console.error("[LUME] Falha ao carregar sugestões.", erro);
    alvo.closest(".busca-secao").hidden = true;
  }
}

const qInicial = new URLSearchParams(location.search).get("q");
if (qInicial) preencher(limparTexto(qInicial));
else {
  ajustarAltura();
  atualizarContador();
}

// Foco automático só em telas ≥768px (no celular abriria o teclado por cima da página).
if (window.matchMedia("(min-width: 768px)").matches) {
  campo.focus({ preventScroll: true });
  campo.setSelectionRange(campo.value.length, campo.value.length);
}

renderRecentes();
carregarSugestoes();
