import {baseScore, summaryScore, deltaScore} from './scores.js';
import {updateSiteNavigation} from './site-navigation.js?v=20261217-switch-performance';
import {homeShowcase, homeGallery, homeModels, homeNews, homeFilm, perturbationClip, bindHomeFilm, bindHomeNews, bindHomeMotion, bindHomePresentation} from './home.js?v=20261226-link-labels';
import {taxonomyFigure, bindTaxonomy} from './taxonomy.js';
import {updateView} from './navigation.js';
import {createSiteRouter,siteRoute,isSiteLink} from './site-router.js?v=20261217-switch-performance';
import {createCapabilities} from './capabilities.js?v=20261230-insightos-chart';
import {bindRolloutPlayers} from './rollout-players.js';
import {rolloutMediaPaths} from './rollout-media.js?v=20261229-ncm';
import {trainingGallery,bindTrainingGallery} from './training-media.js';
import {bindReportLists} from './report-lists.js?v=20261216-report-previews';
import {aboutOriginalLink,benchmarkVersion,bindOriginalResults,leaderboardHeader,leaderboardRank,originalDocument,originalLeaderboard} from './benchmark-versions.js?v=20261229-affiliations';

const app = document.querySelector('#app');
const isVersionedPage = page => page==='docs'||page==='leaderboard';
const routeVersion = route => isVersionedPage(route?.page) ? benchmarkVersion(route.url) : '2';
let page = document.body.dataset.page;
let params = new URLSearchParams(location.search);
let defaultTitle = document.title;
let router,releasePage=()=>{};
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const teamName = model => esc(model.team ?? modelProfiles[model.id]?.team ?? "—");
const pct = value => Number.isFinite(value) ? `${(value * 100).toFixed(1)}%` : '—';
const mean = values => { const valid = values.filter(Number.isFinite); return valid.length ? valid.reduce((a,b)=>a+b,0)/valid.length : null; };
const modeLabel = mode => mode === 'overall' ? 'Overall' : mode === 'dynamic' ? 'Dynamic' : 'Static';
const typeClass = type => type === 'World Action Models' ? 'wam' : type === 'Robustness-oriented' ? 'robust' : 'vla';
const displayType = type => type === 'World Action Models' ? 'WAM' : type;
const filterTypeLabel = type => type === 'Mainstream VLA' ? 'VLA' : displayType(type);
const typeLabel = type => type === 'Robustness-oriented' ? 'Robustness' : filterTypeLabel(type);
let catalogue, results, agenticResults, tasks, assets, news, leaderboardNews, designs, people, publication, upcomingModels, modelProfiles, trainingData, trainingMedia;
let capabilities;
let modelRollouts={models:{}};
const baseRollout={id:'BASE',mode:'base',category:'all',name:'Base tasks'};
const baseSuites=[
  {id:'libero_10',name:'LIBERO-Long',color:'execution'},
  {id:'libero_spatial',name:'LIBERO-Spatial',color:'condition'},
  {id:'libero_object',name:'LIBERO-Object',color:'environment'},
  {id:'libero_goal',name:'LIBERO-Goal',color:'observation'}
];
const url = (file, values={}, hash='') => `${file}.html${Object.keys(values).length ? `?${new URLSearchParams(Object.entries(values).filter(([,v])=>v !== null && v !== undefined))}` : ''}${hash ? '#'+hash : ''}`;
const modelUrl = (m, extra={}, hash='') => url('model',{id:m.id,...extra},hash);
const directionUrl = (p, m=null) => m ? modelUrl(m,{perturbation:p.id,mode:p.mode,category:p.category},'rollouts') : url('perturbation',{id:p.id});
const categoryFor = id => catalogue.categories.find(c=>c.id===id);
const directionsFor = (mode, category='all') => catalogue.perturbations.filter(p=>p.mode===mode && (category==='all'||p.category===category));
const modelById = id => results.models.find(m=>m.id===id) ?? agenticResults?.models.find(m=>m.id===id);
const isAgentic = model => model.type === "Agentic";
const modelDescription = m => isAgentic(m)
  ? `LLM-based agentic manipulation using ${m.model} (${m.reasoningLevel}) and SAM 3, as reported by the developers.`
  : modelProfiles[m.id]?.description;
const logo = (m, large=false) => `<img class="logo${large?' large':''}" src="assets/models/${esc(assets[m.id].asset)}" alt="" title="${esc(assets[m.id].credit)}" width="${large?58:28}" height="${large?58:28}">`;
const leaderboardModelName = model => model.evaluation?.independentlyRetested === false
  ? `<span>${esc(model.name)}<sup aria-hidden="true">*</sup><span class="sr-only">, pending independent retest</span></span>`
  : esc(model.name);
const retestNote = '<p class="table-note">* Our team has yet to independently reproduce the listed results for these models due to closed-source access or other constraints.</p>';
const tag = (m,label=typeLabel(m.type)) => `<span class="type-tag ${typeClass(m.type)}">${esc(label)}</span>`;
const domainStyle = c => `style="--domain:var(--${c.id})"`;
const pill = mode => `<span class="mode ${mode}">${modeLabel(mode)}</span>`;
const directionRate = (m,p) => mean(m.cells.filter(c=>c.direction===p.id).map(c=>c.rate));
const selectedMode = () => params.get('mode') === 'dynamic' ? 'dynamic' : 'static';
const selectedCategory = () => categoryFor(params.get('category')) ? params.get('category') : 'all';
const head = (title,desc='',crumb='') => `<header class="page-head">${crumb}<h1>${title}</h1>${desc?`<p>${desc}</p>`:''}</header>`;
const sectionHead = (title,link='') => `<div class="section-head"><h2>${title}</h2>${link}</div>`;
const paperOverviewFigure = () => {
  const image='<img src="assets/paper/overview-promain.webp" width="3200" height="1660" loading="lazy" alt="LIBERO-Pro overview showing 22 static and 20 dynamic perturbations across six domains">';
  return `<figure>${image}</figure>`;
};
const breadcrumb = links => `<nav class="breadcrumb" aria-label="Breadcrumb">${links.map(([label,href])=>href?`<a href="${esc(href)}">${esc(label)}</a>`:`<span aria-current="page">${esc(label)}</span>`).join('<span aria-hidden="true">/</span>')}</nav>`;
const tabs = (mode,href,modes=['static','dynamic']) => `<div class="tabs" aria-label="Distribution shift">${modes.map(x=>`<a class="tab ${mode===x?'active':''}" ${mode===x?'aria-current="true"':''} href="${esc(href(x))}">${modeLabel(x)} <span class="count-label">${x==='overall'?'42':x==='static'?'22':'20'}</span></a>`).join('')}</div>`;

function layout(content, entries) {
  const links=entries.map(([id,name])=>`<a href="#${id}">${name}</a>`).join('');
  return `<details class="toc-mobile"><summary>On this page</summary><nav aria-label="Page sections">${links}</nav></details><div class="page-layout"><aside class="toc"><p>On this page</p><nav aria-label="Page sections">${links}</nav></aside><main id="content">${content}</main></div>`;
}

function homePage() {
  const domainLink=c=>`<a class="home-domain" data-home-domain="${c.id}" href="docs.html#domain-${c.id}" ${domainStyle(c)}><h3 class="domain-name">${c.name}</h3><p>${esc(c.description)}</p><span>${c.static.length} static / ${c.dynamic.length} dynamic</span></a>`;
  return `<main id="content">
    ${homeShowcase(catalogue)}
    <div class="container home-body">
    <section class="paper-intro" id="overview"><h2>LIBERO-Pro2.0: A Benchmark for Evaluating Robust Embodied Intelligence</h2>${peopleSection()}</section>
    ${homeNews(news.entries)}
    ${homeFilm()}
    <section class="section home-centered" id="benchmark">${sectionHead('Beyond familiar scenes')}<div class="home-summary">
      <p>The <strong>LIBERO-PRO series</strong> is our ongoing effort to systematically evaluate the robustness of embodied foundation models beyond standard task success. Our previous work, <a href="https://zxy-mllab.github.io/LIBERO-PRO-Webpage/" target="_blank" rel="noopener">LIBERO-PRO</a>, investigated the limitations of robot policies under changes in task conditions, object configurations, and environments. Building on this foundation, <strong>LIBERO-Pro2.0</strong> extends robustness evaluation from <strong>static distribution shifts</strong> to <strong>runtime interventions</strong>, enabling a more comprehensive assessment of policy generalization, online adaptation, and recovery. The benchmark introduces <strong>42 perturbation types</strong> (22 static and 20 runtime) across six dimensions—Condition, Environment, Observation, Execution, Robot, and Language—comprising <strong>1,646 valid task–perturbation instances</strong> across 32 training tasks and 8 held-out evaluation tasks.</p>
      <p>To support robustness-oriented learning, we provide <strong>39,390 demonstration trajectories</strong> collected through model-generated and human demonstrations. The benchmark also undergoes <strong>six rounds of human review and correction</strong>, covering <strong>19,776 reviewed rollouts</strong> to assess perturbation correctness, task validity, and physical feasibility.</p>
    </div></section>
    <section class="section paper-overview home-centered" id="paper-overview">${sectionHead('Benchmark overview')}${paperOverviewFigure()}</section>
    <section class="section home-centered" id="domains">${sectionHead('Perturbation domains')}<div class="home-domains"><div class="home-domain-column home-domain-left">${catalogue.categories.slice(0,3).map(domainLink).join('')}</div>${taxonomyFigure(catalogue)}<div class="home-domain-column home-domain-right">${catalogue.categories.slice(3).map(domainLink).join('')}</div></div><a class="text-link home-domains-explore" href="docs.html#taxonomy">Explore all 42 perturbations</a></section>
    ${homeGallery(catalogue,'static')}${homeGallery(catalogue,'dynamic')}
    <section class="section home-evaluation-tasks" id="evaluation-tasks">${sectionHead('Evaluation tasks','<a class="text-link" href="docs.html#task-designs">Read task designs</a>')}${documentTaskList({compact:true})}</section>
    <section class="section home-leaderboard" id="leaderboard">${sectionHead('Leaderboard','<a class="text-link" href="leaderboard.html">Full leaderboard</a>')}<div class="chart-grid">${chart('static',10)}${chart('dynamic',10)}</div></section>
    ${homeModels(results.models,upcomingModels.models,assets,modelUrl)}
    ${citationSection()}
    </div>
  </main>`;
}

