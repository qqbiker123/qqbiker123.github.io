const SIZE = 32;
const EMPTY = '#ffffff';
const MAX_HISTORY = 100;

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('alex-rusin-portfolio-pixels-v1', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('rooms');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function transact(db, change) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction('rooms', change ? 'readwrite' : 'readonly');
    const room = tx.objectStore('rooms');
    const request = room.get('demo');
    let board;
    request.onsuccess = () => {
      board = request.result ?? { base: {}, history: [] };
      if (change) {
        board = change(board);
        room.put(board, 'demo');
      }
    };
    tx.oncomplete = () => resolve(board);
    tx.onabort = () => reject(tx.error);
    tx.onerror = () => reject(tx.error);
  });
}

function line(from, to, output, color) {
  let [x, y] = from;
  const [endX, endY] = to;
  const dx = Math.abs(endX - x);
  const dy = -Math.abs(endY - y);
  const stepX = x < endX ? 1 : -1;
  const stepY = y < endY ? 1 : -1;
  let error = dx + dy;
  while (true) {
    output[y * SIZE + x] = color;
    if (x === endX && y === endY) break;
    const twice = error * 2;
    if (twice >= dy) {
      error += dy;
      x += stepX;
    }
    if (twice <= dx) {
      error += dx;
      y += stepY;
    }
  }
}

