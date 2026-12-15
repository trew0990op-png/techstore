# TechStore — интернет-магазин электроники

Учебный проект (лабораторные работы №3 и №4): клиентская часть на HTML/CSS/JS и REST API на Node.js (Express).

**Демо:** https://techstore-kz.netlify.app  
**Админ:** https://techstore-kz.netlify.app/admin.html  
**API:** https://techstore-yqel.onrender.com

## Структура

```
index.html        — страница магазина (семантическая вёрстка)
admin.html        — панель администратора (заказы, добавление товаров)
css/style.css     — стили (адаптив desktop/mobile)
js/config.js      — адрес API (локально localhost:3000, на хостинге — Render)
js/script.js      — логика: fetch, корзина, форма, лоадер, уведомления
js/admin.js       — логика панели администратора
css/admin.css     — стили панели администратора
images/           — SVG-изображения товаров
server/
  server.js       — Express REST API
  db.json         — «база данных» (9 товаров, 5 заказов)
  .env.example    — шаблон настроек (PORT, CORS_ORIGIN, DB_FILE, ADMIN_KEY)
  package.json
```

## Схема данных

**products:** `id` (string, PK), `name` (string), `category` (string), `categoryName` (string), `price` (number), `image` (string), `badge` (string)

**orders:** `id` (string, PK), `customerName`, `phone`, `email`, `address` (string), `items` (массив товаров с `quantity`; ссылка на `products.id`), `total` (number), `date` (ISO-строка)

Связь: заказ (1) → товары (N) через `items[].id`.

## API

| Метод | Путь | Описание |
|---|---|---|
| GET | `/products` | список товаров |
| GET | `/products/:id` | товар по ID |
| POST | `/products` | создать товар (админ) |
| DELETE | `/products/:id` | удалить товар (админ) |
| GET | `/orders` | список заказов (админ) |
| GET | `/orders/:id` | заказ по ID (админ) |
| POST | `/orders` | создать заказ (данные валидируются, сумма считается на сервере) |
| DELETE | `/orders/:id` | удалить заказ (админ) |

Строки с пометкой «админ» требуют заголовок `x-admin-key` со значением `ADMIN_KEY` из `.env`; без него сервер отвечает 401.

Ошибки возвращаются в виде `{ "error": "текст" }` с кодами 400 / 404 / 500.

## Панель администратора

Ключ задаётся в `.env` на сервере (на Render — в Environment как `ADMIN_KEY`) и в код сайта не записывается; при входе его вводят вручную, а в браузере он хранится только до закрытия вкладки.

## Запуск локально

```bash
cd server
cp .env.example .env   # задайте ADMIN_KEY
npm install
npm start            # http://localhost:3000
```

Фронтенд: открыть `index.html` через Live Server (VS Code) или `npx serve .` в корне проекта.

## Деплой

1. **API → Render.com:** New → Web Service → репозиторий, Root Directory `server`, Build `npm install`, Start `npm start`. В Environment задать `CORS_ORIGIN=https://techstore-kz.netlify.app`. Также задать ADMIN_KEY (секретный ключ администратора).
2. Адрес API в `js/config.js` выбирается автоматически: `localhost:3000` при локальной разработке и адрес Render на хостинге. При смене адреса сервера поправьте его в этом файле.
3. **Сайт → Netlify / GitHub Pages / Vercel:** публикуется корень репозитория (без сборки).

> Бесплатный Render «засыпает» без нагрузки — первый запрос может идти до минуты (на сайте в это время виден спиннер). Файловое хранилище на нём сбрасывается при перезапуске.

## Обработка состояний

- Загрузка каталога — спиннер; ошибка — сообщение с кнопкой «Повторить».
- Сетевые ошибки (`try...catch`, таймаут, offline) — всплывающие уведомления.
- Отправка заказа — кнопка блокируется на время запроса, корзина обновляется без перезагрузки страницы.