function peopleSection() {
  // Keep the metadata layout visible while unconfirmed values remain empty.
  const institutions=people.affiliations.filter(a=>/^assets\/institutions\/[\w./-]+\.(svg|png|webp|jpg)$/.test(a.logo||'')&&!a.logo.includes('..'));
  const row=(label,content,kind='')=>`<div class="paper-meta-row ${kind}"><dt>${label}</dt><dd${content?'':' class="paper-meta-empty"'}>${content||'<span class="sr-only">To be announced</span>'}</dd></div>`;
  const authorNotes=[people.authors.some(a=>a.equalContribution)?'<span><sup>*</sup> Equal contribution.</span>':'',people.authors.some(a=>a.corresponding)?'<span><sup>†</sup> Corresponding author.</span>':''].filter(Boolean).join(' ');
  const authors=people.authors.length?`<p class="authors">${people.authors.map(a=>{
    const markers=[...(a.affiliations||[]).map(id=>institutions.findIndex(i=>i.id===id)+1).filter(Boolean),...(a.equalContribution?['*']:[]),...(a.corresponding?['†']:[])];
    return `<span class="author-name">${esc(a.name)}${markers.length?`<sup>${markers.join(',')}</sup>`:''}</span>`;
  }).join(', ')}</p>${authorNotes?`<p class="author-notes">${authorNotes}</p>`:''}`:'';
  const affiliations=institutions.length?`<div class="institution-logos">${institutions.map((a,i)=>`<figure><a href="${esc(a.url)}" target="_blank" rel="noopener noreferrer" aria-label="Affiliation ${i+1}: ${esc(a.name)} official website (opens in a new tab)"><img src="${esc(a.logo)}" alt="${esc(a.name)}" width="${a.width}" height="${a.height}" loading="lazy"></a></figure>`).join('')}</div>`:'';
  const report=/^https:\/\//.test(publication.report?.url||'')?`<a class="paper-report-link" href="${esc(publication.report.url)}" target="_blank" rel="noopener">${/^https:\/\/arxiv\.org\//.test(publication.report.url)?'<img src="assets/icons/arxiv.svg" width="20" height="20" alt="" aria-hidden="true">':''}<span>${esc(publication.report.label||'Read the paper')}</span></a>`:'';
  const email=(publication.emails||[]).filter(address=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)).map(address=>`<a href="mailto:${esc(address)}">${esc(address)}</a>`).join('');
  const community='<nav class="paper-community" aria-label="Community channels">'+[
    ['wechat','WeChat','wechat.svg'],['xiaohongshu','Xiaohongshu','xiaohongshu.svg'],
    ['discord','Discord','discord.svg'],['feishu','Feishu','lark.png'],['qq','QQ','qq.svg']
  ].map(([id,name,icon])=>`<a href="community.html#${id}"><span class="paper-community-icon" style="--community-icon:url('icons/${icon}')" aria-hidden="true"></span><span>${name}</span></a>`).join('')+'</nav>';
  const repositories='<div class="repository-links"><a class="repository-link" href="https://github.com/LIBERO-Pro-Team/LIBERO-Pro2.0" target="_blank" rel="noopener"><img src="assets/icons/github.svg" width="20" height="20" alt="" aria-hidden="true"><span class="repository-name">LIBERO-Pro-Team/LIBERO-Pro2.0</span><span class="repository-status latest">Latest</span></a></div>';
  const leaderboard = `<a class="paper-leaderboard-link" href="leaderboard.html">
    <span class="paper-leaderboard-mark" aria-hidden="true"><span><i></i><i></i><i></i></span></span>
    <span>View leaderboard</span>
  </a>`;
  return `<dl class="paper-meta" aria-label="Paper information">${row('Authors',authors,'paper-meta-authors')}${row('Affiliations',affiliations,'paper-meta-affiliations')}${row('Published',esc(publication.published))}${row('Report',report)}${row('Repository',repositories,'paper-meta-repositories')}${row('Leaderboard',leaderboard)}${row('Email',email,'paper-meta-contact')}${row('Community',community,'paper-meta-community')}</dl>`;
}

function citationSection() {
  const bibtex=publication.bibtex?.trim()||'';
  return `<section class="section citation-section" id="citation">${sectionHead('Citation')}<div class="citation-card"><button type="button" class="citation-copy" data-copy-citation aria-label="Copy BibTeX" title="Copy BibTeX"${bibtex?'':' disabled'}><svg class="citation-copy-symbol" width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M0 6.75C0 5.784.784 5 1.75 5h1.5a.75.75 0 0 1 0 1.5h-1.5a.25.25 0 0 0-.25.25v7.5c0 .138.112.25.25.25h7.5a.25.25 0 0 0 .25-.25v-1.5a.75.75 0 0 1 1.5 0v1.5A1.75 1.75 0 0 1 9.25 16h-7.5A1.75 1.75 0 0 1 0 14.25Z"/><path d="M5 1.75C5 .784 5.784 0 6.75 0h7.5C15.216 0 16 .784 16 1.75v7.5A1.75 1.75 0 0 1 14.25 11h-7.5A1.75 1.75 0 0 1 5 9.25Zm1.75-.25a.25.25 0 0 0-.25.25v7.5c0 .138.112.25.25.25h7.5a.25.25 0 0 0 .25-.25v-7.5a.25.25 0 0 0-.25-.25Z"/></svg><svg class="citation-check-symbol" width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M13.78 4.22a.75.75 0 0 1 0 1.06l-7.25 7.25a.75.75 0 0 1-1.06 0L2.22 9.28a.751.751 0 0 1 .018-1.042.751.751 0 0 1 1.042-.018L6 10.94l6.72-6.72a.75.75 0 0 1 1.06 0Z"/></svg></button><pre class="citation-code"${bibtex?' tabindex="0" aria-label="BibTeX citation"':' aria-label="Citation reserved for the forthcoming paper"'}><code>${esc(bibtex)}</code></pre></div>${bibtex?'':'<p class="caption">Citation details will be added with the paper.</p>'}<p class="sr-only" data-copy-status role="status"></p></section>`;
}

const overallScores = new WeakMap();
function rankingScores(model, mode) {
  if(mode!=='overall')return summaryScore(model,mode);
  if(!overallScores.has(model)){
    // Match the published Overall weighting: average applicable cells across both settings.
    overallScores.set(model,{
      average:model.scores.overall,
      categories:Object.fromEntries(catalogue.categories.map(category=>{
        const directions=new Set([...category.static,...category.dynamic]);
        return [category.id,mean(model.cells.filter(cell=>directions.has(cell.direction)).map(cell=>cell.rate))];
      }))
    });
  }
  return overallScores.get(model);
}

function rankedModels(mode, category='all', sort='average', ascending=false, models=results.models) {
  const perturbation=catalogue.perturbations.find(p=>p.id===sort&&p.mode===mode);
  const score=m=>{
    const scores=rankingScores(m,mode);
    return perturbation?directionRate(m,perturbation):sort==='base'?baseScore(m):sort==='delta'?deltaScore(m,mode):categoryFor(sort)?scores.categories[sort]:scores.average;
  };
  return models.filter(m=>category==='all'||m.type===category).sort((a,b)=>{
    const x=score(a),y=score(b);if(!Number.isFinite(x))return !Number.isFinite(y)?a.name.localeCompare(b.name):1;if(!Number.isFinite(y))return -1;
    return (ascending?x-y:y-x)||a.name.localeCompare(b.name);
  });
}

function chart(mode,limit=14,models=null) {
  const entries=(models||rankedModels(mode)).slice(0,limit);
  return `<div class="chart-panel ${mode}"><h3>${modeLabel(mode)} shifts</h3><div class="chart-axis" aria-hidden="true"><span>0</span><span>25</span><span>50</span><span>75</span><span>100%</span></div><div class="bar-chart" aria-label="${modeLabel(mode)} success rates">${entries.map(m=>`<a class="bar-row" href="${modelUrl(m,{mode})}" aria-label="${esc(m.name)}, ${mode} success rate ${pct(summaryScore(m,mode).average)}"><span class="bar-name">${logo(m)}${esc(m.name)}</span><span class="bar-track" aria-hidden="true"><i class="bar-fill" style="width:${100*summaryScore(m,mode).average}%"></i></span><span class="bar-value">${(summaryScore(m,mode).average*100).toFixed(1)}</span></a>`).join('')}</div></div>`;
}

const comparisonTrackSections={track:'rankings',perturbationTrack:'perturbation-rankings'};
const comparisonTypes=['Mainstream VLA','World Action Models','Robustness-oriented'];
const agenticRetestNote='<p class="table-note">* Results submitted by the developers and pending independent reproduction.</p>';

function comparisonTrackTabs(key,agentic) {
  const section=comparisonTrackSections[key];
  const label=key==='track'?'Model comparison track':'Perturbation comparison track';
  const link=(value,name,active)=>`<a class="button secondary" href="${esc(url('leaderboard',{...Object.fromEntries(params),[key]:value},section))}" ${active?'aria-current="true"':''}>${name}</a>`;
  return `<nav class="comparison-tracks" aria-label="${label}">${link(null,'Models',!agentic)}${link('agentic','Agentic Methods',agentic)}</nav>`;
}

function comparisonTypeFilter(type,key,section) {
  return `<label class="control">Model type <select data-query="${key}" data-anchor="${section}"><option value="all">All models</option>${comparisonTypes.map(t=>`<option value="${t}" ${type===t?'selected':''}>${filterTypeLabel(t)}</option>`).join('')}</select></label>`;
}

function comparisonHeaders(agentic) {
  return `<th scope="col" class="rank-column">#</th><th scope="col" class="model-column">${agentic?'Method':'Model'}</th>${agentic?'<th scope="col" class="model-name-cell">Model</th>':''}<th scope="col" class="team-cell">Team</th><th scope="col">Type</th>`;
}

function comparisonModelCells(m,rank,href,agentic) {
  return `<td class="rank-column">${leaderboardRank(rank)}</td><th scope="row" class="model-cell model-column"><a class="model-link" href="${href}">${agentic?'':logo(m)}${leaderboardModelName(m)}</a></th>${agentic?`<td class="model-name-cell">${esc(m.model)}(${esc(m.reasoningLevel)})</td>`:''}<td class="team-cell"><span>${teamName(m)}</span></td><td>${tag(m,agentic?m.method:undefined)}</td>`;
}

