// Run against the real static app: open /scripts/navigation-test.html on the local server.
const frame = document.querySelector('iframe');
const requestedWidth=Number(new URLSearchParams(location.search).get('width'));
if(requestedWidth>=320&&requestedWidth<=1600){frame.style.width=`${requestedWidth}px`;frame.style.height='812px';}
const report = document.querySelector('#results');
const assert = (condition, message) => { if (!condition) throw new Error(message); };
const waitFor = async (predicate,message='the updated view') => {
  const deadline = Date.now() + 8000;
  while (Date.now() < deadline) {
    if (predicate()) return;
    await new Promise(resolve => setTimeout(resolve, 30));
  }
  throw new Error('Timed out waiting for '+message);
};
const doc = () => frame.contentDocument;
const win = () => frame.contentWindow;
const query = selector => doc().querySelector(selector);
const load = async path => {
  const target = new URL(path, new URL('../', location.href));
  const loaded = new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('Page load timed out')), 10000);
    frame.addEventListener('load', () => { clearTimeout(timeout); resolve(); }, {once:true});
  });
  if(win().location.href === target.href)win().location.reload();
  else frame.src = target;
  await loaded;
  await waitFor(() => query('#content h1') && !query('.loading') && query('#view-status') && !query('#app[aria-busy="true"]'));
};
const click = selector => {
  assert(query(selector), 'Missing control: ' + selector);
  const target=query(selector);
  if(typeof target.click==='function')target.click();
  else target.dispatchEvent(new (win().MouseEvent)('click',{bubbles:true,cancelable:true,button:0}));
};
const select = (selector, value) => {
  query(selector).value = value;
  query(selector).dispatchEvent(new (win().Event)('change', {bubbles:true}));
};
async function change(action, ready) {
  const before = {document:doc(), header:query('.site-header'), history:win().history.length, origin:win().performance.timeOrigin};
  action();
  await waitFor(ready);
  assert(doc() === before.document && win().performance.timeOrigin === before.origin, 'The document reloaded');
  assert(query('.site-header') === before.header, 'The page shell was replaced');
  assert(win().history.length === before.history, 'A selection added a browser history entry');
}

async function navigate(action,ready,{push=true}={}) {
  const before={document:doc(),header:query('.site-header'),origin:win().performance.timeOrigin,history:win().history.length,entry:win().history.state.liberoNavigation.entry};
  action();await waitFor(()=>ready()&&!query('#app[aria-busy="true"]'));
  assert(doc()===before.document&&win().performance.timeOrigin===before.origin,'Cross-page navigation reloaded the document');
  assert(query('.site-header')===before.header,'Cross-page navigation replaced the header');
  // Chromium caps session history at 50 entries, including earlier iframe test loads.
  if(push)assert(win().history.state.liberoNavigation.entry!==before.entry&&win().history.length>=before.history&&win().history.length<=before.history+1,'A section switch did not create a new history entry');
  else assert(win().history.length===before.history,'Back/Forward added a history entry');
}

