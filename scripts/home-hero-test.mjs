import assert from 'node:assert/strict';
import {bindHomeMotion} from '../assets/home.js';

const fixtures=[];
const handlers=new Map();
const on=(key,callback)=>handlers.set(key,[...(handlers.get(key)||[]),callback]);
const emit=(key,event)=>handlers.get(key)?.forEach(callback=>callback(event));
const preference={matches:false,addEventListener(type,callback){on('preference',callback);},removeEventListener(){}};
const videos=Array.from({length:24},(_,i)=>({
  dataset:{src:`clip-${i}.mp4`},paused:true,plays:0,src:'',muted:false,
  getAttribute(name){return name==='src'?this.src:null;},
  getBoundingClientRect(){return {left:i*50};},
  play(){this.paused=false;this.plays++;return Promise.resolve();},
  pause(){this.paused=true;}
}));
const root={dataset:{},querySelectorAll(){return videos;}};
globalThis.document={hidden:false,querySelector(){return root;},querySelectorAll(){return [];},addEventListener(type,callback){on(type,callback);}};
globalThis.matchMedia=query=>query.includes('reduced-motion')?preference:{matches:false,addEventListener(){},removeEventListener(){}};
Object.defineProperty(globalThis,'navigator',{value:{connection:{saveData:false,addEventListener(type,callback){on('connection',callback);}}},configurable:true});
globalThis.IntersectionObserver=class {
  constructor(callback,options){this.callback=callback;this.options=options;this.targets=[];fixtures.push(this);}
  observe(target){this.targets.push(target);}
  disconnect(){}
};
globalThis.ResizeObserver=class {observe(){}disconnect(){}};
globalThis.window={IntersectionObserver:globalThis.IntersectionObserver};
globalThis.requestAnimationFrame=()=>1;
globalThis.cancelAnimationFrame=()=>{};

const cleanup=bindHomeMotion();
const sectionObserver=fixtures.find(o=>o.targets.includes(root));
const clipObserver=fixtures.find(o=>o.targets.includes(videos[0]));
sectionObserver.callback([{target:root,isIntersecting:true}]);
clipObserver.callback(videos.map(target=>({target,isIntersecting:true,intersectionRatio:1})));
assert.equal(videos.filter(v=>!v.paused).length,24,'Every visible tile, including the left half, must play');
assert.equal(clipObserver.options?.root??null,null,'Use the viewport, not the taller hero section, for visibility');
assert(videos.every(v=>v.plays===1));
clipObserver.callback([{target:videos[0],isIntersecting:false,intersectionRatio:0}]);
assert(videos[0].paused,'Offscreen video must pause');
assert(videos.slice(1).every(v=>!v.paused));
sectionObserver.callback([{target:root,isIntersecting:false}]);
assert(videos.every(v=>v.paused),'Leaving the hero must pause all videos');
sectionObserver.callback([{target:root,isIntersecting:true}]);
preference.matches=true;
emit('preference',{matches:true});
assert(videos.every(v=>v.paused),'Reduced motion must pause videos');
emit('preference',{matches:false});
navigator.connection.saveData=true;emit('connection');
assert(videos.every(v=>v.paused),'Data Saver must pause videos');
navigator.connection.saveData=false;emit('connection');
document.hidden=true;emit('visibilitychange');
assert(videos.every(v=>v.paused),'Hidden tabs must pause videos');
document.hidden=false;emit('visibilitychange');
assert(videos.slice(1).every(v=>!v.paused),'Visible videos must resume');
cleanup();
assert(videos.every(v=>v.paused),'Route cleanup must release all playback');
console.log('PASS: 24 visible tiles play across both halves; viewport visibility and cleanup pause offscreen media.');
