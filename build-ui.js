// Vezme stránku panelu a udělá z ní rozhraní aplikace (písmo i Firebase jsou uvnitř, nic se nestahuje).
const fs=require('fs'),es=require('esbuild');
const src=fs.existsSync('../muj-den/index.html')?'../muj-den/index.html':'panel.html';
let h=fs.readFileSync(src,'utf8');
const cut=re=>{if(!re.test(h))throw Error('nenalezeno '+re);h=h.replace(re,'')};
cut(/<meta name="claude:search"[^>]*>\n?/);cut(/<script type="application\/json" id="claude-artifacts-manifest">.*?<\/script>\n?/);cut(/<link href="https:\/\/fonts[^>]*>\n?/);cut(/<script type="module">const h=self\.claude[\s\S]*?<\/script>/);
fs.rmSync('ui',{recursive:true,force:true});fs.mkdirSync('ui/f',{recursive:true});
let css='';for(const w of[400,500,700])for(const[s,u]of[['latin-ext','U+0100-02FF,U+1E00-1EFF,U+20A0-20CF'],['latin','U+0000-00FF,U+2000-206F,U+20AC,U+2122']]){const f=`rubik-${s}-${w}-normal.woff2`;fs.copyFileSync('node_modules/@fontsource/rubik/files/'+f,'ui/f/'+f);css+=`@font-face{font-family:Rubik;font-weight:${w};src:url(f/${f}) format("woff2");unicode-range:${u}}`}
const csp=`default-src 'self';script-src 'self' 'unsafe-inline';style-src 'self' 'unsafe-inline';img-src 'self' data: blob:;font-src 'self';connect-src https://*.googleapis.com`;
h=h.replace('<head>',()=>`<head><meta http-equiv="Content-Security-Policy" content="${csp}"><style>${css}</style>`).replace('</style></head><body>',()=>`</style><script src="app.js"></script></head><body>\n${fs.readFileSync('src/dialog.html','utf8')}`);
if(!h.includes('app.js'))throw Error('app.js');
fs.writeFileSync('ui/index.html',h);fs.copyFileSync('icon.png','ui/icon.png');
es.buildSync({entryPoints:['src/app.js'],bundle:true,minify:true,format:'iife',platform:'browser',outfile:'ui/app.js'});
