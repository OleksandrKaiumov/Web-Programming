// Тимчасове сховище: після перезапуску сервера зміни в масиві втрачаються.
const todos = [
  {
    id: '1',
    userId: 11,
    title: 'Вивчити Express.js',
    description: 'Навчитися створювати маршрути та middleware',
    tag: 'Навчання',
    deadline: '2026-12-10',
    createdAt: 1796200000,
    isDone: false,
  },
  {
    id: '2',
    userId: 11,
    title: 'Створити REST API',
    description: 'Реалізувати GET, POST, PUT та DELETE',
    tag: 'Практика',
    deadline: '2026-12-15',
    createdAt: 1796200500,
    isDone: false,
  },
];

module.exports = { todos };
