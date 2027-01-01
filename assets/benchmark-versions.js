import {updateView} from './navigation.js';

const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[char]);

const originalRepository = 'https://github.com/Zxy-MLlab/LIBERO-PRO';
const originalPaper = 'https://arxiv.org/abs/2510.03827';
const versionLink = (page, version) => page + (version === '1' ? '?version=1' : '');
export const benchmarkVersion = url => url.searchParams.get('version') === '1' ? '1' : '2';

const protocols = {
  P5: 'Four suites × five perturbations',
  P4: 'Four suites × four perturbations, excluding Env',
  ST8: 'Four suites × position or swap and task',
  ST6: 'Object, Spatial and Goal × position or swap and task',
  POS: 'Position perturbations',
  ORI: 'Includes unperturbed LIBERO results',
  SUB: 'Custom subset or evaluation setting',
  UNK: 'Coverage unverified'
};
const suites = ['LIBERO-Goal', 'LIBERO-Spatial', 'LIBERO-10', 'LIBERO-Object'];
const axes = ['Obj', 'Pos', 'Sem', 'Task', 'Env'];
const scoreFormat = new Intl.NumberFormat('en-US', {maximumFractionDigits: 4});
const score = value => !Number.isFinite(value) ? '—' : scoreFormat.format(value) + '%';

export function versionSwitch(page, active) {
  const versions = [['2', 'LIBERO-Pro2.0'], ['1', 'LIBERO-PRO (1.0)']];
  return '<nav class="benchmark-versions" aria-label="Benchmark version">' +
    versions.map(([version, label]) =>
      '<a class="button secondary" href="' + versionLink(page, version) + '"' +
      (version === active ? ' aria-current="page"' : '') + '>' + label + '</a>'
    ).join('') + '</nav>';
}

export function leaderboardHeader(version) {
  const description = version === '1'
    ? 'Showing results for the original LIBERO-PRO benchmark. Select a version below to switch.'
    : 'Showing results for selected models evaluated on LIBERO-Pro2.0. Select a version below to switch.';
  return '<header class="page-head benchmark-header"><h1>Leaderboard</h1><p>' + description + '</p>' +
    versionSwitch('leaderboard', version) +
    '<a class="text-link benchmark-version-docs" href="' + versionLink('docs', version) + '">Read the evaluation documentation</a></header>';
}

export function aboutOriginalLink() {
  return '<section class="section" id="about-libero-pro"><div class="section-head"><h2>About LIBERO-PRO (1.0)</h2></div>' +
    '<p>Explore the original benchmark’s task design, evaluation protocol and reported results.</p>' +
    versionSwitch('docs', '2') + '</section>';
}

