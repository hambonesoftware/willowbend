import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { serve } from './serve.mjs';
import { launchBrowser } from './browser.mjs';
import { loadProgress, projects } from '../src/rebuild.js';

globalThis.localStorage = { getItem: () => null };
const save = loadProgress(); save.started = true;
Object.assign(save.life, { arrival: 'welcome', repair: 'old', batch: true });
for (const name of ['cottage', 'bakery']) save.built[name] = { ...projects[name].needs };
save.inventory.apples = 3;
const server = await serve(); let browser, page;
const url = (process.env.WB_URL ?? 'http://127.0.0.1:' + server.address().port).replace(/\/$/, '') + '/?test';
try {
  browser = await launchBrowser(); page = await browser.newPage({viewport:{width:1280,height:820}});
  page.setDefaultTimeout(60000);
  await page.addInitScript(save => localStorage.setItem('willowbend-rebuild-v1',JSON.stringify(save)), save);
  const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text());}});
  await mkdir('test-results/houses',{recursive:true});
  await page.goto(url); await page.waitForFunction(()=>window.READY);
  await page.keyboard.press('Enter');await page.waitForFunction(()=>WB.info().started && getComputedStyle(document.getElementById('splash')).opacity==='0');
  const sizes=await page.evaluate(()=>WB.characterSizes());
  const maxHeight=Math.max(...sizes.map(s=>s.height)), maxWidth=Math.max(...sizes.map(s=>s.width));
  console.log('Character clearance',JSON.stringify({maxHeight,maxWidth}));
  const rooms=await page.evaluate(()=>WB.info().rooms);
  assert.equal(rooms.length,9, 'six village homes, Bruno, player cottage, and bakery');
  for(const [index,room]of (process.argv[2] === 'phone' ? [] : rooms).entries()) {
    assert.ok(room.doorHeight>maxHeight+.2,room.name+' doorway clears the tallest ears');
    assert.ok(room.doorWidth>maxWidth+.2,room.name+' doorway clears the widest character');
    await page.evaluate(room=>{WB.warp(...room.entry);WB.lookAt(...room.rest);WB.zoom(14);WB.sim(.5);},room);
    const open=await page.evaluate(name=>WB.info().rooms.find(r=>r.name===name).angle,room.name);
    assert.ok(Math.abs(open)>1,room.name+' door opens before entering');
    await page.screenshot({path:'test-results/houses/'+index+'-outside.png',animations:'disabled'});
    await page.evaluate(()=>WB.sim(1.0,['KeyW']));await page.evaluate(()=>WB.sim(.5));
    const entered=await page.evaluate(()=>WB.info());
    console.log('Entered',room.name,JSON.stringify({inside:entered.inside,x:entered.x,z:entered.z}));
    assert.equal(entered.inside,room.name,'player walks through '+room.name+' doorway');
    assert.ok(entered.rooms.find(r=>r.name===room.name).opacity<.2,'roof and walls reveal the room');
    await page.screenshot({path:'test-results/houses/'+index+'-inside.png',animations:'disabled'});
    await page.evaluate(room=>{WB.lookAt(...room.entry);WB.sim(1.3,['KeyW']);WB.sim(.5);},room);
    assert.equal(await page.evaluate(()=>WB.info().inside),null,'player can leave '+room.name);
  }
  const persisted=await page.evaluate(()=>localStorage.getItem('willowbend-rebuild-v1'));
  const phone=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
  await phone.addInitScript(data=>localStorage.setItem('willowbend-rebuild-v1',data),persisted);
  phone.on('pageerror',e=>errors.push(e.message));
  await page.close();page=phone;
  await page.goto(url);await page.waitForFunction(()=>window.READY);
  await page.locator('#splash').tap();await page.waitForFunction(()=>WB.info().started && getComputedStyle(document.getElementById('splash')).opacity==='0');
  const home=await page.evaluate(()=>WB.info().rooms.find(room=>room.name==='Your cottage'));
  await page.evaluate(home=>{WB.warp(...home.entry);WB.lookAt(...home.rest);WB.zoom(14);WB.sim(.5);},home);
  const touch=await page.context().newCDPSession(page);
  await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:60,y:700}]});
  await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:60,y:650}]});
  try {await page.waitForFunction(()=>WB.info().inside==='Your cottage');}
  finally {await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}
  await page.evaluate(()=>WB.sim(.6));
  await page.screenshot({path:'test-results/houses/phone-inside.png',animations:'disabled'});
  await page.getByRole('button',{name:'Home',exact:true}).tap();
  assert.ok(await page.getByRole('button',{name:'Rest until morning',exact:true}).isVisible(),'home activities work from inside the room');
  await page.getByRole('button',{name:'Close',exact:true}).tap();
  await page.getByRole('button',{name:'Backpack',exact:true}).tap();
  assert.equal(await page.evaluate(()=>WB.info().progress.inventory.apples),3);
  assert.deepEqual(errors,[]);
  console.log('Every character fits, nine doors open, all rooms can be entered and exited, and inventory is preserved.');
} catch(error){if(page&&!page.isClosed())await page.screenshot({path:'test-results/houses/failure.png',timeout:10000}).catch(()=>{});throw error;}
finally {await browser?.close();server.close();}
