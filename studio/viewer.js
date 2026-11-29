import * as THREE from 'three';
import {world} from './world.mjs';
import {height, WATER} from '../src/layout.js';
import {reseed} from '../src/util.js';
import {box,at,cyl,cone,torus,ball,textTex} from '../src/gfx.js';
import {storyMaterial,updateArt} from '../src/art-materials.js';
import {villageCottage,tiledRoof} from '../src/storybook-architecture.js';
import {bakeryCourtyard} from '../src/bakery-courtyard.js';
import * as P from '../src/props.js';
import {makeDog} from '../src/chibi.js';
const canvas=document.querySelector('#film'),status=document.querySelector('#status');
const renderer=new THREE.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});
renderer.setPixelRatio(1);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15;
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(42,16/9,.1,400);
const hemi=new THREE.HemisphereLight(0xdceafa,0x97826c,2);scene.add(hemi);
const sun=new THREE.DirectionalLight(0xffe4ba,3);sun.position.set(-16,30,18);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-22,right:22,top:22,bottom:-22,near:1,far:90});sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.045;scene.add(sun,sun.target);
const fill=new THREE.DirectionalLight(0xc2d7f0,.45);fill.position.set(12,10,-12);scene.add(fill);
scene.fog=new THREE.FogExp2(0xb9d1ca,.009);
const green=new THREE.MeshStandardMaterial({vertexColors:true,roughness:1});
function terrain(){
 for(let tx=-5;tx<5;tx++)for(let tz=-5;tz<5;tz++){
  const g=new THREE.PlaneGeometry(32,32,24,24);g.rotateX(-Math.PI/2);
  const a=g.attributes.position,colors=[];
  for(let i=0;i<a.count;i++){const x=a.getX(i)+tx*32+16,z=a.getZ(i)+tz*32+16,y=height(x,z);a.setXYZ(i,x,y,z);const c=new THREE.Color(y>9?0x929785:y<-.15?0xb7aa86:0x9bab78);c.multiplyScalar(.94+.06*Math.sin(x*.43+z*.29));colors.push(c.r,c.g,c.b)}
  g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.computeVertexNormals();const m=new THREE.Mesh(g,green);m.receiveShadow=true;scene.add(m);
 }
}
function ribbon(points,width,material,yFn){const pos=[],idx=[];for(let j=0;j<points.length-1;j++){const [ax,az]=points[j],[bx,bz]=points[j+1],n=Math.ceil(Math.hypot(bx-ax,bz-az));for(let k=0;k<n;k++){const t=k/n,x=ax+(bx-ax)*t,z=az+(bz-az)*t,l=Math.hypot(bx-ax,bz-az),nx=-(bz-az)/l,nz=(bx-ax)/l;for(const side of [-1,1]){let xx=x+side*width*nx/2,zz=z+side*width*nz/2;pos.push(xx,yFn(xx,zz),zz)}}}const [x,z]=points.at(-1),[px,pz]=points.at(-2),l=Math.hypot(x-px,z-pz);for(const side of [-1,1]){const xx=x-side*(z-pz)/l*width/2,zz=z+side*(x-px)/l*width/2;pos.push(xx,yFn(xx,zz),zz)}for(let i=0;i<pos.length/3-2;i+=2)idx.push(i,i+2,i+1,i+1,i+2,i+3);const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();const m=new THREE.Mesh(g,material);m.receiveShadow=true;scene.add(m)}
const stone=storyMaterial(0xb1a38a,'masonry'),wood=storyMaterial(0x77593f,'wood'),plaster=storyMaterial(0xe8d5ad,'plaster'),bronze=storyMaterial(0x96713c),glass=storyMaterial(0x718a8c,'glass');
const pave=storyMaterial(0xc6b28e,'paving');pave.side=THREE.DoubleSide;
terrain();for(const path of Object.values(world.roads))ribbon(path,2.6,pave,(x,z)=>height(x,z)+.055);
const water=new THREE.MeshStandardMaterial({color:0x699eac,roughness:.42,metalness:.12,side:THREE.DoubleSide});ribbon(world.river,8,water,()=>WATER);const pond=new THREE.Mesh(new THREE.CircleGeometry(world.pond.r,48),water);pond.rotation.x=-Math.PI/2;pond.position.set(world.pond.x,WATER,world.pond.z);scene.add(pond);
const square=new THREE.Mesh(new THREE.CircleGeometry(6.5,64),pave);square.rotation.x=-Math.PI/2;square.position.y=.09;square.receiveShadow=true;scene.add(square);
const tileMat=storyMaterial(0xb7a98f,'masonry');const tiles=new THREE.InstancedMesh(new THREE.BoxGeometry(.52,.09,.38),tileMat,900);let count=0;const dummy=new THREE.Object3D();for(let r=-15;r<=15;r++)for(let c=-15;c<=15;c++){const x=c*.53+(r%2)*.26,z=r*.4;if(Math.hypot(x,z)>6.35||count>=900)continue;dummy.position.set(x,.105,z);dummy.rotation.set(0,Math.sin(r*23+c)*.025,0);dummy.updateMatrix();tiles.setMatrixAt(count++,dummy.matrix)}tiles.count=count;tiles.receiveShadow=true;scene.add(tiles);
let hand;const lights=[];
function tower(o){const g=new THREE.Group();const w=4.6;
g.add(at(box(w+.5,.42,w+.5,stone,0,.13),0,.21,0),at(box(w,7.5,w,plaster,0,.15),0,4,0),at(box(w+.25,.33,w+.25,stone,0,.05),0,6.6,0),at(box(w+.22,3.15,w+.22,stone,0,.08),0,8.55,0));
for(const x of [-2.12,2.12])for(const z of [-2.12,2.12])g.add(at(box(.24,6.1,.24,wood,0,.035),x,3.55,z));
const roof=tiledRoof(5.4,5.4,2.9,0x976859,.12,true);g.add(at(roof,0,11.5,0));
g.add(at(box(1.5,2.5,.15,wood,0,.12),0,1.5,2.35),at(torus(1.12,.10,bronze,0),0,9,2.43));
const face=new THREE.Mesh(new THREE.CircleGeometry(1.07,64),new THREE.MeshStandardMaterial({color:0xf1dcaa,roughness:.7}));face.position.set(0,9,2.43);g.add(face);
for(let n=0;n<12;n++){const a=n*Math.PI/6,mark=box(.075,.16,.045,wood,0,.012);mark.position.set(Math.sin(a)*.88,9+Math.cos(a)*.88,2.49);mark.rotation.z=-a;g.add(mark)}
const pivot=new THREE.Group();pivot.position.set(0,9,2.53);pivot.add(at(box(.085,.85,.045,wood,0,.02),0,.32,0));g.add(pivot);hand=pivot;
const hour=new THREE.Group();hour.position.copy(pivot.position);hour.rotation.z=-Math.PI*.77;hour.add(at(box(.12,.55,.07,wood,0,.02),0,.23,.03));g.add(hour,at(ball(.09,bronze,0),0,9,2.62));
for(let n=0;n<7;n++)g.add(at(box(.26,.15,.1,bronze,0,.02),-1.7,1+n*.5,2.37));
g.position.set(...o.position);scene.add(g);return g;}
function merchant(o){const g=new THREE.Group(),w=5.1,d=4.5,col=storyMaterial(o.color,'plaster');g.add(at(box(w+.15,.3,d+.15,stone,0,.06),0,.15,0),at(box(w,2.7,d,col,0,.09),0,1.65,0),at(box(w+.38,2.7,d+.25,plaster,0,.09),0,4.38,0),at(box(w+.55,.22,d+.4,wood,0,.035),0,3.05,0));const roof=tiledRoof(w+.8,d+.9,1.65,0x8f736b,.18,true);g.add(at(roof,0,6.57,0));for(const x of [-2.35,0,2.35])g.add(at(box(.12,2.5,.15,wood,0),x,4.4,d/2+.16));for(const x of [-1.35,1.35]){g.add(at(box(1.2,1.4,.16,wood,0,.04),x,4.4,d/2+.19),at(box(1.02,1.2,.08,glass,0,.035),x,4.4,d/2+.30),at(box(.06,1.2,.08,wood,0),x,4.4,d/2+.36))}g.add(at(box(1.1,2.2,.15,wood,0,.08),-1.55,1.35,d/2+.09),at(box(2.3,1.45,.15,wood,0,.05),.65,1.55,d/2+.1),at(box(2.1,1.25,.08,glass,0,.03),.65,1.55,d/2+.2));const sign=new THREE.Mesh(new THREE.PlaneGeometry(2.8,.42),new THREE.MeshBasicMaterial({map:textTex(o.label,{size:60,color:'#f7e6bd'}),transparent:true}));g.add(at(box(3,.5,.13,wood,0,.04),0,2.75,d/2+.2),at(sign,0,2.75,d/2+.28));g.position.set(...o.position);g.rotation.y=Math.atan2(-o.position[0],-o.position[2]);scene.add(g);return g;}
reseed(20261112);
const bakery=bakeryCourtyard(scene);bakery.sync(true);
for(const o of world.objects){const [x,y,z]=o.position;if(o.kind==='bakery')continue;if(o.kind==='clocktower'){tower(o);continue}if(o.kind==='merchant'){merchant(o);continue}if(o.kind==='well'){scene.add(P.well(x,z));continue}if(o.home){const h=o.home;scene.add(villageCottage(x,z,Math.atan2(-x,-z),{...h,name:h.name}));continue}if(o.kind==='bridge'){scene.add(P.bridge(22.5,39.5,-21,x=>.18+Math.sin((x-22.5)/17*Math.PI)*.95));continue}const [w,h,d]=o.size;const g=new THREE.Group();g.add(at(box(w*.85,h*.65,d*.85,storyMaterial(0xaaa996),0,.09),0,h*.325,0));const roof=cone(w*.62,h*.35,0x8c8679,0,4);roof.rotation.y=Math.PI/4;g.add(at(roof,0,h*.8,0));g.position.set(x,y,z);scene.add(g)}
for(const [x,z] of [[-5,-4],[5,-3],[-5,4],[4,4],[-2,8]]){scene.add(P.lamp(x,z));const l=new THREE.PointLight(0xffbb74,0,9,2);l.position.set(x,2.2,z);scene.add(l);lights.push(l)}
scene.add(P.bench(-4,-1,Math.PI/2),P.bench(3,-4,0));
for(let i=0;i<90;i++){const a=i*2.39996,r=19+(i%17)*3.1,x=Math.cos(a)*r,z=Math.sin(a)*r;if(world.objects.some(o=>Math.hypot(o.position[0]-x,o.position[2]-z)<5)||Object.values(world.roads).some(p=>p.some(([px,pz])=>Math.hypot(px-x,pz-z)<3)))continue;scene.add(P.roundTree(x,z,.9+(i%5)*.13,0x82976a))}
const dog=makeDog();scene.add(dog.root);
const mouth=dog.head.children.find(m=>m.geometry?.type==='TorusGeometry');if(mouth)mouth.visible=false;const speakingMouth=new THREE.Mesh(new THREE.SphereGeometry(.055,16,12),new THREE.MeshBasicMaterial({color:0x422b27}));speakingMouth.position.set(0,-.205,.655);dog.head.add(speakingMouth);
let script=await fetch('./scenes/first-tick.json').then(r=>r.json()),override=null,t=0,playing=false,last=0;
const clamp=(n)=>Math.max(0,Math.min(1,n)),ease=n=>{n=clamp(n);return n*n*(3-2*n)},mix=(a,b,u)=>a.map((x,i)=>x+(b[i]-x)*u);
function sample(keys,t,field){if(t<=keys[0].t)return keys[0][field];for(let i=1;i<keys.length;i++)if(t<=keys[i].t){const a=keys[i-1],b=keys[i],u=clamp((t-a.t)/(b.t-a.t));return Array.isArray(a[field])?mix(a[field],b[field],u):THREE.MathUtils.lerp(a[field],b[field],u)}return keys.at(-1)[field]}
function frame(time){t=Math.max(0,Math.min(script.duration,time));const p=sample(script.character.path,t,'p'),prev=sample(script.character.path,Math.max(0,t-.025),'p'),next=sample(script.character.path,Math.min(script.duration,t+.025),'p');const speed=Math.hypot(next[0]-prev[0],next[2]-prev[2])/.05,walk=clamp(speed/.55);const react=ease((t-script.character.reaction.start)/.8),yawWalk=Math.atan2(-1, -4.1)+Math.PI;const toClock=Math.atan2(-p[0],-10-p[2]);dog.root.position.set(p[0],height(p[0],p[2])+.08,p[2]);dog.root.rotation.y=THREE.MathUtils.lerp(walk>.01?Math.atan2(next[0]-prev[0],next[2]-prev[2]):yawWalk,toClock,react);const phase=(t-5)*8;const sw=Math.sin(phase);dog.legs[0].rotation.x=.63*sw*walk;dog.legs[1].rotation.x=-.63*sw*walk;dog.arms[-1].rotation.x=-.5*sw*walk;dog.arms[1].rotation.x=.5*sw*walk;dog.body.position.y=.05*Math.abs(Math.cos(phase))*walk+.012*Math.sin(t*3);dog.head.rotation.x=-.36*react;dog.head.rotation.z=.12*Math.sin(react*Math.PI*.5);for(const [i,e] of dog.ears.entries())e.rotation.x=.15*Math.sin(phase+i)*walk-.23*react;const blink=t%4.7;for(const e of dog.eyes)e.scale.y=blink<.13?Math.max(.08,Math.abs(blink-.065)/.065):1+.13*react;const d=script.character.dialogue,opening=t>=d.start&&t<=d.end&&d.visemes.length?sample(d.visemes,t,'open'):0;speakingMouth.scale.set(1+.4*opening,.25+opening*1.1,.25);hand.rotation.z=-Math.PI*.35-Math.PI/30*ease((t-script.clock.tickAt)/.45);
const shot=script.shots.find(s=>t>=s.start&&t<s.end)||script.shots.at(-1),u=ease((t-shot.start)/(shot.end-shot.start));camera.position.fromArray(mix(shot.from,shot.to,u));camera.lookAt(new THREE.Vector3(...mix(shot.lookFrom,shot.lookTo,u)));camera.fov=shot.fov;camera.updateProjectionMatrix();
const night=(override||script.environment)==='night';scene.background=new THREE.Color(night?0x263853:0xb9d4df);scene.fog.color.set(night?0x35475d:0xb9d1ca);hemi.intensity=night?.7:1.85;sun.intensity=night?.22:2.7;sun.color.set(night?0x9bbce8:0xffe0b3);fill.intensity=night?.28:.45;for(const l of lights)l.intensity=night?22:0;const day={phase:night?'Night':'Afternoon',season:'Spring',weather:'Clear'};updateArt(t,day,false);bakery.update(t,day,false);for(const o of scene.children){if(o.userData.room)for(const m of o.userData.room.exterior)if(m.emissive?.getHex())m.emissiveIntensity=night?.9:0}
renderer.render(scene,camera);document.querySelector('#scrub').value=t;document.querySelector('#time').textContent=t.toFixed(2);return {t,shot:script.shots.indexOf(shot),clock:hand.rotation.z,position:p,night}}
function resize(w=innerWidth,h=innerHeight){renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()}
window.STUDIO={setScene(s){script=s;document.querySelector('#scrub').max=s.duration;return frame(0)},frame,resize,light(v){override=v;return frame(t)},info:()=>({world:world.id,objects:world.objects.length,scene:script.id})};
if(location.search.includes('capture'))document.body.classList.add('capture');
resize();frame(0);status.textContent='The First Tick · production prototype';window.STUDIO_READY=true;
document.querySelector('#scrub').oninput=e=>{playing=false;document.querySelector('#play').textContent='Play';frame(+e.target.value)};
document.querySelector('#light').onchange=e=>{override=e.target.value;frame(t)};
document.querySelector('#play').onclick=e=>{playing=!playing;if(t>=script.duration&&playing)t=0;e.target.textContent=playing?'Pause':'Play';last=performance.now()};
addEventListener('resize',()=>{resize();frame(t)});
function loop(now){if(playing){frame(t+Math.min(.1,(now-last)/1000));if(t>=script.duration){playing=false;document.querySelector('#play').textContent='Play'}}last=now;requestAnimationFrame(loop)}requestAnimationFrame(loop);
