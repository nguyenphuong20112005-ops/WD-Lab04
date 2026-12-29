// ===================== STATE =====================
let recipes = [];
let lastApiMeals = [];

const filters = {
  search: "",
  category: "all",
  difficulty: "all",
  favoriteOnly: false,
  sort: "newest",
};

const STORAGE_KEY = "recipebox_recipes_v1";
const API_URL = "https://www.themealdb.com/api/json/v1/1/search.php?s=";

// ===================== DOM =====================
const $ = (sel) => document.querySelector(sel);
const grid = $("#recipe-grid");
const statsEl = $("#stats");
const statusEl = $("#status-message");
const searchInput = $("#search-input");
const sortSelect = $("#sort-select");
const categoryGroup = $("#category-group");
const difficultySelect = $("#difficulty-select");
const favoriteFilter = $("#favorite-filter");
const openFormBtn = $("#open-form-btn");
const formDialog = $("#form-dialog");
const recipeForm = $("#recipe-form");
const formTitle = $("#form-title");
const recipeIdInput = $("#recipe-id");
const cancelFormBtn = $("#cancel-form-btn");
const servingsInput = $("#servings");
const servingsValue = $("#servings-value");
const detailDialog = $("#detail-dialog");
const detailContent = $("#detail-content");
const closeDetailBtn = $("#close-detail-btn");
const apiSearchInput = $("#api-search-input");
const apiSearchBtn = $("#api-search-btn");
const apiResults = $("#api-results");

// ===================== UTILS =====================
function escapeHtml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function formatTime(minutes) {
  if (minutes < 60) return `${minutes} phút`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `${h} giờ ${m} phút` : `${h} giờ`;
}

// ===================== FETCH & STORAGE =====================
async function loadRecipes() {
  setStatus("Đang tải dữ liệu...");
  try {
    const res = await fetch("data/recipes.json");
    if (!res.ok) throw new Error("Không thể tải recipes.json");
    const data = await res.json();
    const saved = localStorage.getItem(STORAGE_KEY);
    recipes = saved ? JSON.parse(saved) : data;
    setStatus("");
    renderAll();
  } catch (err) {
    setStatus(`Lỗi: ${err.message}`, true);
  }
}

function saveRecipes() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(recipes));
}

function setStatus(text, isError = false) {
  statusEl.textContent = text;
  statusEl.classList.toggle("error", isError);
  if (isError) {
    const btn = document.createElement("button");
    btn.textContent = "Thử lại";
    btn.addEventListener("click", loadRecipes);
    statusEl.appendChild(btn);
  }
}

// ===================== RENDER =====================
function renderAll() {
  renderStats();
  renderList();
}

function renderStats() {
  const total = recipes.length;
  const favorites = recipes.filter((r) => r.favorite).length;
  const quick = recipes.filter((r) => r.time <= 30).length;
  const avg = total
    ? Math.round(recipes.reduce((sum, r) => sum + r.time, 0) / total)
    : 0;

  statsEl.innerHTML = `
    <div class="stat-card"><div class="value">${total}</div><div class="label">Tổng món</div></div>
    <div class="stat-card"><div class="value">${favorites}</div><div class="label">Yêu thích</div></div>
    <div class="stat-card"><div class="value">${quick}</div><div class="label">Nấu ≤ 30 phút</div></div>
    <div class="stat-card"><div class="value">${avg}</div><div class="label">Phút trung bình</div></div>
  `;
}

function getFilteredRecipes() {
  let list = recipes.slice();

  if (filters.search) {
    const q = filters.search.toLowerCase();
    list = list.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        r.ingredients.join(" ").toLowerCase().includes(q),
    );
  }
  if (filters.category !== "all") {
    list = list.filter((r) => r.category === filters.category);
  }
  if (filters.difficulty !== "all") {
    list = list.filter((r) => r.difficulty === filters.difficulty);
  }
  if (filters.favoriteOnly) {
    list = list.filter((r) => r.favorite);
  }

  switch (filters.sort) {
    case "name-asc":
      list.sort((a, b) => a.name.localeCompare(b.name));
      break;
    case "time-asc":
      list.sort((a, b) => a.time - b.time);
      break;
    case "newest":
    default:
      list.sort((a, b) => b.id - a.id);
      break;
  }
  return list;
}

