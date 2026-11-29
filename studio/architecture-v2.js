// Film-set construction: one dimensional contract drives walls, gables and curved roof.
import * as THREE from 'three';
import {box,at,cyl,torus,ball,textTex} from '../src/gfx.js';
import {storyMaterial,artNoise} from '../src/art-materials.js';
const mat=storyMaterial, oak=mat(0x70503b,'wood'), trim=mat(0xb99365,'wood'), stone=mat(0xa69c84,'masonry'), mortar=mat(0x837d6c,'masonry'), glass=mat(0x516f76,'glass'), brass=mat(0xc39a50), dark=mat(0x41372e), cream=mat(0xe7d5b1,'plaster');
const put=(g,m,x,y,z)=>{g.add(at(m,x,y,z));return m};
const beam=(g,a,b,width=.12,material=oak)=>{const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),m=box(width,A.distanceTo(B),width,material,0,.018);m.position.copy(A).lerp(B,.5);m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),B.sub(A).normalize());g.add(m);return m};
function surface(w,d,rise,ridge=0){
 const half=w/2,run=d/2;
 return (x,z)=>{
 const u=Math.min(1,Math.max(0,x<ridge?(ridge-x)/(half+ridge):(x-ridge)/(half-ridge)));
 const t=z/run;
 // steep upper shoulder, soft flared eaves, longitudinal sag and lifted gable ends
 const curve=rise*(1-u)*(1-u*.71)+.22*u*u*u;
 return curve + rise*.105*(t*t-.35)*(1-u*.40) + .09*Math.sin(t*2.3)*(1-u);
 };
}
export function roofShell(g,{w,d,eave,rise,ridge=0,color,bodyW,bodyD,wall=cream}){
 const y=surface(w,d,rise,ridge), group=new THREE.Group();group.name='fitted-curved-roof';g.add(group);
 const nx=60,nz=24,pts=[],indices=[];
 for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){const x=-w/2+w*i/nx,z=-d/2+d*j/nz;pts.push(x,eave+y(x,z),z)}
 for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const a=j*(nx+1)+i,b=a+nx+1;indices.push(a,b,a+1,a+1,b,b+1)}
 const geom=new THREE.BufferGeometry();geom.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));geom.setIndex(indices);geom.computeVertexNormals();
 const under=mat(color,'roof').clone();under.side=THREE.DoubleSide;const base=new THREE.Mesh(geom,under);base.castShadow=base.receiveShadow=true;group.add(base);
 // Each end wall closes against the same roof function at its exact wall plane.
 for(const side of [-1,1]){const z=side*bodyD/2,shape=new THREE.Shape();shape.moveTo(-bodyW/2,-.10);shape.lineTo(bodyW/2,-.10);for(let k=36;k>=0;k--){const x=-bodyW/2+bodyW*k/36;shape.lineTo(x,y(x,z)-.025)}shape.closePath();const panel=new THREE.Mesh(new THREE.ExtrudeGeometry(shape,{depth:.16,bevelEnabled:false}),wall);panel.position.set(0,eave,z-.08);panel.castShadow=panel.receiveShadow=true;g.add(panel);
 for(const sx of [-1,1])for(let i=0;i<14;i++){const a=ridge+sx*(w/2-sx*ridge)*i/14,b=ridge+sx*(w/2-sx*ridge)*(i+1)/14;beam(group,[a,eave+y(a,side*d/2)-.05,side*d/2],[b,eave+y(b,side*d/2)-.05,side*d/2],.15,oak)}
 }
 // Tile matrices follow the exact local surface tangent; staggered courses overlap.
 // Close the eave-side gap against the same sampled roof surface.
 for(const side of [-1,1]){const positions=[],indices=[];for(let j=0;j<=18;j++){const z=-bodyD/2+bodyD*j/18,x=side*bodyW/2;positions.push(x,eave-.08,z,x,eave+y(x,z)-.025,z);if(j<18){const k=2*j;indices.push(k,k+2,k+1,k+1,k+2,k+3)}}const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geo.setIndex(indices);geo.computeVertexNormals();const m=new THREE.Mesh(geo,wall.clone());m.material.side=THREE.DoubleSide;m.castShadow=m.receiveShadow=true;g.add(m)}
 const colors=[.65,.77,.86,.95,1,1.08,1.17].map(n=>new THREE.Color(color).multiplyScalar(n));
 const tileGeo=box(1,1,1,0xffffff,0,.045).geometry;
 const rows=Math.max(10,Math.ceil(w*2.05)),cols=Math.ceil(d/.43),tiles=new THREE.InstancedMesh(tileGeo,new THREE.MeshStandardMaterial({roughness:.93,vertexColors:false}),2*rows*cols);const obj=new THREE.Object3D(),basis=new THREE.Matrix4();let count=0;
 for(const side of [-1,1])for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){
  const dx=(w/2-side*ridge)/rows,x=ridge+side*dx*(i+.5),dz=d/cols,z=-d/2+dz*(j+.5)+((i%2)*.5-.25)*dz,dy=(y(x+.005,z)-y(x-.005,z))/.01,dyz=(y(x,z+.005)-y(x,z-.005))/.01;
  const X=new THREE.Vector3(1,dy,0).normalize(),Z=new THREE.Vector3(0,dyz,1).normalize(),Y=new THREE.Vector3().crossVectors(Z,X).normalize();Z.crossVectors(X,Y).normalize();basis.makeBasis(X,Y,Z);obj.quaternion.setFromRotationMatrix(basis);
  obj.position.set(x,eave+y(x,z),z);obj.position.addScaledVector(Y,.075+artNoise(i*337+j*97+side*13)*.021);
  obj.scale.set(dx*Math.sqrt(1+dy*dy)*1.16,.15,dz*1.10);obj.updateMatrix();tiles.setMatrixAt(count,obj.matrix);tiles.setColorAt(count,colors[Math.floor(artNoise(i*311+j*71+side*23)*colors.length)]);count++;
 }tiles.castShadow=tiles.receiveShadow=true;group.add(tiles);
 for(let j=0;j<cols;j++){const z=-d/2+(j+.5)*d/cols;const cap=cyl(.18,.19,d/cols+.055,mat(color,'roof'),0,12);cap.rotation.x=Math.PI/2;put(group,cap,ridge,eave+y(ridge,z)+.12,z)}
 for(const side of [-1,1])for(let j=0;j<16;j++){const z0=-d/2+d*j/16,z1=-d/2+d*(j+1)/16;beam(group,[side*w/2,eave+y(side*w/2,z0)-.08,z0],[side*w/2,eave+y(side*w/2,z1)-.08,z1],.20,oak);}
 // underside fascia and curved timber verge close the roof thickness.
 for(const end of [-1,1])for(let k=0;k<28;k++){const x0=-w/2+w*k/28,x1=-w/2+w*(k+1)/28,z=end*d/2;beam(group,[x0,eave+y(x0,z)-.13,z],[x1,eave+y(x1,z)-.13,z],.18,trim);}
 return group;
}
function masonryBase(g,w,d,h=.5){put(g,box(w,h,d,mortar,0,.07),0,h/2,0);for(const side of [-1,1])for(let r=0;r<2;r++){const count=Math.ceil(w/.47);for(let i=0;i<count;i++){const x=-w/2+(i+.5)*w/count;put(g,box(w/count-.025,h/2-.027,.11,mat([0xb3a68f,0x9c957f,0xc0b39b][(i+r)%3],'masonry'),0,.025),x,(r+.5)*h/2,side*d/2)}const n=Math.ceil(d/.47);for(let i=0;i<n;i++)put(g,box(.11,h/2-.027,d/n-.025,stone,0,.025),side*w/2,(r+.5)*h/2,-d/2+(i+.5)*d/n)}}
function archShape(w,h){const s=new THREE.Shape(),r=w/2;s.moveTo(-r,0);s.lineTo(r,0);s.lineTo(r,h-r);s.absarc(0,h-r,r,0,Math.PI,false);s.lineTo(-r,0);return s}
function archPanel(w,h,depth,material){const m=new THREE.Mesh(new THREE.ExtrudeGeometry(archShape(w,h),{depth,bevelEnabled:false}),material);m.castShadow=m.receiveShadow=true;return m}
function opening(g,x,y,z,w,h,kind='window',accent=trim){
 const a=new THREE.Group();a.position.set(x,y,z);g.add(a);
 // Wall surround overlaps the inset frame, creating a visible reveal.
 put(a,archPanel(w+.24,h+.16,.16,oak),0,0,-.10);
 put(a,archPanel(w,h,.045,kind==='door'?accent:glass),0,.045,.075);
 if(kind==='door'){for(let i=0;i<5;i++)put(a,box(.024,h*.70,.025,oak,0),-w*.36+i*w*.18,h*.36,.13);put(a,ball(.055,brass,0),w*.30,h*.42,.16)}
 else {put(a,box(.045,h*.82,.06,trim,0),0,h*.43,.16);put(a,box(w*.86,.045,.06,trim,0),0,h*.47,.16);put(a,box(w+.32,.13,.40,stone,0,.035),0,-.045,.12)}
 return a;
}
function facade(g,{w,d,y,h,wall,door=false,shop=false,accent,back=false,side=false,style=''}){
 const face=new THREE.Group();if(side){face.rotation.y=side*Math.PI/2;face.position.x=side*w/2}else{face.rotation.y=back?Math.PI:0;face.position.z=(back?-1:1)*d/2}g.add(face);const width=side?d:w;
 const hasDoor=door&&!back&&!side;const specs=hasDoor?(shop?[{x:-width*.30,w:1.10,h:2.26,y:0,k:'door'},{x:width*.18,w:width*.43,h:1.65,y:.68,k:'window'}]:[{x:0,w:1.20,h:2.25,y:0,k:'door'},{x:-width*.32,w:.82,h:1.24,y:.84,k:'window'},{x:width*.32,w:.82,h:1.24,y:.84,k:'window'}]):[{x:-width*.25,w:Math.min(1.05,width*.24),h:1.48,y:.65,k:'window'},{x:width*.25,w:Math.min(1.05,width*.24),h:1.48,y:.65,k:'window'}];
 // Construct walls in courses around openings rather than covering holes with opaque wall cubes.
 const xedges=[-width/2,width/2],yedges=[0,h];for(const s of specs){xedges.push(s.x-s.w/2,s.x+s.w/2);yedges.push(s.y,s.y+s.h)}
 const xx=[...new Set(xedges)].sort((a,b)=>a-b),yy=[...new Set(yedges)].sort((a,b)=>a-b);
 for(let i=0;i<xx.length-1;i++)for(let j=0;j<yy.length-1;j++){const x=(xx[i]+xx[i+1])/2,v=(yy[j]+yy[j+1])/2;if(specs.some(s=>Math.abs(x-s.x)<s.w/2&&v>s.y&&v<s.y+s.h))continue;put(face,box(xx[i+1]-xx[i]+.012,yy[j+1]-yy[j]+.012,.24,wall,0,.018),x,y+v,-.11)}
 for(const s of specs){opening(face,s.x,y+s.y,.03,s.w,s.h,s.k,accent);if(s.k==='window'&&!shop){for(const side of [-1,1]){const sh=put(face,box(.22,s.h*.84,.09,accent,0,.025),s.x+side*(s.w/2+.23),y+s.y+s.h*.45,.10);sh.rotation.y=side*.23}const planter=put(face,box(s.w+.16,.21,.35,accent,0,.035),s.x,y+s.y-.12,.22);for(let k=0;k<5;k++){const plant=ball(.105,mat(0x71834d,'foliage'),0,10,8);plant.scale.y=1.4;put(face,plant,s.x-s.w*.38+k*s.w*.19,y+s.y+.04,.30);put(face,ball(.055,[0xe1a095,0xe5c474,0xd4b5cf][k%3],0,8,6),s.x-s.w*.38+k*s.w*.19,y+s.y+.16,.32)}}}
 for(const edge of [-1,1])put(face,box(.16,h,.18,oak,0,.025),edge*(width/2-.07),y+h/2,.06);
 put(face,box(width+.12,.15,.20,oak,0,.025),0,y+h-.07,.065);
 if(!door){for(const edge of [-1,1])beam(face,[edge*(width/2-.10),y+.14,.07],[edge*width*.36,y+.68,.07],.09,oak)}
 if(shop&&!back&&!side){const sign=new THREE.Mesh(new THREE.PlaneGeometry(width*.73,.48),new THREE.MeshBasicMaterial({map:textTex(style,{size:62,color:'#f7e8c7'}),transparent:true}));put(face,box(width*.78,.61,.14,oak,0,.05),0,y+h-.28,.23);put(face,sign,0,y+h-.28,.313);const cloth=mat(0xa57862,'cloth');const aw=put(face,box(width*.83,.075,.95,cloth,0,.025),0,y+2.40,.62);aw.rotation.x=.22;for(let i=0;i<9;i++)put(face,box(width*.083,.21,.055,i%2?cloth:cream,0,.025),-width*.37+i*width*.092,y+2.24,1.07)}
}
export function storyHouse(o,{merchant=false,width,depth,stories,roofColor,roofRise,roofRidge}={}){
 const h=o.home||{},g=new THREE.Group();g.name=o.id;
 const w=width??(merchant?4.85:4.4+(h.w||3)*.22),d=depth??(merchant?4.35:3.95),floors=stories??(merchant?2:1),level=merchant?2.95:2.85,base=.48,eave=base+floors*level,upperW=w+(merchant?.64:0),upperD=d+(merchant?.48:0),wall=mat(o.color||h.wall||0xe4d2b5,'plaster'),accent=mat(h.door||0x73948c,'wood'),roof=roofColor??h.roof??0x906b61;
 masonryBase(g,w+.2,d+.2,base);
 for(let i=0;i<floors;i++){const fw=i?upperW:w,fd=i?upperD:d;for(const facing of [{},{back:true},{side:1},{side:-1}])facade(g,{w:fw,d:fd,y:base+i*level,h:level,wall:i?cream:wall,accent,door:i===0,shop:merchant&&i===0&&!facing.back&&!facing.side,style:o.label||'SHOP',...facing});if(i)put(g,box(fw+.18,.23,fd+.18,oak,0,.04),0,base+i*level,0)}
 roofShell(g,{w:upperW+1.28,d:upperD+1.22,eave,rise:roofRise??(merchant?2.75:2.85),ridge:roofRidge??(merchant?.43:-.37),color:roof,bodyW:upperW,bodyD:upperD,wall});
 for(const side of [-1,1]){const end=new THREE.Group();end.position.z=side*(upperD/2+.105);end.rotation.y=side===1?0:Math.PI;g.add(end);opening(end,0,eave+.24,0,.68,.92,'window',accent);beam(end,[-upperW*.43,eave+.03,.05],[0,eave+1.65,.05],.11,oak);beam(end,[0,eave+1.65,.05],[upperW*.43,eave+.03,.05],.11,oak)}
 const chimneyX=w*.28,chimneyZ=-d*.22;put(g,box(.72,2.65,.70,mat(0xaa806a,'masonry'),0,.06),chimneyX,eave+1.45,chimneyZ);put(g,box(.85,.20,.83,stone,0,.04),chimneyX,eave+2.81,chimneyZ);put(g,box(.47,.03,.45,dark,0),chimneyX,eave+2.925,chimneyZ);
 for(let i=0;i<3;i++)put(g,box(1.52,.15,.42,stone,0,.035),merchant?-w*.30:0,.075+i*.15,d/2+.66-i*.18);
 // Reinforce the overhanging story with carved knee braces; give each end a bay or porch.
 if(merchant){for(const sx of [-1,1])for(const sz of [-1,1])beam(g,[sx*(w/2-.18),base+level-.68,sz*(d/2+.08)],[sx*(upperW/2-.05),base+level+.04,sz*(upperD/2+.12)],.17,oak);}
 if(!merchant){const porch=new THREE.Group();porch.position.set(0,0,d/2+.70);g.add(porch);
 for(const x of [-.83,.83]){put(porch,box(.15,2.28,.15,oak,0,.03),x,1.57,.47);beam(porch,[x,2.19,.47],[x*.45,2.69,.47],.10,oak)}
 const pr=roofShell(porch,{w:2.35,d:1.65,eave:2.61,rise:.78,ridge:-.12,color:roof,bodyW:1.78,bodyD:1.08,wall:cream});
 put(porch,box(2.00,.22,1.60,stone,0,.06),0,.26,.06);
 }
 g.position.set(...o.position);g.rotation.y=Math.atan2(-o.position[0],-o.position[2]);return g;
}
export function storyTower(o){
 const g=new THREE.Group();g.name=o.id;const w=4.65,d=4.65,eave=10.13;
 masonryBase(g,w+.85,d+.85,.65);put(g,box(w+.65,.25,d+.65,stone,0,.07),0,.71,0);put(g,box(w+.37,.18,d+.37,oak,0,.045),0,6.34,0);
 // Stepped stone corners and a timber-framed middle level, with real relief.
 put(g,box(w,6.05,d,cream,0,.09),0,3.55,0);put(g,box(w+.24,.30,d+.24,stone,0,.05),0,6.62,0);put(g,box(w+.18,3.2,d+.18,mat(0xb6a68a,'masonry'),0,.08),0,8.3,0);
 for(const sx of [-1,1])for(const sz of [-1,1])for(let i=0;i<12;i++)put(g,box(.43,.42,.43,mat(i%2?0xb9ac92:0x9e967e,'masonry'),0,.035),sx*w/2, .78+i*.49,sz*d/2);
 for(let side=0;side<4;side++){const f=new THREE.Group();f.rotation.y=side*Math.PI/2;f.position.set(Math.sin(f.rotation.y)*d/2,0,Math.cos(f.rotation.y)*d/2);g.add(f);for(const x of [-1.96,1.96])put(f,box(.15,5.1,.18,oak,0,.02),x,3.73,.05);for(const y of [2.95,5.95])put(f,box(w,.18,.21,oak,0,.03),0,y,.08);if(side===0)opening(f,0,.65,.06,1.37,2.42,'door',trim);else opening(f,0,1.2,.07,.83,1.55);opening(f,0,3.45,.07,.91,1.72);for(const sx of [-1,1])beam(f,[sx*1.9,3.0,.09],[sx*.95,3.85,.09],.10);for(let i=0;i<7;i++)put(f,box(.30,.20,.32,oak,0,.025),-1.95+i*.65,6.28,.14)}
 // Stepped clock crown with bracketed balcony and oversized copper-trimmed cap.
 put(g,box(w+.88,.32,d+.88,oak,0,.07),0,10.05,0);
 for(const side of [-1,1])for(let i=0;i<6;i++){const k=-1.9+i*.76;beam(g,[k,9.62,side*d/2],[k,10.04,side*(d/2+.36)],.14,oak);beam(g,[side*d/2,9.62,k],[side*(d/2+.36),10.04,k],.14,oak)}
 roofShell(g,{w:6.25,d:6.25,eave:10.22,rise:3.78,ridge:.38,color:0x9d6959,bodyW:w+.18,bodyD:d+.18,wall:cream});
 const faceZ=2.49,faceY=9;
 put(g,torus(1.16,.12,oak,0),0,faceY,faceZ);put(g,torus(1.07,.045,brass,0),0,faceY,faceZ+.095);
 const face=new THREE.Mesh(new THREE.CircleGeometry(1.06,64),new THREE.MeshStandardMaterial({color:0xf0d8a5,roughness:.68}));put(g,face,0,faceY,faceZ+.055);
 for(let n=0;n<12;n++){const a=n*Math.PI/6,m=box(n%3===0?.105:.065,n%3===0?.18:.115,.035,oak,0,.012);m.rotation.z=-a;put(g,m,Math.sin(a)*.87,faceY+Math.cos(a)*.87,faceZ+.13)}
 const hour=new THREE.Group(),hand=new THREE.Group();for(const p of [hour,hand]){p.position.set(0,faceY,faceZ+.16);g.add(p)}hour.rotation.z=-Math.PI*.77;put(hour,box(.13,.60,.04,oak,0,.025),0,.22,.03);put(hand,box(.075,.90,.035,oak,0,.02),0,.34,0);put(g,ball(.095,brass,0),0,faceY,faceZ+.24);
 const fin=cyl(.035,.035,.82,brass,0,10);put(g,fin,.38,eave+4.35,0);put(g,ball(.15,brass,0),.38,eave+4.77,0);
 g.position.set(...o.position);return {group:g,hand};
}
export function streetDress(scene,world,height){
 const hedge=mat(0x778952,'foliage'),leaf=mat(0x647b46,'foliage'),flower=mat(0xdba18b),soil=mat(0x63543e,'soil');
 function planter(x,z,yaw=0){const p=new THREE.Group();p.position.set(x,height(x,z),z);p.rotation.y=yaw;put(p,box(1.5,.42,.65,oak,0,.07),0,.21,0);put(p,box(1.32,.035,.51,soil,0),0,.43,0);for(let i=0;i<7;i++){const b=ball(.16,i%2?hedge:leaf,0,12,9);b.scale.set(.85,1.25,.9);put(p,b,-.57+i*.19,.55,.02);put(p,ball(.07,i%3?flower:mat(0xe1c271),0,10,8),-.57+i*.19,.73,.06)}scene.add(p)}
 for(const [x,z,y] of [[-6,-2,0],[5,-5,0],[-6,4,.4],[4.9,5,.2],[-1,-6.5,0],[2.5,-7,0],[-5.6,-6,0]])planter(x,z,y);
 // low dry stone edges and shrub masses separate yards without obscuring performers.
 for(const [x,z,angle,len] of [[-10,-4,.1,3.1],[10,0,.7,3.7],[-12,8,.2,2.5],[12,-10,0,2.6]]){const g=new THREE.Group();g.position.set(x,height(x,z),z);g.rotation.y=angle;for(let i=0;i<Math.floor(len/.42);i++){put(g,box(.40,.34,.52,stone,0,.055),-len/2+.22+i*.42,.17,0);const b=ball(.30,i%2?leaf:hedge,0,12,10);b.scale.set(1,1.3,1);put(g,b,-len/2+.22+i*.42,.51,0)}scene.add(g)}
 // Curving strings of pennants are set dressing rather than geometry floating without supports.
 for(const [a,b] of [[[-6,5.2,-3],[5,5.0,-3]],[[-6,4.5,4.7],[5,4.5,4.7]]]){const pts=[];for(let i=0;i<=24;i++){const u=i/24;pts.push(new THREE.Vector3(a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u-.65*Math.sin(Math.PI*u),a[2]+(b[2]-a[2])*u))}const c=new THREE.CatmullRomCurve3(pts),rope=new THREE.Mesh(new THREE.TubeGeometry(c,24,.018,6,false),oak);scene.add(rope);for(const p of [a,b]){const post=cyl(.055,.085,p[1],oak,0,10);put(scene,post,p[0],p[1]/2,p[2])}for(let i=1;i<12;i++){const p=c.getPoint(i/12),geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute([-.18,0,0,.18,0,0,0,-.36,.02],3));geo.computeVertexNormals();const m=mat([0xb87a64,0xe1bc74,0x829d91,0x9b829a][i%4],'cloth').clone();m.side=THREE.DoubleSide;const flag=new THREE.Mesh(geo,m);flag.position.copy(p);scene.add(flag)}}
}

