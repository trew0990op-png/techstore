// TechStore — интерактивность интернет-магазина
"use strict";

const API_URL = (window.APP_CONFIG && window.APP_CONFIG.API_URL) || "http://localhost:3000";

// Единая функция запросов: таймаут + проверка статуса (бесплатный хостинг может "просыпаться" до минуты)
async function apiRequest(path, options = {}, timeout = 60000) {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeout);
  try {
    const response = await fetch(`${API_URL}${path}`, { ...options, signal: controller.signal });
    if (!response.ok) throw new Error(`Ошибка сервера: ${response.status}`);
    return await response.json();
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

// Состояние приложения
const state = { category: "all", search: "", sort: "default", cart: [], products: [] };

const productGrid = document.querySelector("#productGrid");
const productTotal = document.querySelector("#productTotal");
const emptyMessage = document.querySelector("#emptyMessage");
const cartCount = document.querySelector("#cartCount");
const cartItems = document.querySelector("#cartItems");
const cartTotal = document.querySelector("#cartTotal");
const cartDialog = document.querySelector("#cartDialog");
const checkoutDialog = document.querySelector("#checkoutDialog");
const toast = document.querySelector("#toast");

const formatPrice = (price) => `${price.toLocaleString("ru-RU")} ₸`;

// 1. ЗАГРУЗКА ДАННЫХ (GET)
async function fetchProducts() {
  emptyMessage.hidden = true;
  productGrid.innerHTML = `<div class="loader" role="status"><span class="spinner"></span><p>Загружаем товары…<br><small>Если сервер «спал», это может занять до минуты.</small></p></div>`;
  try {
    state.products = await apiRequest("/products");
    renderProducts();
  } catch (error) {
    console.error("Ошибка при загрузке товаров:", error);
    showToast(describeError(error));
    productTotal.textContent = "";
    productGrid.innerHTML = `<div class="load-error"><p>Не удалось загрузить каталог. ${describeError(error)}</p><button class="primary-button" type="button" data-retry>Повторить</button></div>`;
  }
}

// 2. ОТРИСОВКА ТОВАРОВ
function renderProducts() {
  let visibleProducts = state.products.filter((product) => {
    const matchesCategory = state.category === "all" || product.category === state.category;
    const matchesSearch = product.name.toLowerCase().includes(state.search.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  if (state.sort === "price-asc") visibleProducts.sort((a, b) => a.price - b.price);
  if (state.sort === "price-desc") visibleProducts.sort((a, b) => b.price - a.price);

  productGrid.innerHTML = visibleProducts.map((product) => `
    <article class="product-card">
      <div class="product-image-wrap">
        <span class="product-badge">${product.badge}</span>
        <img src="${product.image}" alt="${product.name}" loading="lazy">
      </div>
      <div class="product-info">
        <span class="product-category">${product.categoryName}</span>
        <h3>${product.name}</h3>
        <div class="product-bottom">
          <span class="product-price">${formatPrice(product.price)}</span>
          <button class="add-button" type="button" data-add="${product.id}"
                  aria-label="Добавить ${product.name} в корзину">+</button>
        </div>
      </div>
    </article>
  `).join("");

  productTotal.textContent = `${visibleProducts.length} ${getProductWord(visibleProducts.length)}`;
  emptyMessage.hidden = visibleProducts.length !== 0;
}

function getProductWord(count) {
  const lastTwo = count % 100;
  const last = count % 10;
  if (lastTwo >= 11 && lastTwo <= 14) return "товаров";
  if (last === 1) return "товар";
  if (last >= 2 && last <= 4) return "товара";
  return "товаров";
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("visible");
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => toast.classList.remove("visible"), 2400);
}

// 3. КОРЗИНА (ИСПРАВЛЕНО: ищем в state.products)
function addToCart(productId) {
  // Ищем товар, сравнивая id как строки (на случай, если типы не совпадают)
  const product = state.products.find((item) => String(item.id) === String(productId));
  
  if (!product) {
    console.error("Не найден товар с ID:", productId, "Доступные ID:", state.products.map(p => p.id));
    showToast("Ошибка: товар не найден");
    return;
  }
  
  // Ищем товар в корзине
  const existingItem = state.cart.find((item) => String(item.id) === String(product.id));
  
  if (existingItem) {
    existingItem.quantity += 1;
  } else {
    state.cart.push({ ...product, quantity: 1 });
  }
  
  renderCart();
  showToast(`${product.name} добавлен в корзину`);
}

function changeQuantity(productId, change) {
  const item = state.cart.find((product) => String(product.id) === String(productId));
  if (!item) return;
  item.quantity += change;
  if (item.quantity <= 0) state.cart = state.cart.filter((product) => String(product.id) !== String(productId));
  renderCart();
}

function removeFromCart(productId) {
  state.cart = state.cart.filter((item) => String(item.id) !== String(productId));
  renderCart();
}

function renderCart() {
  const totalQuantity = state.cart.reduce((sum, item) => sum + item.quantity, 0);
  const totalPrice = state.cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  cartCount.textContent = totalQuantity;
  cartTotal.textContent = formatPrice(totalPrice);

  if (state.cart.length === 0) {
    cartItems.innerHTML = '<p class="cart-empty">Корзина пока пуста. Добавьте понравившиеся товары.</p>';
  } else {
    cartItems.innerHTML = state.cart.map((item) => `
      <article class="cart-item">
        <img src="${item.image}" alt="">
        <div>
          <h3>${item.name}</h3>
          <span class="cart-item-price">${formatPrice(item.price)}</span>
          <div class="quantity-control">
            <button type="button" data-quantity="${item.id}" data-change="-1" aria-label="Уменьшить количество">−</button>
            <span>${item.quantity}</span>
            <button type="button" data-quantity="${item.id}" data-change="1" aria-label="Увеличить количество">+</button>
          </div>
        </div>
        <button class="remove-item" type="button" data-remove="${item.id}">Удалить</button>
      </article>
    `).join("");
  }

  document.querySelector("#checkoutButton").disabled = state.cart.length === 0;
}

function openDialog(dialog) {
  if (typeof dialog.showModal === "function") dialog.showModal();
  else dialog.setAttribute("open", "");
}

function closeDialog(dialog) {
  if (typeof dialog.close === "function") dialog.close();
  else dialog.removeAttribute("open");
}

// 4. ОБРАБОТЧИКИ
document.querySelectorAll(".filter-button").forEach((button) => {
  button.addEventListener("click", () => {
    document.querySelector(".filter-button.active")?.classList.remove("active");
    button.classList.add("active");
    state.category = button.dataset.category;
    renderProducts();
  });
});

productGrid.addEventListener("click", (event) => {
  if (event.target.closest("[data-retry]")) return fetchProducts();
  const button = event.target.closest("[data-add]");
  if (button) addToCart(button.dataset.add);
});

cartItems.addEventListener("click", (event) => {
  const quantityButton = event.target.closest("[data-quantity]");
  const removeButton = event.target.closest("[data-remove]");
  if (quantityButton) changeQuantity(quantityButton.dataset.quantity, Number(quantityButton.dataset.change));
  if (removeButton) removeFromCart(removeButton.dataset.remove);
});

document.querySelector("#searchInput").addEventListener("input", (event) => {
  state.search = event.target.value.trim();
  renderProducts();
});

document.querySelector("#sortSelect").addEventListener("change", (event) => {
  state.sort = event.target.value;
  renderProducts();
});

// Бургер-меню
const menuToggle = document.querySelector("#menuToggle");
const mainNav = document.querySelector("#mainNav");
menuToggle.addEventListener("click", () => {
  const isOpen = menuToggle.getAttribute("aria-expanded") === "true";
  menuToggle.setAttribute("aria-expanded", String(!isOpen));
  menuToggle.setAttribute("aria-label", isOpen ? "Открыть меню" : "Закрыть меню");
  mainNav.classList.toggle("open", !isOpen);
});
mainNav.querySelectorAll("a").forEach((link) => {
  link.addEventListener("click", () => {
    mainNav.classList.remove("open");
    menuToggle.setAttribute("aria-expanded", "false");
    menuToggle.setAttribute("aria-label", "Открыть меню");
  });
});

// Модальные окна
document.querySelector("#openCart").addEventListener("click", () => openDialog(cartDialog));
document.querySelector("#continueShopping").addEventListener("click", () => closeDialog(cartDialog));
document.querySelectorAll("[data-close]").forEach((button) => {
  button.addEventListener("click", () => closeDialog(document.getElementById(button.dataset.close)));
});
[cartDialog, checkoutDialog].forEach((dialog) => {
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) closeDialog(dialog);
  });
});

