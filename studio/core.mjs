import { readFile,writeFile,rename,mkdir } from 'node:fs/promises';
import { resolve,dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {world,catalog,query} from './world.mjs';
export const root=dirname(fileURLToPath(import.meta.url));
export const scenePath=id=>{if(!/^[a-z0-9-]+$/.test(id))throw Error('Invalid scene ID');return resolve(root,'scenes',id+'.json')};
export function validate(s){
 const errors=[];const check=(v,m)=>{if(!v)errors.push(m)};
 const vec=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite);
 check(s&&typeof s==='object','Scene must be an object');if(!s||typeof s!=='object')return errors;
 check(typeof s.id==='string'&&/^[a-z0-9-]+$/.test(s.id),'Invalid ID');
 check(s.worldRevision===world.revision,'Unrecognized world revision');
 check(Number.isFinite(s.duration)&&s.duration>0&&s.duration<=120,'Duration must be 0–120 seconds');
 check([12,24,30].includes(s.fps),'Unsupported FPS');
 check(['day','night'].includes(s.environment),'Invalid environment');
 check(s.character?.asset===catalog.characters[0].asset,'Unrecognized character');
 const p=s.character?.path;
 check(Array.isArray(p)&&p.length>=2&&p.every((k,i)=>Number.isFinite(k.t)&&vec(k.p)&&(!i||k.t>p[i-1].t))&&p[0].t===0&&p.at(-1).t===s.duration,'Invalid character path');
 const r=s.character?.reaction;check(r&&r.start>=0&&r.end>r.start&&r.end<=s.duration&&query({id:r.target}).length===1,'Invalid reaction');
 const d=s.character?.dialogue;check(d&&typeof d.text==='string'&&d.text.length<=200&&d.start>=0&&d.end>d.start&&d.end<=s.duration&&Array.isArray(d.visemes)&&d.visemes.every((v,i)=>Number.isFinite(v.t)&&v.t>=d.start&&v.t<=d.end&&v.open>=0&&v.open<=1&&(!i||v.t>d.visemes[i-1].t)),'Invalid dialogue');
 check(Number.isFinite(s.clock?.tickAt)&&s.clock.tickAt>=0&&s.clock.tickAt<=s.duration,'Invalid clock cue');
 const shots=s.shots;check(Array.isArray(shots)&&shots.length>0&&shots.every((v,i)=>v.start===(i?shots[i-1].end:0)&&v.end>v.start&&[v.from,v.to,v.lookFrom,v.lookTo].every(vec)&&v.fov>=15&&v.fov<=80)&&shots.at(-1).end===s.duration,'Shots must cover the whole duration without gaps');
 return errors;
}
export async function readScene(id){return JSON.parse(await readFile(scenePath(id),'utf8'))}
export async function writeScene(s){const e=validate(s);if(e.length)throw Error(e.join('; '));const p=scenePath(s.id);await mkdir(dirname(p),{recursive:true});await writeFile(p+'.tmp',JSON.stringify(s,null,2)+'\n');await rename(p+'.tmp',p);return s.id}
