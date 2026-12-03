// Version-pinned public media, preserving the existing gallery coverage.
export const hfMediaRoot='https://huggingface.co/datasets/racingemperor/LIBERO-Pro-Videos/resolve/eeff29d265e62d6ea269fe75d5344b3cffc7b041/';
export const cloudroboMediaRoot='https://huggingface.co/datasets/racingemperor/LIBERO-Pro-Videos/resolve/7d1c811249101881ea5bf300ef38a06a4d12875d/';

export const pi0MediaRoot='https://huggingface.co/datasets/racingemperor/LIBERO-Pro-Videos/resolve/321de07e2922c2a8e837a6d6db8e6a3cf9d0ac23/';

export const light3MediaRoot='https://huggingface.co/datasets/racingemperor/LIBERO-Pro-Videos/resolve/033e374221938c196f67883555ba0f21386b800a/';

export const paravlaMediaRoot='https://huggingface.co/datasets/racingemperor/LIBERO-Pro-Videos/resolve/39024e2c285b71f5b967cc03d94701ed452684c2/';

export const noeMediaRoot='https://huggingface.co/datasets/racingemperor/LIBERO-Pro-Videos/resolve/8e186c0693bf74e9f66a9c3b4ad6f2b3df40865c/';

export function rolloutMediaPaths(model, task, variant) {
  if(typeof model!=='string'||!/^[a-z0-9-]+$/.test(model)||
     typeof task!=='string'||!/^libero_(spatial|object|goal|10)-\d+$/.test(task)||
     typeof variant!=='string'||!/^(BASE|[SD]\d{2})$/.test(variant))return null;
  const light3=["simvla","paravla"].includes(model);
  const directory=light3?'light3-test8-20261122/'+model:model==='pi0'?'pi0-test8-20261121':model==='pi0-5'&&variant!=='BASE'?'pi0-5-native640-20261029':model;
  const root=model==='noe-0-preview'?noeMediaRoot:model==='paravla'?paravlaMediaRoot:light3?light3MediaRoot:model==='pi0'?pi0MediaRoot:model==='cloudrobo-wm'?cloudroboMediaRoot:hfMediaRoot;
  const stem=`${root}assets/rollouts/models/${directory}/${task}/${variant}`;
  return {src:stem+'.mp4',poster:stem+'.webp'};
}