function createCard(r) {
  return `
    <article class="recipe-card" data-id="${r.id}">
      <h3>${escapeHtml(r.name)}</h3>
      <div class="recipe-meta">
        <span class="badge">${escapeHtml(r.category)}</span>
        <span class="badge">${escapeHtml(r.cuisine)}</span>
      </div>
      <div class="recipe-meta">⏱ ${formatTime(r.time)} • ${escapeHtml(r.difficulty)} • ${r.ingredients.length} nguyên liệu</div>
      <div class="card-actions">
        <button class="btn-favorite" data-action="favorite">${r.favorite ? "♥" : "♡"}</button>
        <button data-action="detail">Chi tiết</button>
        <button data-action="edit">Sửa</button>
        <button data-action="delete">Xóa</button>
      </div>
    </article>
  `;
}

function renderList() {
  const list = getFilteredRecipes();
  if (!list.length) {
    grid.innerHTML = `<div class="empty-state">Không tìm thấy công thức nào phù hợp.</div>`;
    return;
  }
  grid.innerHTML = list.map(createCard).join("");
}

// ===================== EVENTS =====================
searchInput.addEventListener("input", (e) => {
  filters.search = e.target.value.trim();
  renderList();
});

sortSelect.addEventListener("change", (e) => {
  filters.sort = e.target.value;
  renderList();
});

categoryGroup.addEventListener("click", (e) => {
  const btn = e.target.closest(".cat-btn");
  if (!btn) return;
  filters.category = btn.dataset.category;
  document
    .querySelectorAll(".cat-btn")
    .forEach((b) => b.classList.remove("active"));
  btn.classList.add("active");
  renderList();
});

difficultySelect.addEventListener("change", (e) => {
  filters.difficulty = e.target.value;
  renderList();
});

favoriteFilter.addEventListener("change", (e) => {
  filters.favoriteOnly = e.target.checked;
  renderList();
});

grid.addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  if (!btn) return;
  const card = e.target.closest(".recipe-card");
  if (!card) return;
  const id = Number(card.dataset.id);
  const action = btn.dataset.action;

  if (action === "favorite") {
    const r = recipes.find((x) => x.id === id);
    if (r) {
      r.favorite = !r.favorite;
      saveRecipes();
      renderAll();
    }
  } else if (action === "detail") {
    openDetail(id);
  } else if (action === "edit") {
    openForm(id);
  } else if (action === "delete") {
    if (confirm("Bạn có chắc muốn xóa công thức này?")) {
      recipes = recipes.filter((x) => x.id !== id);
      saveRecipes();
      renderAll();
    }
  }
});

openFormBtn.addEventListener("click", () => openForm());

function openForm(id = null) {
  recipeForm.reset();
  clearErrors();
  if (id) {
    const r = recipes.find((x) => x.id === id);
    if (!r) return;
    formTitle.textContent = "Sửa công thức";
    recipeIdInput.value = r.id;
    $("#name").value = r.name;
    $("#category").value = r.category;
    $("#cuisine").value = r.cuisine;
    $("#time").value = r.time;
    $("#difficulty").value = r.difficulty;
    servingsInput.value = r.servings;
    servingsValue.textContent = r.servings;
    $("#ingredients").value = r.ingredients.join("\n");
  } else {
    formTitle.textContent = "Thêm công thức";
    recipeIdInput.value = "";
    servingsInput.value = 2;
    servingsValue.textContent = 2;
  }
  formDialog.showModal();
}

servingsInput.addEventListener("input", () => {
  servingsValue.textContent = servingsInput.value;
});

cancelFormBtn.addEventListener("click", () => formDialog.close());

function clearErrors() {
  document.querySelectorAll(".error").forEach((el) => (el.textContent = ""));
}

function showError(field, msg) {
  const el = document.querySelector(`[data-error="${field}"]`);
  if (el) el.textContent = msg;
}

