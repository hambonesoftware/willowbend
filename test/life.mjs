import { villagerRoutine } from '../src/villager-routines.js';
import { buildingHit, clearCamera, easeCamera } from '../src/camera-clearance.js';
import { bakerPath } from '../src/bakery-paths.js';
import { addBoxSolid, addSolid, walkable } from '../src/layout.js';
import { bakeryRoutine, bakeryStations } from '../src/bakery-routines.js';
import assert from 'node:assert/strict';
import { advanceDay, calendar, chapter, createLife, DAY_SECONDS, friendship, letters, remember } from '../src/life.js';
import { raceCourse, scheduledSpot, timingHit } from '../src/activities.js';
import { availableArc } from '../src/villager-stories.js';
import { complete, contribute, loadProgress, saveProgress } from '../src/rebuild.js';

const cameraPivot = { x: 0, y: 1.3, z: 0 }, cameraDesired = { x: 0, y: 4, z: 8 };
const cameraBuilding = { x: 0, y: 0, z: 4, yaw: .2, w: 1.5, d: 1.5, h: 4 };
assert.deepEqual(clearCamera(cameraPivot, cameraDesired, []), cameraDesired, 'open camera views stay unchanged');
assert.ok(buildingHit(cameraPivot, cameraDesired, cameraBuilding) < 1, 'the bakery-sized envelope blocks the camera');
const cameraSafe = clearCamera(cameraPivot, cameraDesired, [cameraBuilding]);
assert.equal(buildingHit(cameraPivot, cameraSafe, cameraBuilding), 1, 'the camera finds an open angle around the building');
assert.equal(cameraSafe.y, cameraDesired.y, 'an available side view preserves camera height');
let easedAngle = 0;
let easedPosition;
for (let frame = 0; frame < 30; frame++) {
  const eased = easeCamera(cameraPivot, cameraDesired, [cameraBuilding], easedAngle, 1 / 30);
  assert.ok(Math.abs(eased.angle - easedAngle) < .65, 'camera clearance eases its turn');
  assert.equal(buildingHit(cameraPivot, eased.position, cameraBuilding), 1, 'camera remains clear while easing');
  easedAngle = eased.angle;
  easedPosition = eased.position;
}
assert.notEqual(easedAngle, 0, 'camera moves to a clear side view');
assert.equal(easedPosition.y, cameraDesired.y, 'camera regains its full height after clearing the obstruction');
assert.ok(Math.abs(Math.hypot(easedPosition.x, easedPosition.z) - 8) < .001, 'camera regains its full boom length');
const angledWall = addBoxSolid(0, 0, .06, 2, Math.PI / 4);
const besideWall = { x: -.36, z: .36 };
assert.ok(walkable(besideWall.x, besideWall.z, .42));
const firstStep = bakerPath(besideWall, [0, 3.2]);
assert.ok(walkable(...firstStep, .44), 'a villager beside an angled house starts on a reachable path cell');
angledWall.enabled = () => false;
const cart = addSolid(.4, 1.036, .65);
const passingCart = { x: 0, z: 0 };
bakerPath(passingCart, [1.6, 0]);
assert.ok(passingCart.bakeryJourney.points.length > 0, 'a route around the cart exists');
let previous = [passingCart.x, passingCart.z];
for (const point of passingCart.bakeryJourney.points) {
  const distance = Math.hypot(point[0] - previous[0], point[1] - previous[1]);
  for (let i = 0; i <= Math.ceil(distance / .02); i++) {
    const t = i / Math.max(1, Math.ceil(distance / .02));
    assert.ok(walkable(previous[0] + (point[0] - previous[0]) * t, previous[1] + (point[1] - previous[1]) * t, .42), 'every step clears the cart between waypoints');
  }
  previous = point;
}
cart.enabled = () => false;

