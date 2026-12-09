const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { app, swaggerSpec } = require('./server');
const { todos } = require('./data');

const initialTodos = structuredClone(todos);
let server;
let baseUrl;

before(async () => {
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  todos.splice(0, todos.length, ...initialTodos);
  await new Promise((resolve, reject) => server.close(err => err ? reject(err) : resolve()));
});

function request(url, method = 'GET', body) {
  return fetch(`${baseUrl}${url}`, {
    method,
    headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

const api = '/api/v1/todoItem';

test('GET повертає початковий список, один запис і JSON 404', async () => {
  const list = await request(api);
  assert.equal(list.status, 200);
  assert.deepEqual(await list.json(), initialTodos);

  const item = await request(`${api}/1`);
  assert.equal(item.status, 200);
  assert.deepEqual(await item.json(), initialTodos[0]);

  const missing = await request(`${api}/999`);
  assert.equal(missing.status, 404);
  assert.deepEqual(await missing.json(), { message: 'Завдання не знайдено' });

  const unknown = await request('/missing');
  assert.equal(unknown.status, 404);
  assert.deepEqual(await unknown.json(), { message: 'Маршрут не знайдено' });
});

test('POST → GET → PUT → GET → DELETE: повний життєвий цикл', async () => {
  const beforeCreation = Math.floor(Date.now() / 1000);
  const response = await request(api, 'POST', {
    userId: 11, title: '  Нове завдання  ', description: 'Опис',
    tag: 'Практика', deadline: '2026-12-20', isDone: true,
    id: 'client-id', createdAt: 1,
  });
  assert.equal(response.status, 201);
  const created = await response.json();
  assert.equal(typeof created.id, 'string');
  assert.ok(!initialTodos.some(todo => todo.id === created.id));
  assert.notEqual(created.id, 'client-id');
  assert.equal(created.title, 'Нове завдання');
  assert.ok(created.createdAt >= beforeCreation);
  assert.ok(created.createdAt <= Math.floor(Date.now() / 1000));
  assert.equal(created.isDone, true);
  assert.deepEqual(await (await request(`${api}/${created.id}`)).json(), created);

  const replaced = await request(`${api}/${created.id}`, 'PUT', {
    userId: 12, title: 'Оновлене завдання', id: 'changed', createdAt: 2,
  });
  assert.equal(replaced.status, 200);
  const updated = await replaced.json();
  assert.deepEqual(updated, {
    id: created.id, userId: 12, title: 'Оновлене завдання',
    description: '', tag: '', deadline: '', isDone: false, createdAt: created.createdAt,
  });
  assert.deepEqual(await (await request(`${api}/${created.id}`)).json(), updated);

  const deleted = await request(`${api}/${created.id}`, 'DELETE');
  assert.equal(deleted.status, 204);
  assert.equal(await deleted.text(), '');
  for (const method of ['GET', 'PUT', 'DELETE']) {
    const missing = await request(`${api}/${created.id}`, method,
      method === 'PUT' ? { userId: 11, title: 'Відсутнє' } : undefined);
    assert.equal(missing.status, 404);
  }

  const next = await request(api, 'POST', { userId: 11, title: 'Наступне завдання' });
  assert.equal(next.status, 201);
  const nextTodo = await next.json();
  assert.notEqual(nextTodo.id, created.id, 'Видалений ID не використовується повторно');
  assert.equal(nextTodo.description, '');
  assert.equal(nextTodo.isDone, false);
  await request(`${api}/${nextTodo.id}`, 'DELETE');
  assert.deepEqual(await (await request(api)).json(), initialTodos);
});

test('POST і PUT відхиляють неправильні обов’язкові поля без зміни даних', async () => {
  const invalidBodies = [
    undefined, null, [], {}, { userId: 11 }, { title: 'Без власника' },
    { userId: null, title: 'Назва' }, { userId: true, title: 'Назва' },
    { userId: '', title: 'Назва' }, { userId: '11', title: 'Назва' },
    { userId: 1.5, title: 'Назва' }, { userId: 11, title: '  ' },
    { userId: 11, title: 42 },
  ];
  for (const body of invalidBodies) {
    for (const method of ['POST', 'PUT']) {
      const response = await request(method === 'POST' ? api : `${api}/1`, method, body);
      assert.equal(response.status, 400, `${method}: ${JSON.stringify(body)}`);
      assert.equal(typeof (await response.json()).message, 'string');
    }
  }
  assert.deepEqual(await (await request(api)).json(), initialTodos);
});

test('Некоректний JSON повертає 400, сервер продовжує працювати', async () => {
  const response = await fetch(`${baseUrl}${api}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"title":',
  });
  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), { message: 'Некоректний JSON у тілі запиту' });
  assert.deepEqual(await (await request(api)).json(), initialTodos);
});

test('Swagger UI доступний, OpenAPI містить усі п’ять операцій і схеми відповідей', async () => {
  const response = await request('/api-docs/');
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /text\/html/);
  assert.match(await response.text(), /swagger-ui/);
  const script = await request('/api-docs/swagger-ui-init.js');
  assert.equal(script.status, 200);
  assert.match(await script.text(), /TodoItem API/);

  assert.deepEqual(Object.keys(swaggerSpec.paths).sort(), [api, `${api}/{id}`].sort());
  assert.deepEqual(Object.keys(swaggerSpec.paths[api]).sort(), ['get', 'post']);
  assert.deepEqual(Object.keys(swaggerSpec.paths[`${api}/{id}`]).sort(), ['delete', 'get', 'put']);
  for (const [route, method, status] of [
    [api, 'get', '200'], [api, 'post', '201'],
    [`${api}/{id}`, 'get', '200'], [`${api}/{id}`, 'put', '200'],
  ]) {
    assert.ok(swaggerSpec.paths[route][method].responses[status].content['application/json'].schema);
  }
  assert.deepEqual(swaggerSpec.components.schemas.TodoItemInput.required, ['userId', 'title']);
  assert.equal(swaggerSpec.paths[`${api}/{id}`].delete.responses['204'].content, undefined);
});
