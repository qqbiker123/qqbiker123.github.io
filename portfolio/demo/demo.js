import { startMap } from './map.js';
import { startPixels } from './pixels.js';

const demo = document.querySelector('#demo');
const feedback = document.querySelector('#feedback');
const project = new URLSearchParams(location.search).get('project') ?? 'streampulse';

export function say(message) {
  feedback.textContent = message;
}

export function store(id, initial) {
  const key = `alex-rusin.portfolio.${id}.v1`;
  function read() {
    try {
      const saved = localStorage.getItem(key);
      return saved === null ? structuredClone(initial) : JSON.parse(saved);
    } catch {
      return structuredClone(initial);
    }
  }
  function write(value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      say('Браузер не смог сохранить изменения. Они доступны в текущем окне.');
      return false;
    }
  }
  return { key, read, write };
}

export function download(name, blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.download = name;
  link.href = url;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 500);
}

function insertRows(table, rows) {
  const body = table.querySelector('tbody');
  body.replaceChildren(...rows.map((row) => {
    const tr = document.createElement('tr');
    for (const value of row) {
      const td = tr.insertCell();
      td.textContent = value;
    }
    return tr;
  }));
}

function startMonitor(root) {
  const db = store('streampulse', { mode: 'ok', checks: 0, incidents: 0, events: [] });
  let state = db.read();
  root.innerHTML = `<div class="stats">
    <div class="stat">Витрина<strong id="health"></strong></div>
    <div class="stat">Проверок<strong id="checks"></strong></div>
    <div class="stat">Инцидентов<strong id="incidents"></strong></div>
  </div>
  <div class="tools"><button type="button" data-mode="down">Имитировать сбой</button><button type="button" data-mode="ok">Восстановить</button><button type="button" id="check">Выполнить проверку</button></div>
  <h2>Журнал</h2><p class="muted">Сценарий использует тестовый сервис.</p><ol class="log" id="events" reversed></ol>`;
  const health = root.querySelector('#health');
  const events = root.querySelector('#events');
  function render() {
    health.textContent = state.mode === 'ok' ? 'Доступна' : 'Сбой';
    health.className = state.mode === 'ok' ? 'good' : 'bad';
    root.querySelector('#checks').textContent = state.checks;
    root.querySelector('#incidents').textContent = state.incidents;
    events.replaceChildren(...state.events.map((entry) => {
      const li = document.createElement('li');
      li.textContent = entry;
      return li;
    }));
    for (const button of root.querySelectorAll('[data-mode]')) button.disabled = button.dataset.mode === state.mode;
  }
  root.addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    let action = state.mode === 'ok' ? 'Проверка: 200 OK' : 'Проверка: 503 Service Unavailable';
    if (button.dataset.mode === 'down') {
      state.mode = 'down';
      state.incidents += 1;
      action = '503 Service Unavailable · Инцидент открыт';
    }
    if (button.dataset.mode === 'ok') {
      state.mode = 'ok';
      action = '200 OK · Инцидент закрыт';
    }
    state.checks += 1;
    state.events.unshift(`${new Date().toLocaleTimeString('ru-RU')} — ${action}`);
    state.events = state.events.slice(0, 20);
    render();
    if (db.write(state)) say(action);
  });
  render();
}

