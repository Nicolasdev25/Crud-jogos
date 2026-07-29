(function () {
  const API_BASE = "https://api.rawg.io/api/games";
  const STORAGE_KEY_COLLECTION = "rawg_crud_collection_v1";
  const STORAGE_KEY_APIKEY = "rawg_crud_apikey_v1";

  const apiKeyInput = document.getElementById("apiKey");
  const saveKeyBtn = document.getElementById("saveKeyBtn");
  const statusDot = document.getElementById("statusDot");
  const searchInput = document.getElementById("searchInput");
  const searchBtn = document.getElementById("searchBtn");
  const searchResults = document.getElementById("searchResults");
  const searchStatus = document.getElementById("searchStatus");
  const collectionGrid = document.getElementById("collectionGrid");
  const collectionCount = document.getElementById("collectionCount");

  // ---------- estado ----------
  let apiKey = localStorage.getItem(STORAGE_KEY_APIKEY) || "";
  apiKeyInput.value = apiKey;
  updateStatusDot();

  let collection = [];
  try {
    collection = JSON.parse(localStorage.getItem(STORAGE_KEY_COLLECTION)) || [];
  } catch (e) {
    collection = [];
  }

  function updateStatusDot() {
    statusDot.className = "status-dot" + (apiKey ? " ok" : "");
  }

  function persistCollection() {
    localStorage.setItem(STORAGE_KEY_COLLECTION, JSON.stringify(collection));
  }

  // ---------- CONFIG: salvar chave ----------
  saveKeyBtn.addEventListener("click", () => {
    apiKey = apiKeyInput.value.trim();
    localStorage.setItem(STORAGE_KEY_APIKEY, apiKey);
    updateStatusDot();
  });

  // ---------- READ: buscar na RAWG ----------
  let lastSearchGames = [];

  async function searchGames() {
    const query = searchInput.value.trim();
    if (!apiKey) {
      searchStatus.innerHTML =
        '<div class="error-msg">Cole sua chave da API RAWG acima antes de buscar.</div>';
      searchResults.innerHTML = "";
      return;
    }
    if (!query) {
      searchStatus.innerHTML =
        '<div class="error-msg">Digite o nome de um jogo para buscar.</div>';
      return;
    }
    searchStatus.innerHTML = '<div class="loading">Buscando na RAWG...</div>';
    searchResults.innerHTML = "";
    try {
      const url = `${API_BASE}?key=${encodeURIComponent(apiKey)}&search=${encodeURIComponent(query)}&page_size=12`;
      const res = await fetch(url);
      if (!res.ok) {
        throw new Error("HTTP " + res.status);
      }
      const data = await res.json();
      lastSearchGames = data.results || [];
      searchStatus.innerHTML = "";
      renderSearchResults(lastSearchGames);
    } catch (err) {
      searchStatus.innerHTML = `<div class="error-msg">Erro ao buscar jogos: ${err.message}. Verifique a chave da API.</div>`;
    }
  }

  function renderSearchResults(games) {
    if (games.length === 0) {
      searchResults.innerHTML =
        '<div class="empty-state">Nenhum jogo encontrado para essa busca.</div>';
      return;
    }
    searchResults.innerHTML = games
      .map((g) => {
        const img = g.background_image || "";
        const rating = g.rating != null ? g.rating.toFixed(1) : "—";
        const released = g.released || "data desconhecida";
        const alreadyAdded = collection.some((c) => c.id === g.id);
        return `
        <div class="card">
          ${img ? `<img src="${escapeAttr(img)}" alt="Capa de ${escapeAttr(g.name)}" loading="lazy">` : ""}
          <div class="card-body">
            <h3>${escapeHtml(g.name)}</h3>
            <div class="meta-row">
              <span>${escapeHtml(released)}</span>
              <span class="rating-pill">★ ${rating}</span>
            </div>
            <div class="spacer"></div>
            <button class="btn-primary" data-add="${g.id}" ${alreadyAdded ? "disabled" : ""}>
              ${alreadyAdded ? "Já está na coleção" : "Adicionar à coleção"}
            </button>
          </div>
        </div>`;
      })
      .join("");

    searchResults.querySelectorAll("[data-add]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = Number(btn.getAttribute("data-add"));
        const game = games.find((g) => g.id === id);
        if (game) addToCollection(game);
      });
    });
  }

  // ---------- CREATE ----------
  function addToCollection(game) {
    if (collection.some((c) => c.id === game.id)) return;
    collection.push({
      id: game.id,
      name: game.name,
      image: game.background_image || "",
      released: game.released || "",
      rawgRating: game.rating || 0,
      myRating: 5,
      note: "",
    });
    persistCollection();
    renderCollection();
    if (lastSearchGames.length) renderSearchResults(lastSearchGames);
  }

  // ---------- READ + UPDATE + DELETE da coleção ----------
  function renderCollection() {
    collectionCount.textContent =
      collection.length + (collection.length === 1 ? " jogo" : " jogos");
    if (collection.length === 0) {
      collectionGrid.innerHTML =
        '<div class="empty-state">Sua coleção está vazia. Busque um jogo acima e adicione aqui.</div>';
      return;
    }
    collectionGrid.innerHTML = collection
      .map(
        (item) => `
      <div class="card collection-card" data-id="${item.id}">
        ${item.image ? `<img src="${escapeAttr(item.image)}" alt="Capa de ${escapeAttr(item.name)}" loading="lazy">` : ""}
        <div class="card-body">
          <h3>${escapeHtml(item.name)}</h3>
          <div class="meta-row">
            <span>${escapeHtml(item.released || "sem data")}</span>
            <span class="rating-pill">RAWG ★ ${item.rawgRating ? item.rawgRating.toFixed(1) : "—"}</span>
          </div>
          <label class="rating-row">
            Minha nota: <span class="my-rating-value">${item.myRating}</span>/10
            <input type="range" min="0" max="10" step="1" value="${item.myRating}" data-rating="${item.id}">
          </label>
          <textarea placeholder="Suas anotações sobre o jogo..." data-note="${item.id}">${escapeHtml(item.note)}</textarea>
          <div class="card-actions">
            <button class="btn-ghost" data-save="${item.id}">Salvar</button>
            <button class="btn-danger" data-remove="${item.id}">Remover</button>
          </div>
        </div>
      </div>
    `,
      )
      .join("");

    collectionGrid.querySelectorAll("[data-rating]").forEach((input) => {
      input.addEventListener("input", () => {
        const valSpan = input
          .closest(".rating-row")
          .querySelector(".my-rating-value");
        valSpan.textContent = input.value;
      });
    });

    collectionGrid.querySelectorAll("[data-save]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = Number(btn.getAttribute("data-save"));
        updateCollectionItem(id);
      });
    });

    collectionGrid.querySelectorAll("[data-remove]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = Number(btn.getAttribute("data-remove"));
        removeFromCollection(id);
      });
    });
  }

  // ---------- UPDATE ----------
  function updateCollectionItem(id) {
    const card = collectionGrid.querySelector(
      `.collection-card[data-id="${id}"]`,
    );
    if (!card) return;
    const noteEl = card.querySelector("[data-note]");
    const ratingEl = card.querySelector("[data-rating]");
    const item = collection.find((c) => c.id === id);
    if (!item) return;
    item.note = noteEl.value;
    item.myRating = Number(ratingEl.value);
    persistCollection();
    const original = card.querySelector("[data-save]");
    const oldText = original.textContent;
    original.textContent = "Salvo ✓";
    setTimeout(() => {
      original.textContent = oldText;
    }, 1200);
  }

  // ---------- DELETE ----------
  function removeFromCollection(id) {
    collection = collection.filter((c) => c.id !== id);
    persistCollection();
    renderCollection();
  }

  // ---------- helpers ----------
  function escapeHtml(str) {
    return String(str || "").replace(
      /[&<>"']/g,
      (s) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[s],
    );
  }
  function escapeAttr(str) {
    return escapeHtml(str);
  }

  searchBtn.addEventListener("click", searchGames);
  searchInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") searchGames();
  });

  renderCollection();
})();
