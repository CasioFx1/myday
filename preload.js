const {contextBridge,ipcRenderer}=require('electron');
const api={};for(const n of['info','hide','quit','top','auto','sky','island','size','drag','up-get','up-check','up-apply','dock','eq','shot-put','shot-get','shot-del','img-read','img-copy','img-open','img-save','grab','notif','notify','sent','local-get','local-set','local-archive','cfg-get','cfg-set'])api[n]=(...a)=>ipcRenderer.invoke(n,...a);
api.onShot=f=>ipcRenderer.on('shot',(e,d)=>f(d));
api.onUpdate=f=>ipcRenderer.on('update',(e,d)=>f(d));
api.onNew=f=>ipcRenderer.on('new-note',()=>f());
contextBridge.exposeInMainWorld('mujden',api);
