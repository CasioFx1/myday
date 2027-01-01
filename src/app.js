import {sync,czech,current,store,onDocs} from './db.js';
const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
// co se má právě teď ohlásit: [klíč, druh, položka]; zmeškané připomenutí přijde po zapnutí, dokud má smysl
export function due(docs,now,lead,sent){
  const out=[],done=new Set(sent);
  for(const[id,i]of Object.entries(docs)){
    if(i.type!=='date'||!/^\d{4}-\d\d-\d\d$/.test(i.date||''))continue;
    const[y,m,d]=i.date.split('-').map(Number),at=(D,h,n=0)=>new Date(y,m-1,d+D,h,n).getTime(),W=[['zitra',at(-1,18),at(0,0)]];if(i.goal)W.push(['cil',at(-7,8),at(-7,20)]);
    if(i.time){const[h,n]=i.time.split(':').map(Number),s=at(0,h,n);W.push(['brzy',s-lead*6e4,s])}else W.push(['dnes',at(0,8),at(0,20)]);
    for(const[k,from,to]of W){const key=[id,i.date,i.time||'',k].join('|');if(now>=from&&now<to&&!done.has(key)&&!((i.created||0)>from))out.push([key,k,i])}
  }
  return out;
}
const M=window.mujden,$=i=>document.getElementById(i);
document.addEventListener('DOMContentLoaded',()=>{
  $('pin').hidden=$('mini').hidden=false;$('mini').title='Zmenšit do pilulky';$('mini').setAttribute('aria-label','Zmenšit do pilulky');$('mini').onclick=()=>isl(true);
  const gear=document.createElement('button');gear.className='ic';gear.id='gear';gear.title='Nastavení';gear.setAttribute('aria-label','Nastavení');
  gear.innerHTML='<svg viewBox="0 0 24 24"><path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="3"/><circle cx="8" cy="17" r="3"/></svg>';$('pin').before(gear);
  let cfg=null;const dlg=$('set');gear.onclick=()=>dlg.showModal();$('setX').onclick=()=>dlg.close();
  const paint=i=>{$('pin').setAttribute('aria-pressed',i.top);$('sTop').checked=i.top;$('sAuto').checked=i.auto;document.body.style.setProperty('--sky',i.sky);$('sSky').value=Math.round((1-i.sky)*100);document.body.classList.toggle('isl',i.isl);$('sGrab').checked=i.grab;$('sDays').value=i.days;$('sDock').checked=i.dock;$('sNot').checked=i.notif;$('sNotBox').hidden=!i.notif;$('sLead').value=i.lead;cfg=i;$('ver').textContent='Verze '+i.version};
  M.info().then(paint);
  const isl=async v=>{if(v)document.body.classList.add('isl');paint(await M.island(v))};
  const ib=$('isl').querySelector('button');let moved=false;ib.onclick=()=>{if(!moved)isl(false)};
  addEventListener('pointerdown',e=>{
    moved=false;const t=e.target,pill=t.closest('#isl');
    if(e.button||!t.closest||(!pill&&t.closest('button,input,select,textarea,a,summary,li,dialog,#toast'))||(e.pointerType!=='mouse'&&!pill&&!t.closest('.bar')))return;
    const x=e.screenX,y=e.screenY;let on=false;
    const mv=m=>{if(m.pointerId!==e.pointerId||on||Math.hypot(m.screenX-x,m.screenY-y)<5)return;if(pill&&cfg?.dock)return;on=moved=true;document.body.classList.add('mv');try{document.body.setPointerCapture(e.pointerId)}catch{}M.drag(true,m.screenX-x,m.screenY-y)};
    const end=m=>{if(m.pointerId!==undefined&&m.pointerId!==e.pointerId)return;for(const[k,f]of L)removeEventListener(k,f);document.body.classList.remove('mv');if(on)M.drag(false)};
    const L=[['pointermove',mv],['pointerup',end],['pointercancel',end],['blur',end]];for(const[k,f]of L)addEventListener(k,f)});
  // text pilulky se bere z nástěnky, aby vždy seděl
  let fo=null;addEventListener('myday-focus',e=>{const was=!!fo;fo=e.detail;if(fo||was)sum()});addEventListener('myday-focus-end',e=>M.notify('Čas vypršel',e.detail+'\nDej si 5 minut pauzu.'));
  const sum=()=>{$('isl').classList.toggle('foc',!!fo);if(fo){ib.children[0].textContent=fo.clock+(fo.paused?' (pauza)':'');ib.children[1].textContent=fo.text;return}const n=document.querySelectorAll('#z-top .card:not(.due),#z-now .card').length+document.querySelectorAll('#z-top .due').length,d=[...document.querySelectorAll('#z-top .due,#z-now .due,#z-later .due')].sort((x,y)=>x.dataset.date<y.dataset.date?-1:1)[0];
    ib.children[0].textContent=n?n+(n===1?' lísteček':n<5?' lístečky':' lístečků')+' na dnes':'Na dnes hotovo';
    const t=d?.querySelector('.txt');ib.children[1].textContent=t?t.firstChild.textContent+', '+t.querySelector('small').textContent.split(',')[0]:[...$('date').childNodes].map(n=>n.textContent.trim()).join(' ')};
  $('sNot').onchange=async e=>paint(await M.notif(e.target.checked,cfg.lead));$('sLead').onchange=async e=>paint(await M.notif(cfg.notif,+e.target.value));
  $('sTest').onclick=async()=>{const ok=await M.notify('Zkušební upozornění','Takhle se ozvu před termínem.');$('sTest').textContent=ok?'Odesláno':'Nejde to';setTimeout(()=>$('sTest').textContent='Vyzkoušet',3000)};
  $('sGrab').onchange=async e=>paint(await M.grab(e.target.checked,cfg.days));$('sDays').onchange=async e=>paint(await M.grab(cfg.grab,+e.target.value));
  // ---- screenshoty ve Schránce
  const say=(text,undo)=>dispatchEvent(new CustomEvent('myday-toast',{detail:{text,undo}}));
  $('p-clips').append($('shots'));const load=src=>new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=no;i.src=src});
  const draw=(i,w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').drawImage(i,0,0,w,h);return c};
  // zmenší se jen tolik, aby se vešel do jednoho záznamu databáze (limit 1 MB)
  async function pack(src){const i=await load(src);let s=Math.min(1,2560/Math.max(i.naturalWidth,i.naturalHeight));
    for(;;s*=.8){const c=draw(i,Math.max(1,Math.round(i.naturalWidth*s)),Math.max(1,Math.round(i.naturalHeight*s)));for(const q of[.92,.8,.65]){const d=c.toDataURL('image/webp',q);if(d.length<9e5)return{img:d,w:c.width,h:c.height}}}}
  const toPng=async s=>{const i=await load(s.img);return draw(i,i.naturalWidth,i.naturalHeight).toDataURL('image/png')};
  async function addShot(src,quiet){try{const now=Date.now(),p=await pack(src);await store.add({...p,type:'shot',created:now,exp:now+(cfg?.days||7)*864e5,keep:false});say('Screenshot uložen do Schránky.');if(!quiet)document.querySelector('[data-go=clips]').click()}catch{say('Obrázek se nepodařilo uložit.')}}
  M.onShot(d=>addShot(d,true));
  $('eqOpen').onclick=()=>M.eq();
  $('shotAdd').onclick=async()=>{const d=await M['img-read']();d?addShot(d):say('Ve schránce Windows teď není obrázek. Udělej výstřižek přes Win+Shift+S.')};
  addEventListener('paste',e=>{const f=[...e.clipboardData.files].find(x=>x.type.startsWith('image/'));if(!f||e.clipboardData.types.includes('text/plain'))return;e.preventDefault();const r=new FileReader();r.onload=()=>addShot(r.result);r.readAsDataURL(f)});
  const SH=()=>Object.entries(current()).filter(([,d])=>d.type==='shot'&&/^data:image\/webp;base64,/.test(d.img||'')).map(([id,d])=>({...d,id})).sort((a,b)=>b.created-a.created);
  const left=s=>{if(s.keep)return'Nechat napořád';const n=Math.ceil((s.exp-Date.now())/864e5);return n<=1?'Smaže se do 24 hodin':'Smaže se za '+n+(n<5?' dny':' dní')};
  let open=null,sig='';const view=$('view');
  const shots=()=>{const L=SH(),k=L.map(s=>s.id+s.keep+left(s)).join();if(k===sig)return;sig=k;$('shotEmpty').hidden=!!L.length;
    $('grid').replaceChildren(...L.map(s=>{const b=document.createElement('button'),i=new Image(),t=document.createElement('small');i.src=s.img;i.alt='Screenshot z '+new Date(s.created).toLocaleString('cs-CZ');t.textContent=s.keep?'Napořád':left(s).replace('Smaže se ','');b.append(i,t);b.onclick=()=>show(s.id);return b}));
    if(open&&view.open){const s=L.find(x=>x.id===open);s?paintView(s):view.close()}};
  const paintView=s=>{$('vImg').src=s.img;$('vInfo').textContent=new Date(s.created).toLocaleString('cs-CZ',{day:'numeric',month:'numeric',hour:'numeric',minute:'2-digit'})+' · '+left(s);$('vKeep').setAttribute('aria-pressed',!!s.keep)};
  const show=id=>{const s=SH().find(x=>x.id===id);if(!s)return;open=id;paintView(s);view.showModal()};
  const act=f=>async()=>{const s=SH().find(x=>x.id===open);if(s)try{await f(s)}catch{$('vInfo').textContent='Nepovedlo se to.'}};
  $('vX').onclick=()=>view.close();
  $('vCopy').onclick=act(async s=>{await M['img-copy'](await toPng(s));$('vInfo').textContent='Zkopírováno, vlož ho přes Ctrl+V.'});
  $('vOpen').onclick=act(async s=>{await M['img-open'](await toPng(s))});
  $('vEq').onclick=act(async s=>{await M['img-copy'](await toPng(s));await M.eq();$('vInfo').textContent='Obrázek je zkopírovaný, na otevřené stránce stiskni Ctrl+V.'});
  $('vSave').onclick=act(async s=>{if(await M['img-save'](await toPng(s),'screenshot '+new Date(s.created).toISOString().slice(0,16).replace('T',' ').replace(':','-')))$('vInfo').textContent='Uloženo.'});
  $('vKeep').onclick=act(s=>store.doc(s.id).update({keep:!s.keep,exp:Math.max(s.exp,Date.now()+864e5)}));
  $('vDel').onclick=act(async s=>{const{id,...d}=s;view.close();await store.doc(id).delete();say('Screenshot smazán.',()=>store.doc(id).set(d))});
  const sweep=()=>{for(const s of SH())if(!s.keep&&s.exp<Date.now())store.doc(s.id).delete();shots()};
  onDocs(shots);setInterval(sweep,600000);setTimeout(sweep,5000);
  const H={cil:'Dnes chceš mít hotovo',zitra:'Zítra',brzy:'Už brzy',dnes:'Dnes'};
  const check=async()=>{if(!cfg?.notif)return;const D=due(current(),Date.now(),cfg.lead,cfg.sent||[]);if(!D.length)return;
    cfg.sent=[...(cfg.sent||[]),...D.map(x=>x[0])];await M.sent(cfg.sent);
    for(const k in H){const L=D.filter(x=>x[1]===k).map(x=>x[2]).sort((a,b)=>(a.time||'')<(b.time||'')?-1:1);if(L.length)M.notify(H[k],L.map(i=>(i.time?i.time.replace(/^0/,'')+' ':'')+i.text.slice(0,80)).join('\n'))}};
  setInterval(check,20000);setTimeout(check,4000);
  let w;new MutationObserver(()=>{clearTimeout(w);w=setTimeout(sum,50)}).observe(document.querySelector('.board'),{childList:true,subtree:true});sum();
  let sk;$('sSky').oninput=e=>{const v=1-e.target.value/100;document.body.style.setProperty('--sky',v);clearTimeout(sk);sk=setTimeout(()=>M.sky(v),300)};
  const rs=$('rs');rs.onpointerdown=e=>{rs.setPointerCapture(e.pointerId);const x=e.screenX,y=e.screenY,W=innerWidth,H=innerHeight;let q=0;
    rs.onpointermove=m=>{cancelAnimationFrame(q);q=requestAnimationFrame(()=>M.size(W+m.screenX-x,H+m.screenY-y))};rs.onpointerup=rs.onpointercancel=()=>{rs.onpointermove=null}};
  rs.onkeydown=e=>{const k={ArrowRight:[20,0],ArrowLeft:[-20,0],ArrowDown:[0,20],ArrowUp:[0,-20]}[e.key];if(k){e.preventDefault();M.size(innerWidth+k[0],innerHeight+k[1])}};
  $('pin').onclick=async()=>paint(await M.top($('pin').getAttribute('aria-pressed')!=='true'));
  const U={idle:'',dev:'',check:'Hledám novou verzi…',latest:'Máš nejnovější verzi.',error:'Novou verzi se nepodařilo ověřit.'};
  const showUp=u=>{$('upMsg').textContent=u.state==='load'?'Stahuji verzi '+u.version+'…':u.state==='ready'?'Verze '+u.version+' je připravená.':U[u.state]||'';const b=$('upBtn');b.hidden=u.state==='dev';b.disabled=u.state==='check'||u.state==='load';b.textContent=u.state==='ready'?'Restartovat a nainstalovat':'Zkontrolovat aktualizace';b.onclick=()=>M[u.state==='ready'?'up-apply':'up-check']();$('gear').classList.toggle('new',u.state==='ready')};
  M.onUpdate(showUp);M['up-get']().then(showUp);
  $('sDock').onchange=async e=>paint(await M.dock(e.target.checked));$('sTop').onchange=async e=>paint(await M.top(e.target.checked));$('sAuto').onchange=async e=>paint(await M.auto(e.target.checked));
  $('quit').onclick=()=>M.quit();
  M.onNew(async()=>{await isl(false);dlg.close();document.querySelector('[data-go=notes]').click();$('tIn').focus()});
  $('tIn').title='Odkudkoli: Ctrl+Shift+L';
  const msg=t=>{$('sMsg').textContent=t||''};
  sync.on(s=>{
    $('sCfg').hidden=s.mode!=='local';$('sLog').hidden=s.mode!=='signin';$('sIn').hidden=s.mode!=='cloud';
    $('sState').textContent=s.mode==='cloud'?(s.offline?'Offline. Změny se odešlou po připojení.':'Synchronizováno: ')+(s.offline?'':s.email):s.mode==='signin'?'Databáze je nastavená, ještě se přihlas.':'Zatím se ukládá jen v tomto počítači.';
    gear.classList.toggle('warn',!!s.error);msg(s.error)});
  const run=(b,f)=>async e=>{e?.preventDefault();msg('Chvilku…');try{const r=await f();msg(r||'')}catch(x){msg(x.message==='config'?'V textu chybí apiKey nebo projectId. Zkopíruj celý blok firebaseConfig.':czech(x))}};
  $('sCfg').onsubmit=run(0,()=>sync.setup($('cfg').value));
  const em=()=>$('mail').value.trim(),pw=()=>$('pw').value;
  const auth=f=>run(0,async()=>{await f(em(),pw());$('pw').value=''});
  $('sLog').onsubmit=auth(sync.login);$('reg').onclick=auth(sync.register);
  $('reset').onclick=run(0,async()=>{await sync.reset(em());return'Poslal jsem ti e-mail pro změnu hesla.'});
  $('out').onclick=run(0,sync.logout);$('forget').onclick=run(0,sync.forget);
});
