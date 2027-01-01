// Zjistí, jestli na hlavní obrazovce běží něco přes celou plochu (hra, film). Jen čte stav oken, nic nemění.
module.exports=function(){
  const koffi=require('koffi'),u=koffi.load('user32.dll');
  const RECT=koffi.struct('RECT',{left:'int32',top:'int32',right:'int32',bottom:'int32'});
  const INFO=koffi.struct('MONITORINFO',{cbSize:'uint32',rcMonitor:RECT,rcWork:RECT,dwFlags:'uint32'});
  const fg=u.func('void * __stdcall GetForegroundWindow()');
  const rect=u.func('bool __stdcall GetWindowRect(void *h, _Out_ RECT *r)');
  const mon=u.func('void * __stdcall MonitorFromWindow(void *h, uint32 f)');
  const info=u.func('bool __stdcall GetMonitorInfoW(void *m, _Inout_ MONITORINFO *i)');
  const cls=u.func('int __stdcall GetClassNameW(void *h, _Out_ uint16 *s, int n)');
  // plocha a přepínač úloh jsou také přes celou obrazovku, ale hra to není
  const SHELL=['#32769','Progman','WorkerW','Shell_TrayWnd','Shell_SecondaryTrayWnd','XamlExplorerHostIslandWindow','MultitaskingViewFrame','ForegroundStaging','Windows.UI.Core.CoreWindow'];
  return()=>{
    const h=fg();if(!h)return false;
    const r={},i={cbSize:koffi.sizeof(INFO)},b=new Uint16Array(128),n=(cls(h,b,128),b.indexOf(0));
    if(SHELL.includes(String.fromCharCode(...b.slice(0,n<0?128:n))))return false;
    if(!rect(h,r)||!info(mon(h,2),i)||!(i.dwFlags&1))return false;
    const m=i.rcMonitor;return r.left<=m.left&&r.top<=m.top&&r.right>=m.right&&r.bottom>=m.bottom;
  };
};
