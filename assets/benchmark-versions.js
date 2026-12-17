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
    '<a class="text-link benchmark-version-docs" href="' + versionLink('docs', version) + '">Read the evaluation documentation ↗</a></header>';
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
    '<div class="benchmark-links"><a href="' + versionLink('leaderboard', '1') + '">View the LIBERO-PRO (1.0) leaderboard ↗</a>' +
    '<a href="' + originalRepository + '">Official repository ↗</a><a href="' + originalPaper + '">Original paper ↗</a></div></section>' +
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
  '" target="_blank" rel="noopener">' + escapeHtml(label) + ' ↗</a>';
const cell = text => '<td>' + text + '</td>';
const rowTitle = text => '<th scope="row">' + escapeHtml(text) + '</th>';

function baselineSummary(baselines) {
  const rows = ['P5', 'P4'].flatMap(protocol => {
    const models = baselines.filter(model => model.protocol === protocol).sort((a, b) => b.total - a.total);
    return models.map(model => {
      const averages = axes.map((_, axis) => {
        const rates = model.rows.map(row => row[axis]);
        return rates.every(Number.isFinite)
          ? Math.round(10 * rates.reduce((sum, rate) => sum + rate, 0) / rates.length) / 10
          : null;
      });
      const rank = models.findIndex(entry => entry.total === model.total) + 1;
      return '<tr>' + cell(rank) + '<th class="model-cell" scope="row">' + escapeHtml(model.model) + '</th>' +
        cell(protocol) + '<td class="average"><strong>' + score(model.total) + '</strong></td>' +
        averages.map(value => cell(score(value))).join('') + '</tr>';
    });
  }).join('');
  return '<p class="table-note">Official baselines ranked within each protocol. Total is the published score. Perturbation columns average the four suites.</p>' +
    dataTable('Official model comparison', columns(['#', 'Model', 'Protocol', 'Total', ...axes]), rows);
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
  const sections = {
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
  return () => root.removeEventListener('toggle', handleToggle, true);
}

export function originalLeaderboard(data, layout) {
  const details = [
    ['original-suite-scores', 'Official scores by suite'],
    ['author-results', 'Results reported by authors'],
    ['third-party-baselines', 'Third-party baselines'],
    ['result-breakdowns', 'Result breakdowns']
  ];
  return layout(leaderboardHeader('1') +
    '<section class="section original-results" id="original-baselines"><div class="section-head"><h2>Model comparison</h2></div>' +
    baselineSummary(data.baselines) + '</section>' +
    '<section class="section original-results" id="additional-results"><div class="section-head"><h2>Detailed results</h2></div>' +
    details.map(([id, title]) =>
      '<details class="original-result-group" id="' + id + '" data-original-results="' + id + '"><summary>' + title + '</summary></details>'
    ).join('') + '</section>',
    [['original-baselines', 'Model comparison'], ['additional-results', 'Detailed results']]);
}

