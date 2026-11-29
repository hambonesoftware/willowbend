import {chromium} from 'playwright-core';
import {mkdir,readFile,readdir} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {serve} from '../test/serve.mjs';
import {root,readScene,validate} from './core.mjs';
export async function render({id='first-tick',mode='preview',time=0,environment,width=960,height=540,fps=12,review}={}){
 const views=['front','rear','entrance','crown','dial','village','village-night'];if(review&&(!views.includes(review)||mode!=='preview'))throw Error('Invalid architectural review');
 const s=await readScene(id);const errors=validate(s);if(errors.length)throw Error(errors.join('; '));
 if(!['preview','video'].includes(mode)||!Number.isInteger(width)||!Number.isInteger(height)||width<64||height<64||width>1920||height>1080||![12,24,30].includes(fps)||!Number.isFinite(time)||time<0||time>s.duration||environment&&!['day','night'].includes(environment))throw Error('Invalid render options');
 const output=resolve(root,'output',id);await mkdir(output,{recursive:true});const server=await serve();let browser;
 try{browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1});const failures=[];page.on('pageerror',e=>failures.push(e.message));
 const prefix='https://cdn.jsdelivr.net/npm/three@0.160.0/';
 await page.route(prefix+'**',async route=>{const rel=route.request().url().slice(prefix.length);const file=resolve(root,'node_modules/three',rel);if(!file.startsWith(resolve(root,'node_modules/three')+'/'))return route.abort();try{await route.fulfill({body:await readFile(file),contentType:'text/javascript',headers:{'access-control-allow-origin':'*'}})}catch{await route.abort()}});
 await page.goto('http://127.0.0.1:'+server.address().port+'/studio/?capture');await page.waitForFunction(()=>window.STUDIO_READY===true,{},{timeout:120000});await page.evaluate(({s,width,height,environment})=>{STUDIO.resize(width,height);STUDIO.setScene(s);if(environment)STUDIO.light(environment)},{s,width,height,environment});
 const capture=async(t,path)=>{await page.evaluate(t=>STUDIO.frame(t),t);await page.locator('#film').screenshot({path,animations:'disabled'});if(failures.length)throw Error(failures.join('; '))};
 if(mode==='preview'){const path=resolve(output,review?'tower-'+review+'.png':'preview-'+time+'-'+(environment||s.environment)+'.png');if(review){await page.evaluate(({review})=>{if(review==='village-night')STUDIO.light('night');else STUDIO.light('day');STUDIO.review(review)},{review});await page.locator('#film').screenshot({path,animations:'disabled'});if(failures.length)throw Error(failures.join('; '))}else await capture(time,path);return path}
 const frames=resolve(output,'frames');await mkdir(frames,{recursive:true});const n=Math.round(s.duration*fps);for(let i=0;i<n;i++)await capture(i/fps,resolve(frames,'frame-'+String(i).padStart(5,'0')+'.png'));
 const path=resolve(output,'first-tick.mp4');const args=['-y','-framerate',String(fps),'-i',resolve(frames,'frame-%05d.png')];
 // Optional approved full-length audio mix; never silently synthesize a final character voice.
 const audio=resolve(root,'scenes',id+'.wav');try{await readFile(audio);args.push('-i',audio,'-c:a','aac','-af','apad')}catch{}
 args.push('-t',String(s.duration),'-c:v','libx264','-pix_fmt','yuv420p','-movflags','+faststart',path);
 const result=spawnSync('ffmpeg',args,{encoding:'utf8'});if(result.status!==0)throw Error(result.stderr||'ffmpeg unavailable');return path;
 }finally{await browser?.close();server.close()}
}
if(process.argv[1]===fileURLToPath(import.meta.url)){const [mode='preview',id='first-tick',time='0',environment]=process.argv.slice(2);console.log(await render({mode,id,time:Number(time),environment,width:mode==='video'?1920:960,height:mode==='video'?1080:540,fps:mode==='video'?24:12}))}