export function originalDocument() {
  return `<header class="doc-paper-header">
      <h1>LIBERO-Pro: Towards Robust and Fair Evaluation of Vision-Language-Action Models Beyond Memorization</h1>
      <div class="doc-paper-authors" aria-label="Authors">
        <p>Xueyang Zhou<sup>1</sup>, Yangming Xu<sup>1</sup>, Guiyao Tie<sup>1</sup>, Yongchao Chen<sup>2,3</sup>,
          Guowen Zhang<sup>1</sup>, Duanfeng Chu<sup>4</sup>, Pan Zhou<sup>1</sup>, Lichao Sun<sup>5</sup></p>
      </div>
      <div class="doc-paper-affiliations" aria-label="Affiliations">
        <p><span><sup>1</sup> Huazhong University of Science and Technology</span>
          <span><sup>2</sup> Harvard University</span>
          <span><sup>3</sup> Massachusetts Institute of Technology</span></p>
        <p><span><sup>4</sup> Wuhan University of Technology</span>
          <span><sup>5</sup> Lehigh University</span></p>
      </div>
      <div class="doc-paper-logos">
        <img src="assets/institutions/hust.webp" width="400" height="94" alt="Huazhong University of Science and Technology" decoding="async">
        <img src="assets/institutions/harvard.webp" width="130" height="154" alt="Harvard University" decoding="async">
        <img src="assets/institutions/mit.webp" width="290" height="154" alt="Massachusetts Institute of Technology" decoding="async">
        <img src="assets/institutions/whut.webp" width="480" height="96" alt="Wuhan University of Technology" decoding="async">
        <img src="assets/institutions/lehigh.webp" width="480" height="104" alt="Lehigh University" decoding="async">
      </div>
    </header>
    <div class="paper-overview doc-overview" id="document-overview">
      <figure><img src="assets/paper/libero-pro-v1-overview.webp" width="2392" height="1449"
        alt="LIBERO-PRO benchmark overview and examples of evaluation perturbations" decoding="async"></figure>
    </div>
    <section class="section reading" id="original-task-design">
      <div class="section-head"><h2>Task design</h2></div>
      <p>The original LIBERO-PRO benchmark evaluates how vision-language-action models generalize from familiar LIBERO tasks to modified instructions, objects and simulation environments.</p>` +
    '<p>Variations are built on LIBERO-Object, LIBERO-Spatial, LIBERO-Goal and LIBERO-10. The benchmark uses five dimensions:</p>' +
    '<dl class="design-facts">' + [
      ['Obj · Object', 'Change object appearance, color or scale, such as replacing a red cup with a yellow one.'],
      ['Pos · Position', 'Move objects within feasible bounds in the starting scene, such as relocating a cup and bowl.'],
      ['Sem · Semantic', 'Rephrase the language instruction while preserving its meaning and task goal.'],
      ['Task · Task', 'Change the goal or target object, such as asking the robot to pick up an item that was previously a distractor.'],
      ['Env · Environment', 'Move the task to a different simulated work environment to test transfer across settings.']
    ].map(([name, description]) => '<div><dt>' + name + '</dt><dd>' + description + '</dd></div>').join('') + '</dl></section>' +
    '<section class="section reading" id="original-protocol"><div class="section-head"><h2>Evaluation and scores</h2></div>' +
    '<p>The benchmark reports task success rates. The official baseline table gives a published total and rates for each suite and perturbation. A dash indicates an unavailable result.</p>' +
    '<p>Published evaluations vary in suites, perturbations, training and adaptation. Use the protocol and source columns to check what each percentage covers.</p>' +
    '<ul>' + Object.entries(protocols).map(([key, label]) => '<li><strong>' + key + '</strong> · ' + label + '</li>').join('') + '</ul>' +
    '<div class="benchmark-links"><a href="' + versionLink('leaderboard', '1') + '">View the LIBERO-PRO (1.0) leaderboard</a>' +
    '<a href="' + originalRepository + '">Official repository</a><a href="' + originalPaper + '">Original paper</a></div></section>' +
    '<section class="section" id="benchmark-version"><div class="section-head"><h2>Benchmark version</h2></div>' +
    versionSwitch('docs', '1') + '</section>';
}

function dataTable(label, header, rows) {
  return '<div class="table-scroll" tabindex="0" role="region" aria-label="' + escapeHtml(label) +
    ', horizontally scrollable"><table class="leaderboard-table original-results-table"><thead>' + header +
    '</thead><tbody>' + rows + '</tbody></table></div>';
}

const columns = labels => '<tr>' + labels.map(label => '<th scope="col">' + escapeHtml(label) + '</th>').join('') + '</tr>';
const sourceLink = (source, label = 'Source') => '<a class="text-link" href="' + escapeHtml(source) +
  '" target="_blank" rel="noopener">' + escapeHtml(label) + '</a>';
const cell = text => '<td>' + text + '</td>';
const rowTitle = text => '<th scope="row">' + escapeHtml(text) + '</th>';

const rankTrophies = ['gold','silver','bronze'];
export function leaderboardRank(rank) {
  const trophy = rankTrophies[rank-1];
  return trophy
    ? `<img class="rank-trophy" src="assets/icons/f1-british-gp-${trophy}.png" width="18" height="28" alt="${rank}" title="Rank ${rank}">`
    : rank;
}