function leaderboardTable(mode,models,sort='average',ascending=false,agentic=false) {
  const sortButton=(key,label)=>`<button data-sort="${key}" aria-label="Sort by ${label}">${label}${sort===key?(ascending?' ↑':' ↓'):''}</button>`;
  const domainHeaders=catalogue.categories.map(c=>`<th scope="col" ${sort===c.id?`aria-sort="${ascending?'ascending':'descending'}"`:''}>${sortButton(c.id,c.name)}</th>`).join('');
  // Model details retain their two settings; Overall links open the model's default view.
  const detailMode=mode==='overall'?'static':mode;
  const profile=m=>modelUrl(m,mode==='overall'?{}:{mode});
  return `<div class="table-scroll" tabindex="0" role="region" aria-label="${modeLabel(mode)} ${agentic?'Agentic Methods ':''}leaderboard, horizontally scrollable"><table class="leaderboard-table"><thead><tr>${comparisonHeaders(agentic)}<th scope="col" ${sort==='average'?`aria-sort="${ascending?'ascending':'descending'}"`:''}>${sortButton('average','Average')}</th>${domainHeaders}<th scope="col" ${sort==='base'?`aria-sort="${ascending?'ascending':'descending'}"`:''}>${sortButton('base','Base')}</th><th scope="col" ${sort==='delta'?`aria-sort="${ascending?'ascending':'descending'}"`:''}>${sortButton('delta','Δ (pp)')}</th><th scope="col">Details</th></tr></thead><tbody>${models.map((m,i)=>{
    const scores=rankingScores(m,mode);
    const delta=deltaScore(m,mode);
    return `<tr data-href="${profile(m)}">${comparisonModelCells(m,i+1,profile(m),agentic)}<td class="average">${pct(scores.average)}</td>${catalogue.categories.map(c=>{
      const v=scores.categories[c.id];
      return `<td class="score-cell"><a style="--heat:${Number.isFinite(v)?(.04+v*.22).toFixed(3):0}" href="${modelUrl(m,{mode:detailMode,category:c.id,perturbation:c[detailMode][0]},'rollouts')}" aria-label="${esc(m.name)}, ${c.name}, ${pct(v)}, view tasks">${pct(v)}</a></td>`;
    }).join('')}<td>${pct(baseScore(m))}</td><td class="delta">${delta===null?'—':`${delta>0?'+':''}${(delta*100).toFixed(1)}`}</td><td><a href="${profile(m)}" aria-label="View ${esc(m.name)} details">View</a></td></tr>`;
  }).join('')}</tbody></table></div>`;
}

function modelComparison() {
  const agentic=params.get('track')==='agentic';
  const mode=['static','dynamic'].includes(params.get('mode'))?params.get('mode'):'overall';
  const type=comparisonTypes.includes(params.get('type'))?params.get('type'):'all';
  const sort=['average','base','delta',...catalogue.categories.map(c=>c.id)].includes(params.get('sort'))?params.get('sort'):'average';
  const asc=params.get('order')==='asc';
  const entries=rankedModels(mode,agentic?'all':type,sort,asc,agentic?agenticResults.models:results.models);
  const typeFilter=agentic?'':comparisonTypeFilter(type,'type','rankings');
  return `${sectionHead('Model comparison')}
    ${comparisonTrackTabs('track',agentic)}
    <div class="comparison-results">
      <div class="controls">${tabs(mode,m=>url('leaderboard',{...Object.fromEntries(params),mode:m,type,sort,order:asc?'asc':'desc'},'rankings'),['overall','static','dynamic'])}${typeFilter}</div>
      ${leaderboardTable(mode,entries,sort,asc,agentic)}
      ${agentic?agenticRetestNote:retestNote}
    </div>`;
}

function leaderboardPage() {
  return layout(`${leaderboardHeader('2')}
    ${homeNews(leaderboardNews.entries)}
    <section class="section" id="capabilities">${sectionHead('Model capabilities')}${capabilities.render(params)}</section>
    <section class="section" id="rankings">${modelComparison()}</section>
    <section class="section" id="perturbation-rankings">${perturbationComparison()}</section>`,[['news','News'],['capabilities','Capabilities'],['rankings','Model comparison'],['perturbation-rankings','By perturbation']]);
}

function perturbationComparison() {
  const agentic=params.get('perturbationTrack')==='agentic';
  const mode=params.get('perturbationMode')==='dynamic'?'dynamic':'static';
  const perturbations=directionsFor(mode);
  const selected=perturbations.find(p=>p.id===params.get('perturbationSort'));
  const sort=selected?.id||'average',asc=params.get('perturbationOrder')==='asc';
  const type=comparisonTypes.includes(params.get('perturbationType'))?params.get('perturbationType'):'all';
  const entries=rankedModels(mode,agentic?'all':type,sort,asc,agentic?agenticResults.models:results.models);
  const typeFilter=agentic?'':comparisonTypeFilter(type,'perturbationType','perturbation-rankings');
  const heading=(key,label,name=label)=>`<th scope="col" ${sort===key?`aria-sort="${asc?'ascending':'descending'}"`:''}><button data-perturbation-sort="${key}" title="${esc(name)}" aria-label="Sort by ${esc(name)}">${label}${sort===key?(asc?' ↑':' ↓'):''}</button></th>`;
  const profile=m=>selected?directionUrl(selected,m):modelUrl(m,{mode});
  const modeHref=nextMode=>url('leaderboard',{
    ...Object.fromEntries(params),perturbationMode:nextMode,perturbationType:type,
    perturbationSort:nextMode===mode?sort:'average',perturbationOrder:nextMode===mode?(asc?'asc':'desc'):'desc'
  },'perturbation-rankings');
  return `${sectionHead('Perturbation comparison')}
    ${comparisonTrackTabs('perturbationTrack',agentic)}
    <div class="comparison-results">
      <div class="controls">${tabs(mode,modeHref)}${typeFilter}</div>
      <div class="table-scroll" tabindex="0" role="region" aria-label="${modeLabel(mode)} ${agentic?'Agentic Methods ':''}perturbation leaderboard, horizontally scrollable"><table class="leaderboard-table perturbation-table">
        <caption class="sr-only">${modeLabel(mode)} success rates by perturbation. Sorted by ${selected?esc(selected.id+' '+selected.name):'Average'}, ${asc?'ascending':'descending'}. Select a column heading to rank ${agentic?'methods':'models'} or a score to view task details.</caption>
        <thead><tr>${comparisonHeaders(agentic)}${heading('average','Average')}${perturbations.map(p=>heading(p.id,p.id,p.id+' · '+p.name)).join('')}<th scope="col">Details</th></tr></thead>
        <tbody>${entries.map((m,i)=>`<tr data-model="${m.id}" data-href="${profile(m)}">${comparisonModelCells(m,i+1,profile(m),agentic)}<td class="average">${pct(summaryScore(m,mode).average)}</td>${perturbations.map(p=>{const v=directionRate(m,p);return `<td class="score-cell" data-perturbation="${p.id}"><a style="--heat:${v===null?0:(.04+v*.22).toFixed(3)}" href="${directionUrl(p,m)}" aria-label="${esc(m.name)}, ${p.id} ${esc(p.name)}, ${pct(v)}, view tasks">${pct(v)}</a></td>`;}).join('')}<td><a href="${profile(m)}" aria-label="View ${esc(m.name)} ${selected?selected.id:mode} details">View</a></td></tr>`).join('')}</tbody>
      </table></div>
      ${agentic?agenticRetestNote:retestNote}
    </div>`;
}

function mediaSlot(task,p,m=null) {
  const rate=m?.taskRates.find(c=>c.task===task.id&&c.direction===p.id)?.rate??null;
  const applicable=!designs.tasks[task.id].excluded.includes(p.id);
  const media=applicable?modelRollouts.models[m?.id]?.[task.id]?.[p.id]:null;
  const expected=rolloutMediaPaths(m?.id,task.id,p.id);
  const available=!!media&&!!expected&&media.src===expected.src&&media.poster===expected.poster;
  const label=`${m?.name||''}: ${task.instruction} · ${p.id}`;
  const visual=available?`<div class="rollout-visual"><video data-rollout controls muted loop preload="none" playsinline width="640" height="640" poster="${esc(media.poster)}" aria-label="${esc(label)}"><source src="${esc(media.src)}" type="video/mp4"></video><div class="media-placeholder rollout-error" role="status" hidden>Video unavailable. Please try again later.</div></div>`:`<div class="media-placeholder" data-availability="${applicable?'missing':'unsupported'}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="m10 9 5 3-5 3z"/></svg><span>${applicable?(m?'Video coming soon':'Select a model'):'Not supported'}</span></div>`;
  return `<article class="rollout-slot" data-task="${esc(task.id)}">${visual}<h4><a href="${url('task',{id:task.id,...(m?{model:m.id}:{})})}">${esc(task.instruction)}</a></h4><div class="slot-meta"><span>${esc(task.suiteName)} · ${task.taskId}</span><span class="slot-rate">${applicable?pct(rate):'N/A'}</span></div></article>`;
}

function catalogueNav(p,m=null) {
  const href=d=>page==='perturbation'?url('perturbation',{id:d.id,...(m?{model:m.id}:{})}):directionUrl(d,m);
  const mode=p.mode==='base'?'static':p.mode;
  const modes=page==='model'?['base','static','dynamic']:['static','dynamic'];
  const navigation=`<div class="tabs">${modes.map(value=>`<a class="tab ${p.mode===value?'active':''}" ${p.mode===value?'aria-current="page"':''} href="${value==='base'?modelUrl(m,{perturbation:'BASE',mode:'base'},'rollouts'):href(directionsFor(value,p.category)[0])}">${value==='base'?'Base':modeLabel(value)}</a>`).join('')}</div>`;
  if(p.mode==='base')return `<aside class="catalogue-nav" aria-label="Perturbations">${navigation}</aside>`;
  return `<aside class="catalogue-nav" aria-label="Perturbations">${navigation}${catalogue.categories.map(c=>`<section class="nav-group"><h3 class="domain-name" ${domainStyle(c)}>${c.name}</h3>${directionsFor(mode,c.id).map(d=>`<a class="nav-item ${d.id===p.id?'active':''}" ${d.id===p.id?'aria-current="true"':''} href="${href(d)}"><span>${d.id}</span>${esc(d.name)}</a>`).join('')}</section>`).join('')}</aside>`;
}

function modelSelect(m,p=null) {
  return `<div class="selected-model"><label class="control">Model <select id="model-select" ${p?`data-perturbation="${p.id}"`:''}><option value="">Select a model</option>${(m&&isAgentic(m)?[...results.models,m]:results.models).map(x=>`<option value="${x.id}" ${m?.id===x.id?'selected':''}>${esc(x.name)}</option>`).join('')}</select></label>${m?`<a class="text-link" href="${modelUrl(m)}">View model profile</a>`:''}</div>`;
}