const life = createLife();
assert.match(chapter(life, () => false)[0], /^I ·/);
assert.equal(calendar(life).phase, 'Morning');
assert.equal(advanceDay(life, DAY_SECONDS / 4), false);
assert.equal(calendar(life).phase, 'Afternoon');
assert.equal(advanceDay(life, DAY_SECONDS), true);
assert.equal(calendar(life).weather, 'Rain');
assert.equal(life.stock.wood, 5);
assert.equal(calendar({ ...life, time: DAY_SECONDS * 7 }).season, 'Summer');
remember(life, 'Pip', 'Shared a pastry.', 2);
remember(life, 'Pip', 'Shared a pastry.', 2);
assert.equal(friendship(life, 'Pip').points, 2);
const milestones = {
  Mabel: state => { state.life.scrapbook = true; },
  Bruno: state => { state.life.repair = 'old'; },
  Pip: state => { state.life.batch = true; },
  Dot: state => { state.life.lantern = 'found'; },
  Biscuit: state => { state.life.treasure = 'found'; },
  Fennel: state => { state.life.keeper = true; },
  Hazel: state => { state.errands.market = 'done'; },
  Reed: state => { state.life.catches = 1; },
  Clover: state => { state.life.batch = true; },
};
for (const [name, completeMilestone] of Object.entries(milestones)) {
  const state = { life: createLife(), errands: {} };
  assert.equal(availableArc(state, name), null);
  const bond = friendship(state.life, name);
  bond.points++;
  const firstScene = availableArc(state, name);
  assert.ok(firstScene?.every(Boolean), name);
  bond.stage++;
  assert.equal(availableArc(state, name), null, name);
  bond.points += 1;
  const middleScene = availableArc(state, name);
  assert.ok(middleScene?.every(Boolean), name);
  assert.notDeepEqual(firstScene, middleScene);
  bond.stage++;
  bond.points += 2;
  assert.equal(availableArc(state, name), null, name);
  completeMilestone(state);
  const endingScene = availableArc(state, name);
  assert.ok(endingScene?.every(Boolean), name);
  assert.notDeepEqual(middleScene, endingScene);
  bond.stage++;
  assert.equal(availableArc(state, name), null, name);
}
assert.equal(raceCourse.length, 4);
assert.equal(timingHit(2.9, .89), true);
assert.equal(timingHit(1.6, .89), false);
assert.notDeepEqual(scheduledSpot({ name: 'Pip', home: [11, 13] }, 'Morning', true, false),
  scheduledSpot({ name: 'Pip', home: [11, 13] }, 'Morning', false, false));
assert.deepEqual(scheduledSpot({ name: 'Reed', home: [-16, 37] }, 'Night', true, false), [-16, 37]);

for (const [name, station] of Object.entries(bakeryStations)) {
  const villager = { name, x: station.spot[0], z: station.spot[1], home: [11, 13] };
  assert.deepEqual(scheduledSpot(villager, 'Morning', true, false), station.spot);
  assert.deepEqual(scheduledSpot(villager, 'Afternoon', true, false), station.spot);
  assert.ok(bakeryRoutine(villager, { phase: 'Morning' }, true, false, false));
  assert.equal(bakeryRoutine(villager, { phase: 'Morning' }, false, false, false), null);
  assert.equal(bakeryRoutine(villager, { phase: 'Morning' }, true, false, true), null);
  assert.equal(bakeryRoutine(villager, { phase: 'Morning' }, true, true, false), null);
  assert.equal(bakeryRoutine(villager, { phase: 'Evening' }, true, false, false), null);
  const night = scheduledSpot(villager, 'Night', true, false);
  if (name === 'Pip') assert.ok(Math.abs(Math.hypot(night[0] - 13, night[1] - 15) - .35) < .001, 'Pip returns inside the resized cottage');
  else assert.deepEqual(night, villager.home);
}

for (const name of ['Mabel', 'Bruno', 'Dot', 'Biscuit', 'Fennel', 'Hazel', 'Reed']) {
  const spot = scheduledSpot({ name }, 'Morning', true, false);
  const villager = { name, x: spot[0], z: spot[1] };
  assert.ok(villagerRoutine(villager, spot, { phase: 'Morning' }, { arrival: 'welcome' }), name);
  assert.equal(villagerRoutine(villager, spot, { phase: 'Morning' }, { arrival: null }), null, name);
  assert.equal(villagerRoutine(villager, spot, { phase: 'Evening' }, { arrival: 'welcome' }), null, name);
  assert.equal(villagerRoutine(villager, null, { phase: 'Morning' }, { arrival: 'welcome' }), null, name);
}
assert.equal(villagerRoutine({ name: 'Dot', x: 12, z: 4 }, [12, 4], { phase: 'Morning' },
  { arrival: 'welcome', lantern: 'invited' }), null);
Object.assign(life, { arrival: 'welcome', repair: 'old', batch: true });
assert.match(chapter(life, () => false)[0], /^II ·/);
Object.assign(life, { scrapbook: true, lantern: 'found', echo: true, keeper: true });
assert.match(chapter(life, () => false)[0], /^III ·/);
assert.match(chapter(life, () => true)[0], /^IV ·/);
life.festival = 'share';
assert.match(chapter(life, () => true)[0], /After the Lanterns/);
assert.deepEqual(letters(life).map(note => note[0]), ['postcard', 'welcome', 'latch', 'breakfast', 'keeper', 'thanks']);

const legacy = { version: 1, started: true, inventory: { planks: 1 }, photos: { cottage: 'legacy-photo' },
  built: { cottage: { planks: 3 } }, gathered: ['creek'] };
let saved = JSON.stringify(legacy);
globalThis.localStorage = { getItem: () => saved, setItem: (key, data) => { saved = data; } };
const progress = loadProgress();
assert.equal(progress.life.harvests.creek, 0);
assert.equal(progress.photos.cottage, 'legacy-photo');
assert.equal(complete(progress, 'cottage'), true);
assert.deepEqual(contribute(progress, 'cottage'), []);
assert.equal(progress.inventory.planks, 1);
progress.life = life;
assert.equal(saveProgress(progress), true);
assert.deepEqual(loadProgress().life, life);
console.log('Life systems, chapter gates, timing, schedules, and save migration passed.');