function startFlow(root) {
  const seed = { nextId: 6, steps: [
    { id: 1, name: 'Получить заявку', next: 2 },
    { id: 2, name: 'Проверить контакты', next: 3 },
    { id: 3, name: 'Согласовать срок', next: 4 },
    { id: 4, name: 'Подготовить предложение', next: 5 },
    { id: 5, name: 'Отправить предложение', next: null },
  ] };
  const db = store('flowcraft', seed);
  let state = db.read();
  root.innerHTML = `<div class="panel"><h2>Обработка заявки клиента</h2>
    <p class="muted">Выберите следующий шаг для каждого блока. Первый блок — точка входа.</p>
    <ol class="flow-preview" aria-label="Путь по схеме" id="flow-preview"></ol><div class="flow-list" id="steps"></div>
    <div class="tools"><button type="button" id="add">Добавить блок</button><button type="button" class="primary" id="validate">Проверить схему</button><button type="button" id="export">Экспорт JSON</button><button type="button" id="reset">Вернуть шаблон</button></div>
    <p id="validation" role="status"></p></div>`;
  const list = root.querySelector('#steps');
  const validation = root.querySelector('#validation');
  const preview = root.querySelector('#flow-preview');
  function renderPreview() {
    const nodes = new Map(state.steps.map((step) => [step.id, step]));
    const seen = new Set();
    let step = state.steps[0];
    preview.replaceChildren();
    while (step && !seen.has(step.id)) {
      seen.add(step.id);
      const node = document.createElement('li');
      node.textContent = step.name || 'Без названия';
      preview.append(node);
      step = nodes.get(step.next);
    }
    const end = document.createElement('li');
    end.textContent = step ? 'Цикл' : 'Готово';
    end.className = 'flow-end';
    preview.append(end);
  }
  function render() {
    const nodes = state.steps.map((step, index) => {
      const row = document.createElement('div');
      row.className = 'flow-row';
      row.innerHTML = '<strong></strong><input maxlength="70"><select></select><button type="button">Удалить</button>';
      row.querySelector('strong').textContent = `#${index + 1}`;
      const input = row.querySelector('input');
      input.value = step.name;
      input.setAttribute('aria-label', `Название блока ${index + 1}`);
      const select = row.querySelector('select');
      select.setAttribute('aria-label', `Переход от блока ${index + 1}`);
      select.add(new Option('Завершить', ''));
      state.steps.forEach((item, position) => {
        if (item.id !== step.id) select.add(new Option(`Блок ${position + 1}`, item.id));
      });
      select.value = step.next ?? '';
      input.addEventListener('input', () => {
        step.name = input.value;
        renderPreview();
        db.write(state);
        validation.textContent = '';
      });
      select.addEventListener('change', () => {
        step.next = select.value ? Number(select.value) : null;
        renderPreview();
        db.write(state);
        validation.textContent = '';
      });
      const remove = row.querySelector('button');
      remove.disabled = state.steps.length === 1;
      remove.addEventListener('click', () => {
        state.steps = state.steps.filter((item) => item.id !== step.id);
        for (const item of state.steps) if (item.next === step.id) item.next = step.next ?? null;
        db.write(state);
        validation.textContent = '';
        render();
        list.querySelector('input')?.focus();
      });
      return row;
    });
    list.replaceChildren(...nodes);
    renderPreview();
  }
  root.querySelector('#add').addEventListener('click', () => {
    const previous = state.steps.at(-1);
    const id = state.nextId++;
    if (previous.next === null) previous.next = id;
    state.steps.push({ id, name: 'Новый шаг', next: null });
    db.write(state);
    validation.textContent = '';
    render();
    list.querySelector('.flow-row:last-child input')?.focus();
  });
  root.querySelector('#reset').addEventListener('click', () => {
    state = structuredClone(seed);
    db.write(state);
    validation.textContent = '';
    render();
  });
  root.querySelector('#validate').addEventListener('click', () => {
    const seen = new Set();
    let current = state.steps[0];
    while (current && !seen.has(current.id)) {
      seen.add(current.id);
      current = state.steps.find((step) => step.id === current.next);
    }
    if (state.steps.some((step) => !step.name.trim())) validation.textContent = 'Заполните названия всех блоков.';
    else if (current) validation.textContent = 'В схеме есть цикл. Проверьте переходы.';
    else if (seen.size !== state.steps.length) validation.textContent = 'Есть блоки, до которых невозможно дойти из первого шага.';
    else validation.textContent = `Схема готова. Связаны все блоки: ${seen.size}.`;
  });
  root.querySelector('#export').addEventListener('click', () => {
    download('flowcraft-client-request.json', new Blob([JSON.stringify({ title: 'Обработка заявки клиента', ...state }, null, 2)], { type: 'application/json' }));
  });
  render();
}

