import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {rolloutMediaPaths,hfMediaRoot,cloudroboMediaRoot,pi0MediaRoot,light3MediaRoot,paravlaMediaRoot,noeMediaRoot,fiMediaRoot,ncmMediaRoot,insightosMediaRoot,retestMediaRoot,oftPlusMediaRoot,completedMediaRoot,openvlaMediaRoot,noraMediaRoot,worldvlaMediaRoot,riptVlaMediaRoot,gcwmMediaRoot,cloudroboRetestMediaRoot} from '../assets/rollout-media.js';
import {trainingMediaPaths} from '../assets/training-media.js';
import {baseScore, summaryScore, deltaScore} from '../assets/scores.js';
const read = name => JSON.parse(fs.readFileSync(new URL('../data/'+name+'.json',import.meta.url),'utf8'));
const {categories,perturbations}=read('catalogue');
const {models}=read('results');
const evaluationUpdates=JSON.parse(fs.readFileSync(new URL('./evaluation-updates.json',import.meta.url),'utf8'));
const {tasks}=read('tasks');
const retestedTask=(model,task,direction)=>[retestMediaRoot,oftPlusMediaRoot,completedMediaRoot,openvlaMediaRoot,noraMediaRoot,worldvlaMediaRoot,riptVlaMediaRoot,cloudroboRetestMediaRoot].some(root=>rolloutMediaPaths(model,task,direction)?.src.startsWith(root));
const retestedCell=(model,suite,direction)=>{
  const suiteTasks=tasks.filter(task=>task.suite===suite);
  return suiteTasks.length>0&&suiteTasks.every(task=>retestedTask(model,task.id,direction));
};
const training=read('training-tasks');
const trainingMedia=read('training-media');
const assets=read('model-assets');
const profiles=read('model-profiles');
const designs=read('task-designs').tasks;
const people=read('people');
const privateArg=process.argv.indexOf('--private-data');
assert(privateArg<0||process.argv[privateArg+1],'--private-data requires a directory');
const privateRoot=privateArg<0?null:path.resolve(process.argv[privateArg+1]);
const manifestArg=process.argv.indexOf('--task-manifest');
assert(manifestArg<0||process.argv[manifestArg+1],'--task-manifest requires a file');
const publishedTasks=manifestArg<0?null:JSON.parse(fs.readFileSync(process.argv[manifestArg+1],'utf8')).tasks;
// Legacy manifests use D20/D21 for the public D19/D20 pair.
const legacyCaseIds=publishedTasks?.some(entry=>entry.case_id==='D21');
const readPrivate=name=>JSON.parse(fs.readFileSync(path.join(privateRoot,'data',name+'.json'),'utf8'));
const completed=privateRoot?readPrivate('completed-evaluations-2026-10-08'):null;
const worldCompleted=privateRoot?readPrivate('worldvla-completed-2026-11-03'):null;
const cloudCompleted=privateRoot?readPrivate('cloudrobo-wm-completed-2026-11-11'):null;
const sheet=privateRoot?readPrivate('sheet-success-rates'):null;
const taskModels=['NCM R0.1','Fi-1-Preview','GCWM-TCAM','Noe-0-Preview','ParaVLA','SimVLA','OpenVLA','OpenVLA-OFT_w','OpenVLA-OFT_m','OpenVLA-OFT+','RIPT-VLA','NORA','UniVLA','π0-FAST','π0','WorldVLA','CloudRobo-WM'];
const avg=vs=>vs.length?vs.reduce((a,b)=>a+b,0)/vs.length:null;
const close=(actual,expected)=>assert(Math.abs(actual-expected)<1e-10,`${actual} != ${expected}`);
assert.equal(models.length,26);assert.equal(tasks.length,8);assert.equal(perturbations.length,42);
assert.equal(new Set(models.map(m=>m.id)).size,models.length);
assert.deepEqual(models.filter(m=>m.granularity==='task').map(m=>m.name).sort(),taskModels.sort());
assert(models.some(m=>m.id==='worldvla'&&m.name==='WorldVLA'));
const sortedCases=cases=>[...cases].sort((a,b)=>JSON.stringify([a.suite,a.taskId,a.direction]).localeCompare(JSON.stringify([b.suite,b.taskId,b.direction])));
if(privateRoot){
  const priorModels=readPrivate('completed-evaluations-2026-10-04').models;
  for(const prior of priorModels)assert.deepEqual(sortedCases(completed.models.find(m=>m.model===prior.model).cases),sortedCases(prior.cases),'Private case counts changed');
}
assert.equal(new Set(perturbations.map(p=>p.id)).size,42);
assert.deepEqual(perturbations.filter(p=>p.mode==='static').map(p=>p.id),Array.from({length:22},(_,i)=>`S${String(i+1).padStart(2,'0')}`));
assert.deepEqual(perturbations.filter(p=>p.mode==='dynamic').map(p=>p.id),Array.from({length:20},(_,i)=>`D${String(i+1).padStart(2,'0')}`));
assert.equal(perturbations.find(p=>p.id==='D19').sourceId,'D20');
assert.equal(perturbations.find(p=>p.id==='D20').sourceId,'D21');
assert.equal(perturbations.find(p=>p.id==='S06').category,'environment');
assert.equal(new Set(categories.flatMap(c=>[...c.static,...c.dynamic])).size,42);
for(const p of perturbations){
  assert(categories.find(c=>c.id===p.category)[p.mode].includes(p.id));
  assert(fs.existsSync(new URL('../'+p.image,import.meta.url)));
}
assert.deepEqual(tasks.map(t=>t.id),['libero_spatial-0','libero_spatial-8','libero_object-1','libero_object-8','libero_goal-3','libero_goal-6','libero_10-5','libero_10-8']);
assert.deepEqual(Object.keys(training).sort(),['source','summary','tasks']);
assert.equal(training.source.dataset,'https://huggingface.co/datasets/zhouxueyang/LIBERO-Pro2.0-Train');
assert.match(training.source.revision,/^[a-f0-9]{40}$/);
assert.deepEqual(training.summary,{tasks:32,instances:1349,demonstrations:40470,uniqueSourceTrajectories:37396,demonstrationsPerInstance:30});
assert.equal(training.tasks.length,32);
assert.equal(new Set(training.tasks.map(t=>t.id)).size,32);
assert(!training.tasks.some(t=>tasks.some(e=>e.id===t.id)),'Training and held-out tasks must be disjoint');
const trainingSuites={libero_spatial:{ids:[1,2,3,4,5,6,7,9],instances:338},libero_object:{ids:[0,2,3,4,5,6,7,9],instances:344},libero_goal:{ids:[0,1,2,4,5,7,8,9],instances:323},libero_10:{ids:[0,1,2,3,4,6,7,9],instances:344}};
for(const [suite,expected] of Object.entries(trainingSuites)){
  const entries=training.tasks.filter(t=>t.suite===suite);
  assert.deepEqual(entries.map(t=>t.taskId),expected.ids,`Incorrect training split for ${suite}`);
  assert.equal(entries.reduce((n,t)=>n+t.variations.length,0),expected.instances);
}
for(const t of training.tasks){
  assert.deepEqual(Object.keys(t).sort(),['id','instruction','predicates','suite','suiteName','taskId','variations']);
  assert.equal(t.id,`${t.suite}-${t.taskId}`);
  assert(t.instruction&&t.predicates.length&&t.predicates.every(p=>/^\([^()]+\)$/.test(p)));
  assert(t.variations.includes('BASE'));
  assert.equal(new Set(t.variations).size,t.variations.length);
  assert(t.variations.every(id=>id==='BASE'||perturbations.some(p=>p.id===id)),'Use public perturbation IDs');
}
const trainingExceptions={S02:29,S03:31,S04:26,S05:30,S09:31,D02:29,D03:29,D05:30,D13:31,D17:30,D18:29};
for(const p of perturbations)assert.equal(training.tasks.filter(t=>t.variations.includes(p.id)).length,trainingExceptions[p.id]??32,`Training coverage differs from the public release for ${p.id}`);
assert.equal(training.tasks.reduce((n,t)=>n+t.variations.length,0),training.summary.instances);
assert.equal(training.summary.instances*training.summary.demonstrationsPerInstance,training.summary.demonstrations);
assert.deepEqual(Object.keys(trainingMedia).sort(),['base','perturbations']);
assert.deepEqual(Object.keys(trainingMedia.base).sort(),training.tasks.map(t=>t.id).sort());
assert.deepEqual(Object.keys(trainingMedia.perturbations).sort(),perturbations.map(p=>p.id).sort());
const verifyHfMedia=file=>{
  const root=[hfMediaRoot,cloudroboMediaRoot,pi0MediaRoot,light3MediaRoot,paravlaMediaRoot,noeMediaRoot,fiMediaRoot,ncmMediaRoot,insightosMediaRoot,retestMediaRoot,oftPlusMediaRoot,completedMediaRoot,openvlaMediaRoot,noraMediaRoot,worldvlaMediaRoot,riptVlaMediaRoot,gcwmMediaRoot,cloudroboRetestMediaRoot].find(root=>file.startsWith(root));
  assert(root,'Media must use a pinned public Hugging Face revision');
  const relative=file.slice(root.length);
  assert(/^assets\/[a-zA-Z0-9_./-]+\.(mp4|webp)$/.test(relative)&&!relative.split('/').includes('..'),'Invalid media path');
  if(process.env.LIBERO_HF_MEDIA_ROOT)assert(fs.statSync(path.join(process.env.LIBERO_HF_MEDIA_ROOT,relative)).size>0,`Missing Hugging Face media ${relative}`);
};
const verifyTrainingMedia=(media,task,perturbation)=>{
  assert.deepEqual(media,trainingMediaPaths(task,perturbation),'Unexpected training media URL');
  for(const file of Object.values(media))verifyHfMedia(file);
};
for(const task of training.tasks)verifyTrainingMedia(trainingMedia.base[task.id],task.id,'BASE');
for(const p of perturbations){
  const clips=trainingMedia.perturbations[p.id];
  const supported=training.tasks.filter(task=>task.variations.includes(p.id)).map(task=>task.id).sort();
  assert(clips.length>0&&clips.length<=supported.length,'Training galleries must contain a nonempty selection from the released pairs');
  assert.equal(new Set(clips.map(clip=>clip.task)).size,clips.length,'Visual loop copies must not be counted as distinct trajectories');
  for(const clip of clips){
    assert.deepEqual(Object.keys(clip).sort(),['poster','src','task'],'Only display paths and task identities belong in the public index');
    assert(training.tasks.find(t=>t.id===clip.task)?.variations.includes(p.id),'Incorrect training task/perturbation pairing');
    verifyTrainingMedia({src:clip.src,poster:clip.poster},clip.task,p.id);
  }
}
assert.equal(trainingMediaPaths('../private'),null);
assert.equal(trainingMediaPaths('libero_spatial-1','D21'),null);
assert.equal(trainingMediaPaths('libero_spatial-1','S01?redirect=1'),null);
assert.deepEqual(Object.keys(designs).sort(),tasks.map(t=>t.id).sort(),'Every task needs a design document');
for(const task of tasks){
  assert(designs[task.id].predicates.length,'Every task needs its BASE success condition');
  for(const extension of ['mp4','webp'])assert(fs.existsSync(new URL(`../assets/rollouts/base/${task.id}.${extension}`,import.meta.url)),`Missing nominal demonstration for ${task.id}`);
  if(publishedTasks){
    const supported=new Set(publishedTasks.filter(entry=>entry.suite===task.suite&&entry.base_task_id===task.taskId).map(entry=>entry.case_id));
    const excluded=perturbations.filter(p=>!supported.has(legacyCaseIds ? p.sourceId||p.id : p.id)).map(p=>p.id);
    assert.deepEqual([...designs[task.id].excluded].sort(),excluded.sort(),`Incomplete or incorrect perturbation support for ${task.id}`);
  }
  for(const id of designs[task.id].excluded){
    assert(perturbations.some(p=>p.id===id));
    assert(models.every(m=>!m.taskRates.some(c=>c.task===task.id&&c.direction===id)),`Inapplicable ${task.id}/${id} has a displayed rate`);
  }
}
assert(designs['libero_10-8'].predicates.includes('Turnon(flat_stove_1)'));
for(const institution of people.affiliations){
  assert(/^assets\/institutions\/[\w./-]+\.(svg|png|webp|jpg)$/.test(institution.logo)&&!institution.logo.includes('..'));
  assert(fs.existsSync(new URL('../'+institution.logo,import.meta.url)),'Use actual institution image assets');
  assert(/^https:\/\//.test(institution.source),'Preserve the official logo source');
}
for(const author of people.authors)for(const id of author.affiliations||[])assert(people.affiliations.some(a=>a.id===id));
for(const m of models){
  assert.deepEqual(Object.keys(m).sort(),['id','name','type','scores','cells','taskRates','updated','granularity',...(m.reportedScores?['reportedScores']:[]),...(m.baseEvaluation?['baseEvaluation']:[]),...(m.evaluation?['evaluation']:[])].sort(),'Unexpected public model fields');
  assert(profiles[m.id]?.description&&/^https:\/\//.test(profiles[m.id].source),`Missing sourced model introduction ${m.id}`);
  assert(profiles[m.id].team?.trim(),`Missing model team ${m.id}`);
  assert.equal(new URL(profiles[m.id].teamSource).protocol,'https:',`Missing official team source ${m.id}`);
  assert.equal(m.scores.static.cells,87);assert.equal(m.scores.dynamic.cells,80);
  assert.equal(new Set(m.cells.map(c=>c.suite+'/'+c.direction)).size,m.cells.length);
  assert(m.scores.base===null||(Number.isFinite(m.scores.base)&&m.scores.base>=0&&m.scores.base<=1));
  assert.deepEqual(Object.keys(m.scores.baseSuites).sort(),['libero_10','libero_goal','libero_object','libero_spatial']);
  const baseSuites=Object.values(m.scores.baseSuites);
  assert(baseSuites.every(rate=>rate===null||(Number.isFinite(rate)&&rate>=0&&rate<=1)));
  const availableBaseSuites=baseSuites.filter(Number.isFinite);
  if(availableBaseSuites.length)close(m.scores.base,avg(availableBaseSuites));
  else assert.equal(m.scores.base,null,'Missing suite scores must stay missing');
  assert(m.cells.every(c=>c.direction!=='BASE'),'Do not distribute unrendered nominal suite records');
  close(m.scores.overall,avg(m.cells.filter(c=>c.direction!=='BASE').map(c=>c.rate)));
  for(const mode of ['static','dynamic']){
    const group=perturbations.filter(p=>p.mode===mode).map(p=>p.id);
    close(m.scores[mode].average,avg(m.cells.filter(c=>group.includes(c.direction)).map(c=>c.rate)));
    for(const category of categories){close(m.scores[mode].categories[category.id],avg(m.cells.filter(c=>category[mode].includes(c.direction)).map(c=>c.rate)));}
  }
  assert(m.cells.every(c=>c.rate>=0&&c.rate<=1));
  for(const cell of m.cells)assert.deepEqual(Object.keys(cell).sort(),['direction','rate','suite']);
  assert.equal(new Set(m.taskRates.map(c=>c.task+'/'+c.direction)).size,m.taskRates.length);
  for(const rate of m.taskRates){
    assert.deepEqual(Object.keys(rate).sort(),['direction','rate','task']);
    assert(tasks.some(t=>t.id===rate.task)&&(perturbations.some(p=>p.id===rate.direction)||rate.direction==='BASE'));
    assert(Number.isFinite(rate.rate)&&rate.rate>=0&&rate.rate<=1);
  }
  const baseRates=m.taskRates.filter(c=>c.direction==='BASE');
  assert(baseRates.length===0||baseRates.length===tasks.length,'When reported, require all eight task-level Base rates');
  for(const suite of Object.keys(m.scores.baseSuites)){
    const suiteRates=baseRates.filter(c=>c.task.startsWith(suite+'-'));
    if(suiteRates.length)close(m.scores.baseSuites[suite],avg(suiteRates.map(c=>c.rate)));
  }
  assert.equal(m.taskRates.length-baseRates.length,m.granularity==='task'?331:0,'Keep only available, displayed perturbation rates');
  if(!privateRoot || m.evaluation)continue;
  const raw=[...completed.models,...worldCompleted.models,...cloudCompleted.models].find(c=>c.model===m.name);
  if(raw){
    assert.equal(m.cells.length,167);
    assert.equal(raw.completedEpisodes,10170);
    const nominalSuites=[...new Set(raw.cases.filter(c=>c.direction==='BASE').map(c=>c.suite))];
    close(m.scores.base,avg(nominalSuites.map(suite=>{
      const cases=raw.cases.filter(c=>c.direction==='BASE'&&c.suite===suite);
      return cases.reduce((sum,c)=>sum+c.successes,0)/cases.reduce((sum,c)=>sum+c.episodes,0);
    })));
    assert.equal(m.updated,m.id==='cloudrobo-wm'?'2026-11-11':m.id==='worldvla'?'2026-11-03':'2026-10-08');
    for(const c of m.taskRates){
      if(retestedTask(m.id,c.task,c.direction))continue;
      const task=tasks.find(t=>t.id===c.task),internal=perturbations.find(p=>p.id===c.direction)?.sourceId||'BASE';
      const source=raw.cases.find(r=>r.suite===task.suite&&r.taskId===task.taskId&&r.direction===internal);
      assert(source);close(c.rate,source.successes/source.episodes);
    }
    // Independently pool original internal-ID counts and check every public cell.
    for(const cell of m.cells){
      if(retestedCell(m.id,cell.suite,cell.direction))continue;
      const internal=perturbations.find(p=>p.id===cell.direction)?.sourceId||'BASE';
      const cases=raw.cases.filter(c=>c.suite===cell.suite&&c.direction===internal);
      close(cell.rate,cases.reduce((s,c)=>s+c.successes,0)/cases.reduce((s,c)=>s+c.episodes,0));
    }
  } else {
    assert.equal(m.taskRates.length,0,'Do not infer task rates from suite rates');
    const nominal=avg(sheet.cells.filter(c=>c.model===m.name&&c.direction==='BASE').map(c=>c.rate));
    if(nominal===null)assert.equal(m.scores.base,null);else close(m.scores.base,nominal);
    for(const cell of m.cells){if(retestedCell(m.id,cell.suite,cell.direction))continue;const raw=sheet.cells.find(c=>c.model===m.name&&c.suite===cell.suite&&c.direction===cell.direction);assert(raw);close(cell.rate,raw.rate);}
  }
}
// Independently transcribed active release tables; verify all 306 summary values.
const paper=JSON.parse(fs.readFileSync(new URL('./paper-scores.json',import.meta.url),'utf8'));
assert.equal(paper.rows.length,34);
assert.equal(models.filter(m=>m.reportedScores).length,17);
for(const row of paper.rows){
  const model=models.find(m=>m.id===row.id);assert(model?.reportedScores);
  assert.deepEqual(Object.keys(model.reportedScores).sort(),['base','dynamic','static']);
  const summary=model.reportedScores[row.mode];
  assert.deepEqual(Object.keys(summary).sort(),['average','categories','delta']);
  assert.deepEqual(Object.keys(summary.categories).sort(),categories.map(c=>c.id).sort());
  const actual={...summary.categories,average:summary.average,base:model.reportedScores.base,delta:summary.delta};
  for(const [field,value] of Object.entries(actual)){
    assert(Number.isFinite(value));
    if(field!=='base'&&evaluationUpdates[row.id]?.reportedScores)continue;
    assert.equal((value*100).toFixed(1),row[field].toFixed(1),`${row.id}/${row.mode}/${field} differs from release paper`);
  }
}
for(const [id,update] of Object.entries(evaluationUpdates)){
  const model=models.find(m=>m.id===id);assert(model);
  for(const [key,value] of Object.entries(update))assert.deepEqual(model[key],value);
  if(model.baseEvaluation){
    assert.deepEqual(Object.keys(model.baseEvaluation).sort(),['rate','evaluatedAt','taskCount','trialsPerTask'].sort());
    close(baseScore(model),model.scores.base);
    assert.equal(model.baseEvaluation.taskCount,8);
    assert.equal(model.baseEvaluation.trialsPerTask,id==='fi-1-preview'?1:30);
  }
  if(update.reportedScores){
    for(const mode of ['static','dynamic']){
      close(summaryScore(model,mode).average,model.scores[mode].average);
      assert.deepEqual(summaryScore(model,mode).categories,model.scores[mode].categories);
      close(deltaScore(model,mode),model.scores[mode].average-baseScore(model));
    }
  }
  if(model.evaluation){
    if(id==='pi0')assert.deepEqual(model.evaluation,{evaluatedAt:'2026-11-21',plannedTrials:10170,validTrials:10169,invalidTrials:1,videoCount:339,
      exclusions:[{task:'libero_10-5',direction:'D19',validTrials:29,plannedTrials:30,reason:'Joint-limit constraint'}]});
    if(id==='pi0')close(baseScore(model),202/240);
    if(id==='ncm-r0-1'){
      assert.equal(model.evaluation.separateVideoRun,true);
      assert.equal(model.evaluation.validTrials,10170);
      close(baseScore(model),229/240);
      close(model.scores.overall,0.6949101796407186);
      close(model.scores.static.average,0.6904214559386973);
      close(model.scores.dynamic.average,0.6997916666666667);
    }
    assert.equal(model.evaluation.validTrials+model.evaluation.invalidTrials,339*model.baseEvaluation.trialsPerTask);
    if(id==='fi-1-preview'||id==='ncm-r0-1'){
      assert.equal(model.evaluation.independentlyRetested,false);
      assert.equal(model.evaluation.videoCount,339);
      assert.equal(model.taskRates.filter(c=>c.direction==='BASE').length,8);
    }
    close(summaryScore(model,'static').average,model.scores.static.average);
    close(summaryScore(model,'dynamic').average,model.scores.dynamic.average);
    for(const mode of ['static','dynamic'])close(deltaScore(model,mode),model.scores[mode].average-model.scores.base);
    for(const cell of model.cells){
      const rates=model.taskRates.filter(r=>r.task.startsWith(cell.suite+'-')&&r.direction===cell.direction);
      const weights=rates.map(r=>model.evaluation.exclusions.find(e=>e.task===r.task&&e.direction===r.direction)?.validTrials??model.baseEvaluation.trialsPerTask);
      close(cell.rate,rates.reduce((sum,r,i)=>sum+r.rate*weights[i],0)/weights.reduce((a,b)=>a+b,0));
    }
  }else if(model.baseEvaluation){
    assert.equal(deltaScore(model,'static'),null);
    assert.equal(deltaScore(model,'dynamic'),null);
  }
}
assert.equal(baseScore(models.find(m=>m.id==='nora')),models.find(m=>m.id==='nora').scores.base);
const cloud=models.find(m=>m.id==='cloudrobo-wm');
assert(cloud&&cloud.name==='CloudRobo-WM'&&cloud.type==='World Action Models');
close(cloud.scores.base,239/240);
close(cloud.scores.static.average,0.7733716475095785);
close(cloud.scores.dynamic.average,0.843125);
close(cloud.scores.overall,0.8067864271457085);
for(const cell of cloud.cells){
  const rates=cloud.taskRates.filter(r=>r.task.startsWith(cell.suite+'-')&&r.direction===cell.direction);
  assert(rates.length>0);close(cell.rate,avg(rates.map(r=>r.rate)));
}
// Independent displayed-value controls transcribed from the supplied paper table.
for(const [name,s,d] of [['OpenVLA-OFT',58.9,64.6],['Lingbot-VA',68.7,81.8],['MolmoAct2',71.2,76.9],['Cosmos Policy',70.8,72.2],['FastWAM',55.9,70.1]]){
  const m=models.find(m=>m.name===name);
  if(evaluationUpdates[m.id]?.scores)continue;
  assert.equal((m.scores.static.average*100).toFixed(1),s.toFixed(1));assert.equal((m.scores.dynamic.average*100).toFixed(1),d.toFixed(1));
}
for(const name of ['news','leaderboard-news']){
  const announcements=read(name).entries;
  for(const [index,entry] of announcements.entries()){
    assert(/^\d{4}-\d{2}-\d{2}$/.test(entry.date)&&Number.isFinite(Date.parse(entry.date)),`Invalid News date: ${entry.date}`);
    assert((entry.title||entry.text)?.trim(),'News entries need readable text');
    if(index)assert(announcements[index-1].date>=entry.date,'News must be newest first');
    if(entry.link){assert(entry.link.label?.trim());assert(['https:','http:'].includes(new URL(entry.link.url).protocol),'News links must use HTTP(S)');}
    if(entry.textAfterLink!==undefined)assert(typeof entry.textAfterLink==='string'&&entry.link,'News textAfterLink requires a link and plain text');
  }
}
const clips=read('home-rollouts').clips;
if(privateRoot){
  const internal=readPrivate('home-rollouts-internal').clips;
  assert.deepEqual(clips,internal.map(c=>({perturbation:c.perturbation,src:c.src,poster:c.poster})),'Home media changed during private metadata removal');
  for(const clip of internal){
    assert.equal(clip.rotationDegrees,180);
    assert(clip.duration>0&&/^[a-f0-9]{64}$/.test(clip.sourceSha256));
  }
}
assert.equal(clips.length,42);
assert.deepEqual(clips.map(c=>c.perturbation).sort(),perturbations.map(p=>p.id).sort());
for(const clip of clips){
  assert.deepEqual(Object.keys(clip).sort(),['perturbation','poster','src'],'Internal rollout metadata must stay private');
  for(const path of [clip.src,clip.poster])assert(fs.existsSync(new URL('../'+path,import.meta.url)),`Missing Home media ${path}`);
  for(const extension of ['mp4','webp'])assert(fs.existsSync(new URL(`../assets/rollouts/documents/${clip.perturbation}.${extension}`,import.meta.url)),`Missing mirrored Document demonstration for ${clip.perturbation}`);
}
const upcoming=read('upcoming-models');
assert.deepEqual(Object.keys(upcoming),['models'],'Upcoming models contain only public names and IDs');
assert(Array.isArray(upcoming.models));
assert.equal(new Set(upcoming.models.map(m=>m.id)).size,upcoming.models.length,'Duplicate upcoming models');
for(const model of upcoming.models){
  assert.deepEqual(Object.keys(model).sort(),['id','name'],'Do not publish internal evaluation plans');
  assert(/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(model.id)&&typeof model.name==='string'&&model.name.trim());
  assert(assets[model.id]&&/^https:\/\//.test(assets[model.id].source),'Upcoming models need a public provenance source');
  if(assets[model.id].kind==='pending'){
    assert.equal(assets[model.id].asset,null,'Unverified logos must not use unrelated imagery');
    continue;
  }
  assert(/^[\w-]+\.(webp|png|jpg|svg)$/.test(assets[model.id].asset));
  assert(fs.existsSync(new URL('../assets/models/'+assets[model.id].asset,import.meta.url)),'Missing upcoming model image');
}
const rollouts=read('model-rollouts');
const methods=read('agentic-results').models;
const galleryModels=[...models,...methods];
for(const id of [...galleryModels.map(m=>m.id),...methods.map(m=>m.modelProvider)]){
  assert(assets[id]?.asset,`Missing model image ${id}`);
  assert(fs.existsSync(new URL('../assets/models/'+assets[id].asset,import.meta.url)));
}
assert.deepEqual(Object.keys(rollouts),['models'],'Only public media mappings may be distributed');
assert(Object.keys(rollouts.models).length>0,'Model gallery index is empty');
const indexedMedia=[];
let remoteMediaCount=0;
for(const [model,gallery] of Object.entries(rollouts.models)){
  assert(galleryModels.some(m=>m.id===model),'Unknown rollout model');
  assert.deepEqual(Object.keys(gallery).sort(),tasks.map(t=>t.id).sort());
  const baseCount=tasks.filter(task=>gallery[task.id].BASE).length;
  assert(baseCount===8||(['openvla-oft-m','nora','worldvla','openvla','openvla-oft-w','openvla-oft-plus','univla','pi0-fast','fastwam','openvla-oft'].includes(model)&&baseCount===0),'Require all eight Base videos when supplied; perturbation-only releases must retain their actual coverage');
  let count=0;
  for(const task of tasks){
    const expected=[...(baseCount?['BASE']:[]),...perturbations.filter(p=>!designs[task.id].excluded.includes(p.id)).map(p=>p.id)];
    assert.deepEqual(Object.keys(gallery[task.id]).sort(),expected.sort(),`Missing or unsupported video: ${model}/${task.id}`);
    for(const [variant,media] of Object.entries(gallery[task.id])){
      assert.deepEqual(Object.keys(media).sort(),['poster','src'],'Do not publish internal video metadata');
      const expected=rolloutMediaPaths(model,task.id,variant);
      assert.deepEqual(media,expected,'Media must use the exact approved model/task/perturbation URL');
      for(const file of [media.src,media.poster]){
        verifyHfMedia(file);
        remoteMediaCount++;
      }
      count++;
    }
  }
  assert.equal(count,331+baseCount,'Each imported model must retain all 331 applicable perturbation videos');
}
assert.equal(remoteMediaCount,Object.values(rollouts.models).reduce((total,gallery)=>
  total+Object.values(gallery).reduce((count,clips)=>count+Object.keys(clips).length*2,0),0),
  'Every model video and poster must be served from the pinned Hugging Face repository');
assert.equal(rolloutMediaPaths('nora','../private','S01'),null);
assert.equal(rolloutMediaPaths('https://example.com','libero_spatial-0','S01'),null);
assert.equal(rolloutMediaPaths('nora','libero_spatial-0','S01?redirect=1'),null);
const mediaRoot=new URL('../assets/rollouts/models/',import.meta.url);
const actualMedia=fs.existsSync(mediaRoot)?fs.readdirSync(mediaRoot,{recursive:true,withFileTypes:true}).filter(entry=>entry.isFile()).map(entry=>path.relative(fileURLToPath(new URL('../',import.meta.url)),path.join(entry.parentPath||entry.path,entry.name)).replaceAll('\\','/')):[];
assert.deepEqual(actualMedia.sort(),indexedMedia.sort(),'Unexpected or unindexed public media files');
const publicFiles=['agentic-results','catalogue','home-rollouts','leaderboard-news','libero-pro-results','model-assets','model-profiles','model-rollouts','news','people','publication','results','task-designs','tasks','training-tasks','training-media','upcoming-models'];
const dataFiles=fs.readdirSync(new URL('../data/',import.meta.url),{recursive:true,withFileTypes:true}).filter(entry=>entry.isFile());
assert.deepEqual(dataFiles.map(entry=>entry.name).sort(),publicFiles.map(name=>name+'.json').sort(),'Only display data may be distributed');
for(const file of publicFiles)assert(!JSON.stringify(read(file)).match(/(?:[CD]:\\|\/data[0-9]*\/|PRIVATE KEY|ghp_|docs\.google\.com\/spreadsheets)/i));
assert(!/"(?:cases|successes|episodes|sourceRow|sourceColumn|seed|sourceSha256|outcome|archive)"\s*:/.test(JSON.stringify(read('results'))+JSON.stringify(read('agentic-results'))+JSON.stringify(read('home-rollouts'))),'Internal evaluation fields leaked');
for(const file of ['assets/app.js',...['index','docs','leaderboard','report','community','eval','findings','model','perturbation','task'].map(p=>p+'.html')]){
  const content=fs.readFileSync(new URL('../'+file,import.meta.url),'utf8');
  assert(!/href=["']data\/|\sdownload(?:[\s=>])/.test(content),`Data download link remains in ${file}`);
}
const officialRepository='https://github.com/LIBERO-Pro-Team/LIBERO-Pro2.0';
for(const page of ['index','docs','leaderboard','model','perturbation','task','findings','report','community']){
  const html=fs.readFileSync(new URL('../'+page+'.html',import.meta.url),'utf8');
  const projectLinks=html.match(/<nav class="site-links"[^>]*>([\s\S]*?)<\/nav>/)?.[1];
  const footer=html.match(/<footer\b[^>]*>([\s\S]*?)<\/footer>/)?.[1];
  assert(projectLinks?.includes(`href="${officialRepository}"`),`${page}: Code must use the official repository`);
  assert(footer?.includes(`href="${officialRepository}"`),`${page}: footer GitHub must use the official repository`);
  assert.equal(footer?.match(/<span>([^<]*)<\/span>/)?.[1],'LIBERO-Pro2.0',`${page}: footer brand`);
  const footerLinks=[...footer.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)].map(([,href,label])=>({href,label}));
  assert.deepEqual(footerLinks,[
    {href:officialRepository,label:'GitHub'},
    {href:'https://huggingface.co/datasets/zhouxueyang/LIBERO-Pro2.0-Eval',label:'Eval'},
    {href:'https://huggingface.co/datasets/zhouxueyang/LIBERO-Pro2.0-Train',label:'Train'}
  ],`${page}: footer must show only the three plain text links in order`);
  assert(!/<(?:svg|img|i)\b|Evaluation protocol|Sources|&nbsp;|\s\/\s/.test(footer),`${page}: no footer icons, old links or separators`);
  assert(!html.includes('https://github.com/Zxy-MLlab/LIBERO-Pro2.0'),`${page}: obsolete 2.0 repository link`);
}
const appSource=fs.readFileSync(new URL('../assets/app.js',import.meta.url),'utf8');
assert(appSource.includes(`class="repository-link" href="${officialRepository}"`),'Home repository link is outdated');
assert(appSource.includes('class="repository-name">LIBERO-Pro-Team/LIBERO-Pro2.0</span>'),'Home repository label is outdated');
assert(read('publication').bibtex.includes(`url = {${officialRepository}}`),'Citation must use the official repository');
const bibtex=read('publication').bibtex;
assert.equal((bibtex.match(/^@\w+\{/gm)||[]).length,2,'Citation must retain both paper editions');
assert(bibtex.indexOf('@misc{zhou2026liberopro2,')<bibtex.indexOf('@article{zhou2025liberopro,'),'Show the 2.0 citation before 1.0');
const earlierCitation=bibtex.slice(bibtex.indexOf('@article{zhou2025liberopro,'));
for(const field of [
  'title = {LIBERO-PRO: Towards Robust and Fair Evaluation of Vision-Language-Action Models Beyond Memorization}',
  'author = {Xueyang Zhou and Yangming Xu and Guiyao Tie and Yongchao Chen and Guowen Zhang and Duanfeng Chu and Pan Zhou and Lichao Sun}',
  'journal = {arXiv preprint arXiv:2510.03827}',
  'year = {2025}',
  'url = {https://arxiv.org/abs/2510.03827}'
])assert(earlierCitation.includes(field),'1.0 citation differs from the official README: '+field);
assert.equal(read('news').entries.find(entry=>entry.link?.label==='leaderboards')?.link.url,officialRepository,'News must link to the new repository without a missing anchor');
console.log('PASS: display-only fields; no snapshots or data download links; 26 models; 42 perturbations and Home clips; eight tasks; aggregate rates; paper controls; official repository links.'+(privateRoot?' Private source comparisons passed.':''));
