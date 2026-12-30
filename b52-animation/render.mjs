// node render.mjs stills [t,t,...]   |   node render.mjs video
import {createRequire} from 'module';import {spawn} from 'child_process';import {once} from 'events';import fs from 'fs';import path from 'path';
const {chromium}=createRequire(import.meta.url)('playwright');
const [mode='stills',arg]=process.argv.slice(2),W=+(process.env.W||1920),H=W*9/16;fs.mkdirSync('out',{recursive:true});
const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const p=await b.newPage({viewport:{width:W,height:H}});p.on('console',m=>/error/i.test(m.type()+m.text())&&console.log(m.text().slice(0,1500)));p.on('pageerror',e=>console.log(e.stack));
await p.goto('file://'+path.resolve('index.html')+'#offline');await p.waitForFunction('window.ready',null,{timeout:120000});
const shot=async(t,type)=>{const u=await p.evaluate(([t,y])=>{setTime(t);return document.querySelector('canvas').toDataURL(y,.95)},[t,type]);return Buffer.from(u.split(',')[1],'base64')};
if(mode==='stills')for(const t of(arg||'2,12.5,18,21,23.2,30.5,37').split(',')){const s=Date.now();fs.writeFileSync(`out/still-${t}s.png`,await shot(+t,'image/png'));console.log(t,Date.now()-s+'ms')}
else{const f=spawn('ffmpeg',['-y','-f','image2pipe','-framerate','30','-c:v','mjpeg','-i','-','-c:v','libx264','-crf','17','-pix_fmt','yuv420p','-movflags','+faststart','out/b52-flight.mp4'],{stdio:['pipe','ignore','inherit']});
  for(let i=0;i<46*30;i++)if(!f.stdin.write(await shot(i/30,'image/jpeg')))await once(f.stdin,'drain');f.stdin.end();await once(f,'close')}
await b.close();
