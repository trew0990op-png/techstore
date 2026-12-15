# TechStore — интернет-магазин электроники

Учебный проект (лабораторные работы №3 и №4): клиентская часть на HTML/CSS/JS и REST API на Node.js (Express).

**Демо:** https://techstore-kz.netlify.app 
**API:** https://techstore-yqel.onrender.com
## Структура

```
index.html        — страница магазина (семантическая вёрстка)
css/style.css     — стили (адаптив desktop/mobile)
js/config.js      — адрес API
js/script.js      — логика: fetch, корзина, форма, лоадер, уведомления
images/           — SVG-изображения товаров
server/
  server.js       — Express REST API
  db.json         — «база данных» (9 товаров, 5 заказов)
  .env.example    — шаблон настроек (PORT, CORS_ORIGIN, DB_FILE)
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
| POST | `/products` | создать товар |
| DELETE | `/products/:id` | удалить товар |
| GET | `/orders` | список заказов |
| GET | `/orders/:id` | заказ по ID |
| POST | `/orders` | создать заказ (данные валидируются, сумма считается на сервере) |
| DELETE | `/orders/:id` | удалить заказ |

Ошибки возвращаются в виде `{ "error": "текст" }` с кодами 400 / 404 / 500.

## Запуск локально

```bash
cd server
cp .env.example .env
npm install
npm start            # http://localhost:3000
```

Фронтенд: открыть `index.html` через Live Server (VS Code) или `npx serve .` в корне проекта.

## Деплой

1. **API → Render.com:** New → Web Service → репозиторий, Root Directory `server`, Build `npm install`, Start `npm start`. В Environment задать `CORS_ORIGIN=https://techstore-kz.netlify.app`.
2. В `js/config.js` указать адрес API с Render.
3. **Сайт → Netlify / GitHub Pages / Vercel:** публикуется корень репозитория (без сборки).

> Бесплатный Render «засыпает» без нагрузки — первый запрос может идти до минуты (на сайте в это время виден спиннер). Файловое хранилище на нём сбрасывается при перезапуске.

## Обработка состояний

- Загрузка каталога — спиннер; ошибка — сообщение с кнопкой «Повторить».
- Сетевые ошибки (`try...catch`, таймаут, offline) — всплывающие уведомления.
- Отправка заказа — кнопка блокируется на время запроса, корзина обновляется без перезагрузки страницы.