const axisNames = ['Object', 'Position', 'Semantic', 'Task', 'Environment'];
const comparisonFormat = new Intl.NumberFormat('en-US', {minimumFractionDigits: 1, maximumFractionDigits: 1});
const percent = value => comparisonFormat.format(value) + '%';

function markImage(data, logo, label = '') {
  const mark = data.marks[logo];
  return `<img class="logo" src="${escapeHtml(mark.path || 'assets/models/' + logo)}${new URL(import.meta.url).search}"
    alt="${escapeHtml(label)}" title="${escapeHtml(mark.credit)}" width="28" height="28">`;
}

function institutionLinks(data) {
  return data.institutions.map(({name, logo, paper, source}) => {
    const label = name + ' · ' + paper;
    return `<a href="${escapeHtml(source)}" target="_blank" rel="noopener" title="${escapeHtml(label)}"
      aria-label="${escapeHtml(label)} citation">
      ${markImage(data, logo)}<span>${escapeHtml(name)}</span></a>`;
  }).join('');
}

function researchImpact(data) {
  const {count, date, url} = data.citations;
  const {institutions} = data;
  return `<section class="section" id="research-impact">
    <div class="section-head"><h2>Research impact</h2>
      <div class="impact-links"><a class="text-link" href="report.html#research-index">Research</a>
        <a class="text-link" href="report.html#media-coverage">Media coverage</a></div>
    </div>
    <div class="impact-content">
      <a class="citation-total" href="${escapeHtml(url)}" target="_blank" rel="noopener">
        <strong>${count}</strong> citations<small>OpenAlex · ${escapeHtml(date)}</small></a>
      <p>Authors from ${institutions.length} institutions have cited LIBERO-PRO.</p>
    </div>
    <div class="impact-logos">${institutionLinks(data)}</div>
  </section>`;
}

function comparisonModels(data) {
  const official = data.baselines.map(entry => ({
    ...entry, ...data.baselineInfo[entry.model], type: 'VLA', origin: 'Official',
    source: originalRepository + '#-libero-pro-model-leaderboard',
    rates: axes.map((_, i) => {
      const values = entry.rows.map(row => row[i]);
      return values.every(Number.isFinite) ? values.reduce((a, b) => a + b) / values.length : null;
    })
  }));
  return [...official, ...data.comparison];
}

function comparisonControls(models, works) {
  const tabs = ['P5', 'P4'].map(protocol => {
    const count = models.filter(model => model.protocol === protocol).length;
    return `<button type="button" data-protocol="${protocol}" aria-pressed="${protocol === 'P5'}"
      title="${protocols[protocol]}">${protocol} <span class="count-label">${count}</span></button>`;
  }).join('');
  return `<header class="comparison-header">
    <h2>Model comparison</h2>
    <div class="comparison-filters">
      <div class="comparison-filter">
        <span class="filter-label">Mode</span>
        <div class="tabs" role="group" aria-label="Evaluation protocol">
          ${tabs}
          <button type="button" data-protocol="all" aria-pressed="false" title="All evaluations">Studies <span class="count-label">${works.length}</span></button>
        </div>
      </div>
      <div class="comparison-filter" data-ranked-only>
        <span class="filter-label">View</span>
        <div class="tabs view-options" role="group" aria-label="View">
          <button type="button" data-view="all" aria-pressed="true">All</button>
          <button type="button" data-view="top10" aria-pressed="false">Top 10</button>
        </div>
      </div>
      <label class="comparison-filter" data-ranked-only>
        <span class="filter-label">Source</span>
        <select name="origin"><option value="">All sources</option>
          <option>Official</option><option>Authors</option><option>Third-party</option>
        </select>
      </label>
      <label class="comparison-filter" data-ranked-only>
        <span class="filter-label">Model type</span>
        <select name="type"></select>
      </label>
      <label class="comparison-filter work-filter" hidden>
        <span class="filter-label">Protocol</span>
        <select name="coverage">
          <option value="">All protocols</option>${Object.entries(protocols).map(([id, name]) =>
            `<option value="${id}">${id} · ${name}</option>`).join('')}
        </select>
      </label>
    </div>
  </header>`;
}