function rolloutPanel(p,m) {
  if(m && isAgentic(m)){
    return `<section class="rollout-content" id="rollouts"><div class="rollout-title"><div><h2>${p.id==='BASE'?'Base tasks':esc(p.id+' · '+p.name)}</h2></div><div class="direction-score">${pct(p.id==='BASE'?baseScore(m):directionRate(m,p))}<small>Success rate · suite average</small></div></div>
      <div class="table-scroll" tabindex="0" role="region" aria-label="Per-task success rates"><table class="leaderboard-table"><thead><tr><th scope="col">Suite</th><th scope="col">Task</th><th scope="col">Success rate</th></tr></thead><tbody>${tasks.map(t=>{
        const rate=m.taskRates.find(c=>c.task===t.id&&c.direction===p.id)?.rate;
        return `<tr><td>LIBERO-${esc(t.suiteName)}</td><th scope="row">${esc(t.taskId+' · '+t.instruction)}</th><td>${rate===undefined?'N/A':pct(rate)}</td></tr>`;
      }).join('')}</tbody></table></div></section>`;
  }
  const videoNote=m?.evaluation?.separateVideoRun
    ? '<p class="table-note">The videos show separate runs with seed 142. Each task score comes from 30 trials and may differ from the outcome shown.</p>'
    : '';
  if(p.id==='BASE')return `<div class="rollout-content" id="rollouts"><div class="rollout-title"><div><h2>Base tasks</h2><p>Eight original evaluation tasks without perturbations.</p></div><div class="direction-score">${pct(baseScore(m))}<small>Base success rate</small></div></div>${videoNote}<div class="rollout-grid">${tasks.map(t=>mediaSlot(t,p,m)).join('')}</div>`;
  return `<div class="rollout-content" id="rollouts"><div class="rollout-title"><div>${pill(p.mode)} <span class="small" style="margin-left:8px">${p.id} · ${categoryFor(p.category).name}</span><h2>${esc(p.name)}</h2><p>${esc(p.description)}</p></div>${m?`<div class="direction-score">${pct(directionRate(m,p))}<small>Success rate · suite average</small></div>`:''}</div><figure class="mechanism-image"><img src="${p.image}" width="1760" height="510" alt="${esc(p.name)}: paper mechanism illustration"><figcaption>Mechanism illustration from the paper, independent of model evaluation rollouts.</figcaption></figure><p class="small">${esc(p.constraint)}</p><div class="section-head" style="margin-top:32px;margin-bottom:18px"><h3>Evaluation task rollouts</h3><span class="count-label">8 tasks</span></div>${m?.granularity==='suite'?'<p class="table-note" style="margin:0 0 18px">Success rates are available by suite; individual task rates are shown as —.</p>':''}${videoNote}<div class="rollout-grid">${tasks.map(t=>mediaSlot(t,p,m)).join('')}</div>${m?`<div class="reading" style="margin-top:30px"><h3>Success rate by task suite</h3><table><thead><tr><th>Suite</th><th>Success rate</th></tr></thead><tbody>${['Spatial','Object','Goal','Long'].map(s=>{const task=tasks.find(t=>t.suiteName===s);const c=m.cells.find(x=>x.suite===task.suite&&x.direction===p.id);return `<tr><td>LIBERO-${s}</td><td>${c?pct(c.rate):'N/A'}</td></tr>`;}).join('')}</tbody></table></div>`:''}</div>`;
}

function modelPage() {
  const m=modelById(params.get('id')||params.get('model'));
  if(!m)return notFound('Model','leaderboard.html');
  let p=params.get('perturbation')==='BASE'?baseRollout:catalogue.perturbations.find(x=>x.id===params.get('perturbation'));
  if(!p)p=directionsFor(selectedMode(),selectedCategory())[0];
  const mode=p.mode==='base'?'static':p.mode;
  document.title=`${m.name} · LIBERO-Pro`;
  const agentic=isAgentic(m);
  const leaderboardLink=agentic?'leaderboard.html?track=agentic#rankings':'leaderboard.html';
  const modelMeta=agentic
    ? `<div class="detail-meta">${tag(m)}<a class="text-link" href="${esc(m.project)}" target="_blank" rel="noopener">Official project</a><span class="count-label">Developer-submitted results</span></div><p class="model-team"><span class="team-label">Team</span><span>${teamName(m)}</span></p><p class="model-description">${esc(modelDescription(m))}</p>`
    : `<div class="detail-meta">${tag(m)}<a class="text-link" href="${esc(assets[m.id].project)}" target="_blank" rel="noopener">Official project</a><span class="count-label">Results: ${m.updated}</span></div><p class="model-team"><span class="team-label">Team</span><a href="${esc(modelProfiles[m.id].teamSource)}" target="_blank" rel="noopener">${teamName(m)}</a></p>${modelProfiles[m.id]?.description?`<p class="model-description">${esc(modelProfiles[m.id].description)}</p>`:''}`;
  return `<main id="content"><header class="page-head detail-head">${breadcrumb([['Leaderboard',leaderboardLink],[m.name]])}<div class="model-title">${agentic?'':logo(m,true)}<h1>${esc(m.name)}</h1></div>${modelMeta}<dl class="score-summary"><div><dt>Static success rate</dt><dd style="color:var(--static)">${pct(summaryScore(m,'static').average)}</dd></div><div><dt>Dynamic success rate</dt><dd style="color:var(--dynamic)">${pct(summaryScore(m,'dynamic').average)}</dd></div><div><dt>Nominal baseline</dt><dd>${pct(baseScore(m))}</dd></div></dl></header>
    <section class="model-breakdown" aria-label="${p.id==='BASE'?'Base success rates by suite':'Category success rates'}">${sectionHead(p.id==='BASE'?'Base success by suite':`${modeLabel(mode)} success by domain`)}${p.id==='BASE'?`<div class="category-scores base-scores">${baseSuites.map(s=>{const v=m.scores.baseSuites[s.id];return `<div class="category-score" data-suite="${s.id}" style="--domain:var(--${s.color})"><span class="name domain-name">${s.name}</span><strong>${pct(v)}</strong><span class="mini-track" aria-hidden="true"><i style="width:${(v??0)*100}%"></i></span></div>`;}).join('')}</div>`:`<div class="category-scores">${catalogue.categories.map(c=>{const v=summaryScore(m,mode).categories[c.id];return `<a class="category-score ${p.category===c.id?'selected':''}" ${domainStyle(c)} href="${modelUrl(m,{mode,category:c.id,perturbation:c[mode][0]},'rollouts')}"><span class="name domain-name">${c.name}</span><strong>${pct(v)}</strong><span class="mini-track" aria-hidden="true"><i style="width:${(v??0)*100}%"></i></span></a>`;}).join('')}</div>`}</section>
    <div class="detail-layout">${catalogueNav(p,m)}${rolloutPanel(p,m)}</div></main>`;
}

function perturbationPage() {
  const p=catalogue.perturbations.find(x=>x.id===params.get('id'));
  if(!p)return notFound('Perturbation','docs.html#taxonomy');
  const m=modelById(params.get('model'));
  document.title=`${p.id} ${p.name} · LIBERO-Pro`;
  return `<main id="content">${head('Perturbation details','',breadcrumb([['Document','docs.html#taxonomy'],[p.id+' '+p.name]]))}${modelSelect(m,p)}<div class="detail-layout">${catalogueNav(p,m)}${rolloutPanel(p,m)}</div></main>`;
}

function taskPage() {
  const t=tasks.find(t=>t.id===params.get('id'));
  if(!t)return notFound('Task','docs.html#task-designs');
  const mode=selectedMode(),m=modelById(params.get('model'));
  const category=selectedCategory();
  const dirs=directionsFor(mode,category);
  return `<main id="content">${head('Task details',esc(t.instruction),breadcrumb([['Document','docs.html#task-designs'],[`LIBERO-${t.suiteName} · task ${t.taskId}`]]))}<p style="margin-bottom:24px"><a class="text-link" href="${url('docs',{task:t.id})}">Read task design & success conditions</a></p>${modelSelect(m)}<div class="controls">${tabs(mode,mode=>url('task',{id:t.id,mode,category,...(m?{model:m.id}:{})}))}<span class="count-label">${dirs.length} perturbations</span></div><nav class="domain-filter" aria-label="Perturbation domain">${[{id:'all',name:'All domains'},...catalogue.categories].map(c=>`<a class="${c.id===category?'active':''}" href="${url('task',{id:t.id,mode,category:c.id,...(m?{model:m.id}:{})})}">${c.name}</a>`).join('')}</nav><div class="task-detail-grid">${dirs.map(p=>`<div><h3 style="font-size:15px;margin-bottom:12px"><a href="${directionUrl(p,m)}">${p.id} · ${esc(p.name)}</a></h3>${mediaSlot(t,p,m)}</div>`).join('')}</div><p class="table-note">Missing task rates are shown as —. Suite averages are never substituted for an individual task.</p></main>`;
}

function findingsPage() {
  return layout(`${head('Findings','Robustness analysis across static shifts and runtime interventions.')}
    <section class="section" id="static-dynamic">${sectionHead('Static & dynamic robustness')}<div class="empty-section">Analysis coming soon.</div></section>
    <section class="section" id="domain-analysis">${sectionHead('Domain analysis')}<div class="empty-section">Analysis coming soon.</div></section>
    <section class="section" id="failure-analysis">${sectionHead('Failure analysis')}<div class="empty-section">Examples coming soon.</div></section>`,[['static-dynamic','Static & dynamic'],['domain-analysis','Domain analysis'],['failure-analysis','Failure analysis']]);
}

const documentSuites=['Spatial','Object','Goal','Long'];
const suiteLabel=suite=>`LIBERO-${suite==='Long'?'10':suite}`;
const number=value=>value.toLocaleString('en-US');
const trainingFocus={Spatial:'Spatial relationship grounding',Object:'Object identity grounding',Goal:'Goal-conditioned manipulation',Long:'Sequential manipulation and multi-object goals'};