// New bakery is purpose-built for the film, not an adaptation of the game mesh.
export function storyBakery(o){
 const g=storyHouse({...o,color:0xe1b994,label:'PIP & CLOVER',home:{door:0x779386}},{merchant:true,width:6.15,depth:4.6,stories:1,roofColor:0x9e6558,roofRise:2.65,roofRidge:-.42});
 const brick=mat(0xb48569,'masonry'),cloth=mat(0xa97662,'cloth');
 // The oven house is an independent attached volume with its own closed roof.
 const annex=new THREE.Group();annex.position.set(3.9,0,-.55);g.add(annex);
 const w=2.4,d=3.65,eave=2.48;masonryBase(annex,w+.12,d+.12,.38);
 put(annex,box(w,2.1,d,brick,0,.08),0,1.43,0);
 roofShell(annex,{w:3.05,d:4.35,eave,rise:1.64,ridge:.1,color:0x8c766b,bodyW:w,bodyD:d,wall:brick});
 opening(annex,0,.55,d/2+.02,.78,1.25,'window',trim);
 const chimney=new THREE.Group();chimney.position.set(.35,0,-.65);annex.add(chimney);
 put(chimney,box(.84,3.4,.80,brick,0,.06),0,2.8,0);
 for(let r=0;r<9;r++){const y=1.3+r*.34;for(let i=0;i<2;i++)put(chimney,box(.39,.29,.08,mat((r+i)%2?0xb38a73:0xc09b80,'masonry'),0,.015),-.205+i*.41,y,.42)}
 put(chimney,box(1.02,.24,.99,stone,0,.05),0,4.57,0);
 put(chimney,box(.54,.035,.53,dark,0),0,4.70,0);
 // Outdoor bread display and working courtyard, all anchored to the storefront.
 const display=new THREE.Group();display.position.set(1.12,0,3.22);g.add(display);
 for(const x of [-.85,.85])for(const z of [-.3,.3])put(display,box(.12,.87,.12,oak,0,.025),x,.435,z);
 put(display,box(2.15,.13,.86,trim,0,.035),0,.93,0);
 for(let i=0;i<7;i++){const loaf=ball(.20,mat(i%2?0xc58b4c:0xe0b275,'wood'),0,18,12);loaf.scale.set(1.1,.64,.76);put(display,loaf,-.84+i*.28,1.10,.05);for(let k=0;k<2;k++){const score=put(display,box(.026,.026,.12,mat(0xf0cf91),0,.01),-.89+i*.28+k*.09,1.215,.05);score.rotation.y=.38}}
 const barrel=cyl(.35,.29,.65,trim,0,20);put(g,barrel,-2.6,.325,3.0);for(const y of [.13,.48]){const band=torus(.335,.035,dark,0);band.rotation.x=Math.PI/2;put(g,band,-2.6,y,3.0)}
 const sign=new THREE.Group();sign.position.set(-3.2,2.58,2.57);g.add(sign);beam(sign,[0,0,0],[0,0,.85],.07,oak);beam(sign,[0,-.34,.03],[0,0,.80],.045,oak);put(sign,box(.13,.75,.63,oak,0,.05),0,-.38,.76);const bread=ball(.19,mat(0xe3b477),0,16,12);bread.scale.set(.32,1,1.35);put(sign,bread,.09,-.38,.76);
 // Courtyard bench and flour crates.
 for(let i=0;i<2;i++){const crate=new THREE.Group();crate.position.set(-2.7-i*.53,.22,3.64);g.add(crate);put(crate,box(.48,.44,.52,trim,0,.025),0,0,0);for(const z of [-.28,.28]){put(crate,box(.48,.08,.045,oak,0),0,-.15,z);put(crate,box(.48,.08,.045,oak,0),0,.15,z)}}
 return g;
}
export function storyWell(o){
 const g=new THREE.Group();g.name=o.id;g.position.set(...o.position);
 const r=.84;
 for(let row=0;row<4;row++)for(let i=0;i<16;i++){const a=(i+(row%2)*.5)*Math.PI/8,m=box(.31,.21,.25,mat([0xa69e8c,0xb9ae98,0x938b79][(i+row)%3],'masonry'),0,.035);m.rotation.y=-a+Math.PI/2;put(g,m,Math.cos(a)*r,.13+row*.22,Math.sin(a)*r)}
 const rim=torus(r,.13,stone,0);rim.rotation.x=Math.PI/2;put(g,rim,0,.91,0);
 const water=new THREE.Mesh(new THREE.CircleGeometry(.70,48),new THREE.MeshStandardMaterial({color:0x486b70,metalness:.15,roughness:.27,side:THREE.DoubleSide}));water.rotation.x=-Math.PI/2;put(g,water,0,.39,0);
 for(const x of [-.85,.85]){put(g,box(.17,1.88,.19,oak,0,.025),x,1.84,0);beam(g,[x,1.92,0],[x*.38,2.69,0],.105,trim)}
 roofShell(g,{w:2.25,d:1.80,eave:2.70,rise:.87,ridge:.06,color:0x926b59,bodyW:1.7,bodyD:1.5,wall:oak});
 const axle=cyl(.065,.065,2.1,oak,0,16);axle.rotation.z=Math.PI/2;put(g,axle,0,2.05,0);
 const spool=cyl(.19,.19,.43,trim,0,24);spool.rotation.z=Math.PI/2;put(g,spool,0,2.05,0);
 const rope=mat(0xc0a17a,'cloth');put(g,cyl(.022,.022,.83,rope,0,8),0,1.58,.14);
 put(g,cyl(.18,.14,.28,trim,0,20),0,1.03,.14);for(const y of [.93,1.13]){const band=torus(.17,.025,dark,0);band.rotation.x=Math.PI/2;put(g,band,0,y,.14)}
 return g;
}
export function storyBridge(o){
 const g=new THREE.Group();g.name=o.id;g.position.set(...o.position);
 const L=o.size[0],D=3.45,n=48,deck=x=>.15+.95*Math.cos(Math.PI*x/L);
 // One continuous stone deck over five masonry arches; visible voussoirs.
 for(let i=0;i<n;i++){const x=-L/2+(i+.5)*L/n;put(g,box(L/n+.016,.23,D,stone,0,.025),x,deck(x)-.10,0)}
 for(const z of [-D/2,D/2]){for(let i=0;i<n;i++){const x=-L/2+(i+.5)*L/n;put(g,box(L/n+.016,.29,.35,stone,0,.035),x,deck(x)+.15,z);if(i%3===0)put(g,box(.24,.66,.33,stone,0,.035),x,deck(x)+.48,z)}
 for(let i=0;i<n;i++){const x=-L/2+(i+.5)*L/n;put(g,box(L/n+.018,.12,.43,trim,0,.025),x,deck(x)+.82,z)}
 for(let span=0;span<5;span++){const c=-L/2+L*(span+.5)/5,rad=L/10-.23,cy=-.56;for(let i=0;i<13;i++){const angle=Math.PI*(i+.5)/13,m=box(rad*Math.PI/13*.96,.38,.46,stone,0,.03);m.rotation.z=angle-Math.PI/2;put(g,m,c+Math.cos(angle)*rad,cy+Math.sin(angle)*rad,z)}}}
 for(let i=0;i<=5;i++){const x=-L/2+i*L/5;put(g,box(.59,1.95,D,stone,0,.07),x,-.88,0)}
 return g;
}
export function storyWatchtower(o){
 const g=new THREE.Group();g.name=o.id;g.position.set(...o.position);
 const radius=2.0;
 for(let r=0;r<24;r++){const n=24,rr=radius-.018*r;for(let i=0;i<n;i++){const a=(i+(r%2)*.5)*Math.PI*2/n;if(r>4&&r<9&&i===5)continue;const block=box(2*Math.PI*rr/n*.98,.30,.32,mat([0x9b9785,0xb7ac92,0xaca38d][(i+r)%3],'masonry'),0,.035);block.rotation.y=-a+Math.PI/2;put(g,block,Math.cos(a)*rr,.16+r*.30,Math.sin(a)*rr)}}
 put(g,cyl(2.1,1.8,.28,stone,0,32),0,7.35,0);
 for(let i=0;i<12;i++){const a=i*Math.PI/6;put(g,box(.38,.72,.38,stone,0,.035),Math.cos(a)*1.86,7.80,Math.sin(a)*1.86)}
 const lantern=new THREE.Group();lantern.position.y=7.55;g.add(lantern);for(const x of [-.65,.65])for(const z of [-.65,.65])put(lantern,box(.13,1.75,.13,oak,0,.02),x,.875,z);
 const gl=mat(0xd0a45a,'glass');put(lantern,cyl(.42,.42,1.25,gl,0,24),0,.8,0);
 roofShell(lantern,{w:2.0,d:2.0,eave:1.75,rise:1.55,color:0x7e7366,bodyW:1.5,bodyD:1.5,wall:oak});
 return g;
}
export function storyCave(o){
 const g=new THREE.Group();g.name=o.id;g.position.set(...o.position);g.rotation.y=Math.atan2(-o.position[0],-o.position[2]);
 const r=1.6;
 for(let i=0;i<13;i++){const a=Math.PI*i/12,m=box(.53,.64,.83,mat(i%2?0x999584:0x817f70,'masonry'),0,.07);m.rotation.z=a-Math.PI/2;put(g,m,Math.cos(a)*r,.42+Math.sin(a)*r,.45)}
 for(const x of [-2.2,2.2])for(let j=0;j<3;j++)put(g,box(.95,.73,1.6,stone,0,.13),x,.36+j*.68,.1);
 const shadow=archPanel(2.45,2.20,.10,dark);put(g,shadow,0,.08,.04);
 for(let i=0;i<11;i++){const rock=ball(.75+artNoise(i+40)*.5,mat(0x858678,'masonry'),0,12,10);rock.scale.set(1.3,.75,1);put(g,rock,-3+i*.59,2.2+Math.sin(i*Math.PI/10)*1.3,-.38)}
 return g;
}
export function storyBlockout(o){
 const g=new THREE.Group();g.name=o.id;g.position.set(...o.position);g.rotation.y=Math.atan2(-o.position[0],-o.position[2]);const [W,H,D]=o.size,w=W*.78,d=D*.78,h=H*.58,rise=H*.31,wall=mat(0xb4a890,'plaster');
 put(g,box(w,h,d,wall,0,.07),0,h/2,0);
 const profile=new THREE.Shape();profile.moveTo(-w/2,0);for(let i=0;i<=20;i++){const x=-w/2+w*i/20;profile.lineTo(x,rise*Math.pow(Math.max(0,1-Math.abs(x)/(w/2)),1.28))}profile.lineTo(w/2,0);profile.closePath();
 put(g,new THREE.Mesh(new THREE.ExtrudeGeometry(profile,{depth:d,bevelEnabled:false}),wall),0,h,-d/2);
 const rw=w+.5,rd=d+.5,Y=x=>rise*Math.pow(Math.max(0,1-Math.abs(x)/(rw/2)),1.28)+.05,positions=[],indices=[];
 for(let j=0;j<2;j++)for(let i=0;i<=20;i++){const x=-rw/2+rw*i/20;positions.push(x,h+Y(x),(j-.5)*rd)}for(let i=0;i<20;i++)indices.push(i,i+21,i+1,i+1,i+21,i+22);
 const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geo.setIndex(indices);geo.computeVertexNormals();const material=mat(0x8f7867,'roof').clone();material.side=THREE.DoubleSide;const roof=new THREE.Mesh(geo,material);roof.castShadow=roof.receiveShadow=true;g.add(roof);return g;
}