function evaluationTable(data, coverage) {
  const works = data.works.filter(work => !coverage || work.variants.some(v => v.protocol === coverage))
    .sort((a, b) => a.name.localeCompare(b.name));
  const rows = works.map(work => {
    const variants = work.variants.filter(v => !coverage || v.protocol === coverage);
    const logo = data.workLogos[work.id];
    const scores = [...new Set(variants.map(variant => score(variant.score)))];
    const preview = scores.slice(0, 3).join(', ') + (scores.length > 3 ? '…' : '');
    const results = variants.map(variant => `<li><span title="${protocols[variant.protocol]}">${variant.protocol}</span>
      <span>${escapeHtml(variant.label)}</span><strong>${score(variant.score)}${variant.computed ? '*' : ''}</strong>
      ${variant.source ? sourceLink(variant.source) : ''}</li>`).join('');
    return `<tr>
      <th scope="row"><a class="model-link" href="${escapeHtml(work.source)}" target="_blank" rel="noopener">
        ${logo ? markImage(data, logo) : ''}${escapeHtml(work.name)}</a></th>
      <td>${[...new Set(variants.map(v => v.protocol))].join(' / ')}</td>
      <td><details><summary>${variants.length} ${variants.length === 1 ? 'result' : 'results'} · ${preview}</summary>
        <ul>${results}</ul><p>${escapeHtml(work.scope)}</p></details></td>
      <td>${sourceLink(work.source)}</td>
    </tr>`;
  }).join('');
  return `<div class="table-scroll" tabindex="0" role="region" aria-label="Reported evaluations">
      <table class="leaderboard-table work-table">
        <thead>${columns(['Model or study', 'Protocol', 'Reported results', 'Source'])}</thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
    <p class="table-note">${works.length} studies · Open a result to see its evaluation settings. * Recalculated from published scores.</p>`;
}

