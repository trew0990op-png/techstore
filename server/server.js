// TechStore API — Express + JSON-файл в качестве БД
require("dotenv").config();
const express = require("express");
const cors = require("cors");
const fs = require("fs");
const path = require("path");
const { randomUUID } = require("crypto");

const PORT = process.env.PORT || 3000;
const DB_FILE = path.resolve(__dirname, process.env.DB_FILE || "db.json");
const origins = (process.env.CORS_ORIGIN || "*").split(",").map((s) => s.trim());

const app = express();
app.use(cors({ origin: origins.includes("*") ? true : origins }));
app.use(express.json({ limit: "100kb" }));

const readDb = () => JSON.parse(fs.readFileSync(DB_FILE, "utf8"));
const writeDb = (db) => fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
const fail = (res, code, message) => res.status(code).json({ error: message });

app.get("/", (req, res) => res.json({ status: "ok", endpoints: ["/products", "/orders"] }));

// GET (все), GET (по id), DELETE — одинаково для обеих коллекций
for (const name of ["products", "orders"]) {
  app.get(`/${name}`, (req, res) => res.json(readDb()[name]));

  app.get(`/${name}/:id`, (req, res) => {
    const item = readDb()[name].find((x) => String(x.id) === req.params.id);
    item ? res.json(item) : fail(res, 404, "Запись не найдена");
  });

  app.delete(`/${name}/:id`, (req, res) => {
    const db = readDb();
    const index = db[name].findIndex((x) => String(x.id) === req.params.id);
    if (index === -1) return fail(res, 404, "Запись не найдена");
    const [removed] = db[name].splice(index, 1);
    writeDb(db);
    res.json(removed);
  });
}

// POST /products
app.post("/products", (req, res) => {
  const { name, category, categoryName, price, image, badge } = req.body || {};
  if (typeof name !== "string" || name.trim().length < 2) return fail(res, 400, "Некорректное название");
  if (!Number.isFinite(price) || price <= 0) return fail(res, 400, "Некорректная цена");
  const db = readDb();
  const nextId = String(Math.max(0, ...db.products.map((p) => Number(p.id) || 0)) + 1);
  const product = { id: nextId, name: name.trim(), category: category || "accessories",
    categoryName: categoryName || "Аксессуары", price, image: image || "images/smartphone.svg", badge: badge || "Новинка" };
  db.products.push(product);
  writeDb(db);
  res.status(201).json(product);
});

// POST /orders — данные проверяются, сумма считается на сервере
app.post("/orders", (req, res) => {
  const { customerName, phone, email, address, items } = req.body || {};
  const digits = String(phone || "").replace(/\D/g, "");
  if (typeof customerName !== "string" || customerName.trim().length < 2) return fail(res, 400, "Некорректное имя");
  if (digits.length < 10 || digits.length > 15) return fail(res, 400, "Некорректный телефон");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(email || ""))) return fail(res, 400, "Некорректный e-mail");
  if (typeof address !== "string" || address.trim().length < 5) return fail(res, 400, "Некорректный адрес");
  if (!Array.isArray(items) || items.length === 0) return fail(res, 400, "Корзина пуста");

  const db = readDb();
  const orderItems = [];
  for (const item of items) {
    const product = db.products.find((p) => String(p.id) === String(item.id));
    const quantity = Number(item.quantity);
    if (!product || !Number.isInteger(quantity) || quantity < 1) return fail(res, 400, "Некорректный товар в заказе");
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
