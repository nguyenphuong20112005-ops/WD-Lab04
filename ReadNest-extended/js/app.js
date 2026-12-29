// ===================== STATE =====================
let books = [];
let deletedBook = null;
let currentPage = 1;
const PAGE_SIZE = 4;
const STORAGE_KEY = "readnest_books_v1";
const DARK_KEY = "readnest_dark";

// ===================== DOM =====================
const $ = (sel) => document.querySelector(sel);
const grid = $("#book-grid");
const statsEl = $("#stats");
const statusEl = $("#status-message");
const searchInput = $("#search-input");
const openFormBtn = $("#open-form-btn");
const formDialog = $("#form-dialog");
const bookForm = $("#book-form");
const formTitle = $("#form-title");
const bookIdInput = $("#book-id");
const cancelFormBtn = $("#cancel-form-btn");
const detailDialog = $("#detail-dialog");
const detailContent = $("#detail-content");
const closeDetailBtn = $("#close-detail-btn");
const paginationEl = $("#pagination");
const darkToggle = $("#dark-toggle");
const toastEl = $("#toast");
const toastText = $("#toast-text");
const toastUndo = $("#toast-undo");

// ===================== UTILS =====================
function escapeHtml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

// ===================== F1: DARK MODE =====================
function initDarkMode() {
  if (localStorage.getItem(DARK_KEY) === "1") {
    document.body.classList.add("dark");
    darkToggle.textContent = "☀";
  }
}
darkToggle.addEventListener("click", () => {
  const isDark = document.body.classList.toggle("dark");
  localStorage.setItem(DARK_KEY, isDark ? "1" : "0");
  darkToggle.textContent = isDark ? "☀" : "🌙";
});

// ===================== FETCH & STORAGE =====================
async function loadBooks() {
  try {
    const res = await fetch("data/books.json");
    if (!res.ok) throw new Error("Không thể tải books.json");
    const data = await res.json();
    const saved = localStorage.getItem(STORAGE_KEY);
    books = saved ? JSON.parse(saved) : data;
    renderAll();
  } catch (err) {
    statusEl.textContent = `Lỗi: ${err.message}`;
    statusEl.classList.add("error");
  }
}

function saveBooks() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(books));
}

// ===================== RENDER =====================
function renderAll() {
  renderStats();
  renderList();
  renderPagination();
}

function renderStats() {
  const total = books.length;
  const read = books.filter((b) => b.status === "read").length;
  const reading = books.filter((b) => b.status === "reading").length;
  const want = books.filter((b) => b.status === "want").length;
  statsEl.innerHTML = `
    <div class="stat-card"><div class="value">${total}</div><div class="label">Tổng sách</div></div>
    <div class="stat-card"><div class="value">${read}</div><div class="label">Đã đọc</div></div>
    <div class="stat-card"><div class="value">${reading}</div><div class="label">Đang đọc</div></div>
    <div class="stat-card"><div class="value">${want}</div><div class="label">Muốn đọc</div></div>
  `;
}

function getFilteredBooks() {
  const q = searchInput.value.trim().toLowerCase();
  if (!q) return books;
  return books.filter(
    (b) =>
      b.title.toLowerCase().includes(q) || b.author.toLowerCase().includes(q),
  );
}

function createCard(b) {
  const statusLabel =
    b.status === "read"
      ? "Đã đọc"
      : b.status === "reading"
        ? "Đang đọc"
        : "Muốn đọc";
  return `
    <article class="book-card" data-id="${b.id}">
      <h3>${escapeHtml(b.title)}</h3>
      <div class="book-meta">✍ ${escapeHtml(b.author)}</div>
      <div class="book-meta">
        <span class="badge">${escapeHtml(b.genre)}</span>
        <span class="badge">${statusLabel}</span>
      </div>
      <div class="book-meta">⭐ ${b.rating}/5 • ${b.year}</div>
      <div class="card-actions">
        <button data-action="detail">Chi tiết</button>
        <button data-action="edit">Sửa</button>
        <button data-action="delete">Xóa</button>
      </div>
    </article>
  `;
}

function renderList() {
  const list = getFilteredBooks();
  if (!list.length) {
    grid.innerHTML = `<div class="empty-state">Không tìm thấy sách phù hợp.</div>`;
    return;
  }
  const start = (currentPage - 1) * PAGE_SIZE;
  const pageItems = list.slice(start, start + PAGE_SIZE);
  grid.innerHTML = pageItems.map(createCard).join("");
}

function renderPagination() {
  const list = getFilteredBooks();
  const totalPages = Math.ceil(list.length / PAGE_SIZE);
  if (totalPages <= 1) {
    paginationEl.innerHTML = "";
    return;
  }
  let html = `<button ${currentPage === 1 ? "disabled" : ""} data-page="${currentPage - 1}">Trước</button>`;
  for (let i = 1; i <= totalPages; i++) {
    html += `<button class="${i === currentPage ? "active" : ""}" data-page="${i}">${i}</button>`;
  }
  html += `<button ${currentPage === totalPages ? "disabled" : ""} data-page="${currentPage + 1}">Sau</button>`;
  paginationEl.innerHTML = html;
}