const tests = [
  ['Benchmark versions fade, carry between pages and use shareable clean URLs', async()=>{
    await load('docs.html');
    assert(win().location.pathname.endsWith('/docs'),'Legacy document URL is still visible');
    assert(query('#about-libero-pro')===query('.doc-content').lastElementChild,'The version selector is not at the end of Overview');
    const versionOne='.benchmark-versions a[href$="?version=1"]';
    const versionTwo='.benchmark-versions a:not([href*="version="])';
    const reduced=win().matchMedia('(prefers-reduced-motion: reduce)').matches;
    const content=query('#app');
    const visit=navigate(()=>click(versionOne),()=>!!query('#original-task-design'));
    if(!reduced)await waitFor(()=>content.getAnimations().some(animation=>Number(animation.effect?.getKeyframes()[1]?.opacity)===0),'outgoing fade');
    await visit;
    if(!reduced)assert(content.getAnimations().some(animation=>Number(animation.effect?.getKeyframes()[0]?.opacity)===0),'Incoming fade is absent');
    assert(win().location.pathname.endsWith('/docs')&&win().location.search==='?version=1','Document version is not shareable');
    assert(query('.benchmark-versions [aria-current="page"]')?.getAttribute('href').endsWith('?version=1'),'The selected 1.0 version is not highlighted');
    const logos=[...doc().querySelectorAll('.doc-paper-logos img')];
    assert(logos.length===5,'The original document must show all five institutions');
    await waitFor(()=>logos.every(logo=>logo.complete&&logo.naturalWidth>0),'original institution logos');
    await navigate(()=>click('.site-nav a[href="leaderboard.html?version=1"]'),()=>!!query('#original-baselines'));
    const assertLeaderboardCentered = () => {
      const viewportWidth = doc().documentElement.clientWidth;
      for (const section of doc().querySelectorAll('#content > section')) {
        const bounds = section.getBoundingClientRect();
        assert(Math.abs((bounds.left + bounds.right) / 2 - viewportWidth / 2) < 1, `Leaderboard section ${section.id} is off-center`);
      }
      for (const table of doc().querySelectorAll('#content .table-scroll')) {
        const bounds = table.getBoundingClientRect();
        if (bounds.width) assert(Math.abs((bounds.left + bounds.right) / 2 - viewportWidth / 2) < 1, 'Leaderboard table is off-center');
      }
      if (!win().matchMedia('(max-width:1100px)').matches) {
        assert(query('.toc').getBoundingClientRect().right < query('#content').getBoundingClientRect().left, 'Leaderboard sidebar overlaps the content');
      }
    };
    assertLeaderboardCentered();
    assert(query('.benchmark-versions [aria-current="page"]')?.getAttribute('href').endsWith('?version=1'),'The 1.0 leaderboard button is not highlighted');
    const affiliations=[...doc().querySelectorAll('#research-impact .impact-logos a')];
    assert(affiliations.length===80&&affiliations.every(link=>/#(bib\.|page=)/.test(link.href)), 'Missing citing papers');
    await waitFor(()=>affiliations.every(link=>link.querySelector('img')?.naturalWidth),'institution logos');
    assert(affiliations.every(link=>link.getClientRects().length),'All affiliations should be visible without expanding');
    assert(affiliations[0].textContent.trim()==='NVIDIA'&&affiliations.at(-1).textContent.trim()==='Luma AI','Incorrect affiliation order');
    assert(query('.impact-logos img[src*="uw.webp"]').naturalWidth>=200,'Missing high-resolution University of Washington logo');
    const comparison=query('#original-baselines');
    const rows=()=>[...comparison.querySelectorAll('tbody tr')];
    const checkBoard=async count=>{
      assert(rows().length===count,'Incorrect model count for the selected protocol');
      assert(rows().slice(0,3).every((row,i)=>row.querySelector('.rank-trophy')?.alt===String(i+1)), 'Protocol ranks must restart at one');
      assert(rows().every(row=>row.querySelector('.model-link[href]')&&row.querySelector('.original-source[href]')), 'Missing model or score link');
      await waitFor(()=>rows().every(row=>row.querySelector('.model-link img')?.naturalWidth),'model logos');
    };
    await checkBoard(22);
    click('[data-original-sort="Average"]');
    assert(parseFloat(rows()[0].querySelector('.average').textContent)<parseFloat(rows().at(-1).querySelector('.average').textContent),'Average order did not reverse');
    select('#original-baselines [name=origin]','Official');
    assert(rows().length===3&&rows().every(row=>row.querySelector('.original-source').textContent==='Official'),'Source filter failed');
    select('#original-baselines [name=origin]','');
    click('[data-protocol="P4"]');
    await checkBoard(69);
    for (let i=0;i<2;i++) {
      click('[data-original-sort="Object"]');
      assert(rows().at(-1).querySelector('.rank-column').textContent==='—','Unreported results were ranked');
    }
    assert(!query('[data-original-sort="Environment"]'),'P4 includes environment');
    select('#original-baselines [name=type]','WAM');
    assert(rows().length>0&&rows().every(row=>row.querySelector('.type-tag').textContent==='WAM'),'Model type filter failed');
    select('#original-baselines [name=type]','');
    click('[data-protocol="P5"]');
    assert(query('[data-original-sort="Environment"]')&&rows().length===22,'P5 did not recover');
    click('[data-protocol="all"]');
    assert(rows().length===138&&comparison.querySelectorAll('tbody li').length===392,'Incomplete evaluation list');
    select('#original-baselines [name=coverage]','ST6');
    assert(rows().length>0&&rows().every(row=>row.cells[1].textContent==='ST6'),'Protocol filter failed');
    click('[data-protocol="P5"]');
    const details=[...doc().querySelectorAll('#additional-results > details')];
    assert(details.length===5&&details.every(section=>!section.open),'Detailed results should be collapsed on entry');
    assert(details.every(section=>section.children.length===1),'Collapsed detail tables were rendered eagerly');
    click('#mark-sources > summary');
    await waitFor(()=>query('#mark-sources li a[href]'),'logo credits');
    click('#author-results > summary');
    assert(query('#author-results').open,'Detailed author scores could not be opened');
    await waitFor(()=>!!query('#author-results .table-note'),'Author scores did not render on demand');
    assert(query('#author-results .table-note').textContent.includes('392 results'),'Missing reported scores');
    const authorProtocols=[...query('#author-results').querySelectorAll('details[data-original-protocol]')];
    assert(authorProtocols.length===8&&authorProtocols.every(section=>!section.open),'Author results should be split into closed protocol groups');
    click('#third-party-baselines > summary');
    await waitFor(()=>!!query('#third-party-baselines .table-note'),'Third-party scores did not render on demand');
    assert(query('#third-party-baselines .table-note').textContent.includes('90 comparison results'),'Missing third-party scores');
    assert(query('#third-party-baselines').querySelectorAll('details[data-original-protocol]').length===8,'Third-party protocol groups are missing');
    click('#result-breakdowns > summary');
    await waitFor(()=>doc().querySelectorAll('#result-breakdowns details[data-original-matrix]').length===56,'Result breakdown indexes did not render');
    assert([...query('#result-breakdowns').querySelectorAll('details[data-original-matrix]')].every(section=>section.children.length===1),'Matrix details rendered eagerly');
    click('#result-breakdowns details[data-original-matrix] > summary');
    await waitFor(()=>query('#result-breakdowns .table-scroll'),'The selected result breakdown did not render');
    click('#original-suite-scores > summary');
    await waitFor(()=>query('#original-suite-scores .table-scroll')?.scrollWidth>query('#original-suite-scores .table-scroll')?.clientWidth,'Official suite scores did not render on demand');
    assert(doc().querySelector('#original-suite-scores').open,'Official suite scores could not be expanded');
    await click('#original-suite-scores > summary');
    assert(doc().documentElement.scrollWidth<=win().innerWidth,'The original leaderboard overflows the viewport');
    await navigate(()=>click(versionTwo),()=>!!query('#capabilities'));
    assertLeaderboardCentered();
    assert(query('.benchmark-versions [aria-current="page"]')?.getAttribute('href')==='leaderboard','The 2.0 leaderboard button is not highlighted');
    assert(query('.leaderboard-table .logo')?.closest('a[href]'),'Leaderboard model image links were not restored');
    assert(win().location.pathname.endsWith('/leaderboard')&&!win().location.search,'Leaderboard did not return to 2.0');
    await navigate(()=>win().history.back(),()=>!!query('#original-baselines'),{push:false});
    await load(win().location.href);
    assert(query('#original-baselines'),'Reload lost the leaderboard version');
    await navigate(()=>click('.site-nav a[href="docs.html?version=1"]'),()=>!!query('#original-task-design'));
    await navigate(()=>click(versionTwo),()=>!!query('#about-libero-pro'));
    await navigate(()=>click('.site-nav a[href="leaderboard.html"]'),()=>!!query('#capabilities'));
    const rapidSwitch=navigate(()=>{
      for(let index=0;index<12;index++)click(index%2===0?versionTwo:versionOne);
      click(versionOne);
    },()=>!!query('#original-baselines')&&win().location.search==='?version=1');
    await rapidSwitch;
    await waitFor(()=>!query('#app[aria-busy="true"]'),'rapid version switches to settle');
    assert([...doc().querySelectorAll('#additional-results > details')].every(section=>section.children.length===1),'Rapid switching rendered hidden detail tables');
    await navigate(()=>click('.brand'),()=>!!query('#home-title'));
    assert(!query('#paper-overview img')?.closest('a'),'Benchmark Overview image should not be clickable');
    assert(query('.institution-logos img')?.closest('a'),'Home institution logos should remain linked');
    assert(win().location.pathname===new URL('../',location.href).pathname,'Home still shows a file name');
  }],
  ['Home hero moves behind a fixed title, pauses off-screen and preserves the overview film', async()=>{
    await load('index.html');
    const hero=query('.home-showcase');
    assert(query('#home-title')?.textContent==='LIBERO-Pro2.0','Home title changed');
    assert(!query('.showcase-slide')&&!query('[aria-roledescription="carousel"]'),'The old Home carousel remains');
    const counts=[...doc().querySelectorAll('.hero-statistics dd')].map(node=>node.textContent);
    assert(counts.join('|')==='42|1,646|39,390','Hero scale differs from the approved Home introduction');
    assert(query('.hero-statistics').getBoundingClientRect().top>query('.hero-subtitle').getBoundingClientRect().bottom,'Statistics appear above the title or subtitle');
    const videos=[...doc().querySelectorAll('[data-hero-clip]')];
    await waitFor(()=>videos.some(video=>video.currentTime>0&&!video.paused),'visible hero playback');
    const limit=win().innerWidth<=760?6:12;
    assert(videos.filter(video=>!video.paused).length<=limit,'Hero exceeded its simultaneous playback limit');
    const track=query('.hero-wall-track'),titleTop=query('#home-title').getBoundingClientRect().top;
    const transform=win().getComputedStyle(track).transform;
    await new Promise(resolve=>setTimeout(resolve,200));
    assert(win().getComputedStyle(track).transform!==transform,'The task background is stationary');
    assert(query('#home-title').getBoundingClientRect().top===titleTop,'The main title moves with the background');
    const film=query('[data-home-video]');
    assert(film.paused&&!film.autoplay&&!film.loop,'The overview film must wait for a visitor click');
    query('#news').scrollIntoView({behavior:'instant',block:'center'});
    await waitFor(()=>hero.dataset.moving==='false'&&videos.every(video=>video.paused),'off-screen hero pause');
    assert(film.paused,'Scrolling to News auto-played the overview film');
    win().scrollTo({top:0,behavior:'instant'});
    await waitFor(()=>hero.dataset.moving==='true'&&videos.some(video=>!video.paused),'hero resume');
    assert(doc().documentElement.scrollWidth<=win().innerWidth,'Hero overflows the viewport');
  }],
  ['Frosted navigation adapts to both themes and the mobile menu', async()=>{
    const saved=localStorage.getItem('libero-theme');
    const originalWidth=frame.style.width;
    const headerStyle=()=>win().getComputedStyle(query('.site-header'));
    const assertFrostedHeader=()=>{
      if (!win().CSS.supports('backdrop-filter','blur(1px)')) return;
      const style=headerStyle();
      assert(style.backdropFilter.includes('blur(')&&style.backgroundColor.startsWith('rgba('),'Header lost its translucent backdrop');
    };
    try {
      await load('report.html');
      assertFrostedHeader();
      const initialBackground=headerStyle().backgroundColor;
      const expected=doc().documentElement.dataset.theme==='dark'?'light':'dark';
      click('[data-theme-toggle]');
      await waitFor(()=>doc().documentElement.dataset.theme===expected,'theme change');
      assertFrostedHeader();
      assert(headerStyle().backgroundColor!==initialBackground,'Header background did not follow the theme');
      win().scrollTo({top:400,behavior:'instant'});
      await waitFor(()=>win().scrollY>0&&Math.abs(query('.site-header').getBoundingClientRect().top-parseFloat(headerStyle().top))<1,'sticky header on scroll');
      frame.style.width='375px';
      await waitFor(()=>win().getComputedStyle(query('.menu-button')).display!=='none','mobile header');
      assertFrostedHeader();
      click('.menu-button');
      assert(win().getComputedStyle(query('.site-nav')).display==='flex','Mobile menu did not open');
      click('.menu-button');
      assert(win().getComputedStyle(query('.site-nav')).display==='none','Mobile menu did not close');
      assert(doc().documentElement.scrollWidth<=win().innerWidth,'Mobile header overflows the viewport');
    } finally {
      frame.style.width=originalWidth;
      if(saved===null)localStorage.removeItem('libero-theme');else localStorage.setItem('libero-theme',saved);
    }
  }],
  ['Theme switching preserves filters, scroll, chart nodes and navigation history', async()=>{
    const saved=localStorage.getItem('libero-theme');
    try {
      await load('leaderboard.html?compare=cosmos-policy,xvla&mode=dynamic');
      const before={document:doc(),chart:query('.capability-chart'),svg:query('.capability-svg'),url:win().location.href,history:win().history.length,origin:win().performance.timeOrigin};
      const expected=doc().documentElement.dataset.theme==='dark'?'light':'dark';
      win().scrollTo(0,400);const scroll=win().scrollY;
      click('[data-theme-toggle]');
      await waitFor(()=>doc().documentElement.dataset.theme===expected,'theme change');
      assert(doc()===before.document&&win().performance.timeOrigin===before.origin,'Theme switching reloaded the document');
      assert(query('.capability-chart')===before.chart&&query('.capability-svg')===before.svg,'Theme switching recreated the chart');
      assert(win().location.href===before.url&&win().history.length===before.history,'Theme switching changed the URL or history');
      assert(win().scrollY===scroll,'Theme switching changed the scroll position');
      assert(query('[data-theme-toggle]').getAttribute('aria-label')===`Switch to ${expected==='dark'?'light':'dark'} theme`,'Theme button has the wrong accessible label');
      assert(localStorage.getItem('libero-theme')===expected,'Theme preference was not saved');
      for(let i=0;i<10;i++)click('[data-theme-toggle]');
      await new Promise(resolve=>setTimeout(resolve,500));
      assert(doc().documentElement.dataset.theme===expected,'Rapid switches ended at a stale theme');
      await navigate(()=>click('.site-nav a[href="docs.html"]'),()=>win().location.pathname.endsWith('/docs'));
      assert(doc().documentElement.dataset.theme===expected,'The theme changed during same-document navigation');
      await load('report.html');
      assert(doc().documentElement.dataset.theme===expected,'The saved theme was not applied on direct load');
      assert(win().getComputedStyle(query('.theme-toggle')).width==='44px','Theme toggle lost its touch target');
      const originalWidth=frame.style.width;
      try {
        for(const width of [320,375,768,1001,1024,1280]){
          frame.style.width=`${width}px`;
          await new Promise(resolve=>win().requestAnimationFrame(()=>win().requestAnimationFrame(resolve)));
          const header=query('.site-header'),toggle=query('.theme-toggle').getBoundingClientRect();
          assert(header.scrollWidth<=header.clientWidth+1,`Header overflows at ${width}px`);
          assert(toggle.left>=0&&toggle.right<=win().innerWidth,`Theme toggle is outside the viewport at ${width}px`);
          assert(doc().documentElement.scrollWidth<=win().innerWidth,`Page overflows at ${width}px`);
        }
      } finally {frame.style.width=originalWidth;}
    } finally {
      if(saved===null)localStorage.removeItem('libero-theme');else localStorage.setItem('libero-theme',saved);
    }
  }],
  ['Citation retains both official BibTeX entries with an accessible Copy control', async()=>{
    await load('index.html');
    const publication=await (await fetch('../data/publication.json')).json();
    const code=query('#citation .citation-code code');
    assert(code?.textContent===publication.bibtex.trim(),'The citation text was changed or truncated');
    assert(code.textContent.includes('@misc{zhou2026liberopro2,')&&code.textContent.includes('@article{zhou2025liberopro,'),'Both versions need their own BibTeX entry');
    assert(!query('#citation h3')&&!query('.citation-header'),'Citation must not have an inner title or header row');
    const copy=query('[data-copy-citation]');
    assert(copy&&!copy.disabled&&copy.getAttribute('aria-label')==='Copy BibTeX','Copy is not available or labelled');
    assert(query('.citation-code').tabIndex===0,'Citation cannot be reached by keyboard');
    assert(doc().documentElement.scrollWidth<=win().innerWidth,'Citation causes whole-page overflow');
  }],
  ['All top-level sections switch in one document and Back/Forward follows their order', async()=>{
    await load('index.html');
    const pages=[['docs','Document'],['leaderboard','Leaderboard'],['report','Report'],['community','Community']];
    for(const [page,label] of pages){
      await navigate(()=>click(`.site-header a[href="${page}.html"]`),()=>doc().body.dataset.page===page);
      assert(query('.site-header [aria-current="page"]').textContent===label,'Active navigation did not follow the page');
      assert(doc().title.includes(label),'Page title was not updated');
      assert(doc().activeElement===query('#content h1'),'New page heading did not receive keyboard focus');
      assert(win().getComputedStyle(query('#content h1')).outlineStyle==='none','Route focus added a visible frame around the heading');
      assert(win().scrollY===0,'New section did not start at the top');
    }
    for(const page of ['report','leaderboard','docs','index']){
      await navigate(()=>win().history.back(),()=>doc().body.dataset.page===page,{push:false});
      assert(query('.site-header [aria-current="page"]').textContent===({index:'Home',docs:'Document',report:'Report',leaderboard:'Leaderboard'}[page]),'Back did not restore the active section');
    }
    for(const [page] of pages)await navigate(()=>win().history.forward(),()=>doc().body.dataset.page===page,{push:false});
    await change(()=>click('.site-header a[href="community.html"]'),()=>doc().body.dataset.page==='community');
    assert(doc().documentElement.scrollWidth<=win().innerWidth,'Routed content overflows the viewport');
  }],
  ['Back restores filters and page/table scroll; new sections release old media', async()=>{
    await load('leaderboard.html?mode=dynamic&type=World+Action+Models#perturbation-rankings');
    const table=query('.perturbation-table').closest('.table-scroll');
    table.scrollLeft=420;win().scrollTo({top:650,behavior:'instant'});
    await new Promise(resolve=>win().requestAnimationFrame(()=>win().requestAnimationFrame(resolve)));
    const position={top:win().scrollY,left:table.scrollLeft};
    await navigate(()=>click('.site-nav a[href="docs.html"]'),()=>doc().body.dataset.page==='docs');
    await navigate(()=>win().history.back(),()=>!!query('.perturbation-table'),{push:false});
    await waitFor(()=>Math.abs(win().scrollY-position.top)<2&&Math.abs(query('.perturbation-table').closest('.table-scroll').scrollLeft-position.left)<2);
    assert(query('[data-query="type"]').value==='World Action Models','Back lost the model filter');
    assert(query('#rankings .tab.active').textContent.includes('Dynamic'),'Back lost the selected benchmark');
    click('a[aria-label^="View "][aria-label$=" details"]');
    await waitFor(()=>doc().body.dataset.page==='model');
    const videos=[...doc().querySelectorAll('video[data-rollout]')];
    await navigate(()=>click('.site-nav a[href="report.html"]'),()=>doc().body.dataset.page==='report');
    assert(videos.every(video=>!video.isConnected&&video.paused&&!video.querySelector('source').hasAttribute('src')),'Leaving a model retained media playback or sources');
    await navigate(()=>win().history.back(),()=>doc().body.dataset.page==='model',{push:false});
    assert([...doc().querySelectorAll('video[data-rollout]')].every(video=>video.playbackRate===2),'Returning to a model lost 2× playback');
    await navigate(()=>click('.brand'),()=>doc().body.dataset.page==='index',{push:false});
    const homeVideos=[...doc().querySelectorAll('video')];
    // Returning from Back replaces the forward branch; history length need not grow.
    click('.site-nav a[href="report.html"]');await waitFor(()=>doc().body.dataset.page==='report');
    assert(homeVideos.every(video=>!video.isConnected&&video.paused&&!video.hasAttribute('src')),'Leaving Home retained a video source');
  }],
  ['Rapid navigation keeps the final requested page and preserves native link behavior', async()=>{
    await load('index.html');
    const before={document:doc(),history:win().history.length};
    click('.site-nav a[href="leaderboard.html"]');click('.site-nav a[href="docs.html"]');
    await waitFor(()=>doc().body.dataset.page==='docs'&&!query('#app[aria-busy="true"]'));
    await new Promise(resolve=>setTimeout(resolve,150));
    assert(doc()===before.document&&doc().body.dataset.page==='docs','An outdated request replaced the final destination');
    win().history.back();await waitFor(()=>doc().body.dataset.page==='index');
    assert(doc()===before.document,'Back after rapid navigation reloaded the document');
    win().history.forward();await waitFor(()=>doc().body.dataset.page==='docs');
    const {isSiteLink,siteRoute}=await import('../assets/site-router.js');
    const normal={button:0,defaultPrevented:false};
    assert(isSiteLink(normal,query('.brand')),'Home should be a routed link');
    assert(!isSiteLink({...normal,ctrlKey:true},query('.brand')),'Ctrl-click must remain native');
    assert(!isSiteLink({...normal,button:1},query('.brand')),'Middle-click must remain native');
    assert(!isSiteLink(normal,query('.site-links a[target="_blank"]')),'External new-tab link was intercepted');
    assert(!siteRoute(new URL('../outside.html',win().location.href))&&!siteRoute(new URL('assets/favicon.svg',win().location.href)),'Router accepted a non-page URL');
    assert([...doc().querySelectorAll('.footer a')].every(link=>!isSiteLink(normal,link)),'External footer links must remain native');
  }],
  ['Model galleries autoplay visible videos, resume after scrolling, and switch in place', async () => {
    await load('model.html?id=anchor-align&perturbation=S01');
    assert(doc().querySelectorAll('video[data-rollout]').length===8,'Eight matched videos expected');
    const old=query('video[data-rollout]');
    assert(old.preload==='none'&&old.poster.endsWith('/S01.webp'),'Videos should use posters without preloading');
    old.scrollIntoView({block:'center',behavior:'instant'});
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    await waitFor(()=>old.videoWidth===640&&old.currentTime>0);
    const second=doc().querySelectorAll('video[data-rollout]')[1];
    await waitFor(()=>!old.paused&&!second.paused&&second.currentTime>0);
    assert(old.muted&&second.muted&&old.loop&&second.loop,'Autoplay must be muted and looped');
    assert(old.playbackRate===2&&second.playbackRate===2&&old.defaultPlaybackRate===2,'Model rollouts must start at 2×');
    win().scrollTo({top:0,behavior:'instant'});
    await waitFor(()=>old.paused&&second.paused);
    old.scrollIntoView({block:'center',behavior:'instant'});
    await waitFor(()=>!old.paused&&!second.paused);
    assert(old.playbackRate===2&&second.playbackRate===2,'Scrolling changed the rollout speed');
    old.pause();
    await new Promise(resolve=>setTimeout(resolve,50));
    win().scrollTo({top:0,behavior:'instant'});
    await waitFor(()=>second.paused);
    old.scrollIntoView({block:'center',behavior:'instant'});
    await waitFor(()=>!second.paused);
    assert(old.paused,'User pause was overridden by automatic playback');
    await change(()=>click('.nav-item[href*="perturbation=S02"]'),()=>query('video source').getAttribute('src').endsWith('/S02.mp4'));
    assert(old.paused&&!old.isConnected,'Previous video kept playing');
    assert(!old.querySelector('source').hasAttribute('src'),'Detached video did not release its source');
    const replacement=query('video[data-rollout]');
    replacement.scrollIntoView({block:'center',behavior:'instant'});
    await waitFor(()=>replacement.currentTime>0&&!replacement.paused);
    assert(replacement.playbackRate===2,'Switching perturbations lost 2× playback');
    await change(()=>click('.nav-item[href*="perturbation=S04"]'),()=>doc().querySelectorAll('[data-availability="unsupported"]').length===3);
    assert(doc().querySelectorAll('video[data-rollout]').length===5,'Unsupported tasks received videos');
    assert([...doc().querySelectorAll('[data-availability="unsupported"]')].every(el=>el.textContent.includes('Not supported')),'Missing requested unsupported label');
    await change(()=>click('.catalogue-nav .tab[href*="perturbation=BASE"]'),()=>query('#rollouts h2').textContent==='Base tasks');
    assert(doc().querySelectorAll('video[data-rollout]').length===8,'Base videos missing');
    assert(!query('.catalogue-nav .nav-group'),'Base must not show static perturbation groups');
    assert([...doc().querySelectorAll('video source')].every(el=>el.getAttribute('src').endsWith('/BASE.mp4')),'Base source mismatch');
    await change(()=>click('.catalogue-nav .tab[href*="mode=dynamic"]'),()=>!!query('.nav-item[href*="perturbation=D20"]'));
    await change(()=>click('.nav-item[href*="perturbation=D19"]'),()=>query('#rollouts h2').textContent==='Robot joint displacement');
    assert(query('video source').getAttribute('src').endsWith('/D19.mp4'),'Public D19 mapping missing');
    await change(()=>click('.nav-item[href*="perturbation=D20"]'),()=>query('video source').getAttribute('src').endsWith('/D20.mp4'));
    assert(doc().documentElement.scrollWidth<=win().innerWidth,'Video grid overflows viewport');
    await load('perturbation.html?id=D06&model=cosmos-policy');
    assert(doc().querySelectorAll('video[data-rollout]').length===7,'Cosmos D06 videos missing');
    assert(query('[data-task="libero_10-8"] [data-availability="unsupported"]'),'Long8 D06 must be unsupported');
    const cosmos=query('video[data-rollout]');
    await change(()=>select('#model-select','anchor-align'),()=>query('video source').getAttribute('src').includes('/anchor-align/'));
    assert(cosmos.paused&&!cosmos.isConnected,'Model switch retained previous player');
    await change(()=>select('#model-select','openvla'),()=>!query('video[data-rollout]'));
    assert(query('[data-availability="missing"]'),'Missing media must not imply an unsupported task');
  }],
  ['Home, Document and task videos play automatically without pressing Play', async () => {
    for(const target of ['docs.html?task=libero_object-1','docs.html?perturbation=S01','task.html?id=libero_object-1&model=cosmos-policy']){
      await load(target);
      const video=query('video');
      video.scrollIntoView({block:'center',behavior:'instant'});
      await waitFor(()=>video.currentTime>0&&!video.paused);
      assert(video.muted&&video.loop,'Video must autoplay silently and loop');
      assert(video.playbackRate===(target.startsWith('task.html')?2:1),'Only model rollouts should gain 2× playback');
    }
    await load('index.html');
    await waitFor(()=>!!query('[data-gallery-row]'));
    query('[data-gallery-row]').scrollIntoView({block:'center',behavior:'instant'});
    await waitFor(()=>[...doc().querySelectorAll('.gallery-video')].filter(v=>!v.paused&&v.currentTime>0).length>=2);
    assert([...doc().querySelectorAll('.gallery-video')].every(v=>v.playbackRate===1),'Home gallery speed changed');
  }],
  ['Additional model recordings resolve Base and public dynamic IDs and autoplay', async () => {
    for(const model of ['gr00t-n1-7','pi0-5','xvla','molmoact2','ript-vla','pi0']){
      await load(`model.html?id=${model}&perturbation=BASE`);
      assert(doc().querySelectorAll('video[data-rollout]').length===8,`${model}: Base videos missing`);
      const first=query('video[data-rollout]');
      first.scrollIntoView({block:'center',behavior:'instant'});
      await waitFor(()=>first.videoWidth===640&&first.currentTime>0&&!first.paused);
      assert(first.muted&&first.loop,`${model}: autoplay settings are wrong`);
      assert([...doc().querySelectorAll('video[data-rollout]')].every(v=>v.playbackRate===2),`${model}: rollouts must default to 2×`);
      assert([...doc().querySelectorAll('video source')].every(el=>el.getAttribute('src').includes(`/models/${model}/`)&&el.getAttribute('src').endsWith('/BASE.mp4')),`${model}: wrong model or Base source`);
      await change(()=>click('.catalogue-nav .tab[href*="mode=static"]'),()=>!!query('.nav-item[href*="perturbation=S04"]'));
      await change(()=>click('.nav-item[href*="perturbation=S04"]'),()=>doc().querySelectorAll('[data-availability="unsupported"]').length===3);
      assert(doc().querySelectorAll('video[data-rollout]').length===5,`${model}: incorrect S04 applicability`);
      await change(()=>click('.catalogue-nav .tab[href*="mode=dynamic"]'),()=>!!query('.nav-item[href*="perturbation=D20"]'));
      for(const [id,title] of [['D19','Robot joint displacement'],['D20','Instruction restatement']]){
        await change(()=>click(`.nav-item[href*="perturbation=${id}"]`),()=>query('#rollouts h2').textContent===title);
        assert(doc().querySelectorAll('video[data-rollout]').length===8,`${model}/${id}: eight videos expected`);
        assert([...doc().querySelectorAll('video source')].every(el=>el.getAttribute('src').includes(`/models/${model}/`)&&el.getAttribute('src').endsWith(`/${id}.mp4`)),`${model}/${id}: incorrect media source`);
      }
      assert(first.paused&&!first.isConnected,`${model}: old video was not released`);
    }
  }],
  ['OFT_m recordings distinguish absent Base media from unsupported perturbations', async () => {
    await load('model.html?id=openvla-oft-m&perturbation=BASE');
    assert(!query('video[data-rollout]')&&doc().querySelectorAll('[data-availability="missing"]').length===8,'Do not substitute another model for absent Base recordings');
    await change(()=>click('.catalogue-nav .tab[href*="mode=static"]'),()=>!!query('.nav-item[href*="perturbation=S04"]'));
    assert(doc().querySelectorAll('video[data-rollout]').length===8,'S01 recordings missing');
    const first=query('video[data-rollout]');
    first.scrollIntoView({block:'center',behavior:'instant'});
    await waitFor(()=>first.videoWidth===640&&first.currentTime>0&&!first.paused);
    assert(first.muted&&first.loop,'OFT_m must autoplay silently and loop');
    assert(first.playbackRate===2,'OFT_m must start at 2×');
    await change(()=>click('.nav-item[href*="perturbation=S04"]'),()=>doc().querySelectorAll('[data-availability="unsupported"]').length===3);
    assert(doc().querySelectorAll('video[data-rollout]').length===5,'Wrong S04 applicability');
    assert(first.paused&&!first.isConnected,'Old OFT_m player was not released');
    await change(()=>click('.catalogue-nav .tab[href*="mode=dynamic"]'),()=>!!query('.nav-item[href*="perturbation=D20"]'));
    await change(()=>click('.nav-item[href*="perturbation=D06"]'),()=>!!query('[data-task="libero_10-8"] [data-availability="unsupported"]'));
    assert(doc().querySelectorAll('video[data-rollout]').length===7,'Wrong D06 applicability');
    for(const id of ['D19','D20']){
      await change(()=>click(`.nav-item[href*="perturbation=${id}"]`),()=>query('video source')?.getAttribute('src').endsWith(`/${id}.mp4`));
      assert(doc().querySelectorAll('video[data-rollout]').length===8,`${id}: missing recordings`);
      assert([...doc().querySelectorAll('video source')].every(el=>el.getAttribute('src').includes('/openvla-oft-m/')),`${id}: wrong model`);
    }
    const last=query('video[data-rollout]');
    last.scrollIntoView({block:'center',behavior:'instant'});
    await waitFor(()=>last.videoWidth===640&&last.currentTime>0&&!last.paused);
    assert(last.playbackRate===2,'Dynamic OFT_m playback lost 2× speed');
    assert(doc().documentElement.scrollWidth<=win().innerWidth,'OFT_m grid overflows');
  }],
  ['NORA recordings match tasks and perturbations and keep 2× playback', async () => {
    await load('model.html?id=nora&perturbation=BASE');
    assert(!query('video[data-rollout]')&&doc().querySelectorAll('[data-availability="missing"]').length===8,'NORA Base recordings were not supplied');
    await change(()=>click('.catalogue-nav .tab[href*="mode=static"]'),()=>doc().querySelectorAll('video[data-rollout]').length===8);
    const first=query('video[data-rollout]');
    first.scrollIntoView({block:'center',behavior:'instant'});
    await waitFor(()=>first.videoWidth===640&&first.currentTime>0&&!first.paused);
    assert(first.muted&&first.loop&&first.playbackRate===2&&first.defaultPlaybackRate===2,'NORA should autoplay silently at 2×');
    for(const [id,count] of [['S04',5],['S05',7]]){
      await change(()=>click(`.nav-item[href*="perturbation=${id}"]`),()=>query('video source')?.getAttribute('src').endsWith(`/${id}.mp4`));
      assert(doc().querySelectorAll('video[data-rollout]').length===count,`${id}: incorrect NORA task coverage`);
      assert([...doc().querySelectorAll('[data-availability="unsupported"]')].every(el=>el.textContent.includes('Not supported')),'Use the English unsupported label');
    }
    assert(first.paused&&!first.isConnected,'Old NORA player was not released');
    await change(()=>click('.catalogue-nav .tab[href*="mode=dynamic"]'),()=>!!query('.nav-item[href*="perturbation=D20"]'));
    for(const [id,count] of [['D06',7],['D19',8],['D20',8]]){
      await change(()=>click(`.nav-item[href*="perturbation=${id}"]`),()=>query('video source')?.getAttribute('src').endsWith(`/${id}.mp4`));
      assert(doc().querySelectorAll('video[data-rollout]').length===count,`${id}: incorrect NORA task coverage`);
      assert([...doc().querySelectorAll('video[data-rollout]')].every(v=>v.playbackRate===2&&v.querySelector('source').getAttribute('src').includes('/nora/')),'NORA switched to another speed or model');
    }
    const last=query('video[data-rollout]');
    last.scrollIntoView({block:'center',behavior:'instant'});
    await waitFor(()=>last.videoWidth===640&&last.currentTime>0&&!last.paused);
    assert(doc().documentElement.scrollWidth<=win().innerWidth,'NORA grid overflows');
  }],
  ['Model chips toggle lines without reloads and retain selection through independent table changes', async () => {
    await load('leaderboard.html#capabilities');
    const [original,agentic]=await Promise.all(['results','agentic-results'].map(async name=>(await fetch('../data/'+name+'.json')).json()));
    const models=[...original.models,...agentic.models];
    const chosen=()=>[...doc().querySelectorAll('[data-chart-model][aria-pressed="true"]')].map(el=>el.dataset.chartModel);
    assert(chosen().length===models.length,'Default comparison should contain every model');
    assert(!query('#capabilities select'),'Chart selection uses a dropdown');
    assert(doc().querySelectorAll('[data-chart-model] img').length===models.length,'Every model chip should have a logo');
    const chart=query('.capability-svg'),scroll=win().scrollY;
    query('[data-chart-model="pi0"]').focus({preventScroll:true});
    await change(()=>click('[data-chart-model="pi0"]'),()=>!chosen().includes('pi0'));
    assert(doc().activeElement===query('[data-chart-model="pi0"]'),'Toggle lost keyboard focus');
    assert(query('.capability-svg')===chart&&Math.abs(win().scrollY-scroll)<2,'Chart or scroll reset');
    const selection=chosen().join(',');
    await change(()=>select('[data-query="type"]','World Action Models'),()=>doc().querySelectorAll('#rankings table:first-of-type tbody tr').length===models.filter(m=>m.type==='World Action Models').length);
    await change(()=>click('#perturbation-rankings .tab[href*="perturbationMode=dynamic"]'),()=>!!query('[data-perturbation-sort="D20"]'));
    assert(chosen().join(',')===selection&&new URL(win().location).searchParams.get('compare')===selection,'Table controls changed chart selection');
    await load(win().location.href);
    assert(chosen().join(',')===selection,'Reload lost selected models');
    await change(()=>click('[data-chart-select="all"]'),()=>chosen().length===models.length);
    assert(doc().querySelectorAll('[data-series]:not([hidden])').length===models.length,'Some selected models have no lines');
    await change(()=>click('[data-chart-select="none"]'),()=>chosen().length===0);
    assert(!query('.capability-empty').hidden&&!doc().querySelectorAll('[data-series]:not([hidden])').length,'Empty selection is misleading');
    await load(win().location.href);
    assert(chosen().length===0,'An empty deep-link selection reset to defaults');
    await change(()=>click('[data-chart-model="molmoact2"]'),()=>chosen().length===1);
    assert(doc().documentElement.scrollWidth<=win().innerWidth,'Chart causes horizontal page overflow');
  }],
  ['All chart points and accessible table scores match the original aggregate data', async () => {
    await load('leaderboard.html');
    click('[data-chart-select="all"]');
    const [original,agentic]=await Promise.all(['results','agentic-results'].map(async name=>(await fetch('../data/'+name+'.json')).json()));
    const models=[...original.models,...agentic.models];
    const {baseScore,summaryScore}=await import('../assets/scores.js');
    const rows=[...doc().querySelectorAll('.capability-data tbody tr')];
    for(const m of models){
      const series=query(`[data-series="${m.id}"]`),points=[...series.querySelectorAll('[data-metric]')];
      const expected=[baseScore(m),m.scores.overall,summaryScore(m,'dynamic').average,summaryScore(m,'static').average];
      const available=['base','overall','dynamic','static'].filter((_,i)=>Number.isFinite(expected[i]));
      assert(points.map(p=>p.dataset.metric).join(',')===available.join(','),'Wrong metric order or missing Base treated as zero');
      points.forEach((point,i)=>assert(Math.abs(Number(point.dataset.value)-expected.filter(Number.isFinite)[i])<1e-10,m.name+' chart point is wrong'));
      const cells=m.cells.filter(c=>c.direction!=='BASE');
      assert(Math.abs(expected[1]-cells.reduce((s,c)=>s+c.rate,0)/cells.length)<1e-10,'Overall no longer averages available cells');
      const row=rows.find(r=>new URL(r.querySelector('a').href).searchParams.get('id')===m.id);
      assert([...row.querySelectorAll('td:not(.team-cell)')].map(c=>c.textContent).join(',')===expected.map(v=>Number.isFinite(v)?(v*100).toFixed(1)+'%':'—').join(','),'Accessible table differs from chart');
    }
    const grid=query('.capability-grid').textContent;
    assert(grid.includes('100%')&&grid.includes('0'),'Shared success-rate scale is missing');
    const labels=[...doc().querySelectorAll('.capability-series:not([hidden]) .capability-end-label text')];
    const ys=labels.map(label=>Number(label.getAttribute('y'))).sort((a,b)=>a-b);
    assert(ys.every((y,i)=>y>=30&&y<query('.capability-svg').viewBox.baseVal.height-30&&(!i||y-ys[i-1]>=21.9)),'Selected model labels overlap or leave the chart');
  }],
  ['Whole lines preview models, accept nearby clicks and open results directly with Back restoring selection', async () => {
    await load('leaderboard.html#capabilities');
    for(const id of ['lingbot-va','molmoact2','cosmos-policy']){
      const series=query(`[data-series="${id}"]`),points=series.querySelectorAll('.capability-point');
      for(let segment=0;segment<points.length-1;segment++){
        const a=points[segment],b=points[segment+1];
        const local=new (win().DOMPoint)(a.cx.baseVal.value*.8+b.cx.baseVal.value*.2,a.cy.baseVal.value*.8+b.cy.baseVal.value*.2);
        let point=local.matrixTransform(series.getScreenCTM());
        win().scrollBy(0,point.y-win().innerHeight/2);
        point=local.matrixTransform(series.getScreenCTM());
        doc().elementFromPoint(point.x,point.y).dispatchEvent(new (win().PointerEvent)('pointermove',{bubbles:true,pointerType:'mouse',clientX:point.x,clientY:point.y}));
        assert(query('[data-series].highlighted')===series,'An overlapping line stole the hover preview');
        assert(doc().elementFromPoint(point.x,point.y)?.closest('[data-series]')===series,'An overlapping line would open the wrong model');
      }
    }
    const crossingLines=['lingbot-va','molmoact2'].map(id=>[...query(`[data-series="${id}"]`).querySelectorAll('.capability-point')].slice(-2));
    const [a,b]=crossingLines;
    const start=a[0].cy.baseVal.value-b[0].cy.baseVal.value,end=a[1].cy.baseVal.value-b[1].cy.baseVal.value,t=start/(start-end);
    const crossing=new (win().DOMPoint)(a[0].cx.baseVal.value+(a[1].cx.baseVal.value-a[0].cx.baseVal.value)*t,a[0].cy.baseVal.value+(a[1].cy.baseVal.value-a[0].cy.baseVal.value)*t).matrixTransform(a[0].getScreenCTM());
    let crossingModel;
    for(let i=0;i<4;i++){
      doc().elementFromPoint(crossing.x,crossing.y).dispatchEvent(new (win().PointerEvent)('pointermove',{bubbles:true,pointerType:'mouse',clientX:crossing.x,clientY:crossing.y}));
      const current=query('[data-series].highlighted').dataset.series;
      if(i)assert(current===crossingModel,'Hover flickers at an exact line crossing');
      crossingModel=current;
    }
    // Touch can land on a lower-painted line before any hover has promoted it.
    await load('leaderboard.html#capabilities');
    const touchSeries=query('[data-series="lingbot-va"]'),touchPoints=touchSeries.querySelectorAll('.capability-point');
    const localTouch=new (win().DOMPoint)(touchPoints[0].cx.baseVal.value*.8+touchPoints[1].cx.baseVal.value*.2,touchPoints[0].cy.baseVal.value*.8+touchPoints[1].cy.baseVal.value*.2);
    let touch=localTouch.matrixTransform(touchSeries.getScreenCTM());
    win().scrollBy(0,touch.y-win().innerHeight/2);
    touch=localTouch.matrixTransform(touchSeries.getScreenCTM());
    doc().elementFromPoint(touch.x,touch.y).dispatchEvent(new (win().MouseEvent)('click',{bubbles:true,cancelable:true,button:0,detail:1,clientX:touch.x,clientY:touch.y}));
    await waitFor(()=>query('.model-title')?.textContent.includes('Lingbot-VA'),'nearest-line touch navigation');
    assert(new URL(win().location).searchParams.get('id')==='lingbot-va','Tap without hover followed the overlapping model');
    await load('leaderboard.html?compare=lingbot-va,pi0#capabilities');
    const card=()=>query('#capability-preview');
    const series=query('[data-series="lingbot-va"]');
    const points=[...series.querySelectorAll('.capability-point')];
    for(let segment=0;segment<points.length-1;segment++){
      for(const fraction of [.2,.5,.8]){
        const a=points[segment],b=points[segment+1];
        const local=new (win().DOMPoint)(a.cx.baseVal.value+(b.cx.baseVal.value-a.cx.baseVal.value)*fraction,a.cy.baseVal.value+(b.cy.baseVal.value-a.cy.baseVal.value)*fraction);
        let point=local.matrixTransform(series.getScreenCTM());
        win().scrollBy(0,point.y-win().innerHeight/2);
        point=local.matrixTransform(series.getScreenCTM());
        // Exercise real SVG hit testing between points, 12px away from the thin visible line.
        const hit=doc().elementFromPoint(point.x,point.y+12);
        assert(hit?.closest('[data-series]')===series,'A line segment is hard to target');
        hit.dispatchEvent(new (win().PointerEvent)('pointerover',{bubbles:true,pointerType:'mouse',clientX:point.x,clientY:point.y+12}));
        assert(!card().hidden&&card().textContent.includes('autoregressive'),'Hover did not show the model introduction');
        assert(doc().elementFromPoint(point.x,point.y+12)?.closest('[data-series]')===series,'The preview intercepted a line click');
      }
    }
    assert(card().textContent.includes('75.0%'),'Missing real model score');
    assert(!card().querySelector('a,button'),'The preview still requires a second interactive target');
    series.dispatchEvent(new (win().KeyboardEvent)('keydown',{bubbles:true,key:'Escape'}));
    assert(card().hidden,'Escape failed to dismiss hover details');
    const pi=query('[data-series="pi0"]');pi.focus({preventScroll:true});
    assert(!card().hidden&&card().textContent.includes('flow-based'),'Keyboard focus did not expose details');
    assert(pi.localName==='a'&&new URL(pi.getAttribute('href'),win().location).searchParams.get('id')==='pi0','The line is not a native model link');
    pi.dispatchEvent(new (win().KeyboardEvent)('keydown',{bubbles:true,key:'Escape'}));
    assert(card().hidden&&doc().activeElement===pi,'Escape moved focus away from the model line');
    pi.dispatchEvent(new (win().PointerEvent)('pointerover',{bubbles:true,pointerType:'touch'}));
    const previous=win().location.href;
    await navigate(()=>click('[data-series="pi0"] .capability-hit'),()=>query('.model-title')?.textContent.includes('π0'));
    assert(new URL(win().location).searchParams.get('id')==='pi0','A single line click did not open the correct profile');
    win().history.back();
    await waitFor(()=>win().location.href===previous&&!!query('.capability-chart'),'chart Back restoration');
    assert(doc().querySelectorAll('[data-chart-model][aria-pressed="true"]').length===2,'Back lost selected models');
    win().history.forward();
    await waitFor(()=>query('.model-title')?.textContent.includes('π0'),'model Forward restoration');
  }],
  ['Model S01 → S02 keeps the document, profile, directory and scroll position', async () => {
    await load('model.html?id=openvla-oft-m&perturbation=S01');
    win().scrollTo(0, 550);
    const scroll = win().scrollY, header = query('.detail-head'), nav = query('.catalogue-nav');
    await change(() => click('.nav-item[href*="perturbation=S02"]'), () => query('#rollouts h2')?.textContent === 'Receiver planar pose');
    assert(query('.detail-head') === header && query('.catalogue-nav') === nav, 'Stable profile or directory was replaced');
    assert(Math.abs(win().scrollY - scroll) < 2, 'Page scroll jumped');
    assert(query('.nav-item.active').textContent.includes('S02'), 'Selected task is stale');
    assert(doc().querySelectorAll('.rollout-slot').length === 8, 'Missing task slots');
    await change(() => click('.nav-item.active'), () => query('.nav-item.active')?.textContent.includes('S02'));
    assert(Math.abs(win().scrollY - scroll) < 2, 'Clicking the current task jumped the page');
    await change(() => click('.catalogue-nav a[href*="mode=dynamic"]'), () => query('.nav-item.active')?.textContent.includes('D01'));
    assert(query('[aria-label="Category success rates"] h2').textContent.startsWith('Dynamic'), 'Category scores did not switch');
  }],
  ['Agent scores appear in both comparisons without taking a model rank', async () => {
    await load('leaderboard.html#rankings');
    for(const section of ['#rankings','#perturbation-rankings']){
      const tables=query(section).querySelectorAll('table');
      assert(tables.length===2,'Expected model and method tables in each comparison');
      const row=tables[0].querySelector('[data-model="insightos"]');
      const method=tables[1].querySelector('[data-model="insightos"]');
      assert(row.cells[0].textContent==='\u2014' && row.cells[1].textContent.includes('GPT-6.3-Astra(high)'),'Agent rank or model is incorrect');
      assert(row.cells[2].textContent==='InsightOS' && row.cells[3].textContent==='agent','Missing harness or agent type');
      assert(method.cells[1].textContent.includes('InsightOS') && method.cells[3].textContent==='Jushi Intelligence','Incorrect method attribution');
      assert(row.cells[1].querySelector('img').src===method.cells[2].querySelector('img').src,'Model logos differ');
      assert(row.cells[2].querySelector('img').src===method.cells[1].querySelector('img').src,'Harness logos differ');
      const scores=entry=>[...entry.cells].slice(entry.querySelector('.average').cellIndex).map(cell=>cell.textContent);
      assert(JSON.stringify(scores(row))===JSON.stringify(scores(method)),'Scores differ between the two tables');
      const ranked=[...tables[0].tBodies[0].rows].filter(entry=>entry!==row);
      assert(ranked.every((entry,i)=>Number(entry.cells[0].querySelector('img')?.alt||entry.cells[0].textContent)===i+1),'Agent changed model ranks');
    }
    for(const section of ['#rankings','#perturbation-rankings']){
      const show=section+' .agent-options a:first-child';
      const hide=section+' .agent-options a:last-child';
      const agentRows=()=>doc().querySelectorAll(section+' [data-model="insightos"]').length;
      assert(query(show).getAttribute('aria-current')==='true','Agents should start visible');
      await change(()=>click(hide),()=>agentRows()===0);
      assert(query(hide).getAttribute('aria-current')==='true','Hide must indicate the current selection');
      assert(doc().querySelectorAll('.comparison-results [data-model="insightos"]').length===2,'Toggle changed both tables');
      await change(()=>click(show),()=>agentRows()===2);
    }
  }],
  ['Top 10 counts ranked models independently in each comparison', async () => {
    await load('leaderboard.html#rankings');
    for(const section of ['#rankings','#perturbation-rankings']){
      const ranked=()=>[...query(section+' table').querySelectorAll('tbody tr:not(.agent-reference)')].map(row=>row.dataset.model);
      const all=ranked();
      assert(all.length>10 && query(section+' .view-options [aria-current]').textContent==='All','Default view should show all models');
      await change(()=>click(section+' .view-options a:last-child'),()=>ranked().length===10);
      assert(ranked().join()===all.slice(0,10).join(),'Top 10 lost a ranked model');
      assert(query(section+' .agent-reference') && query(section+' .method-table'),'Top 10 should keep agent results');
      assert(doc().querySelectorAll('.view-options a:last-child[aria-current]').length===1,'View changed both comparisons');
      await change(()=>click(section+' .view-options a:first-child'),()=>ranked().length===all.length);
    }
  }],
  ['Leaderboard filters and sorting update in place and keep their state', async () => {
    await load('leaderboard.html');
    const {models}=await (await fetch('../data/results.json')).json();
    win().scrollTo(0, query('#rankings').offsetTop - 120);
    const charts = query('#capabilities'), scroll = win().scrollY;
    await change(() => select('[data-query="type"]', 'World Action Models'), () => doc().querySelectorAll('#rankings table:first-of-type tbody tr').length === models.filter(m=>m.type==='World Action Models').length);
    await change(() => click('[data-sort="environment"]'), () => query('[data-sort="environment"]').closest('th').getAttribute('aria-sort') === 'descending');
    const tableScroll = query('#rankings .table-scroll');
    tableScroll.scrollLeft = 80;
    const left = tableScroll.scrollLeft;
    await change(() => click('.tab[href*="mode=dynamic"]'), () => query('#rankings .table-scroll').getAttribute('aria-label').startsWith('Dynamic'));
    assert(query('[data-query="type"]').value === 'World Action Models', 'Model type reset');
    assert(query('[data-sort="environment"]').closest('th').getAttribute('aria-sort') === 'descending', 'Sort reset on setting change');
    assert(query('#capabilities') === charts, 'Capability charts were replaced');
    assert(Math.abs(win().scrollY-scroll) < 2 && query('#rankings .table-scroll').scrollLeft === left, 'Page/table scroll jumped');
    assert(!query('thead small'), 'Perturbation IDs remain in the header');
    const blueTable=query('#perturbation-rankings .leaderboard-table').innerHTML;
    await change(() => click('#rankings .tab[href*="mode=overall"]'), () => query('#rankings .table-scroll').getAttribute('aria-label').startsWith('Overall'));
    assert(query('[data-query="type"]').value==='World Action Models'&&query('[data-sort="environment"]').closest('th').getAttribute('aria-sort')==='descending','Overall reset the filters');
    assert(query('#perturbation-rankings .leaderboard-table').innerHTML===blueTable,'Overall changed the perturbation table');
    await load(win().location.href);
    assert(query('#rankings .tab.active').textContent.includes('Overall') && query('[data-query="type"]').value === 'World Action Models', 'Deep link did not restore filters');
  }],
  ['All perturbation scores and detail links match the published suite results', async () => {
    const [original,agentic,{perturbations}]=await Promise.all(['results','agentic-results','catalogue'].map(async name=>(await fetch('../data/'+name+'.json')).json()));
    const models=[...original.models,...agentic.models];
    for(const mode of ['static','dynamic']){
      await load('leaderboard.html?perturbationMode='+mode+'#perturbation-rankings');
      const directions=perturbations.filter(p=>p.mode===mode);
      const table=query('.perturbation-table');
      const ids=[...table.querySelectorAll('[data-perturbation-sort]')].map(el=>el.dataset.perturbationSort).slice(1);
      assert(JSON.stringify(ids)===JSON.stringify(directions.map(p=>p.id)), 'Perturbations missing or out of public ID order');
      assert(table.querySelectorAll('tbody tr').length===models.length, 'Missing models');
      for(const model of models){
        const row=table.querySelector(`[data-model="${model.id}"]`);
        assert(row.querySelector('.model-link img')?.getAttribute('src'), 'Model image missing');
        for(const p of directions){
          const rates=model.cells.filter(c=>c.direction===p.id&&Number.isFinite(c.rate)).map(c=>c.rate);
          const expected=rates.length?(100*rates.reduce((sum,v)=>sum+v,0)/rates.length).toFixed(1)+'%':'—';
          const cell=row.querySelector(`[data-perturbation="${p.id}"] a`);
          assert(cell.textContent===expected, model.name+'/'+p.id+' score is wrong');
          const target=new URL(cell.href);
          assert(target.searchParams.get('id')===model.id&&target.searchParams.get('perturbation')===p.id&&target.searchParams.get('category')===p.category&&target.searchParams.get('mode')===mode&&target.hash==='#rollouts', 'Score points to the wrong model/perturbation');
        }
      }
      assert(doc().documentElement.scrollWidth<=win().innerWidth, 'Wide table overflows the page');
      assert(query('.perturbation-table').closest('.table-scroll').scrollWidth>query('.perturbation-table').closest('.table-scroll').clientWidth, 'Table should scroll inside its wrapper');
    }
  }],
  ['Perturbation sorting, filtering and setting changes preserve the independent domain table', async () => {
    await load('leaderboard.html?mode=dynamic&type=World+Action+Models&sort=environment#perturbation-rankings');
    const original=query('#rankings .leaderboard-table').innerHTML,tableScroll=query('#perturbation-rankings .table-scroll');
    const position=win().scrollY;
    await change(()=>click('[data-perturbation-sort="S22"]'),()=>query('[data-perturbation-sort="S22"]').closest('th').getAttribute('aria-sort')==='descending');
    assert(tableScroll.scrollLeft>0, 'Selected far column was not revealed');
    const values=()=>[...doc().querySelectorAll('#perturbation-rankings table:first-of-type [data-perturbation="S22"]')].map(el=>parseFloat(el.textContent));
    const descending=values();
    assert(descending.every((v,i)=>!i||v<=descending[i-1]), 'Scores are not ranked descending');
    await change(()=>click('[data-perturbation-sort="S22"]'),()=>query('[data-perturbation-sort="S22"]').closest('th').getAttribute('aria-sort')==='ascending');
    const ascending=values();
    assert(ascending.every((v,i)=>!i||v>=ascending[i-1]), 'Scores are not ranked ascending');
    await change(()=>select('[data-query="perturbationType"]','Robustness-oriented'),()=>doc().querySelectorAll('#perturbation-rankings table:first-of-type tbody tr').length===2);
    await change(()=>click('#perturbation-rankings .tab[href*="perturbationMode=dynamic"]'),()=>!!query('[data-perturbation-sort="D20"]'));
    assert(query('#rankings .leaderboard-table').innerHTML===original&&query('[data-query="type"]').value==='World Action Models'&&query('#rankings .tab.active').textContent.includes('Dynamic'), 'Perturbation controls changed the domain table');
    assert(!query('[data-perturbation-sort="S22"]'), 'Static column survived in dynamic mode');
    assert(query('[data-query="perturbationType"]').value==='Robustness-oriented', 'Type filter was lost on mode change');
    const reachablePosition=Math.min(position,Math.max(0,doc().documentElement.scrollHeight-win().innerHeight));
    assert(Math.abs(win().scrollY-reachablePosition)<2, 'Page jumped during perturbation selections');
    await change(()=>click('[data-perturbation-sort="D19"]'),()=>query('[data-perturbation-sort="D19"]').closest('th').getAttribute('aria-sort')==='descending');
    await change(()=>click('#rankings .tab[href*="mode=static"]'),()=>query('#rankings .tab.active').textContent.includes('Static'));
    assert(query('[data-perturbation-sort="D19"]').closest('th').getAttribute('aria-sort')==='descending'&&query('#perturbation-rankings .tab.active').textContent.includes('Dynamic'), 'Domain setting discarded perturbation state');
    await load(win().location.href);
    assert(query('[data-perturbation-sort="D19"]').closest('th').getAttribute('aria-sort')==='descending'&&query('[data-query="perturbationType"]').value==='Robustness-oriented', 'Deep link lost selections');
    const previous=win().location.href,first=query('#perturbation-rankings [data-perturbation="D19"] a'),target=new URL(first.href);
    first.click();
    await waitFor(()=>query('.nav-item.active')?.textContent.includes('D19'));
    assert(win().location.search===target.search&&query('#rollouts h2').textContent==='Robot joint displacement', 'Wrong dynamic mapping or model detail');
    win().history.back();
    await waitFor(()=>win().location.href===previous&&!!query('.perturbation-table'));
    assert(query('[data-perturbation-sort="D19"]').closest('th').getAttribute('aria-sort')==='descending', 'Back lost selected perturbation');
  }],
  ['Task results keep the selected model and domain when changing setting', async () => {
    await load('task.html?id=libero_goal-3');
    await change(() => select('#model-select', 'openvla-oft-m'), () => query('.slot-rate')?.textContent !== '—');
    await change(() => click('.domain-filter a[href*="category=environment"]'), () => doc().querySelectorAll('.rollout-slot').length === 7);
    await change(() => click('.tab[href*="mode=dynamic"]'), () => doc().querySelectorAll('.rollout-slot').length === 3);
    assert(query('#model-select').value === 'openvla-oft-m', 'Model selection reset');
    assert(query('.domain-filter .active').textContent === 'Environment', 'Task domain reset');
  }],
  ['Perturbation gallery stays in its current view after selecting a model', async () => {
    await load('perturbation.html?id=S01');
    await change(() => select('#model-select', 'openvla-oft-m'), () => !!query('.direction-score'));
    await change(() => click('.nav-item[href*="id=S02"]'), () => query('#rollouts h2')?.textContent === 'Receiver planar pose');
    assert(win().location.pathname.endsWith('/perturbation'), 'Task switch opened the model profile');
    assert(query('#model-select').value === 'openvla-oft-m', 'Selected model was lost');
  }],
  ['Training documents keep splits separate, preserve navigation and show the correct demonstrations', async () => {
    await load('docs.html');
    const training=await (await fetch('../data/training-tasks.json')).json();
    const media=await (await fetch('../data/training-media.json')).json();
    assert(query('#document-overview img')?.getAttribute('src')==='assets/paper/overview-promain.webp','Document Overview must share the Home overview figure');
    const headings=[...doc().querySelectorAll('.doc-nav-group h2')].map(el=>el.textContent.trim());
    assert(headings.join(',')==='Overview,Evaluation tasks,Training tasks,Perturbation design,Training datas,About LIBERO-PRO (1.0)','Document directory order is incorrect');
    assert(doc().querySelectorAll('[data-task-split="task"] details a').length===8,'Held-out task directory changed');
    assert(doc().querySelectorAll('[data-task-split="training"] details').length===4&&doc().querySelectorAll('[data-task-split="training"] details a').length===32,'Training needs four suites with eight tasks each');
    assert(doc().querySelectorAll('#training-tasks .doc-task-suite').length===4&&doc().querySelectorAll('#training-tasks .base-task').length===32,'Training index is incomplete');
    for(const section of ['task-designs','training-tasks']){
      const paragraph=query(`#${section}>p`),style=win().getComputedStyle(paragraph);
      assert(Math.abs(paragraph.getBoundingClientRect().width-query(`#${section}`).getBoundingClientRect().width)<1,'Document paragraphs do not fill the reading panel');
      assert(style.textAlign==='justify'&&style.textAlignLast==='start','Document paragraphs need justified lines and a natural final line');
      for(const row of doc().querySelectorAll(`#${section} .base-task`)){
        const index=row.querySelector('.task-index');
        assert(!index.querySelector('br')&&/^(Spatial|Object|Goal|Long) \d+$/.test(index.textContent),'Task suite and ID must stay together');
        assert(index.getBoundingClientRect().height<=parseFloat(win().getComputedStyle(index).lineHeight)+1,'Task suite and ID wrapped');
        assert(win().getComputedStyle(row).alignItems==='baseline','Task label does not align with its instruction');
      }
    }
    const designGroups=[...doc().querySelectorAll('[data-perturbation-section="perturbation"] details')];
    const dataGroups=[...doc().querySelectorAll('[data-perturbation-section="train-data"] details')];
    assert(designGroups.length===6&&dataGroups.length===6,'Both directories need six domains');
    for(let i=0;i<designGroups.length;i++)assert(designGroups[i].textContent===dataGroups[i].textContent,'Training data groups differ from perturbation design');
    assert(!query('#train-datas .doc-perturbation-index')&&query('#train-datas a[href="docs.html#taxonomy"]'),'Training data overview must refer to the shared taxonomy without repeating its catalogue');
    assert(doc().querySelectorAll('#train-datas>p').length===1,'Training data overview must use a single paragraph');
    for(const count of [training.summary.demonstrations,training.summary.instances,training.summary.uniqueSourceTrajectories])assert(query('#train-datas').textContent.includes(count.toLocaleString('en-US')),'Training data overview must describe the published collection scale');
    const sidebar=query('.docs-sidebar');
    for(const task of training.tasks){
      await change(()=>click(`.docs-sidebar a[href="docs.html?training=${task.id}"]`),()=>query('h1')?.textContent===task.instruction);
      assert(query('.docs-sidebar')===sidebar,'Training selection replaced the directory');
      assert(query('.docs-sidebar a[aria-current="page"]').href.endsWith(`training=${task.id}`),'Wrong active training document');
      const video=query('[data-task-demo]');
      assert(video?.getAttribute('src')===media.base[task.id].src&&video.getAttribute('poster')===media.base[task.id].poster,'Training task uses the wrong recording');
      assert(video.width===640&&video.height===640&&video.playbackRate===1&&video.muted&&video.loop,'Training BASE must retain native 640px and its encoded 4× speed');
      assert(doc().querySelectorAll('#perturbations a.doc-perturbation-chip').length===task.variations.length-1,'Training variant coverage is incorrect');
      assert(query('.goal-predicates').textContent===task.predicates.join('\n'),'Training success predicates were changed');
    }
    for(const id of ['S04','D19','D20']){
      await change(()=>click(`.docs-sidebar a[href="docs.html?perturbation=${id}"]`),()=>query('.docs-sidebar a[aria-current="page"]')?.href.endsWith(`perturbation=${id}`));
      assert(!query('.training-gallery-placeholder')&&!query('#training-tasks')&&query('#evaluation-tasks')&&query('[data-perturbation-demo]'),'Training data must be separate from perturbation design');
    }
    const catalogue=await (await fetch('../data/catalogue.json')).json();
    for(const {id} of catalogue.perturbations){
      await change(()=>click(`.docs-sidebar a[href="docs.html?train-data=${id}"]`),()=>query('.docs-sidebar a[aria-current="page"]')?.href.endsWith(`train-data=${id}`));
      const count=training.tasks.filter(t=>t.variations.includes(id)).length;
      assert(query('#training-data').textContent.includes(`${count*30} stored demonstrations`),'Perturbation training count is incorrect');
      assert(doc().querySelectorAll('#training-data>p').length===1&&!/HDF5|replay/i.test(query('#training-data>p').textContent),'Training data copy must be one paragraph without replay implementation details');
      assert(!query('#training-data>p').textContent.includes('successful demonstrations')&&!query('#training-data>p').textContent.includes('unsuccessful'),'Training gallery copy must not add a success-count description');
      assert(query('.docs-sidebar')===sidebar,'Training data selection replaced the directory');
      const rows=[...doc().querySelectorAll('[data-training-row]')];
      assert(rows.length===5&&rows.map(row=>row.dataset.direction).join(',')==='right,left,right,left,right','Training gallery row directions changed');
      assert(rows.every(row=>row.querySelectorAll('video').length>0),'A filtered training selection left an empty row');
      assert(rows.every(row=>row.scrollWidth>=row.clientWidth+row.querySelector('.gallery-group').getBoundingClientRect().width-1),'Sparse training rows leave a gap when the loop wraps');
      const originals=[...doc().querySelectorAll('.training-gallery .gallery-group:not([aria-hidden]) video')];
      assert(originals.length===media.perturbations[id].length&&new Set(originals.map(v=>v.dataset.src)).size===originals.length,'Gallery loop copies must not count as distinct recordings');
      assert(originals.length>0&&originals.length<=count,'Training gallery must show a curated subset of released base tasks');
      assert(originals.every(video=>media.perturbations[id].some(clip=>clip.src===video.dataset.src&&clip.poster===video.getAttribute('poster'))),'Training gallery shows another perturbation');
      assert([...doc().querySelectorAll('.training-gallery video')].every(video=>media.perturbations[id].some(clip=>clip.src===video.dataset.src)),'A visual fallback reintroduced a filtered recording');
      assert([...doc().querySelectorAll('.training-gallery [aria-hidden="true"] video')].every(video=>video.tabIndex===-1),'Visual copies must stay outside keyboard traversal');
      assert(originals.every(video=>video.width===256&&video.height===256&&video.muted&&video.loop&&video.preload==='none'),'Training gallery must use compact, muted, lazy video loops');
      assert([...doc().querySelectorAll('.doc-pagination a')].every(a=>new URL(a.href).searchParams.has('train-data')),'Adjacent training-data links left the training section');
      assert([...doc().querySelectorAll('#training-data a')].every(a=>win().getComputedStyle(a).textDecorationLine==='none'),'Training data links regained underlines');
      assert(doc().documentElement.scrollWidth<=win().innerWidth,'Training view overflows the viewport');
    }
    await change(()=>click('.doc-pagination a'),()=>query('.docs-sidebar a[aria-current="page"]')?.href.endsWith('train-data=D19'));
    await change(()=>click('.docs-sidebar a[href="docs.html#train-datas"]'),()=>!!query('#train-datas'));
    await navigate(()=>click('.site-header a[href="leaderboard.html"]'),()=>!!query('#rankings'));
    await navigate(()=>win().history.back(),()=>!!query('#train-datas'),{push:false});
    assert(win().location.hash==='#train-datas','Back lost the independent training-data index');
    await change(()=>click('.docs-sidebar a[href="docs.html?task=libero_spatial-0"]'),()=>!!query('[data-task-demo]'));
    assert(!query('.training-demo-placeholder'),'Evaluation demonstration was replaced');
    await change(()=>click('.docs-sidebar a[href="docs.html#training-tasks"]'),()=>!!query('#training-tasks .base-task'));
    await navigate(()=>click('.site-header a[href="leaderboard.html"]'),()=>!!query('#rankings'));
    await navigate(()=>win().history.back(),()=>!!query('#training-tasks .base-task'),{push:false});
    assert(win().location.hash==='#training-tasks','Back lost the training index anchor');
  }],
  ['Training media autoplay, keep explicit pauses and release replaced recordings', async () => {
    await load('docs.html?training=libero_spatial-1');
    const base=query('[data-task-demo]');
    base.scrollIntoView({block:'center',behavior:'instant'});
    await waitFor(()=>base.videoWidth===640&&base.videoHeight===640&&!base.paused&&base.currentTime>0,'native training BASE playback');
    assert(base.playbackRate===1,'The already accelerated BASE recording was sped up twice');
    await change(()=>click('.docs-sidebar a[href="docs.html?train-data=S01"]'),()=>!!query('[data-training-gallery]'));
    const row=query('[data-training-row]');
    row.scrollIntoView({block:'start',behavior:'instant'});
    win().scrollBy(0,-120);
    row.focus({preventScroll:true});
    const clips=[...doc().querySelectorAll('[data-training-gallery] video')];
    await waitFor(()=>clips.some(v=>v.videoWidth===256&&v.videoHeight===256&&!v.paused&&v.currentTime>0),'compact training replay playback');
    const playing=clips.find(v=>!v.paused&&v.currentTime>0);
    for(let attempt=0;attempt<6;attempt++){
      playing.pause();
      await waitFor(()=>playing.paused);
      // Readiness and late autoplay events must not undo an explicit pause.
      await new Promise(resolve=>setTimeout(resolve,80));
      playing.dispatchEvent(new (win().Event)('canplay'));
      await new Promise(resolve=>setTimeout(resolve,80));
      assert(playing.paused,'Autoplay undid an explicit pause');
      await playing.play();
      await waitFor(()=>!playing.paused,'manual replay resume');
    }
    assert(clips.every(v=>v.playbackRate===1&&v.muted),'Training galleries must retain their original 20 fps speed');
    const start=row.scrollLeft;
    row.blur();
    await waitFor(()=>Math.abs(row.scrollLeft-start)>3,'training gallery motion');
    await change(()=>click('.docs-sidebar a[href="docs.html?training=libero_object-0"]'),()=>query('[data-task-demo]')?.src.includes('libero_object-0'));
    assert(clips.every(v=>!v.isConnected&&v.paused&&!v.getAttribute('src')),'Old gallery videos retained playback buffers');
    assert(doc().documentElement.scrollWidth<=win().innerWidth,'Media overflows the viewport');
  }],
  ['Document directory, adjacent documents and Overview update without history noise', async () => {
    await load('docs.html?perturbation=S01');
    const sidebar = query('.docs-sidebar');
    const group = [...doc().querySelectorAll('.doc-nav-group details')].find(el => el.querySelector('summary').textContent === 'Environment');
    group.open = true;
    await change(() => click('.docs-sidebar a[href*="perturbation=S02"]'), () => query('h1')?.textContent === 'Receiver planar pose');
    assert(query('.docs-sidebar') === sidebar && group.open, 'Directory or expanded group was lost');
    await change(() => click('.doc-pagination a:last-child'), () => query('h1')?.textContent === 'Receiver or support height');
    await change(() => click('.docs-sidebar a[href="docs.html"]'), () => !!query('#scoring'));
    assert(query('#taxonomy').textContent.includes('S01'), 'Domain ID definitions are missing from Document');
  }],
  ['Back returns directly to the filtered leaderboard; Forward restores the final task', async () => {
    await load('leaderboard.html?type=Mainstream+VLA&sort=environment&order=desc#rankings');
    const previous = win().location.href;
    click('a[aria-label="View OpenVLA-OFT_m details"]');
    await waitFor(() => !!query('.nav-item'));
    await change(() => click('.nav-item[href*="perturbation=S01"]'), () => query('.nav-item.active')?.textContent.includes('S01'));
    await change(() => click('.nav-item[href*="perturbation=S02"]'), () => query('#rollouts h2')?.textContent === 'Receiver planar pose');
    const finalSelection = win().location.href;
    win().history.back();
    await waitFor(() => win().location.href === previous && !!query('.leaderboard-table'));
    assert(query('[data-query="type"]').value === 'Mainstream VLA', 'Back lost the leaderboard filter');
    assert(query('[data-sort="environment"]').closest('th').getAttribute('aria-sort') === 'descending', 'Back lost the leaderboard sorting');
    win().history.forward();
    await waitFor(() => win().location.href === finalSelection && query('#rollouts h2')?.textContent === 'Receiver planar pose');
  }],
  ['Page background is shared and Report aligns with both Leaderboard sidebars', async () => {
    const saved = localStorage.getItem('libero-theme');
    const assertBackground = () => {
      assert(win().getComputedStyle(doc().body).backgroundColor === 'rgb(248, 250, 252)', 'Page should use the Report background');
    };
    const assertSidebar = () => {
      const sidebar = query('.toc').getBoundingClientRect();
      const content = query('#content').getBoundingClientRect();
      assert(Math.abs(sidebar.left - 24) < 1, 'Sidebar should start 24px from the viewport edge');
      assert(sidebar.right < content.left, 'Sidebar overlaps the centered content');
    };
    try {
      localStorage.setItem('libero-theme', 'light');
      await load('report.html');
      assertBackground();
      assertSidebar();
      await navigate(() => click('.site-nav a[href="leaderboard.html"]'), () => !!query('#rankings'));
      assertBackground();
      assertSidebar();
      await navigate(() => click('.benchmark-versions a[href$="?version=1"]'), () => !!query('#original-baselines'));
      assertSidebar();
      for (const path of ['index.html', 'docs.html', 'community.html']) {
        await load(path);
        assertBackground();
      }
    } finally {
      if (saved === null) localStorage.removeItem('libero-theme');
      else localStorage.setItem('libero-theme', saved);
    }
  }],
  ['Report section navigation follows the Leaderboard layout', async () => {
    await load('report.html');
    const desktop = !win().matchMedia('(max-width:1100px)').matches;
    const links = desktop ? '.toc a' : '.toc-mobile a';
    const viewportWidth = doc().documentElement.clientWidth;
    const content = query('#content').getBoundingClientRect();
    assert(Math.abs(content.left + content.right - viewportWidth) < 2, 'Report content is off-center');
    if (viewportWidth >= 1450) {
      assert(Math.abs(content.width - 1100) < 1, 'Report content should match its original desktop width');
    }
    assert(query('.resource-heading').firstElementChild?.matches('h1'), 'Report title should start the heading');
    assert(!query('.resource-heading nav'), 'Section links remain under the Report title');
    if (desktop) {
      assert(win().getComputedStyle(query('.toc')).position === 'sticky', 'Report sidebar is not sticky');
      assert(query('.toc').getBoundingClientRect().right < query('#content').getBoundingClientRect().left, 'Report sidebar is not to the left of the content');
    } else {
      assert(!query('.toc-mobile').open, 'The mobile directory should start closed');
      click('.toc-mobile summary');
      assert(query('.toc-mobile').open, 'The mobile directory did not open');
    }
    const targets = [...doc().querySelectorAll(links)].map(link => link.getAttribute('href'));
    assert(targets.join(',') === '#release,#research-index,#external-resources,#media-coverage', 'Report sections are missing or out of order');
    for (const target of targets) {
      click(`${links}[href="${target}"]`);
      await waitFor(() => win().location.hash === target && query(`.toc a[href="${target}"][aria-current="location"]`), target);
    }
    assert(doc().documentElement.scrollWidth <= win().innerWidth, 'Report overflows the viewport');
  }],
  ['Report and Community share navigation, preserve Back, and accept old Eval bookmarks', async () => {
    await load('report.html');
    const links = [...doc().querySelectorAll('.site-nav a')].map(a => a.textContent);
    assert(links.join(',') === 'Home,Document,Leaderboard,Report', 'Main navigation still includes Eval');
    assert(query('.site-links a').href === 'https://github.com/LIBERO-Pro-Team/LIBERO-Pro2.0', 'Code has the wrong repository');
    assert(query('a[aria-current="page"]').textContent === 'Report', 'Report active link is missing');
    assert(doc().querySelectorAll('.publication-row').length === 3, 'Both paper editions and LIBERO-Gen must be present');
    assert(query('#paper-libero-gen')?.textContent === 'Dismantling the Illusion of Vision-Language-Action Models Competence via Explicit Distributional Shifts', 'LIBERO-Gen paper title is missing');
    assert(query('[aria-label="LIBERO-Gen resources"] a[href="https://openreview.net/forum?id=R7vl47raSn"]'), 'LIBERO-Gen OpenReview link is missing');
    assert(query('[aria-label="LIBERO-Gen resources"] a[href="https://openreview.net/pdf?id=R7vl47raSn"]'), 'LIBERO-Gen paper link is missing');
    assert(query('[aria-label="LIBERO-Gen resources"] a[href*="citation_for_view=DmI6FusAAAAJ:0EnyYjriUFMC"]'), 'The supplied Google Scholar citation link is missing');
    assert(query('.publication-figure img')?.closest('a[href="https://arxiv.org/abs/2610.24587"]'), 'Report paper image links were not restored');
    assert(!query('.publication-version'), 'Report must not display Latest or Previous badges');
    assert(doc().documentElement.scrollWidth <= win().innerWidth, 'Report overflows the viewport');
    click('.site-links a[href="community.html"]');
    await waitFor(() => query('h1')?.textContent === 'Community' && query('a[aria-current="page"]')?.textContent === 'Community');
    assert(query('a[aria-current="page"]').textContent === 'Community', 'Community active link is missing');
    assert(doc().querySelectorAll('.community-section').length === 5, 'Community sections are missing');
    assert(query('#discord a[href="https://discord.gg/havRDWzs6"]'), 'Discord invitation link is missing');
    assert(query('#feishu img[src="assets/community/feishu-20261022.jpg"]'), 'Feishu invitation image is missing');
    assert(query('#qq img[src="assets/community/qq-20261022.jpg"]'), 'QQ invitation image is missing');
    assert([...doc().querySelectorAll('.community-invitation img')].every(image=>!image.closest('a')), 'Community QR images should not be clickable');
    assert(doc().documentElement.scrollWidth <= win().innerWidth, 'Community overflows the viewport');
    if (win().matchMedia('(max-width:760px)').matches) {
      click('.menu-button');
      assert(query('.site-nav').classList.contains('open'), 'Mobile menu failed to open');
      doc().dispatchEvent(new (win().KeyboardEvent)('keydown', {key:'Escape', bubbles:true}));
      assert(query('.menu-button').getAttribute('aria-expanded') === 'false', 'Escape failed to close the mobile menu');
      assert(doc().activeElement === query('.menu-button'), 'Escape did not return keyboard focus');
      click('.menu-button');
    }
    click('.site-nav a[href="report.html"]');
    await waitFor(() => query('h1')?.textContent === 'Report');
    win().history.back();
    await waitFor(() => query('h1')?.textContent === 'Community');
    await load('eval.html');
    await waitFor(() => win().location.pathname.endsWith('/report') && query('h1')?.textContent === 'Report');
  }],
];

let failed = 0;
const requested=new URLSearchParams(location.search).get('test');
const selectedTests=requested?tests.filter(([name])=>name.includes(requested)):tests;
for (const [name, run] of selectedTests) {
  const item = document.createElement('li');
  try {
    await run();
    item.className = 'pass';
    item.textContent = 'PASS: ' + name;
  } catch (error) {
    failed++;
    item.className = 'fail';
    item.textContent = 'FAIL: ' + name + ' — ' + error.message;
  }
  report.append(item);
}
document.querySelector('#status').textContent = `${selectedTests.length - failed}/${selectedTests.length} passed; ${failed} failed.`;
