// js/api.js: consumo assíncrono da PokéAPI por tipo elemental (Fetch + Promise.all)
const URL_BASE = "https://pokeapi.co/api/v2";
const QTD_CARDS = 6;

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

//buca os dados do tipo de pokemon e coloca na devida pagina, em caso de erro, mostra mensagem e botão para tentar novamente
async function carregarCardsPorTipo(tipo, idContainer) {
  const container = document.getElementById(idContainer);
  if (!container) return;


  // tela de carregamento enquanto busca os dados da API
  container.setAttribute("aria-busy", "true");
  container.innerHTML = '<div class="loading">Invocando cartas elementais...</div>';

  try {
    // busca os dados do tipo de pokemon e pega apenas os primeiros 6 pokemons
    const dadosTipo = await buscarJSON(`${URL_BASE}/type/${tipo}`);
    const primeiros = dadosTipo.pokemon.slice(0, QTD_CARDS);

    // espera todas as buscas de pokemons serem resolvidas antes de montar os cards
    const pokemons = await Promise.all(
      primeiros.map((item) => buscarJSON(item.pokemon.url))
    );

    // monta os cards e coloca na tela
    container.innerHTML = pokemons.map(montarCard).join("");
  } catch (erro) {
    // em caso de erro, mostra mensagem e botão para tentar novamente
    console.error("Falha ao carregar cartas:", erro);
    container.innerHTML = `
      <div class="erro">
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

// Carrega os cards de um tipo específico de pokemon quando a página é carregada
document.addEventListener("DOMContentLoaded", () => {
  const tipo = document.body.dataset.tipo;
  if (tipo) carregarCardsPorTipo(tipo, "cards");
});