paginationEl.addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  if (!btn || btn.disabled) return;
  currentPage = Number(btn.dataset.page);
  renderList();
  renderPagination();
});

// ===================== F3: PHÍM TẮT =====================
document.addEventListener("keydown", (e) => {
  if (e.key === "/" && document.activeElement !== searchInput) {
    e.preventDefault();
    searchInput.focus();
  }
  if (e.key === "Escape" && document.activeElement === searchInput) {
    searchInput.value = "";
    currentPage = 1;
    renderList();
    renderPagination();
  }
});

// ===================== F4: DEBOUNCE =====================
let searchTimer = null;
searchInput.addEventListener("input", () => {
  clearTimeout(searchTimer);
  statusEl.textContent = "Đang tìm...";
  searchTimer = setTimeout(() => {
    statusEl.textContent = "";
    currentPage = 1;
    renderList();
    renderPagination();
  }, 300);
});

// ===================== EVENTS =====================
grid.addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  if (!btn) return;
  const card = e.target.closest(".book-card");
  const id = Number(card.dataset.id);
  const action = btn.dataset.action;
  if (action === "detail") openDetail(id);
  else if (action === "edit") openForm(id);
  else if (action === "delete") deleteBook(id);
});

// ===================== F7: HOÀN TÁC XÓA =====================
function deleteBook(id) {
  const idx = books.findIndex((b) => b.id === id);
  if (idx < 0) return;
  deletedBook = books[idx];
  books.splice(idx, 1);
  saveBooks();
  renderAll();
  showToast(`Đã xóa "${deletedBook.title}"`, true);
  setTimeout(() => hideToast(), 5000);
}

function showToast(text, showUndo = false) {
  toastText.textContent = text;
  toastUndo.classList.toggle("hidden", !showUndo);
  toastEl.classList.remove("hidden");
}
function hideToast() {
  toastEl.classList.add("hidden");
  deletedBook = null;
}
toastUndo.addEventListener("click", () => {
  if (deletedBook) {
    books.push(deletedBook);
    saveBooks();
    renderAll();
    hideToast();
  }
});

// ===================== FORM =====================
openFormBtn.addEventListener("click", () => openForm());

function openForm(id = null) {
  bookForm.reset();
  clearErrors();
  if (id) {
    const b = books.find((x) => x.id === id);
    if (!b) return;
    formTitle.textContent = "Sửa sách";
    bookIdInput.value = b.id;
    $("#title").value = b.title;
    $("#author").value = b.author;
    $("#genre").value = b.genre;
    $("#year").value = b.year;
    $("#pages").value = b.pages;
    $("#rating").value = b.rating;
    $("#status").value = b.status;
  } else {
    formTitle.textContent = "Thêm sách";
    bookIdInput.value = "";
  }
  formDialog.showModal();
}

cancelFormBtn.addEventListener("click", () => formDialog.close());

function clearErrors() {
  document.querySelectorAll(".error").forEach((el) => (el.textContent = ""));
}
function showError(field, msg) {
  const el = document.querySelector(`[data-error="${field}"]`);
  if (el) el.textContent = msg;
}

bookForm.addEventListener("submit", (e) => {
  e.preventDefault();
  clearErrors();
  const fd = new FormData(bookForm);
  const title = fd.get("title").trim();
  const author = fd.get("author").trim();
  const genre = fd.get("genre").trim();
  const year = Number(fd.get("year"));
  const pages = Number(fd.get("pages"));
  const rating = Number(fd.get("rating"));
  const status = fd.get("status");

  let valid = true;
  if (title.length < 2) {
    showError("title", "Tên tối thiểu 2 ký tự");
    valid = false;
  }
  if (!author) {
    showError("author", "Nhập tác giả");
    valid = false;
  }
  if (!genre) {
    showError("genre", "Nhập thể loại");
    valid = false;
  }
  if (!year || year < 1000 || year > 2100) {
    showError("year", "Năm hợp lệ 1000–2100");
    valid = false;
  }
  if (!pages || pages < 1) {
    showError("pages", "Số trang > 0");
    valid = false;
  }
  if (!valid) return;

  const id = bookIdInput.value ? Number(bookIdInput.value) : Date.now();
  const newBook = {
    id,
    title,
    author,
    genre,
    year,
    pages,
    rating,
    status,
    currentPage: 0,
  };
  const idx = books.findIndex((b) => b.id === id);
  if (idx >= 0) books[idx] = { ...books[idx], ...newBook };
  else books.push(newBook);

  saveBooks();
  renderAll();
  formDialog.close();
});

function openDetail(id) {
  const b = books.find((x) => x.id === id);
  if (!b) return;
  detailContent.innerHTML = `
    <h2>${escapeHtml(b.title)}</h2>
    <p><strong>Tác giả:</strong> ${escapeHtml(b.author)}</p>
    <p><strong>Thể loại:</strong> ${escapeHtml(b.genre)} • <strong>Năm:</strong> ${b.year}</p>
    <p><strong>Đánh giá:</strong> ${b.rating}/5 • <strong>Số trang:</strong> ${b.pages}</p>
  `;
  detailDialog.showModal();
}
closeDetailBtn.addEventListener("click", () => detailDialog.close());

// ===================== INIT =====================
initDarkMode();
loadBooks();