function originalTable(data, models, protocol, sort, ascending, topTen) {
  const names = axisNames.slice(0, protocol === 'P5' ? 5 : 4);
  const value = model => sort === 'Average' ? model.total : model.rates[names.indexOf(sort)];
  const heading = name => {
    const selected = name === sort;
    const order = selected ? `aria-sort="${ascending ? 'ascending' : 'descending'}"` : '';
    return `<th scope="col" ${order}><button type="button" data-original-sort="${name}" aria-label="Sort by ${name}">${name}${selected ? (ascending ? ' ↑' : ' ↓') : ''}</button></th>`;
  };
  const ordered = [...models].sort((a, b) => {
    const left = value(a), right = value(b);
    if (left === right) return a.model.localeCompare(b.model);
    if (left === null) return 1;
    if (right === null) return -1;
    return ascending ? left - right : right - left;
  });
  const displayed = topTen ? ordered.slice(0, 10).filter(entry => value(entry) !== null) : ordered;
  let rank = 0;
  const rows = displayed.map((entry, index) => {
    if (!index || value(entry) !== value(displayed[index - 1])) rank = index + 1;
    const name = escapeHtml(entry.model);
    const source = escapeHtml(entry.source);
    const typeClass = {WAM: 'wam', Agent: 'robust', Policy: 'robust'}[entry.type] || 'vla';
    const rates = names.map((axis, i) => {
      const rate = entry.rates[i];
      if (rate === null) return '<td class="missing-score" aria-label="Not reported">—</td>';
      return `<td class="score-cell"><a style="--heat:${(.04 + rate * .0022).toFixed(3)}"
        href="${source}" target="_blank" rel="noopener" aria-label="${name}, ${axis}, ${percent(rate)}, view source">${percent(rate)}</a></td>`;
    }).join('');
    const note = entry.computed ? '<sup title="Average recalculated from published perturbation scores">*</sup>' : '';
    const setting = entry.setting ? '<sup title="' + escapeHtml(entry.setting) + '">†</sup>' : '';
    return `<tr><td class="rank-column">${value(entry) === null ? "—" : leaderboardRank(rank)}</td>
      <th scope="row" class="model-cell"><a class="model-link" href="${escapeHtml(entry.project || entry.source)}" target="_blank" rel="noopener">
        ${markImage(data, entry.logo)}<span>${name}${setting}</span></a></th>
      <td class="team-cell"><span>${escapeHtml(entry.team)}</span></td>
      <td><span class="type-tag ${typeClass}">${entry.type}</span></td>
      <td class="average">${percent(entry.total)}${note}</td>${rates}
      <td><a class="original-source" href="${source}" target="_blank" rel="noopener"
        aria-label="${name} score source, ${entry.origin}">${entry.origin}</a></td></tr>`;
  }).join('');
  const settings = new Map();
  for (const entry of displayed) {
    if (!entry.setting) continue;
    if (!settings.has(entry.setting)) settings.set(entry.setting, []);
    settings.get(entry.setting).push(entry.model);
  }
  const context = [...settings].map(([setting, names]) =>
    `<li><strong>${escapeHtml(names.join(', '))}</strong> · ${escapeHtml(setting)}</li>`).join('');
  return `<div class="table-scroll" tabindex="0" role="region" aria-label="${protocols[protocol]} leaderboard">
    <table class="leaderboard-table">
      <thead><tr><th scope="col">#</th><th scope="col">Model</th><th scope="col" class="team-cell">Team</th>
        <th scope="col" class="type-cell">Type</th>${heading('Average')}${names.map(heading).join('')}<th scope="col">Source</th></tr></thead>
      <tbody>${rows}</tbody>
    </table></div>
    <p class="table-note">${protocol} · ${protocols[protocol]}. Training and evaluation settings vary by source.
      A dash marks an unavailable score. ${displayed.some(model => model.computed) ? '* Recalculated from published scores.' : ''}</p>
    ${context ? `<details class="comparison-context"><summary>† Evaluation settings</summary><ul>${context}</ul></details>` : ''}`;
}

function bindComparison(root, data) {
  const section = root.querySelector('#original-baselines');
  const models = comparisonModels(data);
  const type = section.querySelector('[name=type]');
  const origin = section.querySelector('[name=origin]');
  const coverage = section.querySelector('[name=coverage]');
  const results = section.querySelector('.original-output');
  let topTen = false;
  let protocol = 'P5';
  let sort = 'Average';
  let ascending = false;

  function render() {
    const showWorks = protocol === 'all';
    section.querySelectorAll('[data-ranked-only]').forEach(control => { control.hidden = showWorks; });
    coverage.closest('label').hidden = !showWorks;
    if (showWorks) {
      results.innerHTML = evaluationTable(data, coverage.value);
      section.querySelector('.comparison-status').textContent = results.querySelector('.table-note').textContent;
      return;
    }
    const entries = models.filter(model => model.protocol === protocol && (!origin.value || model.origin === origin.value));
    const previousType = type.value;
    const types = [...new Set(entries.map(entry => entry.type))].sort();
    type.replaceChildren(new Option('All models', ''), ...types.map(label => new Option(label, label)));
    if (types.includes(previousType)) type.value = previousType;
    const filtered = type.value ? entries.filter(entry => entry.type === type.value) : entries;
    updateView(results, originalTable(data, filtered, protocol, sort, ascending, topTen));
    section.querySelector('.comparison-status').textContent =
      `${results.querySelectorAll("tbody tr").length} models sorted by ${sort}, ${ascending ? 'ascending' : 'descending'}.`;
  }

  function handleClick(event) {
    const tab = event.target.closest('[data-protocol], [data-view]');
    const button = event.target.closest('[data-original-sort]');
    if (tab) {
      if (tab.getAttribute('aria-pressed') === 'true') return;
      for (const option of tab.parentElement.children) {
        option.setAttribute('aria-pressed', String(option === tab));
      }
      if (tab.dataset.protocol) {
        protocol = tab.dataset.protocol;
        sort = 'Average';
        ascending = false;
        results.replaceChildren();
      } else {
        topTen = tab.dataset.view === 'top10';
      }
    } else if (button) {
      ascending = sort === button.dataset.originalSort && !ascending;
      sort = button.dataset.originalSort;
    } else return;
    render();
  }
  render();
  section.addEventListener('click', handleClick);
  section.addEventListener('change', render);
  return () => {
    section.removeEventListener('click', handleClick);
    section.removeEventListener('change', render);
  };
}