export function startPixels(root, { store, download, say }) {
  root.innerHTML = `<div class="tools">
      <label class="opt">Цвет <input id="color" type="color" value="#4152d5"></label>
      <button id="eraser" type="button" aria-pressed="false">Ластик</button>
      <button id="new-window" type="button">Открыть второе окно</button>
      <button id="export" type="button">Скачать PNG</button>
    </div>
    <canvas class="canvas" width="384" height="384" tabindex="0" aria-label="Холст. Стрелки перемещают курсор, пробел закрашивает клетку."></canvas>
    <label class="pixel-range">История правок <input id="history" type="range" min="0" max="0" value="0"><output id="position">0 / 0</output></label>
    <p class="muted">Синхронизация работает между окнами одного браузера.</p>`;
  const canvas = root.querySelector('canvas');
  const context = canvas.getContext('2d');
  const palette = root.querySelector('#color');
  const eraser = root.querySelector('#eraser');
  const history = root.querySelector('#history');
  const position = root.querySelector('#position');
  const fallback = store('pixels', { base: {}, history: [] });
  const opened = openDatabase().catch(() => null);
  const channel = typeof BroadcastChannel === 'function' ? new BroadcastChannel('alex-rusin-portfolio-pixels') : null;
  let board = { base: {}, history: [] };
  let stroke = null;
  let from = null;
  let keyboard = [0, 0];
  let saving = Promise.resolve();

  function frame(includeStroke) {
    const pixels = { ...board.base };
    for (const edit of board.history.slice(0, Number(history.value))) Object.assign(pixels, edit);
    if (includeStroke && stroke) Object.assign(pixels, stroke);
    return pixels;
  }
  function render() {
    const cell = canvas.width / SIZE;
    context.fillStyle = EMPTY;
    context.fillRect(0, 0, canvas.width, canvas.height);
    for (const [index, color] of Object.entries(frame(true))) {
      context.fillStyle = color;
      context.fillRect((index % SIZE) * cell, Math.floor(index / SIZE) * cell, cell, cell);
    }
    context.beginPath();
    for (let i = 1; i < SIZE; i++) {
      const offset = i * cell + 0.5;
      context.moveTo(offset, 0);
      context.lineTo(offset, canvas.height);
      context.moveTo(0, offset);
      context.lineTo(canvas.width, offset);
    }
    context.strokeStyle = '#cdd4e348';
    context.stroke();
    if (document.activeElement === canvas) {
      context.strokeStyle = '#172958';
      context.strokeRect(keyboard[0] * cell + 0.5, keyboard[1] * cell + 0.5, cell - 1, cell - 1);
    }
    position.value = `${history.value} / ${board.history.length}`;
  }
  function update(next, showLatest = false) {
    const live = Number(history.value) === Number(history.max);
    board = next;
    history.max = board.history.length;
    if (live || showLatest) history.value = board.history.length;
    render();
  }
  async function refresh() {
    const db = await opened;
    update(db ? await transact(db) : fallback.read());
  }

  function commit(edit) {
    if (!edit || !Object.keys(edit).length) return;
    saving = saving.catch(() => {}).then(async () => {
      const add = (current) => {
        current.history.push(edit);
        if (current.history.length > MAX_HISTORY) Object.assign(current.base, current.history.shift());
        return current;
      };
      const db = await opened;
      if (db) {
        update(await transact(db, add), true);
        channel?.postMessage('changed');
      } else {
        const next = add(fallback.read());
        fallback.write(next);
        update(next, true);
      }
    }).catch(() => say('Не удалось сохранить штрих. Попробуйте ещё раз.'));
  }

  function cellFrom(event) {
    const rect = canvas.getBoundingClientRect();
    return ['x', 'y'].map((axis) => {
      const horizontal = axis === 'x';
      const offset = horizontal ? event.clientX - rect.left : event.clientY - rect.top;
      const length = horizontal ? rect.width : rect.height;
      return Math.min(SIZE - 1, Math.max(0, Math.floor(SIZE * offset / length)));
    });
  }
  const color = () => eraser.getAttribute('aria-pressed') === 'true' ? EMPTY : palette.value;
  eraser.addEventListener('click', () => eraser.setAttribute('aria-pressed', String(eraser.getAttribute('aria-pressed') !== 'true')));
  palette.addEventListener('input', () => eraser.setAttribute('aria-pressed', 'false'));
  canvas.addEventListener('pointerdown', (event) => {
    if (stroke || (event.pointerType === 'mouse' && event.button !== 0)) return;
    canvas.setPointerCapture(event.pointerId);
    from = cellFrom(event);
    history.value = history.max;
    stroke = {};
    line(from, from, stroke, color());
    render();
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!stroke || !canvas.hasPointerCapture(event.pointerId)) return;
    const end = cellFrom(event);
    line(from, end, stroke, color());
    from = end;
    render();
  });
  for (const type of ['pointerup', 'pointercancel']) {
    canvas.addEventListener(type, (event) => {
      if (!canvas.hasPointerCapture(event.pointerId)) return;
      const edit = stroke;
      stroke = null;
      commit(edit);
    });
  }
  canvas.addEventListener('keydown', (event) => {
    const move = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
    if (!move && event.key !== ' ') return;
    event.preventDefault();
    if (move) {
      keyboard = keyboard.map((value, i) => Math.max(0, Math.min(SIZE - 1, value + move[i])));
      render();
    } else {
      commit({ [keyboard[1] * SIZE + keyboard[0]]: color() });
    }
  });
  canvas.addEventListener('focus', render);
  canvas.addEventListener('blur', render);
  history.addEventListener('input', render);
  root.querySelector('#new-window').addEventListener('click', () => window.open(location.href, '_blank', 'noopener'));
  root.querySelector('#export').addEventListener('click', () => {
    const image = document.createElement('canvas');
    image.width = image.height = SIZE;
    const pixels = image.getContext('2d');
    pixels.fillStyle = EMPTY;
    pixels.fillRect(0, 0, SIZE, SIZE);
    for (const [index, paint] of Object.entries(frame(false))) {
      pixels.fillStyle = paint;
      pixels.fillRect(index % SIZE, Math.floor(index / SIZE), 1, 1);
    }
    image.toBlob((blob) => { if (blob) download('pixelsync.png', blob); });
  });
  const refreshSafely = () => refresh().catch(() => say('Не удалось открыть историю холста.'));
  if (channel) channel.onmessage = refreshSafely;
  window.addEventListener('storage', (event) => { if (event.key === fallback.key) refreshSafely(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshSafely(); });
  refreshSafely();
}
