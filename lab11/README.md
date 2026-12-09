# Лабораторна робота №11

REST API без бази даних з використанням Express.js та Swagger UI.
Виконано пункти 3.1–3.8 порядку виконання роботи: підготовка проєкту,
тимчасове сховище, Express-сервер, OpenAPI та всі п’ять CRUD-маршрутів.

## Запуск

Потрібен Node.js 20 або новіший. З кореня Git-репозиторію (`labs`):

```powershell
cd lab11
npm ci
npm start
```

Режим автоматичного перезапуску: `npm run dev`.
Сервер: <http://localhost:3000/>.
Інтерактивна документація: <http://localhost:3000/api-docs/>.
Для іншого порту встановіть змінну середовища `PORT` перед запуском.

## Структура

- `server.js` - middleware, схеми OpenAPI, JSDoc-описи маршрутів, CRUD, обробка помилок і запуск.
- `data.js` - початковий масив завдань `todos`, експортований через CommonJS.
- `server.test.js` - інтеграційні HTTP-перевірки через вбудований `node:test`.
- `package.json`, `package-lock.json` - команди та зафіксовані залежності.
- `.gitignore` - виключення `node_modules/` з Git.

## Модель та поведінка

`TodoItem`: `id` (string), `userId` (integer), `title`, `description`, `tag`,
`deadline` (string), `createdAt` (Unix timestamp у секундах), `isDone` (boolean).
При старті завантажуються два записи з `data.js`. Усі зміни зберігаються лише
в пам’яті процесу; перезапуск відновлює початковий масив.

| Метод | Маршрут | Успішна відповідь | Помилки |
| --- | --- | --- | --- |
| GET | `/api/v1/todoItem` | 200, масив завдань | |
| GET | `/api/v1/todoItem/:id` | 200, завдання | 404 |
| POST | `/api/v1/todoItem` | 201, створене завдання | 400 |
| PUT | `/api/v1/todoItem/:id` | 200, оновлене завдання | 400, 404 |
| DELETE | `/api/v1/todoItem/:id` | 204, порожнє тіло | 404 |

Для POST та PUT потрібні `userId` (JSON-число, ціле) і `title` (рядок,
непорожній після `trim()`). Валідація не перетворює `null`, boolean або рядки
на число. Відсутні або некоректні необов’язкові поля отримують значення
`""` для `description`, `tag`, `deadline` та `false` для `isDone`, як у прикладі
методички. Дату передаємо рядком, наприклад `2026-12-20`.

POST генерує рядковий `id` за зростаючим лічильником та `createdAt` на сервері.
PUT повністю замінює змінювані поля, а `id` та `createdAt` зберігає:
пропущені необов’язкові поля скидаються до початкових значень.
Невідомий маршрут повертає JSON 404, некоректний JSON у тілі - JSON 400.
Swagger UI та API працюють на одному сервері, тому окремий пакет CORS не потрібен.

## Перевірка у Swagger UI

1. Відкрийте `/api-docs/`. Для кожної операції натисніть **Try it out**, потім **Execute**.
2. GET списку та GET з `id=1`: очікується 200. GET з `id=999`: 404.
3. POST з наведеним JSON: очікується 201. Збережіть отриманий `id`.

```json
{
  "userId": 11,
  "title": "Вивчити Swagger UI",
  "description": "Описати та перевірити маршрути API",
  "tag": "Практика",
  "deadline": "2026-12-20",
  "isDone": false
}
```

4. Повторіть POST без `title`: очікується 400.
5. PUT з отриманим `id`: передайте JSON вище зі зміненими назвою та `isDone: true`.
   Очікується 200. GET цього запису має підтвердити зміну; `id` і `createdAt` незмінні.
6. PUT з неіснуючим `id`: очікується 404.
7. DELETE створеного запису: очікується 204 без тіла. Повторні GET і DELETE: 404.

Автоматична перевірка:

```powershell
npm test
```

Тести запускають сервер на вільному локальному порту й завершують його після
перевірки. Охоплюють життєвий цикл завдання, повну заміну PUT, незмінність
`id`/`createdAt`, неповторення видаленого ID, валідацію, некоректний JSON,
404, доступність Swagger та наявність усіх п’яти описаних операцій.

## Підготовка до Render

Назва сервісу: `web-programming-lab11-todo`.
Адреси для перевірки після завершення розгортання:

- [Swagger UI](https://web-programming-lab11-todo.onrender.com/api-docs/).
- [Список завдань](https://web-programming-lab11-todo.onrender.com/api/v1/todoItem).

Сервер слухає `0.0.0.0`, порт береться з `PORT` або дорівнює 3000.
OpenAPI використовує `RENDER_EXTERNAL_URL`, якщо її надає Render,
і локальну адресу в іншому разі.
Для окремого сервісу: Root Directory `lab11`, Build Command `npm ci`,
Start Command `npm start`, Health Check Path `/`.
Розгортання та публікація з розділу 5 методички виконуються окремо.

Документація використаних пакетів:
[Express](https://expressjs.com/en/5x/api/),
[swagger-jsdoc](https://github.com/Surnet/swagger-jsdoc),
[swagger-ui-express](https://github.com/scottie1984/swagger-ui-express).