function markSources(data) {
  return '<ul class="mark-sources">' + Object.entries(data.marks).map(([logo, mark]) =>
    '<li>' + markImage(data, logo) + sourceLink(mark.source, mark.credit) + '</li>'
  ).join('') + '</ul>';
}

function officialBaselines(baselines) {
  const header = '<tr><th scope="col" rowspan="2">Model</th><th scope="col" rowspan="2">Protocol</th>' +
    '<th scope="col" rowspan="2">Total</th>' + suites.map(name => '<th scope="colgroup" colspan="5">' + name + '</th>').join('') + '</tr>' +
    columns(suites.flatMap(() => axes));
  const rows = baselines.map(model => '<tr>' + rowTitle(model.model) + cell(model.protocol) +
    cell('<strong>' + score(model.total) + '</strong>') + model.rows.flat().map(value => cell(score(value))).join('') + '</tr>').join('');
  return dataTable('Official scores by suite', header, rows) +
    '<p>' + sourceLink(originalRepository, 'Official baseline table') + '</p>';
}

function byProtocol(entries) {
  return Object.entries(protocols).map(([protocol, title]) => {
    const count = entries.filter(entry => entry.protocol === protocol).length;
    return '<details class="original-result-group" data-original-protocol="' + protocol + '"><summary>' +
      protocol + ' · ' + title + ' <span class="count-label">' + count + ' results</span></summary></details>';
  }).join('');
}

function authorProtocolResults(works, protocol) {
  const entries = works.flatMap(work => work.variants
    .filter(variant => variant.protocol === protocol)
    .map(variant => ({work, variant})));
  const rows = entries.map(({work, variant}) => {
    const fields = [
      ['Result note', variant.note], ['Coverage', work.scope], ['Training and adaptation', work.adaptation],
      ['Context', work.notes], ['Source location', work.location]
    ];
    const settings = '<details><summary>Settings</summary><dl>' + fields.filter(([, value]) => value)
      .map(([label, value]) => '<dt>' + label + '</dt><dd lang="zh-Hans">' + escapeHtml(value) + '</dd>').join('') + '</dl></details>';
    return '<tr>' + rowTitle(work.name) + cell(escapeHtml(variant.label)) +
      cell(score(variant.score) + (variant.computed ? '<small class="original-computed">Recalculated</small>' : '')) +
      cell(sourceLink(variant.source || work.source) + settings) + '</tr>';
  }).join('');
  return dataTable(protocol + ' results reported by authors',
    columns(['Work', 'Variant or metric', 'Result', 'Evaluation details']), rows);
}

function authorResults(works) {
  const entries = works.flatMap(work => work.variants.map(variant => ({protocol: variant.protocol})));
  return '<p class="table-note">' + entries.length + ' results from ' + works.length +
    ' papers and projects. Check each entry’s settings before comparing results.</p>' + byProtocol(entries);
}

function thirdPartyProtocolResults(entries, protocol) {
  const rows = entries.filter(entry => entry.protocol === protocol).map(entry =>
    '<tr>' + rowTitle(entry.model) + cell(score(entry.score)) +
    cell(sourceLink(entry.source, entry.reporter)) +
    cell('<span lang="zh-Hans">' + escapeHtml(entry.note) + '</span>') + '</tr>').join('');
  return dataTable(protocol + ' third-party baselines',
    columns(['Model', 'Result', 'Reported by', 'Evaluation notes']), rows);
}