function startLinks(root) {
  const db = store('linkscope', { nextId: 3, links: [
    { id: 1, name: 'Июньская подборка', clicks: 4 },
    { id: 2, name: 'Материалы вебинара', clicks: 2 },
  ], events: [] });
  const state = db.read();
  root.innerHTML = `<div class="panel"><h2>Рабочее пространство</h2>
    <p class="muted">Создайте запись для кампании и имитируйте переход, чтобы увидеть обновление счётчика.</p>
    <form class="form-row"><label>Название кампании<input name="name" required maxlength="65" placeholder="Например, запуск курса"></label><button class="primary">Добавить ссылку</button></form></div>
    <div class="stats"><div class="stat">Ссылки<strong id="total"></strong></div><div class="stat">Переходы<strong id="clicks"></strong></div></div>
    <div class="table-scroll"><table><thead><tr><th>Кампания</th><th>Код</th><th>Переходы</th><th>Действие</th></tr></thead><tbody></tbody></table></div>
    <h3 style="margin-top:1.25rem">Последние события</h3><ul class="log" id="link-log"></ul>
    <details class="panel link-notes"><summary>Что изменилось в интерфейсе</summary>
      <div class="table-scroll"><table>
        <thead><tr><th scope="col">До переработки</th><th scope="col">После переработки</th></tr></thead>
        <tbody>
          <tr><td>Боковая панель показывала личный профиль и общий статус системы.</td><td>Панель сообщает, где хранятся данные, и объясняет, что можно сделать со ссылкой.</td></tr>
          <tr><td>Навигация выделяла обзор и список ссылок. Создание ссылки открывалось отдельной кнопкой.</td><td>Все три раздела имеют активное состояние и доступные подписи.</td></tr>
          <tr><td>Мобильные кнопки меню занимали 36 пикселей по ширине.</td><td>На телефоне кнопки выросли до 42 пикселей, а для прокручиваемой таблицы появилась подсказка.</td></tr>
        </tbody>
      </table></div>
      <p><a href="../assets/linkscope.jpg">Скриншот обновлённой версии</a></p>
    </details>`;
  const form = root.querySelector('form');
  const table = root.querySelector('table');
  const log = root.querySelector('#link-log');
  function render() {
    root.querySelector('#total').textContent = state.links.length;
    root.querySelector('#clicks').textContent = state.links.reduce((total, item) => total + item.clicks, 0);
    insertRows(table, state.links.map((item) => [item.name, `demo-${item.id}`, item.clicks]));
    for (const [index, tr] of [...table.tBodies[0].rows].entries()) {
      const item = state.links[index];
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = 'Тестовый переход';
      button.setAttribute('aria-label', `Тестовый переход — ${item.name}`);
      button.addEventListener('click', () => {
        item.clicks += 1;
        state.events.unshift(`${new Date().toLocaleTimeString('ru-RU')} · ${item.name}`);
        state.events = state.events.slice(0, 8);
        render();
        table.tBodies[0].rows[index]?.querySelector('button')?.focus();
        if (db.write(state)) say('Переход добавлен в журнал.');
      });
      tr.insertCell().append(button);
    }
    log.replaceChildren(...(state.events.length ? state.events : ['Здесь появятся тестовые переходы.']).map((entry) => {
      const li = document.createElement('li');
      li.textContent = entry;
      return li;
    }));
  }
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const name = new FormData(form).get('name').trim();
    if (!name) {
      say('Введите название кампании.');
      return;
    }
    state.links.push({ id: state.nextId++, name, clicks: 0 });
    render();
    form.reset();
    form.elements.name.focus();
    if (db.write(state)) say('Кампания добавлена.');
  });
  render();
}

