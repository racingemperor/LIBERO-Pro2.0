// Version-pinned public media, preserving the existing gallery coverage.
export const hfMediaRoot='https://huggingface.co/datasets/racingemperor/LIBERO-Pro-Videos/resolve/eeff29d265e62d6ea269fe75d5344b3cffc7b041/';
export const cloudroboMediaRoot='https://huggingface.co/datasets/racingemperor/LIBERO-Pro-Videos/resolve/7d1c811249101881ea5bf300ef38a06a4d12875d/';

export const pi0MediaRoot='https://huggingface.co/datasets/racingemperor/LIBERO-Pro-Videos/resolve/321de07e2922c2a8e837a6d6db8e6a3cf9d0ac23/';

export const light3MediaRoot='https://huggingface.co/datasets/racingemperor/LIBERO-Pro-Videos/resolve/033e374221938c196f67883555ba0f21386b800a/';

export const paravlaMediaRoot='https://huggingface.co/datasets/racingemperor/LIBERO-Pro-Videos/resolve/39024e2c285b71f5b967cc03d94701ed452684c2/';

export const insightosMediaRoot='https://huggingface.co/datasets/racingemperor/LIBERO-Pro-Videos/resolve/191a9a2cd4798b3466793990b32ae276553181cf/';

export const ncmMediaRoot='https://huggingface.co/datasets/racingemperor/LIBERO-Pro-Videos/resolve/9e69b62ab4de8e31b0936c6b3434405377aa86d5/';

export const fiMediaRoot='https://huggingface.co/datasets/racingemperor/LIBERO-Pro-Videos/resolve/70874c0372b9b3b3acd3e67c9ca7b44208217c1b/';

export const noeMediaRoot='https://huggingface.co/datasets/racingemperor/LIBERO-Pro-Videos/resolve/8e186c0693bf74e9f66a9c3b4ad6f2b3df40865c/';

export const retestMediaRoot='https://huggingface.co/datasets/racingemperor/LIBERO-Pro-Videos/resolve/214caa3efe2f6c406be32eb542040671a4533fb0/';
export const oftPlusMediaRoot='https://huggingface.co/datasets/racingemperor/LIBERO-Pro-Videos/resolve/4ff41ba4aed4b0a7d3f14135a15d013d4b550137/';
export const completedMediaRoot='https://huggingface.co/datasets/racingemperor/LIBERO-Pro-Videos/resolve/5906a7193f1d6a760cda236da154079b9909e676/';
export const openvlaMediaRoot='https://huggingface.co/datasets/racingemperor/LIBERO-Pro-Videos/resolve/5e2b4fceab6a257d21c32e4df8f2b3b9ba7ac433/';
export const noraMediaRoot='https://huggingface.co/datasets/racingemperor/LIBERO-Pro-Videos/resolve/695d1a3aef004623028e86c0a1a3b43d123fc761/';
export const worldvlaMediaRoot='https://huggingface.co/datasets/racingemperor/LIBERO-Pro-Videos/resolve/ca28caa6ef1af6c8474d7480e8920693ce627b1d/';
export const riptVlaMediaRoot='https://huggingface.co/datasets/racingemperor/LIBERO-Pro-Videos/resolve/ca28caa6ef1af6c8474d7480e8920693ce627b1d/';
export const gcwmMediaRoot='https://huggingface.co/datasets/racingemperor/LIBERO-Pro-Videos/resolve/2c55cb6ec08fb30cec1770f5da5c9f92d031748d/';
export const cloudroboRetestMediaRoot='https://huggingface.co/datasets/racingemperor/LIBERO-Pro-Videos/resolve/9afbc2cf3cf9308d40f714831da557b81b3e7613/';
const completedRetestModels=["openvla-oft-w","fastwam","univla","molmoact2","pi0-fast"];
const retestModels=["anchor-align","cosmos-policy","paravla","simvla","xvla","pi0","pi0-5","openvla-oft","openvla-oft-m","openvla-oft-plus","openvla-oft-w","fastwam","univla","molmoact2","pi0-fast","openvla","nora","worldvla","ript-vla","cloudrobo-wm"];
const retestVariants={"libero_10":["D02","D03","D07","D09","D10","D11","D12","D13","D16","S06","S07","S09","S10","S15","S16","S18"],"libero_goal":["D03","D09","D10","D11","D13","D16","S06","S07","S08","S18"],"libero_object":["D03","D09","D10","D11","D13","D16","S06","S07","S10","S11","S18"],"libero_spatial":["D03","D07","D08","D09","D10","D11","D12","D13","D16","S06","S07","S08","S10","S15","S16","S18"]};

export function rolloutMediaPaths(model, task, variant) {
  if(typeof model!=='string'||!/^[a-z0-9-]+$/.test(model)||
     typeof task!=='string'||!/^libero_(spatial|object|goal|10)-\d+$/.test(task)||
     typeof variant!=='string'||!/^(BASE|[SD]\d{2})$/.test(variant))return null;
  if(model==='gcwm-tcam'){
    const stem=`${gcwmMediaRoot}assets/rollouts/models/gcwm-tcam-20261211/${model}/${task}/${variant}`;
    return {src:stem+'.mp4',poster:stem+'.webp'};
  }
  if(retestModels.includes(model)&&retestVariants[task.replace(/-\d+$/,'')]?.includes(variant)){
    const root=model==='cloudrobo-wm'?cloudroboRetestMediaRoot:model==='worldvla'?worldvlaMediaRoot:model==='ript-vla'?riptVlaMediaRoot:model==='nora'?noraMediaRoot:model==='openvla'?openvlaMediaRoot:completedRetestModels.includes(model)?completedMediaRoot:model==='openvla-oft-plus'?oftPlusMediaRoot:retestMediaRoot;
    const stem=`${root}assets/rollouts/models/retest-20261204/${model}/${task}/${variant}`;
    return {src:stem+'.mp4',poster:stem+'.webp'};
  }
  const light3=["simvla","paravla"].includes(model);
  const directory=light3?'light3-test8-20261122/'+model:model==='pi0'?'pi0-test8-20261121':model==='pi0-5'&&variant!=='BASE'?'pi0-5-native640-20261029':model;
  const root=model==='insightos'?insightosMediaRoot:model==='ncm-r0-1'?ncmMediaRoot:model==='fi-1-preview'?fiMediaRoot:model==='noe-0-preview'?noeMediaRoot:model==='paravla'?paravlaMediaRoot:light3?light3MediaRoot:model==='pi0'?pi0MediaRoot:model==='cloudrobo-wm'?cloudroboMediaRoot:hfMediaRoot;
  const stem=`${root}assets/rollouts/models/${directory}/${task}/${variant}`;
  return {src:stem+'.mp4',poster:stem+'.webp'};
}
