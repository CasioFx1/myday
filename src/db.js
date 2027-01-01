// Stejné rozhraní, jaké má stránka v Claude (window.claude.use), ale data jsou v počítači nebo ve Firestore.
import {initializeApp,deleteApp} from 'firebase/app';
import {initializeAuth,indexedDBLocalPersistence,onAuthStateChanged,signInWithEmailAndPassword,createUserWithEmailAndPassword,sendPasswordResetEmail,signOut} from 'firebase/auth';
import {initializeFirestore,persistentLocalCache,collection,doc,setDoc,updateDoc,deleteDoc,onSnapshot,getDocsFromServer,writeBatch} from 'firebase/firestore';
const M=window.mujden;
let cb=null,docs={},auth=null,app=null,fs=null,uid=null,stop=null,status={mode:'local'},listeners=[];
let watch=[];export const onDocs=f=>{watch.push(f);f()};
const emit=()=>{watch.forEach(f=>f());feed()};const feed=()=>cb&&cb({docs:Object.entries(docs).map(([id,d])=>({id,data:()=>d})),metadata:{fromCache:false}});
const say=s=>{status={...status,...s};listeners.forEach(f=>f(status))};
const plain=o=>JSON.parse(JSON.stringify(o));
let chain=Promise.resolve();
const persist=()=>chain=chain.catch(()=>{}).then(()=>M['local-set'](Object.fromEntries(Object.entries(docs).map(([k,{img,...d}])=>[k,d]))));
// obrázky leží v samostatných souborech, data.json tak zůstává malý
async function loadLocal(){const d=await M['local-get']();for(const k of Object.keys(d))if(d[k].type==='shot'){const img=await M['shot-get'](k);if(img)d[k].img=img;else delete d[k]}return d}
const items=()=>collection(fs,'users',uid,'items');
const ERR={'auth/invalid-credential':'E-mail nebo heslo nesedí.','auth/email-already-in-use':'Účet už existuje, použij Přihlásit.','auth/weak-password':'Heslo musí mít aspoň 6 znaků.','auth/invalid-email':'Tohle není platný e-mail.','auth/network-request-failed':'Nejde se připojit k internetu.','auth/operation-not-allowed':'Ve Firebase zapni přihlašování e-mailem (krok 3).','auth/configuration-not-found':'Ve Firebase zapni přihlašování e-mailem (krok 3).','permission-denied':'Databáze odmítla přístup, zkontroluj pravidla (krok 4).','not-found':'Databáze Firestore ještě není vytvořená (krok 2).'};
export const czech=e=>ERR[e?.code]||'Nepovedlo se to ('+(e?.code||e?.message||'neznámá chyba')+').';
// Firestore potvrzuje zápis až po odpovědi serveru; offline se proto nečeká
const bg=p=>{p.catch(e=>say({error:czech(e)}))};
const ref=id=>({
  set:async d=>{d=plain(d);if(uid)bg(setDoc(doc(items(),id),d));else{if(d.img)await M['shot-put'](id,d.img);docs={...docs,[id]:d};emit();await persist()}},
  update:async d=>{d=plain(d);if(uid)bg(updateDoc(doc(items(),id),d));else{if(!docs[id])throw Error('chybí');docs={...docs,[id]:{...docs[id],...d}};emit();await persist()}},
  delete:async()=>{if(uid)bg(deleteDoc(doc(items(),id)));else{const{[id]:_,...r}=docs;docs=r;emit();await persist();if(_?.type==='shot')await M['shot-del'](id)}}});
const col={doc:ref,add:async d=>{const r=ref(crypto.randomUUID());await r.set(d);return r},onSnapshot:f=>{cb=f;ready.then(emit);return()=>{cb=null}}};
window.claude={use:async k=>k==='db'?{collection:()=>col}:k==='user'?{id:async()=>'me'}:null};

async function local(){stop?.();stop=null;uid=null;docs=await loadLocal();emit()}
async function cloud(user){
  // co vzniklo před přihlášením, se jednou nahraje; existující položky v cloudu se nepřepisují
  const mine=await loadLocal(),keys=Object.keys(mine);uid=user.uid;
  if(keys.length){const have=new Set((await getDocsFromServer(items())).docs.map(d=>d.id)),all=keys.filter(k=>!have.has(k)),up=all.filter(k=>!mine[k].img);
    for(const k of all)if(mine[k].img)await setDoc(doc(items(),k),mine[k]);
    for(let i=0;i<up.length;i+=400){const b=writeBatch(fs);up.slice(i,i+400).forEach(k=>b.set(doc(items(),k),mine[k]));await b.commit()}
    await M['local-archive']();for(const k of keys)if(mine[k].img)await M['shot-del'](k)}
  stop?.();stop=onSnapshot(items(),{includeMetadataChanges:true},s=>{docs=Object.fromEntries(s.docs.map(d=>[d.id,d.data()]));say({mode:'cloud',email:user.email,offline:s.metadata.fromCache,error:null});emit()},e=>say({error:czech(e)}));
}
async function connect(cfg){
  if(app)await deleteApp(app).catch(()=>{});
  app=initializeApp(cfg);auth=initializeAuth(app,{persistence:indexedDBLocalPersistence});fs=initializeFirestore(app,{localCache:persistentLocalCache()});
  await new Promise(done=>onAuthStateChanged(auth,async u=>{
    try{if(u)await cloud(u);else{await local();say({mode:'signin',email:null,offline:false})}}catch(e){await local();say({mode:'signin',error:czech(e)})}
    done()}));
}
export function parseConfig(t){
  const g=k=>t.match(new RegExp('["\']?'+k+'["\']?\\s*:\\s*["\'`]([^"\'`]+)["\'`]'))?.[1],c={};
  for(const k of['apiKey','authDomain','projectId','storageBucket','messagingSenderId','appId'])if(g(k))c[k]=g(k);
  return c.apiKey&&c.projectId?c:null;
}
const ready=(async()=>{const cfg=await M['cfg-get']();docs=await loadLocal();if(cfg)await connect(cfg).catch(e=>say({error:czech(e)}))})();
export const store=col;
export const current=()=>docs;
export const sync={on:f=>{listeners.push(f);f(status)},
  setup:async t=>{const c=parseConfig(t);if(!c)throw Error('config');await M['cfg-set'](c);await connect(c)},
  login:(e,p)=>signInWithEmailAndPassword(auth,e,p),register:(e,p)=>createUserWithEmailAndPassword(auth,e,p),reset:e=>sendPasswordResetEmail(auth,e),logout:()=>signOut(auth),
  forget:async()=>{if(auth?.currentUser)await signOut(auth);await M['cfg-set'](null);location.reload()}};
