import { generateWorld } from './world/generate.js';
import { BIOMES, DEFAULTS } from './world/world.js';

export function startMap(root, { store, download, say }) {
  const db = store('worldforge', { seed: 'vesper-42', size: 64, edit: {} });
  let state = db.read();
  let world = generateWorld({ ...DEFAULTS, seed: state.seed, size: state.size });
  root.innerHTML = `<form class="form-row tools">
    <label>Seed карты<input name="seed" maxlength="60" required></label>
    <label>Размер<select name="size"><option value="64">64 × 64</option><option value="128">128 × 128</option></select></label>
    <button class="primary">Сгенерировать</button></form>
    <div class="tools"><label class="opt">Кисть <select id="brush"></select></label><button id="png" type="button">Скачать PNG</button></div>
    <canvas class="canvas" aria-label="Карта биомов. Нажмите по клетке, чтобы сменить биом."></canvas>
    <p class="muted" id="population"></p>`;
  const form = root.querySelector('form');
  form.elements.seed.value = state.seed;
  form.elements.size.value = state.size;
  const canvas = root.querySelector('canvas');
  const context = canvas.getContext('2d');
  const brush = root.querySelector('#brush');
  for (const [key, biome] of Object.entries(BIOMES)) brush.add(new Option(biome.label, key));
  brush.value = 'forest';
  function render() {
    const size = world.parameters.size;
    canvas.width = canvas.height = size * 4;
    for (const [i, cell] of world.cells.entries()) {
      context.fillStyle = BIOMES[state.edit[i] ?? cell.biome].color;
      context.fillRect(cell.x * 4, cell.y * 4, 4, 4);
    }
    for (const town of world.settlements) {
      context.fillStyle = town.type === 'capital' ? '#f5cc61' : '#f7f4ef';
      context.fillRect(town.x * 4 + 1, town.y * 4 + 1, 2, 2);
    }
    root.querySelector('#population').textContent = `Поселений: ${world.settlements.length}. Точки на карте показывают расположение поселений.`;
  }
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const seed = form.elements.seed.value.trim();
    if (!seed) {
      say('Введите seed карты.');
      return;
    }
    state = { seed, size: Number(form.elements.size.value), edit: {} };
    world = generateWorld({ ...DEFAULTS, seed: state.seed, size: state.size });
    render();
    if (db.write(state)) say(`Карта с seed «${seed}» сохранена.`);
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const size = world.parameters.size;
    const x = Math.min(size - 1, Math.max(0, Math.floor((event.clientX - rect.left) / rect.width * size)));
    const y = Math.min(size - 1, Math.max(0, Math.floor((event.clientY - rect.top) / rect.height * size)));
    state.edit[y * size + x] = brush.value;
    render();
    if (db.write(state)) say(`Клетка ${x + 1}, ${y + 1}: ${BIOMES[brush.value].label}.`);
  });
  root.querySelector('#png').addEventListener('click', () => {
    canvas.toBlob((blob) => { if (blob) download('worldforge-map.png', blob); });
  });
  render();
}
