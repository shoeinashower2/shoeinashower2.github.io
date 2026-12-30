// Usage: node render.mjs <outDir> frames <t1,t2,...>   |   node render.mjs <outDir> video <fps> <worker> <workers>
// Set MODULES to a node_modules folder to serve the CDN files locally.
import {createRequire} from 'module';import fs from 'fs';import path from 'path';import http from 'http';import {fileURLToPath} from 'url';
const {chromium}=createRequire(import.meta.url)('playwright');
const root=path.dirname(fileURLToPath(import.meta.url)),[,,dir,mode,...a]=process.argv,NM=process.env.MODULES;fs.mkdirSync(dir,{recursive:true});
const mime={'.html':'text/html','.js':'text/javascript','.json':'application/json','.woff2':'font/woff2'};
const srv=http.createServer((q,r)=>{const f=path.join(root,path.normalize(new URL(q.url,'http://x').pathname));if(!f.startsWith(root)||!fs.existsSync(f)){r.writeHead(404).end();return}r.writeHead(200,{'content-type':mime[path.extname(f)]||'application/octet-stream'}).end(fs.readFileSync(f))}).listen(0);
const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const p=await b.newPage();p.on('console',m=>{const s=m.text();if(!/GPU stall|GL Driver/.test(s))console.log(s.slice(0,1500))});p.on('pageerror',e=>console.log('ERR',e.stack));
if(NM)await p.route('https://cdn.jsdelivr.net/npm/**',r=>{const f=path.join(NM,new URL(r.request().url()).pathname.replace('/npm/','').replace(/(.)@[\d.]+\//,'$1/'));r.fulfill({body:fs.readFileSync(f),contentType:mime[path.extname(f)]||'text/plain',headers:{'access-control-allow-origin':'*'}})});
await p.goto(`http://localhost:${srv.address().port}/index.html?render`);await p.waitForFunction('window.reel',{timeout:180000,polling:300});
const shot=async(t,f)=>{const s=await p.evaluate(t=>{reel.renderAt(t);return document.getElementById('c').toDataURL('image/jpeg',.96)},t);fs.writeFileSync(f+'.part',Buffer.from(s.split(',')[1],'base64'));fs.renameSync(f+'.part',f)};
if(mode==='frames')for(const t of a[0].split(',')){const s=Date.now();await shot(+t,`${dir}/f_${(+t).toFixed(2).padStart(5,'0')}.jpg`);console.log(t,Date.now()-s,'ms')}
else{const[fps,w,n]=a.map(Number),N=Math.round(await p.evaluate('reel.DURATION')*fps);for(let i=w;i<N;i+=n){const f=`${dir}/${String(i).padStart(5,'0')}.jpg`;if(!fs.existsSync(f))await shot(i/fps,f)}}
await b.close();srv.close();
