// node render.mjs stills [t,t,...]   |   node render.mjs video
import {createRequire} from 'module';import {spawn} from 'child_process';import {once} from 'events';import fs from 'fs';import path from 'path';
const {chromium}=createRequire(import.meta.url)('playwright');
const [mode='stills',arg]=process.argv.slice(2),W=+(process.env.W||1920),H=W*9/16;fs.mkdirSync('out',{recursive:true});
const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const p=await b.newPage({viewport:{width:W,height:H}});p.on('console',m=>/error/i.test(m.type()+m.text())&&console.log(m.text().slice(0,1500)));p.on('pageerror',e=>console.log(e.stack));
await p.goto('file://'+path.resolve('index.html')+'#offline');await p.waitForFunction('window.ready',null,{timeout:120000});
const shot=async(t,type)=>{const u=await p.evaluate(([t,y])=>{setTime(t);return document.querySelector('canvas').toDataURL(y,.95)},[t,type]);return Buffer.from(u.split(',')[1],'base64')};
if(mode==='stills')for(const t of(arg||'2,12.5,18,21,23.2,30.5,37').split(',')){const s=Date.now();fs.writeFileSync(`out/still-${t}s.png`,await shot(+t,'image/png'));console.log(t,Date.now()-s+'ms')}
else{ // One-second segments; several workers can share the job, and finished segments are kept.
  const F=+(process.env.FPS||30),dir=process.env.DIR||'out/seg';fs.mkdirSync(dir,{recursive:true});
  for(let n=0;n<46;n++){const name=`${dir}/${String(n).padStart(2,'0')}`;if(fs.existsSync(name+'.mp4'))continue;
    try{fs.mkdirSync(name+'.lock')}catch{continue}
    const f=spawn('ffmpeg',['-v','error','-y','-f','image2pipe','-framerate',''+F,'-c:v','mjpeg','-i','-','-c:v','libx264','-threads','1','-crf','17','-pix_fmt','yuv420p',name+'.part.mp4'],{stdio:['pipe','ignore','inherit']});
    for(let i=0;i<F;i++)if(!f.stdin.write(await shot(n+i/F,'image/jpeg')))await once(f.stdin,'drain');f.stdin.end();const [code]=await once(f,'close');
    if(code===0)fs.renameSync(name+'.part.mp4',name+'.mp4');fs.rmdirSync(name+'.lock')}}
await b.close();
