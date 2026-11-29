// Willowbend's bespoke clockwork landmark. No geometry from the game or older tower.
// +Z faces the square. All dimensions in world units. Clock pivots are independent.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const TAU=Math.PI*2;
const color=(c,r=.85,m=0)=>new THREE.MeshStandardMaterial({color:c,roughness:r,metalness:m});
const oak=color(0x6b4732),lightOak=color(0xa77a4d),dark=color(0x39372c),cream=color(0xe7cfaa),stone=color(0xb0a18b),mortar=color(0x776e60),copper=color(0x39736b,.64,.24),brass=color(0xb88c44,.43,.60),gold=color(0xe3bd6d,.42,.50),door=color(0x527c70),black=color(0x352e29),glass=color(0x547783,.35,.08);
const amber=new THREE.MeshStandardMaterial({color:0xd7aa60,roughness:.35,emissive:0xffb449,emissiveIntensity:.18});
const palette=[0xb7a78c,0xa59780,0xc1af94,0xafa28f,0xc9b89c].map(c=>color(c));
const rng=i=>{const v=Math.sin(i*127.1+19.3)*43758.5453;return v-Math.floor(v)};
const V=(x,y,z)=>new THREE.Vector3(x,y,z);
function mesh(g,geo,mat,x=0,y=0,z=0){const o=new THREE.Mesh(geo,mat);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;g.add(o);return o}
const B=(g,w,h,d,mat,x=0,y=0,z=0,round=.045)=>mesh(g,new RoundedBoxGeometry(w,h,d,2,Math.min(round,w*.25,h*.25,d*.25)),mat,x,y,z);
const C=(g,rt,rb,h,mat,x=0,y=0,z=0,n=32)=>mesh(g,new THREE.CylinderGeometry(rt,rb,h,n),mat,x,y,z);
const S=(g,r,mat,x,y,z)=>mesh(g,new THREE.SphereGeometry(r,20,14),mat,x,y,z);
function ring(g,r,t,mat,x,y,z,flat=false){const m=mesh(g,new THREE.TorusGeometry(r,t,10,72),mat,x,y,z);if(flat)m.rotation.x=Math.PI/2;return m}
function bar(g,a,b,w,d,mat=oak){const A=new THREE.Vector3(...a),D=new THREE.Vector3(...b).sub(A),m=B(g,w,D.length(),d,mat,0,0,0,.025);m.position.copy(A).addScaledVector(D,.5);m.quaternion.setFromUnitVectors(V(0,1,0),D.normalize());return m}
function tube(g,points,r,mat){return mesh(g,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p))),Math.max(16,points.length*8),r,8,false),mat)}
function shape(w,h){const r=w/2,s=new THREE.Shape();s.moveTo(-r,0);s.lineTo(r,0);s.lineTo(r,h-r);s.absarc(0,h-r,r,0,Math.PI,false);s.closePath();return s}
function arch(g,w,h,d,mat,x,y,z){return mesh(g,new THREE.ExtrudeGeometry(shape(w,h),{depth:d,bevelEnabled:true,bevelSize:.025,bevelThickness:.025,bevelSegments:2,steps:1,curveSegments:20}),mat,x,y,z)}
function faceGroup(g,side,r,y=0){const a=side*Math.PI/2,f=new THREE.Group();f.rotation.y=a;f.position.set(Math.sin(a)*r,y,Math.cos(a)*r);g.add(f);return f}
function window(g,x,y,w,h,z=0){
 arch(g,w+.19,h+.16,.11,oak,x,y,z);
 arch(g,w,h,.08,glass,x,y+.05,z+.10);
 B(g,.06,h*.85,.07,lightOak,x,y+h*.45,z+.22);
 B(g,w*.92,.065,.07,lightOak,x,y+h*.55,z+.22);
 B(g,w+.33,.15,.36,stone,x,y-.07,z+.15);
}
function curveProfile(a,b,t){return a+(b-a)*t}
// Continuous curved-square loft. Panels and ledges are defined from the same section radii.
function loft(g,levels,mat,{n=64,power=4,cap=true}={}){
 const points=[],indices=[];
 for(const [y,r,cx=0,cz=0] of levels)for(let i=0;i<n;i++){const a=TAU*i/n,s=Math.sin(a),c=Math.cos(a);points.push(cx+r*Math.sign(s)*Math.pow(Math.abs(s),2/power),y,cz+r*Math.sign(c)*Math.pow(Math.abs(c),2/power))}
 for(let j=0;j<levels.length-1;j++)for(let i=0;i<n;i++){const a=j*n+i,b=j*n+(i+1)%n,c=a+n,d=b+n;indices.push(a,b,c,b,d,c)}
 if(cap){for(let i=1;i<n-1;i++){indices.push(0,i+1,i);const j=(levels.length-1)*n;indices.push(j,j+i,j+i+1)}}
 const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(points,3));geo.setIndex(indices);geo.computeVertexNormals();
 const m=mat.clone();m.side=THREE.DoubleSide;return mesh(g,geo,m);
}
function band(g,y,r,h,mat,cx=0){return loft(g,[[y-h*.5,r-.07,cx],[y-h*.36,r,cx],[y+h*.36,r,cx],[y+h*.5,r-.07,cx]],mat)}
function roof(g,{base,top,rad,tip=.20,cx=0,shift=.42,name='copper-crown',power=3.6,rows=23}){
 const group=new THREE.Group();group.name=name;g.add(group);
 // Tangent continuous, very broad flared eaves narrowing into a tall bent cap.
 function p(t,a){
  const r=tip+(rad-tip)*(0.56*Math.pow(1-t,2.8)+0.44*Math.pow(1-t,.83));
  const x=Math.sin(a),z=Math.cos(a),q=2/power,center=cx+shift*t*t;
  return V(center+r*Math.sign(x)*Math.pow(Math.abs(x),q),base+(top-base)*t+.09*Math.cos(4*a)*(1-t)**3,r*Math.sign(z)*Math.pow(Math.abs(z),q));
 }
 const N=96,R=48,ps=[],idx=[];
 for(let j=0;j<=R;j++)for(let i=0;i<=N;i++){const v=p(j/R,TAU*i/N);ps.push(v.x,v.y,v.z)}
 for(let j=0;j<R;j++)for(let i=0;i<N;i++){const a=j*(N+1)+i,b=a+1,c=a+N+1,d=c+1;idx.push(a,b,c,b,d,c)}
 const geom=new THREE.BufferGeometry();geom.setAttribute('position',new THREE.Float32BufferAttribute(ps,3));geom.setIndex(idx);geom.computeVertexNormals();const rm=copper.clone();rm.side=THREE.DoubleSide;mesh(group,geom,rm);
 const shingles=[],colors=[];
 for(let j=0;j<rows;j++){const t=(j+.5)/rows,dt=.47/rows,perim=(()=>{let L=0;for(let k=0;k<64;k++)L+=p(t,k*TAU/64).distanceTo(p(t,(k+1)*TAU/64));return L})();const n=Math.max(6,Math.round(perim/.37));
 for(let i=0;i<n;i++){
  const a=TAU*(i+(j%2)*.5+.5)/n,da=TAU*.46/n,center=p(t,a);
  const tangent=p(t,a+.003).sub(p(t,a-.003)).normalize(),slope=p(Math.min(1,t+.003),a).sub(p(Math.max(0,t-.003),a)).normalize();
  const normal=new THREE.Vector3().crossVectors(tangent,slope).normalize();const radial=V(center.x-cx-shift*t*t,0,center.z);
  if(normal.dot(radial)<0)normal.negate();
  const X=tangent.clone(),Y=normal.clone(),Z=new THREE.Vector3().crossVectors(X,Y).normalize();
  const width=p(t,a-da).distanceTo(p(t,a+da))*1.14,len=p(t-dt,a).distanceTo(p(t+dt,a))*1.28;
  const matrix=new THREE.Matrix4().makeBasis(X,Y,Z);matrix.scale(V(width,.105,len));matrix.setPosition(center.addScaledVector(normal,.058+rng(i+j*313)*.018));shingles.push(matrix);
  colors.push(new THREE.Color([0x396f66,0x4b8378,0x588c7b,0x2f605b,0x6f9280,0x44796b][Math.floor(rng(i*11+j*109)*6)]));
 }}
 const tile=new THREE.InstancedMesh(new RoundedBoxGeometry(1,1,1,2,.09),color(0xffffff,.70,.18),shingles.length);shingles.forEach((m,i)=>{tile.setMatrixAt(i,m);tile.setColorAt(i,colors[i])});tile.castShadow=tile.receiveShadow=true;group.add(tile);
 const edge=[];for(let i=0;i<=96;i++){const v=p(0,i*TAU/96);edge.push([v.x,v.y-.09,v.z])}tube(group,edge,.16,oak);const goldEdge=edge.map(([x,y,z])=>[x,y+.16,z]);tube(group,goldEdge,.047,brass);
 return group;
}
// Real arch void: separate masonry courses stop at the doorway, not an opaque base cube.
function masonryHall(g){
 const h=4.35,rows=10,baseR=2.94,topR=2.52;
 B(g,6.8,.26,6.3,stone,0,.13,0,.09);B(g,6.25,.24,5.95,mortar,0,.38,0,.06);
 for(let row=0;row<rows;row++){const y=.50+(row+.5)*h/rows,t=row/rows,r=curveProfile(baseR,topR,t),count=13;
 for(let side=0;side<4;side++){const f=faceGroup(g,side,r);const bw=2*r/count;
 for(let i=0;i<count;i++){const x=-r+(i+.5)*bw,dy=y-.48;const openingHalf=dy<=1.52?.85:dy<2.37?Math.sqrt(Math.max(0,.85**2-(dy-1.52)**2)):0;
 if(side===0&&Math.abs(x)<openingHalf+bw*.42)continue;
 const block=B(f,bw-.027,h/rows-.025,.43,palette[Math.floor(rng(row*97+i*13+side*71)*palette.length)],x,y,-.16,.044);block.rotation.z=(rng(row*47+i+side*29)-.5)*.022;
 }}}
 // Arched entrance return, individual wedge-like voussoirs, dark passage and hinged double door panels.
 const front=faceGroup(g,0,2.96),rad=.97,centerY=2.00;
 for(let i=0;i<13;i++){const a=(i+.5)*Math.PI/13;const block=B(front,.27,.38,.37,palette[i%5],Math.cos(a)*rad,centerY+Math.sin(a)*rad,.04,.055);block.rotation.z=a-Math.PI/2}
 for(const x of [-1.02,1.02])for(let i=0;i<4;i++)B(front,.30,.46,.36,palette[(i+2)%5],x,.69+i*.43,.035,.05);
 arch(front,1.70,2.36,.13,dark,0,.48,-.34);
 const entry=arch(front,1.62,2.31,.105,door,0,.49,-.17);entry.name='entrance-door';
 for(let i=0;i<7;i++){const x=-.68+i*.225;B(front,.025,1.48,.035,oak,x,1.25,-.02)}
 for(const y of [1.02,1.76])B(front,1.55,.09,.06,brass,0,y,-.005,.02);
 B(front,.045,1.58,.055,oak,0,1.31,.015);
 for(const x of [-.15,.15])ring(front,.085,.025,brass,x,1.47,.085);
 for(let i=0;i<3;i++)B(g,2.65-i*.16,.16,.50,stone,0,.08+i*.16,4.00-i*.26,.045);
 for(let side=1;side<4;side++){const f=faceGroup(g,side,2.64);window(f,side===2?.66:-.48,2.49,.79,1.14,.05)}
 // Continuous cornice, stone string course, and ancient brass emblems.
 band(g,4.86,2.73,.28,stone);band(g,4.99,2.58,.15,oak);
 for(const side of [-1,1]){const x=side*1.92;ring(front,.27,.045,brass,x,3.19,-.04);ring(front,.13,.025,brass,x,3.19,.015);B(front,.045,.39,.07,brass,x,3.19,.04);B(front,.39,.045,.07,brass,x,3.19,.04)}
}
function timberShaft(g){
 const levels=[[4.94,2.40,0],[5.30,2.28,-.06],[6.35,2.04,-.19],[7.38,2.04,-.28],[8.05,2.15,-.30]];
 loft(g,levels,cream,{power:7});
 for(let side=0;side<4;side++){
 const f=faceGroup(g,side,2.10,0),shift=side===0?-.20:side===2?.20:0;
 for(const x of [-1.76,1.76])tube(f,[[x,5.0,.27],[x*.94+shift,6.28,.04],[x*.95+shift,7.35,.055],[x+shift,8.06,.16]],.115,oak);
 for(const y of [5.35,7.70])B(f,3.95,.17,.22,oak,shift,y,.20);
 window(f,shift+(side%2?.38:-.08),5.83,.90,1.49,.20);
 for(const x of [-1,1]){tube(f,[[x*1.69,5.41,.24],[x*1.43,5.79,.20],[x*.82,6.13,.18]],.075,lightOak);tube(f,[[x*1.69,7.66,.24],[x*1.43,7.25,.20],[x*.82,6.94,.18]],.075,oak)}
 }
 band(g,5.12,2.43,.17,oak,-.02);band(g,7.99,2.38,.21,oak,-.30);band(g,8.18,2.67,.22,lightOak,-.30);
}
function clockStage(g){
 const crown=new THREE.Group();crown.position.x=-.30;g.add(crown);
 loft(crown,[[8.17,2.40],[8.37,2.72],[9.65,2.79],[10.76,2.69],[10.98,2.90]],cream,{power:7});
 band(crown,8.28,2.83,.24,oak);band(crown,10.93,3.00,.27,oak);band(crown,11.12,3.17,.18,lightOak);
 const hands=[],hours=[];
 for(let side=0;side<4;side++){
 const f=faceGroup(crown,side,2.79),cy=9.59;
 // Carved timber corner posts, curved brackets and richly layered clock bezel.
 for(const x of [-2.27,2.27]){
  B(f,.25,2.46,.26,oak,x,9.59,.03);
  tube(f,[[x,8.4,.12],[x*.92,8.15,.18],[x*.77,7.87,-.18]],.125,oak);
  tube(f,[[x,10.7,.10],[x*.95,10.96,.25],[x*.80,11.13,.32]],.12,lightOak);
 }
 ring(f,1.37,.20,oak,0,cy,.12);
 ring(f,1.26,.092,brass,0,cy,.25);
 ring(f,1.12,.038,gold,0,cy,.31);
 const disc=C(f,1.21,1.21,.10,color(0xe9ce93,.72),0,cy,.20,96);disc.rotation.x=Math.PI/2;
 for(let i=0;i<60;i++){const a=TAU*i/60,r=i%5===0?1.02:1.10;const m=B(f,i%5===0?.075:.029,i%5===0?.18:.065,.025,black,Math.sin(a)*r,cy+Math.cos(a)*r,.267,.008);m.rotation.z=-a}
 // Clockwork rosettes and exposed fasteners surrounding the dial.
 for(let i=0;i<12;i++){const a=TAU*i/12;S(f,.054,gold,Math.sin(a)*1.38,cy+Math.cos(a)*1.38,.29)}
 for(const x of [-1.72,1.72])for(const y of [8.78,10.40]){ring(f,.16,.036,brass,x,y,.09);S(f,.055,gold,x,y,.13)}
 const minute=new THREE.Group(),hour=new THREE.Group();for(const p of [minute,hour]){p.position.set(0,cy,.37);f.add(p)}
 // Separate tapered pointers with ornamental counterweights.
 const hand=(p,len,w,mat)=>{const s=new THREE.Shape();s.moveTo(-w*.6,-.22);s.lineTo(w*.6,-.22);s.lineTo(w*.48,len*.64);s.lineTo(0,len);s.lineTo(-w*.48,len*.64);s.closePath();mesh(p,new THREE.ExtrudeGeometry(s,{depth:.035,bevelEnabled:false}),mat);S(p,w*.75,brass,0,-.15,.025)};
 hand(hour,.72,.15,black);hand(minute,1.03,.095,black);hour.rotation.z=-Math.PI*.77;hour.position.z+=.045;
 S(f,.115,brass,0,cy,.46);hands.push(minute);hours.push(hour);
 }
 return hands;
}
function annex(g){
 const a=new THREE.Group();a.name='maintenance-annex';a.position.set(3.25,.05,-.68);a.rotation.y=-.12;g.add(a);
 B(a,2.4,.34,3.15,stone,0,.17,0);B(a,2.19,2.58,2.9,cream,0,1.57,0);
 for(const x of [-1.05,1.05])for(const z of [-1.38,1.38])B(a,.18,2.55,.18,oak,x,1.58,z);
 B(a,2.32,.18,3.02,oak,0,2.87,0);
 arch(a,1.12,1.89,.12,oak,0,.34,1.47);arch(a,.93,1.74,.12,door,0,.39,1.56);S(a,.065,brass,.28,1.09,1.73);
 window(a,0,1.21,.65,1.10,-1.48); // rear frame faces outward via mirrored group below
 const rear=new THREE.Group();rear.rotation.y=Math.PI;a.add(rear);window(rear,0,1.04,.78,1.26,1.47);
 roof(a,{base:2.91,top:4.28,rad:1.72,tip:.12,cx:0,shift:-.28,power:3.1,rows:12});
 const ch=C(a,.22,.31,1.52,stone,.66,3.51,-.75,16);C(a,.37,.37,.14,oak,.66,4.26,-.75,16);C(a,.18,.18,.035,dark,.66,4.35,-.75,16);
 // Story conduits are attached by bands and turn into the masonry at the base.
 tube(g,[[2.61,5.12,-.85],[3.06,4.8,-.85],[3.10,3.58,-.85],[3.04,2.80,-.85]],.095,copper);
 tube(g,[[2.83,4.93,.35],[3.18,4.62,.35],[3.28,3.22,.35]],.065,brass);
}
function lantern(g){
 const chamber=new THREE.Group();chamber.name='lantern-chamber';chamber.position.set(.18,13.77,0);g.add(chamber);
 C(chamber,1.00,1.19,.23,oak,0,.11,0,12);C(chamber,.92,1.02,.14,brass,0,.27,0,12);
 C(chamber,.61,.68,1.02,amber,0,.84,0,24);
 for(let i=0;i<8;i++){const a=i*TAU/8,x=Math.sin(a)*.80,z=Math.cos(a)*.80;
 const p=B(chamber,.12,1.30,.13,oak,x,.91,z);p.rotation.y=a;
 const q=B(chamber,.075,.96,.075,brass,x*.88,.92,z*.88);q.rotation.y=a;
 }
 C(chamber,1.04,.94,.18,oak,0,1.60,0,12);ring(chamber,.87,.05,gold,0,1.49,0,true);
 roof(chamber,{base:1.68,top:3.02,rad:1.23,tip:.065,cx:0,shift:.24,power:2.4,rows:12,name:'lantern-spire'});
 C(chamber,.036,.055,.50,brass,.24,3.20,0,12);S(chamber,.16,gold,.24,3.48,0);
 tube(chamber,[[.24,3.48,0],[.28,3.70,0],[.47,3.77,0],[.65,3.72,0]],.035,brass);
 return amber;
}
function vines(g){
 const greens=[color(0x506b3f),color(0x6e844e),color(0x84965d)],stem=color(0x5e643e);
 for(let k=0;k<3;k++){const pts=[];for(let i=0;i<13;i++){const t=i/12;pts.push([-2.73+.30*Math.sin(t*7+k)+k*.12,.18+t*(2.65+k*.45),2.64-.23*t])}tube(g,pts,.025,stem);
 for(let i=0;i<35;i++){const t=i/34,p=pts[Math.min(12,Math.floor(t*12))],l=S(g,.12+randomLeaf(i+k*31)*.07,greens[(i+k)%3],p[0]+(rng(i*23+k)-.5)*.65,p[1]+(rng(i+89)-.5)*.23,p[2]+.12);l.scale.set(1.3,.68,.43);l.rotation.z=rng(i*73)*TAU}
 }
}
const randomLeaf=i=>rng(i+521);
function interiors(g){
 const levels=[.48,4.95,8.21,11.17];
 const interior=new THREE.Group();interior.name='interior-levels';g.add(interior);
 for(let i=0;i<levels.length;i++)C(interior,i===0?2.42:i===1?1.94:2.05,i===0?2.42:i===1?1.94:2.05,.14,lightOak,0,levels[i],0,32);
 C(interior,.14,.18,10.6,oak,-.25,5.6,-.54,16);
 for(let i=0;i<54;i++){const a=i*TAU/18,step=B(interior,.78,.13,.58,lightOak,-.25+Math.cos(a)*1.10,.58+i*.197,-.54+Math.sin(a)*1.10,.025);step.rotation.y=-a;}
 // Exterior cutaway tooling can hide shells independently; no navigation is claimed.
}
export function createHeroClocktower(o){
 const g=new THREE.Group();g.name=o.id;
 masonryHall(g);timberShaft(g);const hands=clockStage(g);
 roof(g,{base:11.15,top:14.12,rad:3.46,tip:.74,cx:-.30,shift:.48,power:4.6,rows:22});
 band(g,13.95,.92,.20,oak,.18);const lanternMaterial=lantern(g);annex(g);vines(g);interiors(g);
 g.position.set(...o.position);return {group:g,hands,hand:hands[0],lanternMaterial};
}
