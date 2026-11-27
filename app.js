const API = "https://YOUR-VERCEL-API-URL.vercel.app";
const tg = window.Telegram?.WebApp;

const $ = id => document.getElementById(id);

let user = null;
let saved = new Set();

async function api(path, options = {}) {
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {})
  };

  if (tg?.initData) {
    headers.Authorization = "tma " + tg.initData;
  }

  const response = await fetch(API + path, {
    ...options,
    headers
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || "Request failed");
  }

  return data;
}

function showStatus(message) {
  $("status").textContent = message;
}

function createCard(movie) {
  const card = document.createElement("div");
  card.className = "movie";

  const img = document.createElement("img");
  img.src = movie.poster_url || "";
  img.alt = movie.title || "Video";

  const info = document.createElement("div");
  info.className = "movie-info";

  const title = document.createElement("b");
  title.textContent = movie.title || "Untitled";

  const category = document.createElement("small");
  category.textContent = movie.category || "";

  info.append(title, category);
  card.append(img, info);

  return card;
}

async function loadHome() {
  const data = await api("/api/home");

  $("notice").textContent =
    data.settings?.notice || "Welcome to Cinema+";

  $("popular").replaceChildren(
    ...data.popular.map(createCard)
  );

  $("latest").replaceChildren(
    ...data.latest.map(createCard)
  );
}

async function loadSaved() {
  const data = await api("/api/saved");

  saved = new Set(data.items.map(item => String(item.id)));

  $("savedResults").replaceChildren(
    ...data.items.map(createCard)
  );
}

async function loadCategories() {
  const data = await api("/api/categories");

  const container = $("categories");
  container.replaceChildren();

  data.categories.forEach(category => {
    const button = document.createElement("button");
    button.textContent = category;
    button.onclick = () => searchMovies(category);
    container.append(button);
  });
}

async function searchMovies(query) {
  const data = await api(
    "/api/movies?search=" + encodeURIComponent(query)
  );

  $("latest").replaceChildren(
    ...data.items.map(createCard)
  );
}

async function init() {
  try {
    tg?.ready();
    tg?.expand();

    if (!tg?.initData) {
      throw new Error("Telegram-এর ভিতরে Mini App খুলতে হবে");
    }

    const result = await api("/api/auth", {
      method: "POST"
    });

    user = result.user;

    $("hello").textContent = user.first_name || "Welcome";
    $("profileName").textContent =
      [user.first_name, user.last_name].filter(Boolean).join(" ");

    $("profileUsername").textContent =
      user.username ? "@" + user.username : "";

    $("profileId").textContent = "ID: " + user.id;

    if (user.photo_url) {
      $("avatar").src = user.photo_url;
    }

    await loadHome();
    await loadSaved();
    await loadCategories();

  } catch (error) {
    showStatus(error.message);
  }
}

document.querySelectorAll("nav button").forEach(button => {
  button.onclick = async () => {
    document.querySelectorAll("main section").forEach(section => {
      section.hidden = true;
    });

    $(button.dataset.page).hidden = false;

    document.querySelectorAll("nav button").forEach(item => {
      item.classList.toggle("active", item === button);
    });

    if (button.dataset.page === "saved") await loadSaved();
    if (button.dataset.page === "category") await loadCategories();
  };
});

$("search").addEventListener("input", event => {
  const query = event.target.value.trim();

  if (query.length >= 2) {
    searchMovies(query).catch(error => showStatus(error.message));
  }
});

init();