function startMysql(root) {
  root.innerHTML = `<h2>Связь заказа с позициями</h2><p>В одном заказе может быть несколько товаров. Выберите поле, по которому позиции будут связаны с заголовком заказа.</p>
  <form class="form-row"><label>Внешний ключ таблицы order_items<select name="answer"><option>order_id</option><option>item_id</option><option>quantity</option></select></label><button class="primary">Проверить</button></form>
  <details class="panel link-notes"><summary>Показать модель</summary><p><code>orders.id → order_items.order_id</code></p></details>`;
  root.querySelector('form').addEventListener('submit', (event) => {
    event.preventDefault();
    say(new FormData(event.currentTarget).get('answer') === 'order_id' ? 'Верно: order_id указывает на идентификатор заказа.' : 'Попробуйте ещё раз. Ищите поле, в котором хранится номер заказа.');
  });
}

function startReport(root) {
  root.innerHTML = `<h2>Пример отчёта</h2><p>Иллюстрация формата выгрузки с вымышленными значениями.</p><div class="table-scroll"><table><thead><tr><th>Кадр</th><th>Результат</th><th>Статус</th></tr></thead><tbody></tbody></table></div>`;
  insertRows(root.querySelector('table'), [['00:04', '0', 'Распознано'], ['00:09', '10', 'Распознано'], ['00:14', '—', 'Проверить вручную']]);
}

function showMath(root) {
  root.innerHTML = `<h2>Как устроен урок</h2><ol class="case-list"><li>Прочитать короткое объяснение с примером.</li><li>Решить задачу или пройти решение с подсказками.</li><li>Вернуться к последнему уроку после перезапуска.</li></ol><p class="muted">Нативное приложение для macOS.</p>`;
}

function showNight(root) {
  root.innerHTML = `<h2>Как работает подключение</h2><ol class="case-list"><li>На Mac выбрать экран и запустить трансляцию по локальной сети.</li><li>Открыть QR-код на телефоне и подтвердить просмотр на Mac.</li><li>Просматривать экран в браузере телефона. Управление включается владельцем Mac для текущего подключения.</li></ol><p class="muted">Нативное приложение для macOS и браузерный плеер на телефоне.</p>`;
}

const entries = {
  streampulse: ['StreamPulse', 'Проверьте, как панель фиксирует сбой и восстанавливает статус. Журнал сохраняется в браузере.', startMonitor],
  flowcraft: ['FlowCraft', 'Отредактируйте схему обработки заявки, проверьте переходы и скачайте JSON. Изменения сохраняются в браузере.', startFlow],
  linkscope: ['LinkScope Pro', 'Демонстрация обновлённого интерфейса и статистики на тестовых ссылках. Записи хранятся в браузере.', startLinks],
  pixelsync: ['PixelSync', 'Нарисуйте что-нибудь или откройте второе окно. Холст и история общие для окон на одном устройстве.', startPixels],
  worldforge: ['WorldForge', 'Сгенерируйте карту по seed, закрасьте биом и скачайте результат. Текущая карта сохраняется в браузере.', startMap],
  mysql: ['MySQL с нуля на Mac', 'Пример упражнения из курса по моделированию базы данных.', startMysql],
  math: ['Курс по математике', 'Приложение для самостоятельного изучения школьной математики.', showMath],
  night: ['NIGHTLINK', 'Приложение для трансляции экрана и звука Mac на телефон.', showNight],
  rtp: ['RTP Screen Scanner', 'Распознавание результата по экранной записи и сохранение журнала в виде таблицы.', startReport],
};
const entry = Object.prototype.hasOwnProperty.call(entries, project) ? entries[project] : null;
if (entry) {
  const [title, intro, start] = entry;
  document.title = `${title} — Алексей Русин`;
  document.querySelector('#title').textContent = title;
  document.querySelector('#intro').textContent = intro;
  if (['math', 'night'].includes(project)) document.querySelector('#eyebrow').textContent = 'Кейс';
  start(demo, { download, store, say });
} else {
  document.querySelector('#title').textContent = 'Проект не найден';
  demo.innerHTML = '<a href="../">Открыть портфолио</a>';
}
