import { height, PATHS, RIVER, POND, BRIDGE, SITES } from '../src/layout.js';
import { villageHomes } from '../src/village-homes.js';
export const sourceRevision = '7bc92bf179248653c53b27e7298ff712b9d919e8';
export const tileSize = 32;
const entries = [];
function add(id, kind, x, z, w, d, h, detail='blockout', extra={}) {
  const y=height(x,z);
  entries.push({id,kind,asset:id+(kind==='clocktower'?'@hero-1':kind==='elder-tree'?'@prototype-1':'@prototype-4'),position:[x,y,z],ownerTile:[Math.floor(x/tileSize),Math.floor(z/tileSize)],bounds:{min:[x-w/2,y,z-d/2],max:[x+w/2,y+h,z+d/2]},size:[w,h,d],detail,...extra});
}
for (const home of villageHomes) add(home.id+'-cottage','cottage',...home.site,10,10,9,'hero',{home});
add('bruno-cottage','cottage',-17,-13,7,7,8);
add('player-cottage','cottage',6,28,7,7,8);
add('bakery','bakery',7,8.5,14,14,8,'hero');
add('clocktower','clocktower',0,-10,11.0,9.0,18.1,'hero',{anchors:{face:[-.3,9.59,-6.84],entrance:[0,.48,-6.9],lantern:[.18,14.61,-10]},generator:'hero-clocktower@1'});
add('post-office','merchant',-8,6,8,8,10.5,'hero',{color:0x91a8a2,label:'POST'});
add('merchant-house','merchant',9,-5,8,8,10.5,'hero',{color:0xcfab85,label:'GENERAL STORE'});
add('lantern-bookshop','merchant',-8,-2,8,8,10.5,'hero',{color:0xb2a0ba,label:'BOOKS'});
add('tailors-corner','merchant',-10,-17.5,8,8,10.5,'hero',{color:0xd6b18b,label:'TAILOR'});
add('well','well',0,0,3,3,4,'hero');
add('market','market',-5,23,8,5,4);
add('farm-barn','barn',-21,21,9,7,5);
add('orchard','orchard',SITES.orchard.x,SITES.orchard.z,12,12,4);
add('cider-stand','stall',-28,2,4,3,3);
add('pond-shelter','shelter',-16,37,4,4,3);
add('elder-tree','elder-tree',SITES.glade.x,SITES.glade.z,10,10,12);
add('echo-cave','cave',SITES.cave.x,SITES.cave.z,9,8,6);
add('watchtower','tower',SITES.tower.x,SITES.tower.z,6,6,14);
add('bridge','bridge',(BRIDGE.x0+BRIDGE.x1)/2,BRIDGE.z,BRIDGE.x1-BRIDGE.x0,4,3);
add('watermill','mill',43,-14,8,7,8);
add('meadow-lodge','cottage',51,-32,7,6,6);
add('meadow-workshop','workshop',57,-32,7,6,6);
add('meadow-bakehouse','cottage',60,-26,7,6,6);
add('community-hall','civic',-14,-23,9,8,8);
add('forgotten-cottage','cottage',-27,-12,6,6,6);
add('woodland-shelter','shelter',-6,-48,5,4,4);
add('boathouse','shelter',-24,42,5,5,4);
add('railway-station','station',14,36,12,6,6);
export const world={id:'willowbend-valley',revision:'prototype-5',sourceRevision,tileSize,roads:PATHS,river:RIVER,pond:POND,objects:entries};
export function query({id,text,bounds}={}){
  return entries.filter(o=>(!id||o.id===id)&&(!text||(o.id+' '+o.kind).includes(text.toLowerCase()))&&(!bounds||[0,1,2].every(i=>o.bounds.max[i]>=bounds.min[i]&&o.bounds.min[i]<=bounds.max[i])));
}
export function tile(x,z){return query({bounds:{min:[x*tileSize,-100,z*tileSize],max:[(x+1)*tileSize,100,(z+1)*tileSize]}})}
export const catalog={characters:[{id:'biscuit',asset:'biscuit@prototype-1',clips:['idle','walk','react','look-up','speak']}],objects:entries.map(({id,asset,kind})=>({id,asset,kind}))};
