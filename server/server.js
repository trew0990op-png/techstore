// TechStore API — Express + JSON-файл в качестве БД
require("dotenv").config();
const express = require("express");
const cors = require("cors");
const fs = require("fs");
const path = require("path");
const { randomUUID, timingSafeEqual } = require("crypto");

const PORT = process.env.PORT || 3000;
const DB_FILE = path.resolve(__dirname, process.env.DB_FILE || "db.json");
const ADMIN_KEY = process.env.ADMIN_KEY || "";
const origins = (process.env.CORS_ORIGIN || "*").split(",").map((s) => s.trim());
const CATEGORIES = { smartphones: "Смартфоны", computers: "Ноутбуки", audio: "Аудио", accessories: "Аксессуары" };

const app = express();
app.use(cors({ origin: origins.includes("*") ? true : origins }));
app.use(express.json({ limit: "100kb" }));

const readDb = () => JSON.parse(fs.readFileSync(DB_FILE, "utf8"));
const writeDb = (db) => fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
const fail = (res, code, message) => res.status(code).json({ error: message });

// Доступ администратора: заголовок x-admin-key должен совпасть с ADMIN_KEY из .env
function requireAdmin(req, res, next) {
  const given = Buffer.from(String(req.get("x-admin-key") || ""));
  const real = Buffer.from(ADMIN_KEY);
  const ok = real.length > 0 && given.length === real.length && timingSafeEqual(given, real);
  ok ? next() : fail(res, 401, "Нужен ключ администратора");
}

const list = (name) => (req, res) => res.json(readDb()[name]);
const one = (name) => (req, res) => {
  const item = readDb()[name].find((x) => String(x.id) === req.params.id);
  item ? res.json(item) : fail(res, 404, "Запись не найдена");
};
const remove = (name) => (req, res) => {
  const db = readDb();
  const index = db[name].findIndex((x) => String(x.id) === req.params.id);
  if (index === -1) return fail(res, 404, "Запись не найдена");
  const [removed] = db[name].splice(index, 1);
  writeDb(db);
  res.json(removed);
};

app.get("/", (req, res) => res.json({ status: "ok", endpoints: ["/products", "/orders"] }));

// Каталог открыт всем, заказы и изменения каталога — только администратору
app.get("/products", list("products"));
app.get("/products/:id", one("products"));
app.delete("/products/:id", requireAdmin, remove("products"));
app.get("/orders", requireAdmin, list("orders"));
app.get("/orders/:id", requireAdmin, one("orders"));
app.delete("/orders/:id", requireAdmin, remove("orders"));

// POST /products (администратор)
app.post("/products", requireAdmin, (req, res) => {
  const { name, category, price, image, badge } = req.body || {};
  if (typeof name !== "string" || name.trim().length < 2 || name.trim().length > 100) return fail(res, 400, "Название: от 2 до 100 символов");
  if (!CATEGORIES[category]) return fail(res, 400, "Неизвестная категория");
  if (!Number.isInteger(price) || price < 1 || price > 100000000) return fail(res, 400, "Некорректная цена");
  if (typeof image !== "string" || !/^images\/[\w-]+\.svg$/.test(image)) return fail(res, 400, "Некорректное изображение");
  if (badge !== undefined && (typeof badge !== "string" || badge.length > 20)) return fail(res, 400, "Метка: не более 20 символов");
  const db = readDb();
  const nextId = String(Math.max(0, ...db.products.map((p) => Number(p.id) || 0)) + 1);
  const product = { id: nextId, name: name.trim(), category, categoryName: CATEGORIES[category], price, image, badge: (badge || "Новинка").trim() };
  db.products.push(product);
  writeDb(db);
  res.status(201).json(product);
});

// POST /orders — открыт покупателям; данные проверяются, сумма считается на сервере
app.post("/orders", (req, res) => {
  const { customerName, phone, email, address, items } = req.body || {};
  const digits = String(phone || "").replace(/\D/g, "");
  if (typeof customerName !== "string" || customerName.trim().length < 2 || customerName.trim().length > 100) return fail(res, 400, "Некорректное имя");
  if (digits.length < 10 || digits.length > 15) return fail(res, 400, "Некорректный телефон");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(email || "")) || email.length > 100) return fail(res, 400, "Некорректный e-mail");
  if (typeof address !== "string" || address.trim().length < 5 || address.trim().length > 200) return fail(res, 400, "Некорректный адрес");
  if (!Array.isArray(items) || items.length === 0 || items.length > 20) return fail(res, 400, "Некорректная корзина");

  const db = readDb();
  const orderItems = [];
  for (const item of items) {
    const product = db.products.find((p) => String(p.id) === String(item.id));
    const quantity = Number(item.quantity);
    if (!product || !Number.isInteger(quantity) || quantity < 1 || quantity > 99) return fail(res, 400, "Некорректный товар в заказе");
    orderItems.push({ ...product, quantity });
  }
  const order = {
    id: randomUUID().slice(0, 8), customerName: customerName.trim(), phone: String(phone).trim(),
    email: email.trim(), address: address.trim(), items: orderItems,
    total: orderItems.reduce((sum, i) => sum + i.price * i.quantity, 0), date: new Date().toISOString(),
  };
  db.orders.push(order);
  writeDb(db);
  res.status(201).json(order);
});

app.use((req, res) => fail(res, 404, "Маршрут не найден"));
app.use((err, req, res, next) => fail(res, err.status || 500, err.status === 400 ? "Некорректный JSON" : "Ошибка сервера"));

app.listen(PORT, () => console.log(`TechStore API: http://localhost:${PORT}`));