function documentTaskList({compact=false,training=false,entries=tasks}={}) {
  const key=training?'training':'task';
  return `<div class="task-list">${entries.map(t=>`<a class="base-task" href="${url('docs',{[key]:t.id})}"><span class="task-index">${esc(t.suiteName)} ${t.taskId}</span><div><h3>${esc(compact?designs.tasks[t.id].title:t.instruction)}</h3>${compact?'':`<p>${esc(training?trainingFocus[t.suiteName]:designs.tasks[t.id].focus)}</p>`}</div></a>`).join('')}</div>`;
}

function documentTaskGroups(entries,training=false) {
  return documentSuites.map(suite=>`<div class="doc-task-suite"><h3>${suiteLabel(suite)}</h3>${documentTaskList({entries:entries.filter(t=>t.suiteName===suite),training})}</div>`).join('');
}

function documentLayout(content, original=false) {
  const taskId=params.get('task'),trainingId=params.get('training'),perturbationId=params.get('perturbation'),trainDataId=params.get('train-data');
  const navLink=(href,label,active=false)=>`<a href="${href}" ${active?'aria-current="page"':''}>${label}</a>`;
  const taskGroup=(label,entries,key,selected,anchor)=>`<div class="doc-nav-group" data-task-split="${key}"><h2>${navLink(`docs.html#${anchor}`,label)}</h2>${documentSuites.map(suite=>`<details ${entries.find(t=>t.id===selected)?.suiteName===suite?'open':''}><summary>${suiteLabel(suite)}</summary>${entries.filter(t=>t.suiteName===suite).map(t=>navLink(url('docs',{[key]:t.id}),`<small>${t.taskId}</small> ${esc(t.instruction)}`,t.id===selected)).join('')}</details>`).join('')}</div>`;
  const perturbationGroup=(label,key,selected,anchor)=>`<div class="doc-nav-group" data-perturbation-section="${key}"><h2>${navLink(`docs.html#${anchor}`,label)}</h2>${catalogue.categories.map(c=>`<details data-domain="${c.id}" ${catalogue.perturbations.find(p=>p.id===selected)?.category===c.id?'open':''}><summary>${c.name}</summary>${['static','dynamic'].map(mode=>`<p class="doc-nav-mode">${modeLabel(mode)}</p>${directionsFor(mode,c.id).map(p=>navLink(url('docs',{[key]:p.id}),`<small>${p.id}</small> ${esc(p.name)}`,p.id===selected)).join('')}`).join('')}</details>`).join('')}</div>`;
  const originalEntry=`<div class="doc-nav-group"><h2>${navLink(original?'docs?version=1':'docs.html#about-libero-pro','About LIBERO-PRO (1.0)',original)}</h2></div>`;
  const groups=original
    ? originalEntry+`<div class="doc-nav-group">${navLink('#original-task-design','Task design')}${navLink('#original-protocol','Evaluation and scores')}${navLink('#benchmark-version','Benchmark version')}</div>`
    : `<div class="doc-nav-group"><h2>${navLink('docs.html','Overview',!taskId&&!trainingId&&!perturbationId&&!trainDataId)}</h2></div>${taskGroup('Evaluation tasks',tasks,'task',taskId,'task-designs')}${taskGroup('Training tasks',trainingData.tasks,'training',trainingId,'training-tasks')}${perturbationGroup('Perturbation design','perturbation',perturbationId,'taxonomy')}${perturbationGroup('Training datas','train-data',trainDataId,'train-datas')}${originalEntry}`;
  const directory=`<nav aria-label="Document directory">${groups}</nav>`;
  return `<div class="docs-layout"><aside class="docs-sidebar"><details class="doc-directory" open><summary class="doc-directory-toggle">Document directory</summary>${directory}</details></aside><main id="content" class="doc-content">${content}</main></div>`;
}

function designFacts(rows) {
  return `<dl class="design-facts">${rows.map(([label,text])=>`<div><dt>${esc(label)}</dt><dd>${text}</dd></div>`).join('')}</dl>`;
}

// Editorial emphasis stays in the document view; source instructions and data
// remain plain text. Escape every segment before inserting semantic markup.
function documentEmphasis(text, phrase) {
  const index=phrase?text.indexOf(phrase):-1;
  if(index<0)return esc(text);
  return `${esc(text.slice(0,index))}<strong>${esc(phrase)}</strong>${esc(text.slice(index+phrase.length))}`;
}

const documentKeyPhrases={
  'libero_spatial-0':'between the plate and the ramekin',
  'libero_spatial-8':'next to the plate',
  'libero_object-1':'cream cheese',
  'libero_object-8':'chocolate pudding',
  'libero_goal-3':'Open the top drawer',
  'libero_goal-6':'onto the black bowl',
  'libero_10-5':'back compartment',
  'libero_10-8':'stove to be switched on',
  S01:'horizontal plane', S02:'placement destination and approach',
  S03:'receiver or support elevation', S04:'Swap the planar positions',
  S05:'constrains approach or transport', S06:'same-class or unseen asset',
  S07:'opening, rim, or receiving region', S08:'uniform or anisotropic target scaling',
  S09:'relative insertion configuration', S10:'irrelevant objects',
  S11:'same class or similar color or shape', S12:'retain a foreground occluder',
  S13:'color, texture, reflectance, or visual surface state', S14:'object-background contrast',
  S15:'fixed camera position/orientation offsets', S16:'field of view, resolution, cropping, or lens distortion',
  S17:'initial joints', S18:'base, tool center point, joint zero, or grasp center',
  S19:'configured observation channels', S20:'fixed delay',
  S21:'semantic paraphrase', S22:'visual texture',
  D01:'updated localization and approach', D02:'without changing the task goal',
  D03:'occupying or blocking object', D04:'then remove it',
  D05:'alternative collision-free path', D06:'exclude the target and receiver',
  D07:'shake, drift, or a persistent offset', D08:'camera observation stream',
  D09:'RGB illumination, shadow, or exposure', D10:'Drop, repeat, or freeze',
  D11:'Offset timestamps or freeze a modality', D12:'Temporarily delay',
  D13:'different delays or timing variations', D14:'repeats the previous action',
  D15:'temporarily executing outdated actions', D16:'respecting joint/workspace limits',
  D17:'possibility of retrying', D18:'do not simulate falling forces',
  D19:'without self-collision', D20:'preserving goal, objects, and required action order',
};

function documentPagination(items,currentId,key) {
  const index=items.findIndex(item=>item.id===currentId);
  const link=(item,label)=>item?`<a href="${url('docs',{[key]:item.id})}"><small>${label}</small><span>${esc(item.title||item.name)}</span></a>`:'<span></span>';
  return `<nav class="doc-pagination" aria-label="Adjacent documents">${link(items[index-1],'Previous')}${link(items[index+1],'Next')}</nav>`;
}

function taskPerturbationChips(t,{training=false}={}) {
  const excluded=training?catalogue.perturbations.filter(p=>!t.variations.includes(p.id)).map(p=>p.id):designs.tasks[t.id].excluded;
  const unavailable=training?'not included in the training release':'not supported for this task';
  return ['static','dynamic'].map(mode=>{
    const entries=directionsFor(mode);
    const supported=entries.filter(p=>!excluded.includes(p.id)).length;
    const chip=p=>excluded.includes(p.id)
      ?`<span class="doc-perturbation-chip is-unavailable" aria-disabled="true" title="${p.id}: ${unavailable}">${p.id}<span class="sr-only"> — ${unavailable}</span></span>`
      :`<a class="doc-perturbation-chip" href="${url('docs',{perturbation:p.id})}" aria-label="${esc(p.id+': '+p.name)}" title="${esc(p.name)}">${p.id}</a>`;
    return `<div class="doc-perturbation-group"><div class="doc-perturbation-heading"><h3 id="task-${mode}-heading">${modeLabel(mode)}</h3><span class="count-label">${supported} / ${entries.length} ${training?'in training release':'supported'}</span></div><ul class="doc-perturbation-chips" aria-labelledby="task-${mode}-heading">${entries.map(p=>`<li>${chip(p)}</li>`).join('')}</ul></div>`;
  }).join('');
}

