const previewSize = 6;

export function bindReportLists(root) {
  for (const section of root.querySelectorAll('[data-report-preview]')) {
    const extraItems = [...section.querySelector('.report-list').children].slice(previewSize);
    if (extraItems.length === 0) continue;

    const button = section.querySelector('.report-more');
    for (const item of extraItems) item.hidden = true;
    button.hidden = false;

    button.addEventListener('click', () => {
      const expanded = button.getAttribute('aria-expanded') !== 'true';
      for (const item of extraItems) item.hidden = !expanded;
      button.setAttribute('aria-expanded', String(expanded));
      button.textContent = expanded ? 'Show less' : 'Show more';
      if (expanded) extraItems[0].querySelector('a').focus();
    });
  }
}