document.querySelector("#checkoutButton").addEventListener("click", () => {
  if (state.cart.length === 0) return;
  closeDialog(cartDialog);
  document.querySelector("#checkoutForm").hidden = false;
  document.querySelector("#orderSuccess").hidden = true;
  openDialog(checkoutDialog);
});

// 5. ОТПРАВКА ЗАКАЗА (POST)
function setFieldError(fieldId, errorId, message) {
  const field = document.getElementById(fieldId);
  document.getElementById(errorId).textContent = message;
  field.classList.toggle("invalid", Boolean(message));
  field.setAttribute("aria-invalid", String(Boolean(message)));
}

function validateCheckoutForm() {
  const name = document.querySelector("#customerName").value.trim();
  const phone = document.querySelector("#customerPhone").value.trim();
  const email = document.querySelector("#customerEmail").value.trim();
  const address = document.querySelector("#customerAddress").value.trim();
  const agreement = document.querySelector("#agreement").checked;
  let isValid = true;

  const nameError = name.length < 2 ? "Введите имя (не менее 2 символов)." : "";
  const phoneDigits = phone.replace(/\D/g, "");
  const phoneError = phoneDigits.length < 10 || phoneDigits.length > 15 ? "Введите корректный номер телефона." : "";
  const emailError = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) ? "" : "Введите корректный e-mail.";
  const addressError = address.length < 5 ? "Укажите адрес (не менее 5 символов)." : "";

  setFieldError("customerName", "nameError", nameError);
  setFieldError("customerPhone", "phoneError", phoneError);
  setFieldError("customerEmail", "emailError", emailError);
  setFieldError("customerAddress", "addressError", addressError);
  document.querySelector("#agreementError").textContent = agreement ? "" : "Необходимо согласиться на обработку данных.";

  if (nameError || phoneError || emailError || addressError || !agreement) isValid = false;
  return isValid;
}