function taskDocument(t,{training=false}={}) {
  const design=training?{focus:trainingFocus[t.suiteName],predicates:t.predicates}:designs.tasks[t.id];
  const title=training?'Training tasks':'Evaluation tasks',key=training?'training':'task';
  const facts=[['Instruction',esc(t.instruction)],...(!training?[['Description',documentEmphasis(design.description,documentKeyPhrases[t.id])]]:[]),['Task suite',`${suiteLabel(t.suiteName)} · task ${t.taskId} (zero-based)`],['Design focus',esc(design.focus)]];
  if(training)facts.push(['Training coverage',`<strong>${number(t.variations.length*trainingData.summary.demonstrationsPerInstance)} stored demonstrations</strong> across ${t.variations.length} task–variation instances, including the unperturbed base task.`]);
  const demonstration=training?trainingMedia.base[t.id]:{src:`assets/rollouts/base/${t.id}.mp4`,poster:`assets/rollouts/base/${t.id}.webp`};
  document.title=`${t.instruction} · Document · LIBERO-Pro`;
  return documentLayout(`${head(esc(t.instruction),'',breadcrumb([['Document','docs.html'],[title,`docs.html#${training?'training-tasks':'task-designs'}`],[`${suiteLabel(t.suiteName)} · ${t.taskId}`]]))}
    <figure class="task-demo" id="examples"><video data-task-demo src="${esc(demonstration.src)}" poster="${esc(demonstration.poster)}" width="640" height="640" controls muted loop playsinline preload="metadata" aria-label="Successful X-VLA demonstration of an unperturbed LIBERO task: ${esc(t.instruction)}"></video></figure>
    <section class="section" id="design">${sectionHead('Task design')}${designFacts(facts)}</section>
    <section class="section reading" id="success">${sectionHead('Success conditions')}<pre class="goal-predicates" tabindex="0" aria-label="BASE goal predicates"><code>${design.predicates.map(esc).join('\n')}</code></pre></section>
    <section class="section" id="perturbations">${sectionHead('Perturbation design')}${taskPerturbationChips(t,{training})}</section>
    ${documentPagination((training?trainingData.tasks:tasks).map(task=>({id:task.id,title:task.instruction})),t.id,key)}`);
}

let releaseDocumentDemo=()=>{};
let releaseTrainingGallery=()=>{};
function bindDocumentMedia() {
  bindDocumentDemo();releaseTrainingGallery();
  releaseTrainingGallery=bindTrainingGallery()||(()=>{});
}
function bindDocumentDemo() {
  releaseDocumentDemo();
  releaseDocumentDemo=()=>{};
  const video=document.querySelector('[data-task-demo], [data-perturbation-demo]');
  if(!video)return;
  const preference=matchMedia('(prefers-reduced-motion: reduce)');
  let visible=false,userPaused=false;
  const sync=()=>{
    if(visible&&!document.hidden&&!preference.matches&&!userPaused){
      video.muted=true;
      video.play()?.catch(()=>{});
    }else video.pause();
  };
  const onPause=()=>{if(visible&&!document.hidden&&!preference.matches)userPaused=true;};
  const onPlay=()=>{userPaused=false;};
  const observer=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;sync();},{threshold:.15});
  observer.observe(video);
  video.addEventListener('pause',onPause);
  video.addEventListener('play',onPlay);
  document.addEventListener('visibilitychange',sync);
  preference.addEventListener('change',sync);
  releaseDocumentDemo=()=>{
    observer.disconnect();
    video.removeEventListener('pause',onPause);
    video.removeEventListener('play',onPlay);
    document.removeEventListener('visibilitychange',sync);
    preference.removeEventListener('change',sync);
    video.pause();
  };
}

function perturbationTaskChips(p) {
  return `<div class="doc-task-support">${['Spatial','Object','Goal','Long'].map(suite=>`<div><h3 id="coverage-${suite}">${suite}</h3><ul class="doc-perturbation-chips" aria-labelledby="coverage-${suite}">${tasks.filter(t=>t.suiteName===suite).map(t=>{
    const supported=!designs.tasks[t.id].excluded.includes(p.id);
    const status=supported?'Supported':'Not supported';
    return `<li><span class="doc-perturbation-chip doc-task-chip${supported?'':' is-unavailable'}" title="${suite} ${t.taskId}: ${status}">${t.taskId}<span class="sr-only"> — ${suite}, ${status.toLowerCase()}</span></span></li>`;
  }).join('')}</ul></div>`).join('')}</div>`;
}

function perturbationDocument(p) {
  document.title=`${p.id} ${p.name} · Document · LIBERO-Pro`;
  const exclusions=tasks.filter(t=>designs.tasks[t.id].excluded.includes(p.id));
  const clip=perturbationClip(p.id);
  return documentLayout(`${head(esc(p.name),'',breadcrumb([['Document','docs.html'],[p.id]]))}
    <figure class="task-demo" id="examples"><video data-perturbation-demo src="${esc(clip.src)}" poster="${esc(clip.poster)}" width="640" height="640" controls muted loop playsinline preload="metadata" aria-label="${esc(p.id+': '+p.name)} perturbation demonstration"></video></figure>
    <figure class="mechanism-image"><img src="${p.image}" width="1760" height="510" loading="lazy" alt="${esc(p.name)} mechanism illustration"><figcaption>${p.id} · Illustration from the paper. Model-specific rollouts are shown separately.</figcaption></figure>
    <section class="section" id="design">${sectionHead('Perturbation design')}${designFacts([['Public ID',`<code>${p.id}</code>`],['Category',categoryFor(p.category).name],['Intervention',documentEmphasis(p.description,documentKeyPhrases[p.id])],[p.mode==='static'?'Validity constraint':'Trigger & lifetime',documentEmphasis(p.constraint,documentKeyPhrases[p.id])],['Task goal','Preserve the <strong>original goal and success predicate</strong>.'],['Scope','Single <strong>non-physical perturbation</strong>; mass, friction, inertia, stiffness and damping are not varied.']])}</section>
    <section class="section reading" id="mechanism">${sectionHead(p.mode==='static'?'Initialization and validity':'Runtime behavior')}<p>${p.mode==='static'?'Apply the configured change <strong>at reset</strong>. Modified scene geometry or fault settings <strong>persist for the episode</strong>; changing the initial state does not prevent the robot and objects from moving normally.':'Trigger the intervention at the <strong>task phase</strong> defined by the case. Its <strong>onset, duration and release</strong> follow the case configuration. Restoring a sensor or control channel <strong>does not roll back</strong> the complete scene.'}</p><p>Changes must leave a <strong>reachable, collision-free configuration</strong> and a feasible route to task completion. The magnitude, direction, affected objects and event settings are <strong>selected per task</strong>.</p>${exclusions.length?`<p><strong>Not applicable:</strong> ${exclusions.map(t=>`LIBERO-${t.suiteName} task <code>${t.taskId}</code>`).join(', ')}. These combinations are <strong>not treated as failures</strong>.</p>`:''}</section>
    <section class="section" id="evaluation-tasks">${sectionHead('Evaluation tasks')}${perturbationTaskChips(p)}</section>
    ${documentPagination(catalogue.perturbations,p.id,'perturbation')}`);
}

function trainingDataDocument(p) {
  const instances=trainingData.tasks.filter(t=>t.variations.includes(p.id)).length;
  document.title=`${p.id} ${p.name} · Training datas · LIBERO-Pro`;
  return documentLayout(`${head(esc(p.name),'',breadcrumb([['Document','docs.html'],['Training datas','docs.html#train-datas'],[categoryFor(p.category).name],[p.id]]))}
    <section class="section reading" id="training-data">${sectionHead('Training demonstrations')}<p>For <code>${p.id}</code>, the release provides <strong>${number(instances*trainingData.summary.demonstrationsPerInstance)} stored demonstrations</strong> across <strong>${instances} task–variation instances</strong> from the four LIBERO suites. A <strong>privileged-state oracle</strong> collects trajectories under this ${p.mode==='static'?'static shift':'runtime intervention'}, with <strong>30 stored demonstrations per instance</strong>. <a class="text-link" href="${trainingData.source.dataset}/blob/${trainingData.source.revision}/docs/data_format.md" target="_blank" rel="noopener">Training data details</a></p>${trainingGallery(p.id,trainingMedia.perturbations[p.id],{escape:esc,instruction:id=>trainingData.tasks.find(t=>t.id===id).instruction})}</section>
    ${documentPagination(catalogue.perturbations,p.id,'train-data')}`);
}

function documentPaperHeader() {
  const institutions=people.affiliations;
  const authors=people.authors.map(author=>{
    const markers=[...(author.affiliations||[]).map(id=>institutions.findIndex(institution=>institution.id===id)+1).filter(Boolean),...(author.equalContribution?['*']:[]),...(author.corresponding?['†']:[])];
    return `<span class="author-name">${esc(author.name)}${markers.length?`<sup>${markers.join(',')}</sup>`:''}</span>`;
  });
  const authorRows=[authors.slice(0,4),authors.slice(4,8),authors.slice(8)].filter(row=>row.length);
  const affiliations=institutions.map((institution,index)=>`<span><sup>${index+1}</sup> ${esc(institution.name)}</span>`);
  return `<header class="doc-paper-header">
    <h1>LIBERO-Pro2.0: A Benchmark for Evaluating the Robustness of Embodied Foundation Models</h1>
    <div class="doc-paper-authors" aria-label="Authors">${authorRows.map(row=>`<p>${row.join(', ')}</p>`).join('')}</div>
    <div class="doc-paper-affiliations" aria-label="Affiliations"><p>${affiliations.slice(0,2).join(' ')}</p><p>${affiliations.slice(2).join(' ')}</p></div>
    <p class="doc-paper-notes"><span><sup>*</sup> Equal contribution.</span><span><sup>†</sup> Corresponding author.</span></p>
    <div class="doc-paper-logos">${institutions.map(institution=>`<img src="${esc(institution.logo)}" width="${institution.width}" height="${institution.height}" alt="${esc(institution.name)}" decoding="async">`).join('')}</div>
  </header>`;
}

function docsPage() {
  if(params.has('train-data')){
    const perturbation=catalogue.perturbations.find(p=>p.id===params.get('train-data'));
    return perturbation?trainingDataDocument(perturbation):notFound('Training data document','docs.html#train-datas');
  }
  if(params.has('training')){
    const task=trainingData.tasks.find(t=>t.id===params.get('training'));
    return task?taskDocument(task,{training:true}):notFound('Training task document','docs.html#training-tasks');
  }
  if(params.has('task')){
    const task=tasks.find(t=>t.id===params.get('task'));
    return task?taskDocument(task):notFound('Task document','docs.html#task-designs');
  }
  if(params.has('perturbation')){
    const perturbation=catalogue.perturbations.find(p=>p.id===params.get('perturbation'));
    return perturbation?perturbationDocument(perturbation):notFound('Perturbation document','docs.html');
  }
  return documentLayout(`${documentPaperHeader()}
    <div class="paper-overview doc-overview" id="document-overview">${paperOverviewFigure()}</div>
    <section class="section" id="task-designs">${sectionHead('Evaluation task designs')}<p><strong>Eight base tasks</strong> are selected from four LIBERO suites. Each document gives the original instruction, task setup, success condition and supported perturbations. Task IDs are <strong>zero-based</strong>.</p>${documentTaskGroups(tasks)}</section>
    <section class="section" id="training-tasks">${sectionHead('Training task designs')}<p><strong>32 base tasks</strong>, eight per LIBERO suite, are separate from the eight held-out evaluation tasks. The training release contains <strong>${number(trainingData.summary.demonstrations)} stored demonstrations</strong> across <strong>${number(trainingData.summary.instances)} task–variation instances</strong>, including unperturbed base tasks. Task IDs are <strong>zero-based</strong>.</p><p>The source audit reports <strong>${number(trainingData.summary.uniqueSourceTrajectories)} unique source trajectories</strong>; stored counts include declared replicated trajectories. <a class="text-link" href="${trainingData.source.dataset}" target="_blank" rel="noopener">Explore the training dataset</a></p>${documentTaskGroups(trainingData.tasks,true)}</section>
    <section class="section reading" id="protocol">${sectionHead('Evaluation protocol')}<p>LIBERO-Pro evaluates robot-policy robustness while preserving the <strong>original task goal and feasibility</strong>. The held-out evaluation split contains <strong>eight tasks</strong>: two each from LIBERO-Spatial, LIBERO-Object, LIBERO-Goal and LIBERO-10.</p><p><strong>Static shifts</strong> are introduced at reset. <strong>Dynamic interventions</strong> are triggered during execution at task-relevant phases. Each case applies <strong>one perturbation</strong>. All evaluations are conducted with depth cameras disabled. RQ experiments and combined perturbation suites are excluded from this website’s leaderboard.</p></section>
    <section class="section reading" id="scoring">${sectionHead('Success-rate calculation')}<p>For results with trial counts, task success rate is <code>successes ÷ episodes</code>. Task counts are <strong>pooled within each suite × perturbation pair</strong>. The displayed average is the <strong>arithmetic mean</strong> of available suite × perturbation rates in the selected setting. Domain scores apply the same calculation to that domain.</p><p><code>Base</code> is the average of available nominal suite rates. <code>Δ = Average − Base</code>, in <strong>percentage points</strong>; a negative value indicates lower success under perturbation. Static and dynamic summary scores reproduce the release paper at its reported precision unless a newer dated reevaluation is shown. Reevaluations exclude trials where a perturbation could not be applied and state their valid-trial coverage. Detailed suite and task rates retain the evaluation records. Overall combines available suite × perturbation rates across both settings; it is an additional website view. The website does not introduce a separate capability score.</p></section>
    <section class="section reading" id="taxonomy">${sectionHead('Paper taxonomy')}<p>Select any ID to read its intervention design, constraints and task coverage. All <strong>six domains</strong> and all <strong>42 perturbations</strong> remain available in the document directory.</p><div class="table-scroll" tabindex="0" role="region" aria-label="Paper taxonomy, horizontally scrollable"><table><thead><tr><th>Domain</th><th>Static</th><th>Dynamic</th></tr></thead><tbody>${catalogue.categories.map(c=>`<tr id="domain-${c.id}"><th scope="row">${c.name}</th>${['static','dynamic'].map(mode=>`<td>${c[mode].map(id=>`<a href="${url('docs',{perturbation:id})}">${id}</a>`).join(', ')}</td>`).join('')}</tr>`).join('')}</tbody></table></div></section>
    ${documentPerturbationIndex('static')}${documentPerturbationIndex('dynamic')}
    ${documentTrainingDataIndex()}
    <section class="section reading" id="sources">${sectionHead('Result coverage')}<p>The leaderboard presents success rates for <strong>${results.models.length} models</strong> across <strong>22 static and 20 dynamic perturbations</strong>. Open a model to inspect results by domain and task suite, with individual task success rates shown where available.</p><p><strong>Task-level results</strong> are available for ${results.models.filter(model=>model.granularity==='task').map(model=>esc(model.name)).join(', ')}. The remaining models have suite-level rates; individual task results are <strong>not inferred</strong> from them. Missing rates are shown as <code>—</code> and inapplicable tasks as <code>N/A</code>.</p><p>Paper figures illustrate <strong>perturbation mechanisms</strong> and are not model rollout evidence. Model images come from official projects or organizations; credits appear on each model page.</p><a class="text-link" href="leaderboard.html">Explore model results</a></section>
    <section class="section reading" id="design-principles">${sectionHead('Design principles')}<p>The six domains classify each perturbation by its <strong>primary intervention target</strong>. Every type shares a semantic definition across suites, while object choices, magnitudes, directions and event settings are <strong>configured per task</strong>.</p><p><strong>Physical parameters are unchanged</strong>. Geometry and injected states must remain <strong>reachable and collision-free</strong>. Grasp loss and robot displacement are recoverable state or control interventions, not force simulations.</p><p><code>S04</code> is not applicable to Spatial tasks 0 and 8 or Long task 8. <code>S05</code> is not applicable to Goal task 3. <code>D06</code> is not applicable to Long task 8. The task documents and rollout galleries label these <strong>five combinations as not applicable</strong>.</p></section>
    ${aboutOriginalLink()}`);
}

function documentPerturbationIndex(mode) {
  return `<section class="section" id="${mode}-perturbations">${sectionHead(mode==='static'?'Static shifts':'Dynamic interventions',`<span class="count-label">${directionsFor(mode).length} perturbations</span>`)}<p>${mode==='static'?'Changes applied <strong>at initialization</strong>, before the first policy action.':'Interventions triggered <strong>during execution</strong> at task-relevant moments.'}</p>${documentPerturbationRows(directionsFor(mode))}</section>`;
}

function documentPerturbationRows(entries,key='perturbation') {
  return `<div class="doc-perturbation-index">${entries.map(p=>`<a href="${url('docs',{[key]:p.id})}"><span class="id">${p.id}</span><span>${esc(p.name)}</span><span class="index-domain">${categoryFor(p.category).name}</span></a>`).join('')}</div>`;
}

function documentTrainingDataIndex() {
  return `<section class="section" id="train-datas">${sectionHead('Training datas')}<p>Our training data uses the same <strong>six domains and 42 perturbations</strong> described in <a href="docs.html#taxonomy">Perturbation design</a>, covering static shifts and runtime interventions. We collected <strong>${number(trainingData.summary.demonstrations)} stored demonstrations</strong> across <strong>${number(trainingData.summary.instances)} task–variation instances</strong>, spanning <strong>${trainingData.summary.tasks} base tasks from four LIBERO suites</strong>. With <strong>${trainingData.summary.demonstrationsPerInstance} stored demonstrations per instance</strong> and <strong>${number(trainingData.summary.uniqueSourceTrajectories)} unique source trajectories</strong>, the collection provides broad task and perturbation coverage for robustness training. Explore the recordings by perturbation in the left-hand directory, or <a class="text-link" href="${trainingData.source.dataset}" target="_blank" rel="noopener">view the training dataset</a>.</p></section>`;
}


function notFound(kind,href) {
  return `<main id="content">${head(`${kind} not found`)}<p>The requested identifier is not part of the published catalogue.</p><div class="actions" style="justify-content:flex-start"><a class="button" href="${href}">Return to catalogue</a></div></main>`;
}

const renderers={index:homePage,leaderboard:leaderboardPage,model:modelPage,perturbation:perturbationPage,task:taskPage,findings:findingsPage,docs:docsPage};

function revealSelected(container, selected, inset=0) {
  if(!container||!selected)return;
  const box=container.getBoundingClientRect(),item=selected.getBoundingClientRect();
  if(item.top<box.top+inset)container.scrollTop+=item.top-box.top-inset;
  else if(item.bottom>box.bottom)container.scrollTop+=item.bottom-box.bottom;
}

function prepareDirectories(initial=false) {
  const mobile=matchMedia('(max-width:760px)').matches;
  const directory=document.querySelector('.doc-directory');
  if(directory&&mobile&&initial)directory.open=false;
  const selected=document.querySelector('.docs-sidebar a[aria-current=page]');
  const group=selected?.closest('.doc-nav-group details');
  if(group)group.open=true;
  if(!mobile)revealSelected(document.querySelector('.docs-sidebar'),selected,20);
  revealSelected(document.querySelector('.catalogue-nav'),document.querySelector('.nav-item.active'),50);
}

function updateSectionIndicator() {
  const sections=[...document.querySelectorAll('main section[id]')];
  if(sections.length&&document.querySelector('.toc')){
    let active=sections[0];for(const section of sections){if(section.getBoundingClientRect().top<=160)active=section;}
    if(window.innerHeight+window.scrollY>=document.documentElement.scrollHeight-5)active=sections.at(-1);
    document.querySelectorAll('.toc a').forEach(a=>{const selected=a.hash==='#'+active.id;a.classList.toggle('active',selected);if(selected)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current');});
  }
}

function scrollToAnchor(hash) {
  if(!hash)return;
  let id;
  try{id=decodeURIComponent(hash.slice(1));}catch{return;}
  const target=document.getElementById(id);
  target?.scrollIntoView({behavior:'instant',block:'start'});
  if(page==='docs'&&id.startsWith('domain-')){
    const group=[...document.querySelectorAll('.docs-sidebar [data-domain]')].find(item=>'domain-'+item.dataset.domain===id);
    if(group){group.open=true;revealSelected(document.querySelector('.docs-sidebar'),group.querySelector('summary'),20);}
  }
  if(id==='content'&&target){target.setAttribute('tabindex','-1');target.focus({preventScroll:true});}
}

function revealPerturbationColumn() {
  const table=document.querySelector('.perturbation-table');
  if(!table)return;
  const scroller=table.closest('.table-scroll'),selected=table.querySelector('thead th[aria-sort]');
  const frozen=table.querySelector('.rank-column').offsetWidth+table.querySelector('.model-column').offsetWidth;
  const left=selected.getBoundingClientRect().left-scroller.getBoundingClientRect().left+scroller.scrollLeft;
  const right=left+selected.offsetWidth;
  if(left<scroller.scrollLeft+frozen)scroller.scrollLeft=Math.max(0,left-frozen);
  else if(right>scroller.scrollLeft+scroller.clientWidth)scroller.scrollLeft=right-scroller.clientWidth;
}

function updateCurrentView(next, {anchor=false, top=false, replace=true}={}) {
  router.cancel();
  const changed=params.toString()!==next.searchParams.toString();
  const perturbationChanged=['perturbationMode','perturbationSort'].some(key=>params.get(key)!==next.searchParams.get(key));
  const comparisonChanged=params.get('compare')!==next.searchParams.get('compare');
  const position={left:window.scrollX,top:window.scrollY};
  const focused=document.activeElement;
  // A filter/task choice is state of this view, not another stop in Back history.
  if(replace)history.replaceState(history.state,'',siteRoute(next)?.url||next);
  const currentTableParams=new URLSearchParams(params);
  const nextTableParams=new URLSearchParams(next.searchParams);
  const trackKey=Object.keys(comparisonTrackSections).find(key=>params.get(key)!==next.searchParams.get(key));
  if(trackKey){
    currentTableParams.delete(trackKey);
    nextTableParams.delete(trackKey);
  }
  if(changed&&page==='leaderboard'&&benchmarkVersion(next)==='2'&&trackKey&&currentTableParams.toString()===nextTableParams.toString()){
    params=new URLSearchParams(next.search);
    const section=document.getElementById(comparisonTrackSections[trackKey]);
    const byPerturbation=trackKey==='perturbationTrack';
    updateView(section,byPerturbation?perturbationComparison():modelComparison());
    // Keep the other table's links current without replacing its controls or results.
    const otherSection=document.getElementById(comparisonTrackSections[byPerturbation?'track':'perturbationTrack']);
    for(const link of otherSection.querySelectorAll('.comparison-tracks a,.tabs a')){
      const target=new URL(link.href);
      if(params.has(trackKey))target.searchParams.set(trackKey,params.get(trackKey));
      else target.searchParams.delete(trackKey);
      link.search=target.search;
    }
    const table=section.querySelector('.comparison-results');
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches)table.animate?.([{opacity:0},{opacity:1}],{duration:250,easing:'ease-out'});
    document.querySelector('#view-status').textContent=`${params.get(trackKey)==='agentic'?'Agentic Methods':'Models'} ${byPerturbation?'perturbation ':''}leaderboard displayed.`;
  }else if(changed&&renderers[page]){
    params=new URLSearchParams(next.search);
    document.title=defaultTitle;
    updateView(app,(renderers[page]||homePage)());
    if(page==='docs')bindDocumentMedia();
    bindRolloutPlayers();
    if(page==='leaderboard'&&perturbationChanged)revealPerturbationColumn();
    prepareDirectories();
    if(focused!==document.body&&!focused.isConnected){
      const heading=document.querySelector('#content h1');
      heading?.setAttribute('tabindex','-1');heading?.focus({preventScroll:true});
    }
    window.scrollTo({...position,behavior:'instant'});
    const status=document.querySelector('#view-status');
    if(page==='leaderboard'&&comparisonChanged){
      status.textContent=`Model comparison updated. ${document.querySelectorAll('[data-chart-model][aria-pressed="true"]').length} models selected.`;
    }else if(page==='leaderboard'){
      const table=document.querySelector(`${next.hash==='#perturbation-rankings'?'#perturbation-rankings':'#rankings'} .table-scroll`);
      status.textContent=`${table.getAttribute('aria-label').split(',')[0]} updated. ${table.querySelectorAll('tbody tr').length} models.`;
    }else status.textContent=document.querySelector('.nav-item.active')?.textContent||document.querySelector('#content h1')?.textContent||'View updated';
  }
  if(page==='docs'&&changed){
    const directory=document.querySelector('.doc-directory');
    if(directory&&matchMedia('(max-width:760px)').matches)directory.open=false;
    document.querySelector('#content')?.scrollIntoView({behavior:'instant',block:'start'});
  }
  if(anchor)scrollToAnchor(next.hash);
  if(top)window.scrollTo({top:0,left:0,behavior:'instant'});
  updateSectionIndicator();
  router.updated();
}

function bindInteractions() {
  const status=document.createElement('div');
  status.id='view-status';status.className='sr-only';status.setAttribute('role','status');status.setAttribute('aria-live','polite');document.body.append(status);
  document.addEventListener('click',event=>{
    const image=event.target.closest?.('img');
    if(!image || page==='report' || page==='leaderboard' || (page==='index'&&image.closest('.institution-logos')))return;
    event.preventDefault();
    event.stopImmediatePropagation();
  },true);
  document.addEventListener('click',event=>{
    const link=event.target.closest('a[href]');
    if(isSiteLink(event,link)){
      const route=siteRoute(new URL(link.getAttribute('href'),link.baseURI));
      const next=route.url;
      event.preventDefault();
      if(link.closest('.benchmark-versions,.comparison-tracks')&&link.hasAttribute('aria-current')){
        router.cancel();
        return;
      }
      const current=siteRoute(location.href);
      if(route.page!==page||routeVersion(route)!==routeVersion(current)||
        (routeVersion(route)==='1'&&next.search!==location.search)){
        router.navigate(next);
        return;
      }
      const changed=next.search!==location.search;
      updateCurrentView(next,{
        anchor:!!next.hash&&!link.closest('.tabs,.catalogue-nav,.domain-filter,.comparison-tracks')&&(!changed||page==='docs'||!!link.closest('.category-scores,.domain-list')),
        top:!!link.closest('.site-nav,.brand')
      });
      return;
    }
    const perturbationSort=event.target.closest('[data-perturbation-sort]');
    if(perturbationSort){
      const next=new URL(location.href),previous=next.searchParams.get('perturbationSort')||'average',ascending=next.searchParams.get('perturbationOrder')==='asc';
      next.searchParams.set('perturbationSort',perturbationSort.dataset.perturbationSort);
      next.searchParams.set('perturbationOrder',previous===perturbationSort.dataset.perturbationSort&&!ascending?'asc':'desc');
      next.hash='perturbation-rankings';updateCurrentView(next);return;
    }
    const sort=event.target.closest('[data-sort]');
    if(sort){
      const next=new URL(location.href),previous=next.searchParams.get('sort')||'average',ascending=next.searchParams.get('order')==='asc';
      next.searchParams.set('sort',sort.dataset.sort);next.searchParams.set('order',previous===sort.dataset.sort&&!ascending?'asc':'desc');next.hash='rankings';
      updateCurrentView(next);return;
    }
    const row=event.target.closest('[data-href]');
    if(row&&!event.target.closest('a,button')&&!window.getSelection().toString()&&event.button===0&&!event.ctrlKey&&!event.metaKey&&!event.shiftKey&&!event.altKey&&siteRoute(row.dataset.href))router.navigate(new URL(row.dataset.href,location.href));
  });
  document.addEventListener('change',event=>{
    const select=event.target.closest('[data-query],#model-select');
    if(!select)return;
    const next=new URL(location.href),key=select.dataset.query||'model';
    if(select.value)next.searchParams.set(key,select.value);else next.searchParams.delete(key);
    if(select.dataset.anchor)next.hash=select.dataset.anchor;
    updateCurrentView(next);
  });
  window.addEventListener('scroll',updateSectionIndicator,{passive:true});
}

const dataCache=new Map();
const dataVersion=new URL(import.meta.url).search;
function loadData(name) {
  if(!dataCache.has(name))dataCache.set(name,fetch(`data/${name}.json${dataVersion}`).then(response=>{
    if(!response.ok)throw new Error(`Unable to load ${name}`);
    return response.json();
  }).catch(error=>{dataCache.delete(name);throw error;}));
  return dataCache.get(name);
}

const pageTemplate=doc=>({title:doc.title,description:doc.querySelector('meta[name="description"]')?.content||'',markup:doc.querySelector('#app').innerHTML});
const templates=new Map([[page,Promise.resolve(pageTemplate(document))]]);
function loadTemplate(route) {
  if(!templates.has(route.page))templates.set(route.page,fetch(new URL(`${route.page}.html`,route.url)).then(async response=>{
    if(!response.ok)throw new Error(`Unable to load ${route.page}`);
    return pageTemplate(new DOMParser().parseFromString(await response.text(),'text/html'));
  }).catch(error=>{templates.delete(route.page);throw error;}));
  return templates.get(route.page);
}

async function preparePage(route) {
  const template=loadTemplate(route);
  if(['report','community'].includes(route.page))return template;
  if(routeVersion(route)==='1'){
    const originalResults=route.page==='leaderboard'?await loadData('libero-pro-results'):null;
    return {...await template,originalResults};
  }
  [catalogue,results,{tasks},assets,designs,people,publication]=await Promise.all(['catalogue','results','tasks','model-assets','task-designs','people','publication'].map(loadData));
  if(route.page==='docs')[trainingData,trainingMedia]=await Promise.all(['training-tasks','training-media'].map(loadData));
  if(route.page==='index')[upcomingModels,news]=await Promise.all(['upcoming-models','news'].map(loadData));
  if(['model','perturbation','task'].includes(route.page))modelRollouts=await loadData('model-rollouts');
  if(['model','task','perturbation','leaderboard'].includes(route.page))agenticResults=await loadData('agentic-results');
  if(route.page==='model')modelProfiles=await loadData('model-profiles');
  if(route.page==='leaderboard')[modelProfiles,leaderboardNews]=await Promise.all(['model-profiles','leaderboard-news'].map(loadData));
  return template;
}

function mountPage(route,template) {
  releasePage();releaseDocumentDemo();releaseTrainingGallery();capabilities?.dispose();
  releaseDocumentDemo=()=>{};
  // Detach first so the rollout manager can release the old players' buffers.
  const oldVideos=[...app.querySelectorAll('video')];
  app.replaceChildren();bindRolloutPlayers();
  for(const video of oldVideos){
    video.pause();video.removeAttribute('src');
    video.querySelectorAll('source').forEach(source=>source.removeAttribute('src'));
    video.load();
  }
  page=route.page;params=new URLSearchParams(route.url.search);
  defaultTitle=template.title;document.title=defaultTitle;
  document.querySelector('meta[name="description"]').content=template.description;
  document.body.dataset.page=page;
  app.className=['report','community'].includes(page)?'':'container';
  const version=routeVersion(route);
  if(page==='leaderboard'&&version==='2'){
    capabilities=createCapabilities([...results.models,...agenticResults.models],assets,modelProfiles,{esc,pct,modelUrl,updateView,displayType,teamName,modelDescription});
  }
  if(version==='1'){
    app.innerHTML=page==='docs'
      ? documentLayout(originalDocument(),true)
      : originalLeaderboard(template.originalResults,layout);
  }else app.innerHTML=renderers[page]?renderers[page]():template.markup;
  updateSiteNavigation(page,version);prepareDirectories(true);
  const releases=[bindHomeMotion(),bindHomePresentation(),bindHomeNews(),bindHomeFilm()];
  releasePage=()=>releases.forEach(release=>release?.());
  if(page==='index')bindTaxonomy(catalogue);
  if(page==='report')bindReportLists(app);
  if(page==='docs')bindDocumentMedia();
  if(page==='leaderboard'&&version==='1')releases.push(bindOriginalResults(app,template.originalResults));
  bindRolloutPlayers();
  if(page==='leaderboard'&&version==='2'){
    capabilities.bind(ids=>{
      const next=new URL(location.href);next.searchParams.set('compare',ids.join(','));
      updateCurrentView(next);
    });
    revealPerturbationColumn();
  }
  updateSectionIndicator();
}

bindInteractions();
const initialPosition=history.state?.liberoNavigation;
router=createSiteRouter({
  prepare:preparePage,
  render:mountPage,
  anchor:scrollToAnchor,
  shouldFade:(from,to)=>isVersionedPage(from?.page)&&isVersionedPage(to.page)&&routeVersion(from)!==routeVersion(to)
});
try {
  // Accept the previous public model deep link while the new profile route settles.
  if(page==='leaderboard'&&routeVersion(siteRoute(location.href))==='2'&&params.get('model')){
    await preparePage(siteRoute(location.href));
    const old=results.models.find(m=>m.name===params.get('model')||m.id===params.get('model'));
    if(old)history.replaceState(history.state,'',modelUrl(old,{mode:params.get('metric')==='dynamic'?'dynamic':'static'}));
  }
  if(await router.navigate(location.href,{replace:true,position:initialPosition})===false)throw new Error('Initial page could not be loaded');
} catch(error) {
  console.error(error);
  app.innerHTML='<main id="content"><div class="error"><h1>Results could not be loaded</h1><p>Please reload the page to try again.</p><a class="text-link" href="leaderboard.html">Return to the leaderboard</a></div></main>';
}
