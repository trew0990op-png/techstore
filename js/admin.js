// TechStore — панель администратора
"use strict";

const API_URL = (window.APP_CONFIG && window.APP_CONFIG.API_URL) || "http://localhost:3000";
const KEY_STORAGE = "techstore_admin_key";
const $ = (selector) => document.querySelector(selector);
const formatPrice = (n) => `${Number(n).toLocaleString("ru-RU")} ₸`;

let adminKey = "";
try { adminKey = sessionStorage.getItem(KEY_STORAGE) || ""; } catch (e) { /* хранилище недоступно */ }

function showToast(message) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.classList.add("visible");
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => toast.classList.remove("visible"), 3000);
}

async function api(path, options = {}) {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 60000);
  try {
    const response = await fetch(`${API_URL}${path}`, {
      ...options,
      headers: { "Content-Type": "application/json", "x-admin-key": adminKey },
      signal: controller.signal
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error(data.error || `Ошибка сервера: ${response.status}`);
      error.status = response.status;
      throw error;
    }
    return data;
  } finally {
    window.clearTimeout(timer);
  }
}

function describeError(error) {
  if (!navigator.onLine) return "Нет подключения к интернету.";
  if (error.name === "AbortError") return "Сервер не отвечает. Попробуйте позже.";
  if (error instanceof TypeError) return "Не удалось связаться с сервером.";
  return error.message || "Произошла ошибка.";
}

// Всё, что пришло от пользователей (имена, адреса), вставляется только как текст — без innerHTML
function el(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function row(cells) {
  const tr = document.createElement("tr");
  cells.forEach((cell) => {
    const td = document.createElement("td");
    if (cell instanceof Node) td.append(cell); else td.textContent = cell;
    tr.append(td);
  });
  return tr;
}

function deleteButton(attr, id) {
  const button = el("button", "Удалить", "danger-button");
  button.type = "button";
  button.dataset[attr] = id;
  return button;
}

function renderOrders(orders) {
  const body = $("#ordersBody");
  body.replaceChildren();
  $("#ordersEmpty").hidden = orders.length > 0;
  [...orders].sort((a, b) => new Date(b.date) - new Date(a.date)).forEach((order) => {
    const items = el("div");
    (order.items || []).forEach((item) => items.append(el("div", `${item.name} × ${item.quantity}`)));
    const contacts = el("div");
    contacts.append(el("div", order.phone), el("div", order.email));
    body.append(row([
      new Date(order.date).toLocaleString("ru-RU"), order.customerName, contacts,
      order.address, items, formatPrice(order.total), deleteButton("deleteOrder", order.id)
    ]));
  });
  $("#statOrders").textContent = orders.length;
  $("#statRevenue").textContent = formatPrice(orders.reduce((sum, o) => sum + o.total, 0));
}

function renderProducts(products) {
  const body = $("#productsBody");
  body.replaceChildren();
  products.forEach((p) => body.append(row([
    p.id, p.name, p.categoryName, formatPrice(p.price), p.badge, deleteButton("deleteProduct", p.id)
  ])));
  $("#statProducts").textContent = products.length;
}

async function loadData() {
  $("#adminLoader").hidden = false;
  try {
    const [orders, products] = await Promise.all([api("/orders"), api("/products")]);
    renderOrders(orders);
    renderProducts(products);
  } finally {
    $("#adminLoader").hidden = true;
  }
}

function setLoggedIn(isLoggedIn) {
  $("#loginSection").hidden = isLoggedIn;
  $("#dashboard").hidden = !isLoggedIn;
  $("#logoutButton").hidden = !isLoggedIn;
}

function logout(message) {
  adminKey = "";
  try { sessionStorage.removeItem(KEY_STORAGE); } catch (e) { /* ignore */ }
  setLoggedIn(false);
  $("#loginError").textContent = message || "";
}

function handleError(error) {
  if (error.status === 401) logout("Неверный ключ или сессия истекла.");
  else showToast(describeError(error));
}

$("#loginForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  adminKey = $("#adminKey").value.trim();
  if (!adminKey) { $("#loginError").textContent = "Введите ключ."; return; }
  $("#loginError").textContent = "";
  try {
    await loadData();
    try { sessionStorage.setItem(KEY_STORAGE, adminKey); } catch (e) { /* ignore */ }
    $("#adminKey").value = "";
    setLoggedIn(true);
  } catch (error) {
    if (error.status === 401) logout("Неверный ключ.");
    else { adminKey = ""; $("#loginError").textContent = describeError(error); }
  }
});

$("#logoutButton").addEventListener("click", () => logout());

$("#productForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const name = $("#pName").value.trim();
  const price = Number($("#pPrice").value);
  const badge = $("#pBadge").value.trim();
  const error = $("#productError");
  if (name.length < 2) { error.textContent = "Введите название (не менее 2 символов)."; return; }
  if (!Number.isInteger(price) || price < 1) { error.textContent = "Цена — целое число больше нуля."; return; }
  error.textContent = "";

  const submit = $("#productSubmit");
  submit.disabled = true;
  submit.textContent = "Добавляем…";
  try {
    const payload = { name, price, category: $("#pCategory").value, image: $("#pImage").value };
    if (badge) payload.badge = badge;
    await api("/products", { method: "POST", body: JSON.stringify(payload) });
    event.target.reset();
    showToast("Товар добавлен");
    renderProducts(await api("/products"));
  } catch (err) {
    handleError(err);
  } finally {
    submit.disabled = false;
    submit.textContent = "Добавить товар";
  }
});

$("#dashboard").addEventListener("click", async (event) => {
  const order = event.target.closest("[data-delete-order]");
  const product = event.target.closest("[data-delete-product]");
  if (!order && !product) return;
  if (!window.confirm(order ? "Удалить заказ?" : "Удалить товар из каталога?")) return;
  try {
    await api(order ? `/orders/${encodeURIComponent(order.dataset.deleteOrder)}` : `/products/${encodeURIComponent(product.dataset.deleteProduct)}`, { method: "DELETE" });
    showToast(order ? "Заказ удалён" : "Товар удалён");
    await loadData();
  } catch (err) {
    handleError(err);
  }
});

// Автовход, если ключ сохранён в этой вкладке
if (adminKey) {
  loadData().then(() => setLoggedIn(true)).catch((error) => {
    if (error.status === 401) logout("Неверный ключ или сессия истекла.");
    else { setLoggedIn(false); showToast(describeError(error)); }
  });
}
