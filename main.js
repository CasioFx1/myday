const {app,clipboard,ClipboardItem,dialog,BrowserWindow,Tray,Menu,globalShortcut,ipcMain,screen,shell,nativeImage,Notification}=require('electron');
const fs=require('fs'),path=require('path');
// složka s daty si nechává původní název, aby přejmenování na My Day o nic nepřipravilo
app.setPath('userData',process.env.MUJDEN_DATA||path.join(app.getPath('appData'),'Můj den'));
if(!app.requestSingleInstanceLock())app.quit();
app.setAppUserModelId('cz.mujden.app');
const file=n=>path.join(app.getPath('userData'),n);
const read=(n,d)=>{try{return JSON.parse(fs.readFileSync(file(n),'utf8'))}catch{return d}};
// zápis přes dočasný soubor, aby výpadek nepoškodil data
const write=(n,v)=>{fs.mkdirSync(app.getPath('userData'),{recursive:true});fs.writeFileSync(file(n+'.tmp'),JSON.stringify(v));fs.renameSync(file(n+'.tmp'),file(n))};
let win,tray,quitting=false,set;
const HOT='Control+Shift+L',hidden=process.argv.includes('--hidden');
const ISL={width:290,height:58};
const info=()=>({top:set.top,sky:set.sky??.88,isl:!!set.isl,dock:!!set.dock,notif:set.notif!==false,lead:set.lead||60,sent:set.sent||[],grab:!!set.grab,days:set.days||7,auto:app.getLoginItemSettings({args:['--hidden']}).openAtLogin,version:app.getVersion()});
const inside=b=>{const w=screen.getDisplayMatching(b).workArea,W=Math.min(b.width,w.width),H=Math.min(b.height,w.height);return{width:W,height:H,x:Math.round(Math.min(Math.max(b.x,w.x),w.x+w.width-W)),y:Math.round(Math.min(Math.max(b.y,w.y),w.y+w.height-H))}};
// místo na hlavním panelu: vlevo dole, když je panel dole a dost vysoký; jinak vlevo dole nad ním
const dockBox=()=>{const d=screen.getPrimaryDisplay(),b=d.bounds,w=d.workArea,h=b.y+b.height-(w.y+w.height);return h>=36?{x:b.x+10,y:w.y+w.height+Math.round((h-Math.min(40,h-4))/2),width:290,height:Math.min(40,h-4)}:{...ISL,x:w.x+10,y:w.y+w.height-ISL.height-10}};
// nad hlavním panelem se udrží jen okno s vyšší úrovní
const level=()=>win.setAlwaysOnTop(set.top||!!(set.isl&&set.dock),set.isl&&set.dock?'screen-saver':'floating');
const save=()=>write('nastaveni.json',set);
// pilulka: okno se smrští kolem svého středu a po rozbalení se vrátí na původní velikost
function island(v){v=!!v;if(v===!!set.isl)return info();const b=win.getBounds();
  if(v){set.box=b;set.isl=true;win.setBounds(set.dock?dockBox():inside({...ISL,x:b.x+(b.width-ISL.width)/2,y:b.y}))}
  else{set.isl=false;win.setBounds(inside(set.dock?set.box:{width:set.box.width,height:set.box.height,x:b.x+(ISL.width-set.box.width)/2,y:b.y}))}
  if(!set.dock)set.pos=win.getBounds();level();save();return info()}
