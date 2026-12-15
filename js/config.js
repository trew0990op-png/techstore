// Адрес бэкенда: локально — свой сервер, на хостинге — Render
const isLocal = ["localhost", "127.0.0.1"].includes(window.location.hostname);

window.APP_CONFIG = {
  API_URL: isLocal ? "http://localhost:3000" : "https://techstore-yqel.onrender.com"
};