// Sculpted, coherent building volumes: all structural layers and trim are deformed
// by the same mapping in local space. Instance centers and orientation are mapped
// using the local Jacobian so the tiles keep following the roof.
export function sculptBuilding(g,kind,id){
 if(kind==='clocktower')return g;
 const h=kind==='clocktower'?14.6:kind==='merchant'?9:kind==='bakery'?6.7:6.7;
 const seed=[...id].reduce((n,c)=>n+c.charCodeAt(0),0),dir=seed%2?1:-1;
 const lean=kind==='clocktower'?.76:kind==='merchant'?.44:.36;
 const warp=p=>{const t=Math.max(0,p.y/h),bend=dir*lean*t*t;const swell=kind==='clocktower'?(1-.095*Math.min(1,t)+.035*Math.sin(t*6)):1+.048*Math.sin(Math.PI*t);return new THREE.Vector3(p.x*swell+bend,p.y+.07*Math.sin(p.x*.9)*Math.min(1,t),p.z*(1+.035*Math.sin(Math.PI*t))-.17*t*t)};
 g.updateMatrixWorld(true);const inv=g.matrixWorld.clone().invert(),local=new THREE.Matrix4(),back=new THREE.Matrix4(),p=new THREE.Vector3(),m=new THREE.Matrix4(),basis=new THREE.Matrix4();
 g.traverse(o=>{
 if(!o.isMesh)return;
 local.multiplyMatrices(inv,o.matrixWorld);back.copy(local).invert();
 if(o.isInstancedMesh){for(let i=0;i<o.count;i++){o.getMatrixAt(i,m);const full=local.clone().multiply(m),c=new THREE.Vector3().setFromMatrixPosition(full),q=warp(c),x=new THREE.Vector3().setFromMatrixColumn(full,0),y=new THREE.Vector3().setFromMatrixColumn(full,1),z=new THREE.Vector3().setFromMatrixColumn(full,2);const bx=warp(c.clone().add(x)).sub(q),by=warp(c.clone().add(y)).sub(q),bz=warp(c.clone().add(z)).sub(q);basis.makeBasis(bx,by,bz).setPosition(q);o.setMatrixAt(i,back.clone().multiply(basis))}o.instanceMatrix.needsUpdate=true;o.computeBoundingBox();o.computeBoundingSphere();return}
 // Only clone the per-building vertex data, never mutate shared cached geometry.
 o.geometry=o.geometry.clone();const pos=o.geometry.attributes.position;
 for(let i=0;i<pos.count;i++){p.fromBufferAttribute(pos,i).applyMatrix4(local);p.copy(warp(p)).applyMatrix4(back);pos.setXYZ(i,p.x,p.y,p.z)}pos.needsUpdate=true;o.geometry.computeVertexNormals();o.geometry.computeBoundingBox();o.geometry.computeBoundingSphere();
 });
 return g;
}
