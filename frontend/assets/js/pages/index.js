// Página inicial.
import { getProblemas, getProblemaById } from "../data.js";
import { escapeHTML, iconeProdutoHTML, renderHeader, renderFooter, cardProblemaHTML, reduzirMovimento } from "../components.js";
import { normalizarTexto } from "../search.js";
import { iniciarExploreLoja } from "./index-explore.js";

const TITULO_DEMO = "Pintar quarto";
const TITULOS_CHIPS = ["Torneira vazando", "Pintar quarto", "Trocar lâmpada"];

const urlResultados = (q) => `resultados.html?q=${encodeURIComponent(q)}`;
const esperar = (ms) => new Promise((ok) => setTimeout(ok, ms));
const porTitulo = (lista, titulo) => lista.find((p) => normalizarTexto(p.titulo) === normalizarTexto(titulo));

function iniciarRevelacao() {
  const alvos = document.querySelectorAll(".home-revelar");
  if (reduzirMovimento() || !("IntersectionObserver" in window)) return;

  document.documentElement.classList.add("home-anima");
  const obs = new IntersectionObserver(
    (entradas) => {
      entradas.forEach((e) => {
        if (!e.isIntersecting) return;
        e.target.classList.add("is-visivel");
        obs.unobserve(e.target);
      });
    },
    { rootMargin: "0px 0px -8% 0px", threshold: 0.12 },
  );
  // Escalonamento suave entre irmãos de uma mesma linha.
  alvos.forEach((el) => {
    const grupo = el.closest(".row");
    const i = grupo ? Math.max(0, [...grupo.querySelectorAll(".home-revelar")].indexOf(el)) : 0;
    el.style.setProperty("--atraso", `${Math.min(i, 4) * 90}ms`);
    obs.observe(el);
  });
}

function renderChips(problemas) {
  const alvo = document.getElementById("home-chips");
  let escolhidos = TITULOS_CHIPS.map((t) => porTitulo(problemas, t)).filter(Boolean);
  if (!escolhidos.length) escolhidos = problemas.slice(0, 3);
  alvo.innerHTML = escolhidos
    .map(
      (p) => `<a class="home-chip" href="${urlResultados(p.titulo)}">
        <i class="bi ${escapeHTML(p.icone)}" aria-hidden="true"></i> ${escapeHTML(p.titulo)}</a>`,
    )
    .join("");
}

function itensDestaque(problema) {
  const itens = problema.itens ?? [];
  const escolhidos = ["principal", "ferramenta", "complementar"]
    .map((tipo) => itens.find((i) => i.tipo === tipo))
    .filter(Boolean);
  for (const item of itens) {
    if (escolhidos.length >= 3) break;
    if (!escolhidos.includes(item)) escolhidos.push(item);
  }
  return escolhidos.slice(0, 3);
}

function textoLocal(produto) {
  const l = produto?.localizacao;
  return l ? `Corredor ${l.corredor} · Prateleira ${l.prateleira}` : "Consulte o mapa da loja";
}

function prepararCelular(problema) {
  const itens = itensDestaque(problema);
  document.getElementById("home-chat-produtos").innerHTML = itens
    .map(
      ({ produto, tipo }) => `
      <div class="home-chat-produto" data-etapa="produto">
        ${iconeProdutoHTML(produto, tipo)}
        <span>${escapeHTML(produto.nome)}</span>
      </div>`,
    )
    .join("");
  const principal = itens.find((i) => i.tipo === "principal") ?? itens[0];
  document.getElementById("home-chat-local-texto").textContent = textoLocal(principal?.produto);
}

async function animarCelular() {
  const chat = document.getElementById("home-chat");
  const texto = document.getElementById("home-digitando-texto");
  const frase = "quero pintar meu quarto";
  const etapas = (nome) => [...chat.querySelectorAll(`[data-etapa="${nome}"]`)];
  const mostrar = (els) => els.forEach((el) => el.classList.add("is-on"));

  if (reduzirMovimento()) {
    texto.textContent = frase;
    chat.classList.add("is-estatico");
    mostrar([...chat.querySelectorAll("[data-etapa]")].filter((el) => el.dataset.etapa !== "pensando"));
    return;
  }

  // Pausa a animação quando o celular sai da tela ou a aba fica oculta.
  let naTela = true;
  let acordar = null;
  const podeRodar = () => naTela && !document.hidden;
  const aguardarVisivel = () => (podeRodar() ? Promise.resolve() : new Promise((ok) => (acordar = ok)));
  const reavaliar = () => {
    if (podeRodar() && acordar) {
      acordar();
      acordar = null;
    }
  };
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([e]) => {
      naTela = e.isIntersecting;
      reavaliar();
    }).observe(chat);
  }
  document.addEventListener("visibilitychange", reavaliar);

  const passo = async (ms) => {
    await esperar(ms);
    await aguardarVisivel();
  };

  for (;;) {
    chat.classList.remove("is-saindo");
    chat.querySelectorAll(".is-on").forEach((el) => el.classList.remove("is-on"));
    texto.textContent = "";
    await passo(600);

    mostrar(etapas("cliente"));
    chat.classList.add("is-digitando");
    for (const letra of frase) {
      texto.textContent += letra;
      await esperar(55 + Math.random() * 60);
    }
    chat.classList.remove("is-digitando");
    await passo(400);

    mostrar(etapas("pensando"));
    await passo(1100);
    etapas("pensando").forEach((el) => el.classList.remove("is-on"));

    mostrar(etapas("resposta"));
    await passo(450);
    for (const card of etapas("produto")) {
      mostrar([card]);
      await passo(320);
    }
    await passo(300);
    mostrar(etapas("local"));

    await passo(4200);
    chat.classList.add("is-saindo");
    await passo(600);
  }
}

function erroHTML(texto) {
  return `<div class="estado-vazio w-100"><i class="bi bi-exclamation-triangle icone-acento" aria-hidden="true"></i> ${texto}
    <a href="ajuda.html">Chamar um vendedor</a>.</div>`;
}

renderFooter();
renderHeader({ voltar: false });
iniciarRevelacao();
iniciarExploreLoja();

try {
  const problemas = await getProblemas();
  const lista = document.getElementById("lista-problemas");
  lista.innerHTML = problemas.length
    ? problemas.map(cardProblemaHTML).join("")
    : `<div class="estado-vazio w-100">Nenhum problema cadastrado ainda.</div>`;
  renderChips(problemas);

  const resumoDemo = porTitulo(problemas, TITULO_DEMO) ?? problemas[0];
  const problemaDemo = resumoDemo ? await getProblemaById(resumoDemo.id) : null;
  if (problemaDemo?.itens?.length) {
    prepararCelular(problemaDemo);
    animarCelular();
  }
} catch (erro) {
  console.error("[LUME] Falha ao carregar dados da página inicial.", erro);
  document.getElementById("lista-problemas").innerHTML = erroHTML("Não foi possível carregar os problemas.");
}