function show(add){if(win.isMinimized())win.restore();win.show();win.focus();if(add)win.webContents.send('new-note')}
function create(){
  set.box=set.box||null;const b=set.isl?(set.dock?dockBox():{...ISL,x:set.pos?.x,y:set.pos?.y}):set.box,ok=(set.isl&&set.dock)||b&&screen.getAllDisplays().some(({workArea:w})=>b.x+60>w.x&&b.x+60<w.x+w.width&&b.y>=w.y-5&&b.y+40<w.y+w.height);
  const w=screen.getPrimaryDisplay().workArea;
  win=new BrowserWindow({...(ok?b:{width:340,height:Math.min(600,w.height-32),x:w.x+w.width-356,y:w.y+16}),frame:false,transparent:true,hasShadow:false,resizable:false,alwaysOnTop:set.top,show:false,maximizable:false,title:'My Day',icon:path.join(__dirname,'ui/icon.png'),backgroundColor:'#00000000',
    webPreferences:{preload:path.join(__dirname,'preload.js'),contextIsolation:true,sandbox:true,backgroundThrottling:false,nodeIntegration:false}});
  win.loadFile(path.join(__dirname,'ui/index.html'));
  win.once('ready-to-show',()=>hidden?win.showInactive():win.show());
  level();
  // kliknutí na hlavní panel ho vytáhne nad pilulku, proto se pilulka pravidelně vrací navrch (bez převzetí klávesnice)
  let full=()=>false,away=false;if(process.platform==='win32')try{full=require('./panel-win.js')()}catch{}
  const top=()=>{if(win.isDestroyed())return;if(!(set.isl&&set.dock)){away=false;return}
    let f=false;try{f=full()}catch{}
    if(f){if(win.isVisible()){away=true;win.hide()}return}
    if(away){away=false;win.showInactive();level()}
    if(win.isVisible()&&!win.isMinimized())win.moveTop()};
  setInterval(top,250);win.on('blur',()=>setTimeout(top,30));win.on('show',()=>{away=false});
  const redock=()=>{if(!win.isDestroyed()&&set.isl&&set.dock)win.setBounds(dockBox())};screen.on('display-metrics-changed',redock);screen.on('display-added',redock);screen.on('display-removed',redock);
  let t;const keep=()=>{clearTimeout(t);t=setTimeout(()=>{if(!win.isDestroyed()&&!win.isMinimized()){if(set.isl){if(!set.dock)set.pos=win.getBounds()}else set.box=win.getBounds();save()}},500)};
  win.on('move',keep);win.on('resize',keep);if(!set.box)set.box=win.getBounds();
  win.on('close',e=>{if(!quitting){e.preventDefault();win.hide()}});
  win.webContents.setWindowOpenHandler(({url})=>{if(url.startsWith('https://'))shell.openExternal(url);return{action:'deny'}});
  win.webContents.on('will-navigate',e=>e.preventDefault());
}
app.on('second-instance',()=>win&&show());
app.on('before-quit',()=>quitting=true);
app.on('window-all-closed',()=>app.quit());
app.whenReady().then(()=>{
  set=read('nastaveni.json',{top:true});create();
  const quit=()=>{quitting=true;app.quit()};
  try{tray=new Tray(nativeImage.createFromPath(path.join(__dirname,'ui/icon.png')).resize({width:16,height:16}));tray.setToolTip('My Day');
    tray.on('click',()=>win.isVisible()&&!win.isMinimized()?win.hide():show());
    tray.setContextMenu(Menu.buildFromTemplate([{label:'Zobrazit',click:()=>show()},{label:'Nový lísteček',click:()=>show(true)},{type:'separator'},{label:'Ukončit',click:quit}]))}catch{}
  globalShortcut.register(HOT,()=>show(true));
  const on=(n,f)=>ipcMain.handle(n,(e,...a)=>{if(e.senderFrame!==win.webContents.mainFrame)throw Error('denied');return f(...a)});
  on('info',info);on('hide',()=>win.hide());on('quit',quit);
  on('top',v=>{set.top=!!v;level();write('nastaveni.json',set);return info()});
  on('sky',v=>{set.sky=Math.min(1,Math.max(.55,+v||.88));save();return info()});on('island',island);
  on('size',(w,h)=>{if(set.isl||!(w>0&&h>0))return;const b=win.getBounds(),a=screen.getDisplayMatching(b).workArea;win.setBounds({x:b.x,y:b.y,width:Math.round(Math.min(Math.max(w,300),a.x+a.width-b.x)),height:Math.round(Math.min(Math.max(h,320),a.y+a.height-b.y))})});
  on('dock',v=>{set.dock=!!v;if(set.isl){if(set.dock)win.setBounds(dockBox());level()}save();return info()});
  on('eq',()=>shell.openExternal('https://claude.ai/artifact/6vqA2u8NVu8Rx5ke13bgGj'));
  // aktualizace z GitHubu: stáhnou se na pozadí a nainstalují po restartu aplikace
  let up={state:app.isPackaged?'idle':'dev'};const tell=u=>{up=u;if(!win.isDestroyed())win.webContents.send('update',up)};
  on('up-get',()=>up);let check=()=>{},apply=()=>{};
  if(app.isPackaged&&process.platform==='win32'){
    const{autoUpdater:A}=require('electron-updater');A.autoDownload=true;A.autoInstallOnAppQuit=true;A.logger=null;
    A.on('checking-for-update',()=>{if(up.state!=='ready')tell({state:'check'})});A.on('update-not-available',()=>{if(up.state!=='ready')tell({state:'latest'})});
    A.on('update-available',i=>{if(up.state!=='ready')tell({state:'load',version:i.version})});A.on('error',()=>{if(up.state!=='ready')tell({state:'error'})});
    A.on('update-downloaded',i=>{const nova=up.state!=='ready';tell({state:'ready',version:i.version});if(nova&&Notification.isSupported())new Notification({title:'My Day '+i.version+' je připravená',body:'Nainstaluje se, až aplikaci ukončíš, nebo hned z nastavení.',icon:path.join(__dirname,'ui/icon.png')}).show()});
    check=()=>A.checkForUpdates().catch(()=>{});apply=()=>{quitting=true;A.quitAndInstall(true,true)};
    setTimeout(check,15000);setInterval(check,24*36e5);
  }
  on('up-check',()=>check());on('up-apply',()=>{if(up.state==='ready')apply()});
  on('notif',(v,l)=>{set.notif=!!v;set.lead=[15,30,60,120].includes(l)?l:60;save();return info()});
  on('sent',v=>{set.sent=v.slice(-400);save()});
  // screenshoty: soubory vedle dat; id je vždy uuid, aby nešlo zapsat jinam
  const sf=id=>{if(!/^[\w-]{8,64}$/.test(id))throw Error('id');return path.join(app.getPath('userData'),'screenshoty',id+'.txt')};
  on('shot-put',(id,d)=>{fs.mkdirSync(path.dirname(sf(id)),{recursive:true});fs.writeFileSync(sf(id),String(d))});
  on('shot-get',id=>{try{return fs.readFileSync(sf(id),'utf8')}catch{return null}});
  on('shot-del',id=>fs.rmSync(sf(id),{force:true}));
  const png=d=>{const i=nativeImage.createFromDataURL(String(d));if(i.isEmpty())throw Error('obrázek');return i};
  // přečte obrázek ze schránky Windows; clean = není u něj i text nebo HTML (tedy výstřižek, ne obrázek z webu)
  const clip=async()=>{if(!await clipboard.has('image/png'))return null;const L=await clipboard.read(),it=L.find(x=>x.types.includes('image/png'));if(!it)return null;
    const b=Buffer.from(await(await it.getType('image/png')).arrayBuffer());return{b,stamp:require('crypto').createHash('sha1').update(b).digest('hex'),clean:!L.some(x=>x.types.some(t=>t.startsWith('text/')))}};
  const url=c=>'data:image/png;base64,'+c.b.toString('base64');
  let last='';const mark=async()=>{last=(await clip().catch(()=>null))?.stamp||''};
  on('img-read',async()=>{const c=await clip();if(!c)return null;last=c.stamp;return url(c)});
  on('img-copy',async d=>{await clipboard.write([new ClipboardItem({'image/png':new Blob([png(d).toPNG()],{type:'image/png'})})]);await mark()});
  on('img-open',d=>{const dir=path.join(app.getPath('temp'),'my-day');fs.mkdirSync(dir,{recursive:true});for(const n of fs.readdirSync(dir))fs.rmSync(path.join(dir,n),{force:true});const f=path.join(dir,'screenshot-'+Date.now()+'.png');fs.writeFileSync(f,png(d).toPNG());return shell.openPath(f)});
  on('img-save',async(d,name)=>{const r=await dialog.showSaveDialog(win,{defaultPath:path.join(app.getPath('pictures'),String(name).replace(/[^\w .-]/g,'')+'.png'),filters:[{name:'PNG',extensions:['png']}]});if(r.canceled||!r.filePath)return false;fs.writeFileSync(r.filePath,png(d).toPNG());return true});
  on('grab',async(v,n)=>{const was=set.grab;set.grab=!!v;set.days=[1,3,7,30].includes(n)?n:7;save();if(!was)await mark();return info()});
  // automatické ukládání: jen čistý obrázek (výstřižek), ne obrázky kopírované z webu nebo Wordu
  let busy=mark().then(()=>{busy=null});
  setInterval(()=>{if(!set.grab||busy||win.isDestroyed())return;
    busy=clip().then(c=>{if(!c||c.stamp===last)return;last=c.stamp;if(c.clean&&!win.isDestroyed())win.webContents.send('shot',url(c))}).catch(()=>{}).finally(()=>{busy=null})},1500);
  const live=new Set();// drží oznámení v paměti, jinak by kliknutí nefungovalo
  on('notify',(title,body)=>{if(!Notification.isSupported())return false;const n=new Notification({title:String(title),body:String(body),icon:path.join(__dirname,'ui/icon.png')});live.add(n);n.on('click',()=>{show(true);live.delete(n)});n.on('close',()=>live.delete(n));n.show();return true});
  on('auto',v=>{app.setLoginItemSettings({openAtLogin:!!v,args:['--hidden']});set.autoExe=v?process.execPath:null;save();return info()});
  // po přeinstalaci do jiné složky se spouštění s počítačem přepíše na nové místo
  if(!set.autoExe&&process.platform==='win32'&&(app.getLoginItemSettings().launchItems||[]).some(i=>i.name==='cz.mujden.app'&&i.path!==process.execPath))set.autoExe='?';
  if(set.autoExe&&set.autoExe!==process.execPath)app.setLoginItemSettings({openAtLogin:true,args:['--hidden']});
  if((set.autoExe||info().auto)&&set.autoExe!==process.execPath){set.autoExe=process.execPath;save()}
  // posun okna: velikost se posílá pořád stejná, jinak by ji Windows při zvětšení 125 % samy měnily
  let dt;on('drag',(go,ox=0,oy=0)=>{clearInterval(dt);if(!go){const b=win.getBounds(),f=inside(b);if(f.x!==b.x||f.y!==b.y)win.setBounds(f);return}
    const k=screen.getCursorScreenPoint(),c={x:k.x-ox,y:k.y-oy},b=win.getBounds(),t0=Date.now();
    dt=setInterval(()=>{if(win.isDestroyed()||Date.now()-t0>60000)return clearInterval(dt);const p=screen.getCursorScreenPoint();win.setBounds({x:b.x+p.x-c.x,y:b.y+p.y-c.y,width:b.width,height:b.height})},8)});
  on('local-get',()=>read('data.json',{}));on('local-set',v=>write('data.json',v));
  on('local-archive',()=>{if(fs.existsSync(file('data.json')))fs.renameSync(file('data.json'),file('data-pred-synchronizaci.json'))});
  on('cfg-get',()=>read('firebase.json',null));on('cfg-set',v=>v?write('firebase.json',v):fs.rmSync(file('firebase.json'),{force:true}));
});
app.on('will-quit',()=>globalShortcut.unregisterAll());