function thirdPartyResults(entries) {
  return '<p class="table-note">' + entries.length + ' comparison results reported by other research teams.</p>' +
    byProtocol(entries);
}

function matrixResult(matrix, works) {
  const work = works.find(entry => entry.id === matrix.work_id);
  const denominators = matrix.row_denominators;
  const headers = columns(['Setting', ...matrix.axis_order, ...(denominators ? ['Reported trials'] : [])]);
  const rows = matrix.rows.map((values, index) => '<tr>' + rowTitle(matrix.suite_order[index]) +
    values.map(value => cell(score(value))).join('') +
    (denominators ? cell(escapeHtml(denominators[index])) : '') + '</tr>').join('');
  return dataTable(matrix.label, headers, rows) + '<p>' + sourceLink(work.source) + '</p>';
}

function resultMatrices(matrices, works) {
  return '<p class="table-note">' + matrices.length + ' tables with the original result breakdowns.</p>' +
    matrices.map((matrix, index) => {
      const work = works.find(entry => entry.id === matrix.work_id);
      return '<details class="original-result-group" data-original-matrix="' + index + '"><summary>' +
        escapeHtml(work.name) + ' · ' + escapeHtml(matrix.label) + '</summary></details>';
    }).join('');
}

export function bindOriginalResults(root, data) {
  const releaseComparison = bindComparison(root, data);
  const sections = {
    'mark-sources': () => markSources(data),
    'original-suite-scores': () => officialBaselines(data.baselines),
    'author-results': () => authorResults(data.works),
    'third-party-baselines': () => thirdPartyResults(data.thirdparty),
    'result-breakdowns': () => resultMatrices(data.matrices, data.works)
  };
  const handleToggle = event => {
    const section = event.target;
    if (!section.matches('details[data-original-results],details[data-original-protocol],details[data-original-matrix]') ||
      !section.open || section.dataset.loaded) return;
    let markup;
    if (section.hasAttribute('data-original-results')) {
      markup = sections[section.dataset.originalResults]();
    } else if (section.hasAttribute('data-original-protocol')) {
      const protocol = section.dataset.originalProtocol;
      const category = section.closest('details[data-original-results]')?.dataset.originalResults;
      markup = category === 'author-results'
        ? authorProtocolResults(data.works, protocol)
        : thirdPartyProtocolResults(data.thirdparty, protocol);
    } else {
      markup = matrixResult(data.matrices[Number(section.dataset.originalMatrix)], data.works);
    }
    section.insertAdjacentHTML('beforeend', markup);
    section.dataset.loaded = 'true';
  };
  root.addEventListener('toggle', handleToggle, true);
  return () => {
    releaseComparison();
    root.removeEventListener('toggle', handleToggle, true);
  };
}

export function originalLeaderboard(data, layout) {
  const details = [
    ['original-suite-scores', 'Official scores by suite'],
    ['author-results', 'Results reported by authors'],
    ['third-party-baselines', 'Third-party baselines'],
    ['result-breakdowns', 'Result breakdowns'],
    ['mark-sources', 'Logo and illustration sources']
  ];
  return layout(leaderboardHeader('1') + researchImpact(data) +
    '<section class="section original-results" id="original-baselines"><div class="comparison-results">' +
    comparisonControls([...data.baselines, ...data.comparison], data.works) +
    '<div class="original-output"></div></div><div class="sr-only comparison-status" role="status"></div></section>' +
    '<section class="section original-results" id="additional-results"><div class="section-head"><h2>Detailed results</h2></div>' +
    details.map(([id, title]) =>
      '<details class="original-result-group" id="' + id + '" data-original-results="' + id + '"><summary>' + title + '</summary></details>'
    ).join('') + '</section>',
    [['research-impact', 'Research impact'], ['original-baselines', 'Model comparison'], ['additional-results', 'Detailed results']]);
}

