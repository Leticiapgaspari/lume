// Página inicial (landing page). Todo dado de produto/problema vem de data.js.
import { getProblemas, getProblemaById, getSetores } from "../data.js";
import { escapeHTML, badgeTipo, iconeProdutoHTML, renderHeader, renderFooter, cardProblemaHTML, problemaEmFrase, plural, reduzirMovimento } from "../components.js";
import { normalizarTexto } from "../search.js";
import { renderStoreMap } from "../map.js";

/** Problema usado na demonstração (hero + seção do kit). */
const TITULO_DEMO = "Pintar quarto";
/** Problemas sugeridos como chips no hero (na ordem desejada). */
const TITULOS_CHIPS = ["Torneira vazando", "Pintar quarto", "Trocar lâmpada"];
/** Ordem de exibição dos grupos do kit. */
const ORDEM_TIPOS = ["principal", "ferramenta", "complementar", "seguranca"];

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

/** Escolhe 3 itens representativos do kit: principal, 1ª ferramenta, 1º complementar. */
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

function renderKit(problema) {
  const alvo = document.getElementById("demo-kit");
  const grupos = ORDEM_TIPOS.map((tipo) => ({ tipo, itens: problema.itens.filter((i) => i.tipo === tipo) })).filter(
    (g) => g.itens.length,
  );

  document.getElementById("demo-problema-nome").textContent = problemaEmFrase(problema);
  alvo.innerHTML = grupos
    .map(
      ({ tipo, itens }) => `
      <div class="home-kit-grupo">
        <div class="home-kit-grupo-topo">${badgeTipo(tipo)}<span class="home-kit-grupo-qtd">${plural(itens.length, "item", "itens")}</span></div>
        <ul class="list-unstyled mb-0">
          ${itens
            .map(
              ({ produto, motivo }) => `
            <li class="home-kit-item">
              ${iconeProdutoHTML(produto, tipo)}
              <span class="home-kit-item-texto">
                <strong>${escapeHTML(produto.nome)}</strong>
                <span>${escapeHTML(motivo ?? produto.descricaoSimples ?? "")}</span>
              </span>
              ${produto.localizacao ? `<span class="home-kit-item-local" title="Corredor ${escapeHTML(produto.localizacao.corredor)}">Corr. ${escapeHTML(produto.localizacao.corredor)}</span>` : ""}
            </li>`,
            )
            .join("")}
        </ul>
      </div>`,
    )
    .join("");

  document.getElementById("demo-link-kit").href = `kit.html?id=${encodeURIComponent(problema.id)}`;
}

/** Mini mapa 2D (componente compartilhado de map.js) com o setor do produto principal em destaque. */
function renderMiniMapa(setores, problema) {
  const alvo = document.getElementById("demo-mapa");
  const principal = problema.itens.find((i) => i.tipo === "principal")?.produto ?? problema.itens[0]?.produto;
  const destaque = setores.find((s) => s.id === principal?.localizacao?.setorId);

  renderStoreMap(alvo, {
    setores,
    destacados: destaque ? [destaque.id] : [],
    rota: destaque ? [destaque.id] : [],
    compacto: true,
    titulo: `Mapa da loja com o setor ${destaque?.nome ?? ""} destacado e o caminho a partir da entrada`,
  });

  document.getElementById("demo-mapa-legenda").textContent = destaque
    ? `${principal.nome}: setor ${destaque.nome} · ${textoLocal(principal)}`
    : "Localização indisponível no momento.";
}

function erroHTML(texto) {
  return `<div class="estado-vazio w-100"><i class="bi bi-exclamation-triangle icone-acento" aria-hidden="true"></i> ${texto}
    <a href="ajuda.html">Chamar um vendedor</a>.</div>`;
}

renderFooter();
renderHeader({ voltar: false });
iniciarRevelacao();

try {
  const problemas = await getProblemas();
  const lista = document.getElementById("lista-problemas");
  lista.innerHTML = problemas.length
    ? problemas.map(cardProblemaHTML).join("")
    : `<div class="estado-vazio w-100">Nenhum problema cadastrado ainda.</div>`;
  renderChips(problemas);

  const resumoDemo = porTitulo(problemas, TITULO_DEMO) ?? problemas[0];
  if (resumoDemo) {
    const [problemaDemo, setores] = await Promise.all([getProblemaById(resumoDemo.id), getSetores()]);
    if (problemaDemo?.itens?.length) {
      prepararCelular(problemaDemo);
      renderKit(problemaDemo);
      renderMiniMapa(setores, problemaDemo);
      animarCelular();
    } else {
      document.getElementById("demo-kit").innerHTML = erroHTML("Não foi possível carregar o kit de exemplo.");
    }
  }
} catch (erro) {
  console.error("[LUME] Falha ao carregar dados da página inicial.", erro);
  document.getElementById("lista-problemas").innerHTML = erroHTML("Não foi possível carregar os problemas.");
  document.getElementById("demo-kit").innerHTML = erroHTML("Não foi possível carregar o kit de exemplo.");
  document.getElementById("demo-mapa-legenda").textContent = "Mapa indisponível no momento.";
}
