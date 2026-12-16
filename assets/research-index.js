export function bindResearchIndex(section) {
  if (!section) return;
  const search = section.querySelector('#research-search');
  const filter = section.querySelector('#research-filter');
  const controls = section.querySelector('.research-controls');
  const status = section.querySelector('.research-status');
  const more = section.querySelector('.research-more');
  const rows = [...section.querySelectorAll('.report-list > li')].map(element => ({
    element,
    text: [element.textContent, element.dataset.alias].join(' ').toLowerCase(),
  }));
  const pageSize = 15;
  let limit = pageSize;

  function render() {
    const terms = search.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
    const category = filter.value;
    const matches = rows.filter(({element, text}) => {
      const inCategory = category === 'all'
        || (category === 'confirmed' && element.hasAttribute('data-confirmed'))
        || (category === 'updated' && element.hasAttribute('data-updated'))
        || element.dataset.kind === category;
      return inCategory && terms.every(term => text.includes(term));
    });
    const visible = new Set(matches.slice(0, limit));
    for (const row of rows) row.element.hidden = !visible.has(row);
    more.hidden = limit >= matches.length;
    status.textContent = matches.length
      ? 'Showing ' + visible.size + ' of ' + matches.length + (matches.length === 1 ? ' work' : ' works')
      : 'No works match your search.';
    return matches;
  }

  function reset() {
    limit = pageSize;
    render();
  }

  search.addEventListener('input', reset);
  filter.addEventListener('change', reset);
  more.addEventListener('click', () => {
    const firstNew = limit;
    limit += pageSize;
    render()[firstNew]?.element.querySelector('a').focus();
  });
  controls.hidden = false;
  status.hidden = false;
  render();
}