recipeForm.addEventListener("submit", (e) => {
  e.preventDefault();
  clearErrors();

  const fd = new FormData(recipeForm);
  const name = fd.get("name").trim();
  const category = fd.get("category");
  const cuisine = fd.get("cuisine");
  const time = Number(fd.get("time"));
  const difficulty = fd.get("difficulty");
  const servings = Number(fd.get("servings"));
  const ingredients = fd
    .get("ingredients")
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);

  let valid = true;
  if (name.length < 2) {
    showError("name", "Tên tối thiểu 2 ký tự");
    valid = false;
  }
  if (!category) {
    showError("category", "Chọn loại món");
    valid = false;
  }
  if (!cuisine) {
    showError("cuisine", "Chọn ẩm thực");
    valid = false;
  }
  if (!time || time < 1 || time > 1440) {
    showError("time", "Thời gian 1–1440 phút");
    valid = false;
  }
  if (!difficulty) {
    showError("difficulty", "Chọn độ khó");
    valid = false;
  }
  if (!ingredients.length) {
    showError("ingredients", "Ít nhất 1 nguyên liệu");
    valid = false;
  }
  if (!valid) return;

  const id = recipeIdInput.value ? Number(recipeIdInput.value) : Date.now();
  const newRecipe = {
    id,
    name,
    category,
    cuisine,
    time,
    difficulty,
    servings,
    favorite: false,
    ingredients,
  };

  const idx = recipes.findIndex((r) => r.id === id);
  if (idx >= 0) recipes[idx] = { ...recipes[idx], ...newRecipe };
  else recipes.push(newRecipe);

  saveRecipes();
  renderAll();
  formDialog.close();
});

function openDetail(id) {
  const r = recipes.find((x) => x.id === id);
  if (!r) return;
  detailContent.innerHTML = `
    <h2>${escapeHtml(r.name)}</h2>
    <p><strong>Loại:</strong> ${escapeHtml(r.category)} • <strong>Ẩm thực:</strong> ${escapeHtml(r.cuisine)}</p>
    <p><strong>Thời gian:</strong> ${formatTime(r.time)} • <strong>Độ khó:</strong> ${escapeHtml(r.difficulty)} • <strong>Khẩu phần:</strong> ${r.servings} người</p>
    <h3>Nguyên liệu</h3>
    <ul class="detail-ingredients">
      ${r.ingredients.map((i) => `<li>${escapeHtml(i)}</li>`).join("")}
    </ul>
  `;
  detailDialog.showModal();
}

closeDetailBtn.addEventListener("click", () => detailDialog.close());

// ===================== PUBLIC API (TheMealDB) =====================
apiSearchBtn.addEventListener("click", searchMeals);
apiSearchInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    searchMeals();
  }
});

async function searchMeals() {
  const q = apiSearchInput.value.trim();
  if (!q) return;
  apiResults.innerHTML = "<p>Đang tìm...</p>";
  try {
    const res = await fetch(API_URL + encodeURIComponent(q));
    if (!res.ok) throw new Error("Lỗi mạng");
    const data = await res.json();
    if (!data.meals) {
      apiResults.innerHTML = "<p>Không có kết quả phù hợp.</p>";
      return;
    }
    lastApiMeals = data.meals.slice(0, 8);
    apiResults.innerHTML = lastApiMeals
      .map((m) => {
        const ingCount = Array.from(
          { length: 20 },
          (_, i) => m[`strIngredient${i + 1}`],
        ).filter((x) => x && x.trim()).length;
        return `
        <div class="api-card">
          <img src="${m.strMealThumb}/preview" alt="${escapeHtml(m.strMeal)}" />
          <h4>${escapeHtml(m.strMeal)}</h4>
          <p>${escapeHtml(m.strArea || "Khác")} • ${ingCount} nguyên liệu</p>
          <button data-meal-id="${m.idMeal}">Thêm vào RecipeBox</button>
        </div>
      `;
      })
      .join("");
  } catch (err) {
    apiResults.innerHTML = "<p>Lỗi kết nối. Kiểm tra mạng và thử lại.</p>";
  }
}

apiResults.addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-meal-id]");
  if (!btn) return;
  const mealId = btn.dataset.mealId;
  const apiMeal = lastApiMeals.find((m) => m.idMeal === mealId);
  if (!apiMeal) return;

  const ingredients = Array.from(
    { length: 20 },
    (_, i) => apiMeal[`strIngredient${i + 1}`],
  ).filter((x) => x && x.trim());

  const newRecipe = {
    id: Date.now(),
    name: apiMeal.strMeal,
    category: "Món chính",
    cuisine: apiMeal.strArea || "Khác",
    time: 30,
    difficulty: "Vừa",
    servings: 2,
    favorite: false,
    ingredients,
  };
  recipes.push(newRecipe);
  saveRecipes();
  renderAll();
  btn.textContent = "Đã thêm ✓";
  btn.disabled = true;
});

// ===================== INIT =====================
loadRecipes();
