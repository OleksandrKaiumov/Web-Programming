const express = require('express');
const swaggerUi = require('swagger-ui-express');
const swaggerJsdoc = require('swagger-jsdoc');
const path = require('node:path');
const { todos } = require('./data');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

const inputProperties = {
  userId: { type: 'integer', example: 11 },
  title: { type: 'string', minLength: 1, pattern: '\\S', example: 'Вивчити Swagger UI' },
  description: { type: 'string', default: '', example: 'Описати та перевірити маршрути API' },
  tag: { type: 'string', default: '', example: 'Практика' },
  deadline: { type: 'string', default: '', example: '2026-12-20' },
  isDone: { type: 'boolean', default: false },
};

const swaggerSpec = swaggerJsdoc({
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'TodoItem API',
      version: '1.0.0',
      description: 'REST API для роботи із завданнями. Дані зберігаються в масиві до перезапуску сервера.',
    },
    servers: [{
      url: process.env.RENDER_EXTERNAL_URL || `http://localhost:${PORT}`,
      description: process.env.RENDER_EXTERNAL_URL ? 'Render' : 'Локальний сервер',
    }],
    components: {
      schemas: {
        TodoItem: {
          type: 'object',
          required: ['id', 'userId', 'title', 'description', 'tag', 'deadline', 'createdAt', 'isDone'],
          properties: {
            id: { type: 'string', readOnly: true, example: '1' },
            ...inputProperties,
            createdAt: {
              type: 'integer', readOnly: true, example: 1796200000,
              description: 'Unix timestamp у секундах',
            },
          },
        },
        TodoItemInput: {
          type: 'object',
          required: ['userId', 'title'],
          description: 'id та createdAt визначає сервер. Відсутні або некоректні необов’язкові поля отримують початкові значення: порожній рядок або false.',
          properties: inputProperties,
        },
        Error: {
          type: 'object',
          required: ['message'],
          properties: { message: { type: 'string', example: 'Завдання не знайдено' } },
        },
      },
      parameters: {
        TodoId: {
          in: 'path', name: 'id', required: true,
          description: 'Ідентифікатор завдання',
          schema: { type: 'string', example: '1' },
        },
      },
      responses: {
        BadRequest: {
          description: 'Некоректний JSON або обов’язкові поля: userId має бути цілим числом, title - непорожнім рядком',
          content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } },
        },
        NotFound: {
          description: 'Завдання не знайдено',
          content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } },
        },
      },
    },
  },
  apis: [path.join(__dirname, 'server.js')],
  failOnErrors: true,
});

app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

app.use((req, res, next) => {
  console.log(`${req.method} ${req.url}`);
  next();
});

app.get('/', (req, res) => {
  res.send('Todo API працює. Документація: /api-docs');
});

// Спільні правила для POST і повної заміни PUT.
function readTodoInput(body) {
  if (!body || Array.isArray(body) || !Number.isInteger(body.userId)
      || typeof body.title !== 'string' || !body.title.trim()) {
    return null;
  }

  return {
    userId: body.userId,
    title: body.title.trim(),
    description: typeof body.description === 'string' ? body.description : '',
    tag: typeof body.tag === 'string' ? body.tag : '',
    deadline: typeof body.deadline === 'string' ? body.deadline : '',
    isDone: typeof body.isDone === 'boolean' ? body.isDone : false,
  };
}

const inputError = { message: 'Поля userId (ціле число) та title (непорожній рядок) є обов’язковими' };
let nextId = Math.max(0, ...todos.map(todo => Number(todo.id) || 0)) + 1;

/**
 * @openapi
 * /api/v1/todoItem:
 *   get:
 *     tags: [TodoItem]
 *     summary: Отримати всі завдання
 *     responses:
 *       '200':
 *         description: Список завдань успішно отримано
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/TodoItem'
 */
app.get('/api/v1/todoItem', (req, res) => {
  res.status(200).json(todos);
});

/**
 * @openapi
 * /api/v1/todoItem/{id}:
 *   get:
 *     tags: [TodoItem]
 *     summary: Отримати завдання за ідентифікатором
 *     parameters:
 *       - $ref: '#/components/parameters/TodoId'
 *     responses:
 *       '200':
 *         description: Завдання знайдено
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/TodoItem'
 *       '404':
 *         $ref: '#/components/responses/NotFound'
 */
app.get('/api/v1/todoItem/:id', (req, res) => {
  const todo = todos.find(item => item.id === req.params.id);
  if (!todo) {
    return res.status(404).json({ message: 'Завдання не знайдено' });
  }
  res.status(200).json(todo);
});

/**
 * @openapi
 * /api/v1/todoItem:
 *   post:
 *     tags: [TodoItem]
 *     summary: Створити нове завдання
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/TodoItemInput'
 *     responses:
 *       '201':
 *         description: Завдання створено
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/TodoItem'
 *       '400':
 *         $ref: '#/components/responses/BadRequest'
 */
app.post('/api/v1/todoItem', (req, res) => {
  const input = readTodoInput(req.body);
  if (!input) {
    return res.status(400).json(inputError);
  }

  const newTodo = {
    id: String(nextId++),
    ...input,
    createdAt: Math.floor(Date.now() / 1000),
  };
  todos.push(newTodo);
  res.status(201).json(newTodo);
});

/**
 * @openapi
 * /api/v1/todoItem/{id}:
 *   put:
 *     tags: [TodoItem]
 *     summary: Повністю оновити завдання
 *     description: Зберігає id та createdAt. Пропущені необов’язкові поля скидаються до початкових значень.
 *     parameters:
 *       - $ref: '#/components/parameters/TodoId'
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/TodoItemInput'
 *     responses:
 *       '200':
 *         description: Завдання оновлено
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/TodoItem'
 *       '400':
 *         $ref: '#/components/responses/BadRequest'
 *       '404':
 *         $ref: '#/components/responses/NotFound'
 */
app.put('/api/v1/todoItem/:id', (req, res) => {
  const index = todos.findIndex(todo => todo.id === req.params.id);
  if (index === -1) {
    return res.status(404).json({ message: 'Завдання не знайдено' });
  }
  const input = readTodoInput(req.body);
  if (!input) {
    return res.status(400).json(inputError);
  }

  todos[index] = { id: todos[index].id, ...input, createdAt: todos[index].createdAt };
  res.status(200).json(todos[index]);
});

/**
 * @openapi
 * /api/v1/todoItem/{id}:
 *   delete:
 *     tags: [TodoItem]
 *     summary: Видалити завдання
 *     parameters:
 *       - $ref: '#/components/parameters/TodoId'
 *     responses:
 *       '204':
 *         description: Завдання успішно видалено, тіло відповіді порожнє
 *       '404':
 *         $ref: '#/components/responses/NotFound'
 */
app.delete('/api/v1/todoItem/:id', (req, res) => {
  const index = todos.findIndex(todo => todo.id === req.params.id);
  if (index === -1) {
    return res.status(404).json({ message: 'Завдання не знайдено' });
  }
  todos.splice(index, 1);
  res.status(204).end();
});

app.use((req, res) => {
  res.status(404).json({ message: 'Маршрут не знайдено' });
});

app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'Некоректний JSON у тілі запиту' });
  }
  if (err.status >= 400 && err.status < 500) {
    return res.status(err.status).json({ message: 'Некоректне тіло запиту' });
  }
  console.error(err);
  res.status(500).json({ message: 'Внутрішня помилка сервера' });
});

if (require.main === module) {
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Сервер запущено за адресою: http://localhost:${PORT}`);
  });
}

module.exports = { app, swaggerSpec };