document.querySelector("#checkoutForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  
  if (!validateCheckoutForm()) {
    showToast("Проверьте правильность заполнения формы");
    return;
  }

  const submitBtn = event.target.querySelector('button[type="submit"]');
  const originalText = submitBtn.textContent;
  submitBtn.textContent = "Отправка...";
  submitBtn.disabled = true;

  const orderData = {
    customerName: document.querySelector("#customerName").value.trim(),
    phone: document.querySelector("#customerPhone").value.trim(),
    email: document.querySelector("#customerEmail").value.trim(),
    address: document.querySelector("#customerAddress").value.trim(),
    items: state.cart,
    total: state.cart.reduce((sum, item) => sum + item.price * item.quantity, 0),
    date: new Date().toISOString()
  };


  try {
    await apiRequest("/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(orderData)
    }, 20000);

    document.querySelector("#checkoutForm").reset();
    document.querySelector("#checkoutForm").hidden = true;
    document.querySelector("#orderSuccess").hidden = false;
    state.cart = [];
    renderCart();
    showToast("Заказ успешно оформлен!");
  } catch (error) {
    console.error("5. Ошибка отправки заказа:", error);
    showToast(`Заказ не отправлен. ${describeError(error)}`);
  } finally {
    submitBtn.textContent = originalText;
    submitBtn.disabled = false;
  }
});

document.querySelector("#finishOrder").addEventListener("click", () => closeDialog(checkoutDialog));

document.querySelector("#newsletterForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const emailInput = document.querySelector("#newsletterEmail");
  const message = document.querySelector("#newsletterMessage");
  const email = emailInput.value.trim();

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    message.textContent = "Введите корректный адрес электронной почты.";
    message.style.color = "#b42318";
    emailInput.focus();
    return;
  }
  message.textContent = "Спасибо! Вы успешно подписались.";
  message.style.color = "#3b6c20";
  event.target.reset();
});

// ЗАПУСК
fetchProducts();
renderCart();