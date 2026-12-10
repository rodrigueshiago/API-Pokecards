// js/api.js: consumo assíncrono da PokéAPI por tipo elemental (Fetch + Promise.all)
const URL_BASE = "https://pokeapi.co/api/v2";
const QTD_CARDS = 6;
const TEMPO_MIN_LOADING = 2500;

// controle de paginação e estado do botão "carregar mais"
let listaPokemons = [];
let proximoIndice = 0;
let carregando = false;

// pausa a execução pelo tempo determinado (ms)
function esperar(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// RN: nomes sempre em maiúsculas
function normalizarNome(nome) {
  return nome.replace(/-/g, " ").toUpperCase();
}

// RN: altura vem em decímetros e peso em hectogramas, dividir por 10
function converterMedida(valor) {
  return (valor / 10).toFixed(1);
}

// Faz uma busca na internet, pega os dados em JSON e devolve os dados já prontos para usar (em Java Script).
async function buscarJSON(url) {
  const resposta = await fetch(url);
  if (!resposta.ok) {
    throw new Error(`Erro HTTP ${resposta.status}`);
  }
  return resposta.json();
}

//====================================card==============================================//

//montar o card do pokemon
function montarCard(p) {
  const arte =
    p.sprites.other["official-artwork"].front_default ||
    p.sprites.front_default ||
    "../img/logo.png";

  const altura = converterMedida(p.height);
  const peso = converterMedida(p.weight);
  const nome = normalizarNome(p.name);

  //barra de vida
  const hp = p.stats.find((s) => s.stat.name === "hp")?.base_stat ?? 0;
  const percentualHp = Math.min((hp / 255) * 100, 100);

  //denomina o tipo de pokemon (fogo, água, planta, etc) e conecta com a classe CSS para colocar a cor baseado no tipo
  const badges = p.types
    .map((t) => `<span class="badge ${t.type.name}">${t.type.name}</span>`)
    .join("");

  //monta o card com as informações do pokemon (estilo HTML)
  return `
    <article class="tcg-card">
      <header class="card-header">
        <h3>${nome}</h3>
        <span class="card-id">#${p.id}</span>
      </header>
      <div class="card-img">
        <img src="${arte}" alt="Ilustração oficial de ${p.name}" loading="lazy">
      </div>
      <div class="card-types">${badges}</div>
      <p class="card-info"><strong>Alt:</strong> ${altura} m | <strong>Peso:</strong> ${peso} kg</p>
      <div class="card-stat">
        <span>HP ${hp}</span>
        <div class="card-stat__barra" role="progressbar" aria-valuemin="0" aria-valuemax="255" aria-valuenow="${hp}">
          <div class="card-stat__preenchimento" style="width:${percentualHp}%"></div>
        </div>
      </div>
    </article>`;
}

//====================================paginação=========================================//

// busca os próximos 6 pokemons da lista e atualiza o índice
async function buscarProximoLote() {
  const lote = listaPokemons.slice(proximoIndice, proximoIndice + QTD_CARDS);

  const pokemons = await Promise.all(
    lote.map((item) => buscarJSON(item.pokemon.url))
  );

  proximoIndice += lote.length;
  return pokemons;
}

// adiciona os novos cards no final do container sem apagar os anteriores
function adicionarCards(container, pokemons) {
  if (pokemons.length === 0) return;

  container.insertAdjacentHTML("beforeend", pokemons.map(montarCard).join(""));

  // aplica atraso na animação de entrada de cada carta nova
  const novas = Array.from(container.children).slice(-pokemons.length);
  novas.forEach((carta, i) => {
    carta.style.animationDelay = `${0.05 + i * 0.1}s`;
  });
}

// atualiza o texto, visibilidade e contador do botão "carregar mais"
function atualizarBotao() {
  const botao = document.getElementById("btn-carregar-mais");
  const status = document.getElementById("status-carregar");
  if (!botao || !status) return;

  const total = listaPokemons.length;
  const restantes = total - proximoIndice;
  status.classList.remove("carregar-mais__status--erro");

  if (restantes <= 0) {
    botao.hidden = true;
    status.textContent = `Fim da lista: todos os ${total} Pokémon deste tipo já foram exibidos.`;
    return;
  }

  botao.hidden = false;
  botao.disabled = false;
  botao.textContent = `Carregar mais ${Math.min(QTD_CARDS, restantes)} Pokémon`;
  status.textContent = `Mostrando ${proximoIndice} de ${total} Pokémon`;
}

//====================================carregamento======================================//

//busca os dados do tipo de pokemon e coloca na devida pagina, em caso de erro, mostra mensagem e botão para tentar novamente
async function carregarCardsPorTipo(tipo, idContainer) {
  const container = document.getElementById(idContainer);
  const botao = document.getElementById("btn-carregar-mais");
  if (!container) return;

  // reseta o controle da lista
  listaPokemons = [];
  proximoIndice = 0;

  // tela de carregamento enquanto busca os dados da API
  container.setAttribute("aria-busy", "true");
  container.innerHTML = '<div class="loading">Invocando cartas elementais...</div>';
  if (botao) botao.disabled = true;

  try {
    // busca os dados do tipo respeitando o tempo mínimo da tela de loading
    const [dadosTipo] = await Promise.all([
      buscarJSON(`${URL_BASE}/type/${tipo}`),
      esperar(TEMPO_MIN_LOADING)
    ]);

    listaPokemons = dadosTipo.pokemon;
    const pokemons = await buscarProximoLote();

    // monta os cards e coloca na tela
    container.innerHTML = "";
    adicionarCards(container, pokemons);
    atualizarBotao();
  } catch (erro) {
    // em caso de erro, mostra mensagem e botão para tentar novamente
    console.error("Falha ao carregar cartas:", erro);
    container.innerHTML = `
      <div class="erro" role="alert">
        <p>Falha ao conectar com os servidores da PokéAPI.</p>
        <button type="button" id="btn-tentar-novamente">Tentar novamente</button>
      </div>`;
    document
      .getElementById("btn-tentar-novamente")
      .addEventListener("click", () => carregarCardsPorTipo(tipo, idContainer));
  } finally {
    container.setAttribute("aria-busy", "false");
  }
}

// busca mais 6 pokemons ao clicar no botão "carregar mais"
async function carregarMais() {
  if (carregando || proximoIndice >= listaPokemons.length) return;

  const container = document.getElementById("cards");
  const botao = document.getElementById("btn-carregar-mais");
  const status = document.getElementById("status-carregar");

  carregando = true;
  botao.disabled = true;
  botao.classList.add("carregando");
  botao.textContent = "Carregando...";
  status.textContent = "";
  status.classList.remove("carregar-mais__status--erro");
  container.setAttribute("aria-busy", "true");

  try {
    const pokemons = await buscarProximoLote();
    adicionarCards(container, pokemons);
    atualizarBotao();
  } catch (erro) {
    console.error("Falha ao carregar mais cartas:", erro);
    status.textContent = "Não foi possível carregar mais Pokémon. Verifique sua conexão e tente novamente.";
    status.classList.add("carregar-mais__status--erro");
    botao.disabled = false;
    botao.textContent = "Tentar novamente";
  } finally {
    carregando = false;
    botao.classList.remove("carregando");
    container.setAttribute("aria-busy", "false");
  }
}

// Carrega os cards de um tipo específico de pokemon quando a página é carregada
document.addEventListener("DOMContentLoaded", () => {
  const tipo = document.body.dataset.tipo;
  if (!tipo) return;

  carregarCardsPorTipo(tipo, "cards");

  const botao = document.getElementById("btn-carregar-mais");
  if (botao) botao.addEventListener("click", carregarMais);
});