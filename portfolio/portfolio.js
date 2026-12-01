const filters = document.querySelector('.filters');
const cards = [...document.querySelectorAll('[data-group]')];
const status = document.getElementById('filter-status');
filters.hidden = false;
filters.addEventListener('click', (event) => {
  const selected = event.target.closest('button[data-filter]');
  if (!selected) return;
  const filter = selected.dataset.filter;
  filters.querySelectorAll('button').forEach((button) => {
    button.setAttribute('aria-pressed', String(button === selected));
  });
  let visible = 0;
  for (const card of cards) {
    card.hidden = filter !== 'all' && !card.dataset.group.split(' ').includes(filter);
    if (!card.hidden) visible += 1;
  }
  status.textContent = `Показано работ: ${visible}`;
});
