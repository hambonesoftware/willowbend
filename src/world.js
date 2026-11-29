import { grainTexture, storyMaterial, updateArt } from './art-materials.js';
import { villageScenery } from './village-scenery.js';
import { squareGardens } from './square-gardens.js';
import { villageHomes } from './village-homes.js';
import { HOUSE_XZ, HOUSE_Y, houseWidth } from './house-size.js';
import { rooms, roomFootprint, updateRooms } from './house-rooms.js';
import { bakeryCourtyard } from './bakery-courtyard.js';
// Builds the land, water, paths, sky and every piece of scenery, then bakes the static parts.
import * as THREE from 'three';
import { lifeScenery } from './life-scenery.js';
import { flat, glowTex, bake, ball, at, cone, mesh, box } from './gfx.js';
import { reseed, rand, rng, pick, fbm, smooth, lerp, polyDist } from './util.js';
import {
  WATER, WORLD, RING, LIMIT, RIVER, POND, BRIDGE, PATHS, SITES,
  height, groundAt, bridgeDeck, onBridge, pathDist, hitSolid, addSolid,
} from './layout.js';
import * as P from './props.js';
import { deposits, projects, workbench, plots, meadowBoard, neighborhood, plotProject, villageJobs } from './rebuild.js';

const SKY = { top: 0x76b2cc, mid: 0xb5d1d2, bot: 0xf3dfbb, fog: 0xd8e0cf };
const PETALS = [0xffffff, 0xff8fb0, 0xffd166, 0xc79bff, 0xff7a59];

export function buildWorld(scene) {
  reseed(20261112);
  const W = { clouds: [], live: [] };
  scene.fog = new THREE.Fog(SKY.fog, 110, 330);
  scene.background = new THREE.Color(SKY.mid);

  // ---------- light ----------
  const daylight = new THREE.HemisphereLight(0xf1f0de, 0xb8a583, 1.6);
  scene.add(daylight);
  const sun = new THREE.DirectionalLight(0xffe0ae, 2.05);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 160 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.05;
  scene.add(sun, sun.target);
  W.sun = sun;
  const SUN_DIR = new THREE.Vector3(-20, 28, -20).normalize();
  // the shadow box follows whoever we're looking at, snapped to whole texels so edges don't crawl
  W.follow = (x, z) => {
    const texel = 68 / 2048;
    const sx = Math.round(x / texel) * texel, sz = Math.round(z / texel) * texel;
    sun.target.position.set(sx, 0, sz);
    sun.position.set(sx + SUN_DIR.x * 70, SUN_DIR.y * 70, sz + SUN_DIR.z * 70);
  };
  W.follow(0, 0);

  // ---------- sky ----------
  const sky = new THREE.Mesh(new THREE.SphereGeometry(500, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(SKY.top) }, mid: { value: new THREE.Color(SKY.mid) }, bot: { value: new THREE.Color(SKY.bot) } },
    vertexShader: 'varying vec3 vP; void main() { vP = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 mid; uniform vec3 bot; varying vec3 vP; void main() { float h = normalize(vP - cameraPosition).y; vec3 c = mix(bot, mid, smoothstep(-0.02, 0.16, h)); c = mix(c, top, smoothstep(0.14, 0.5, h)); gl_FragColor = vec4(c, 1.0); }',
  }));
  sky.renderOrder = -2;
  scene.add(sky);
  W.sky = sky;
  const sunGroup = new THREE.Group();
  sunGroup.add(flat(new THREE.PlaneGeometry(140, 140), 0xffe9a0, { map: glowTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  sunGroup.add(at(flat(new THREE.CircleGeometry(11, 40), 0xffe58a, { fog: false }), 0, 0, 1));
  scene.add(sunGroup);
  W.sunDisk = sunGroup;

  function cloud(s) {
    const g = new THREE.Group();
    for (const [bx, by, r] of [[0, 0, 3.2], [3.6, -0.4, 2.5], [-3.7, -0.5, 2.3], [1.6, 1.5, 2.3], [-1.7, 1.2, 2.0], [6.4, -0.9, 1.6], [-6.2, -1.0, 1.5]]) {
      const b = flat(new THREE.SphereGeometry(r, 14, 10), 0xffffff, { fog: false });
      b.scale.y = 0.72;
      g.add(at(b, bx, by, 0));
    }
    g.scale.setScalar(s);
    return g;
  }
  for (let i = 0; i < 16; i++) {
    const c = cloud(rand(1.6, 2.8)), a = rand(0, 6.28), r = rand(180, 320);
    c.position.set(Math.cos(a) * r, rand(55, 110), Math.sin(a) * r);
    c.userData.speed = rand(0.6, 1.4);
    scene.add(c);
    W.clouds.push(c);
  }

  // far ranges past the edge of the map, pale with distance
  const far = new THREE.Group();
  for (let i = 0; i < 46; i++) {
    const a = (i / 46) * Math.PI * 2 + rand(-0.05, 0.05), r = rand(200, 250), h = rand(30, 62), w = rand(26, 44);
    const col = pick([0xa4b3b0, 0x94a8a5, 0x9fafa7, 0xb0b9aa]);
    const m = ball(1, col, 0, 14, 10);
    m.scale.set(w, h, w * .7);
    m.castShadow = m.receiveShadow = false;
    far.add(at(m, Math.cos(a) * r, -10, RING.z + Math.sin(a) * r));
  }
  scene.add(far);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(700, 48), storyMaterial(0x9cac83));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -6;
  scene.add(floor);

  // ---------- terrain ----------
  const SEG = 230;
  const tg = new THREE.PlaneGeometry(WORLD, WORLD, SEG, SEG);
  tg.rotateX(-Math.PI / 2);
  tg.translate(0, 0, RING.z);
  const pos = tg.attributes.position, cols = new Float32Array(pos.count * 3), c = new THREE.Color(), c2 = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), h = height(x, z);
    pos.setY(i, h);
    const n = fbm(x * 0.05, z * 0.05, 3);
    c.set(0x97b875).lerp(c2.set(0x87aa6a), smooth(-0.3, 0.4, n));
    if (x > 38) c.lerp(c2.set(0xb0c881), 0.55);                                  // sunny meadow
    if (z < -30 && x < 24 && x > -62) c.lerp(c2.set(0x738f61), smooth(-30, -42, z) * 0.75); // woods floor
    if (x < -54) c.lerp(c2.set(0x9cc47a), smooth(-54, -66, x) * 0.6);             // dry highland grass
    // beaches only along real water, not wherever the meadow happens to dip
    const shore = polyDist(RIVER, x, z) < 11 || Math.hypot(x - POND.x, z - POND.z) < POND.r + 6 ? 0.55 : 0.15;
    if (h < WATER + shore) c.lerp(c2.set(0xf2d9a2), smooth(WATER + shore, WATER + shore - 0.3, h));
    if (h < WATER) c.lerp(c2.set(0xc9b27e), smooth(WATER, WATER - 0.6, h));
    if (h > 7) c.lerp(c2.set(0xb7b0c2), smooth(7, 10, h));
    if (h > 22) c.lerp(c2.set(0xffffff), smooth(22, 26, h));
    const courtyardBlend = Math.max(0, 1 - Math.hypot((x - 7) / 18, (z - 7) / 16));
    c.lerp(c2.set(0x9daa75), courtyardBlend * .72);
    cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b;
  }
  tg.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  tg.computeVertexNormals();
  const terrain = new THREE.Mesh(tg, new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 1, map: grainTexture('soil') }));
  // Terrain uses world-sized texture coordinates, with fine grain over the broad color fields.
  const terrainUv = tg.attributes.uv;
  for (let i = 0; i < pos.count; i++) terrainUv.setXY(i, pos.getX(i) * .18, pos.getZ(i) * .18);
  terrain.receiveShadow = true;
  scene.add(terrain);
  W.terrain = terrain;

  // ---------- water ----------
  const WSEG = 150;
  const wg = new THREE.PlaneGeometry(WORLD, WORLD, WSEG, WSEG);
  wg.rotateX(-Math.PI / 2);
  wg.translate(0, WATER, RING.z);
  const wpos = wg.attributes.position, wcol = new Float32Array(wpos.count * 3);
  for (let i = 0; i < wpos.count; i++) {
    const depth = WATER - height(wpos.getX(i), wpos.getZ(i));
    c.set(0x9dbeb9).lerp(c2.set(0x557f8c), smooth(0.1, 1.3, depth));
    if (depth < 0.12) c.lerp(c2.set(0xe3e5d4), smooth(0.12, -0.05, depth) * 0.9);
    wcol[i * 3] = c.r; wcol[i * 3 + 1] = c.g; wcol[i * 3 + 2] = c.b;
  }
  wg.setAttribute('color', new THREE.BufferAttribute(wcol, 3));
  const water = new THREE.Mesh(wg, new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: .38, metalness: .02, transparent: true, opacity: .88 }));
  const waterClock = { value: 0 };
  water.material.onBeforeCompile = shader => {
    shader.uniforms.waterClock = waterClock;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform float waterClock;');
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      transformed.y += (sin(transformed.x * .7 + waterClock) + sin(transformed.z * .6 + waterClock * .7)) * .013;
    `);
  };
  water.receiveShadow = true;
  scene.add(water);
  // glints that drift on the water
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, depthWrite: false });
  W.glints = [];
  for (let i = 0; i < 90; i++) {
    let x, z;
    if (i < 30) { const a = rand(0, 6.28), r = rand(0, POND.r - 3); x = POND.x + Math.cos(a) * r; z = POND.z + Math.sin(a) * r; }
    else { const k = Math.floor(rand(0, RIVER.length - 1)), t = rng(); x = lerp(RIVER[k][0], RIVER[k + 1][0], t) + rand(-1.5, 1.5); z = lerp(RIVER[k][1], RIVER[k + 1][1], t); }
    if (height(x, z) > WATER - 0.3) continue;
    const g = flat(new THREE.PlaneGeometry(0.7, 0.09), 0xffffff, {});
    g.material = glintMat;
    g.rotation.x = -Math.PI / 2; g.rotation.z = rand(-0.3, 0.3);
    g.position.set(x, WATER + 0.02, z);
    g.userData.ph = rand(0, 6.28);
    scene.add(g);
    W.glints.push(g);
  }

  // ---------- paths ----------
  function ribbon(pts, width, color, lift) {
    const curve = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)));
    const N = Math.ceil(curve.getLength() / 0.45), P2 = [], idx = [], skip = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N, p = curve.getPoint(t), tan = curve.getTangent(t), w = width * 0.5 * (1 + 0.09 * Math.sin(t * N * 0.37));
      const ax = p.x + tan.z * w, az = p.z - tan.x * w, bx = p.x - tan.z * w, bz = p.z + tan.x * w;
      P2.push(ax, height(ax, az) + lift, az, bx, height(bx, bz) + lift, bz);
      skip.push(onBridge(p.x, p.z) || height(p.x, p.z) < WATER + 0.05);
    }
    // the path stops at the water and picks up again past the bridge
    for (let i = 0; i < N; i++) if (!skip[i] && !skip[i + 1]) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(P2, 3));
    const uv = [];
    for (let i = 0; i < P2.length; i += 3) uv.push(P2[i] * .25, P2[i + 2] * .25);
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 1, map: grainTexture('soil'), polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
    m.receiveShadow = true;
    scene.add(m);
  }
  for (const p of Object.values(PATHS)) {
    ribbon(p, 2.5, 0xb59b75, 0.04); ribbon(p, 2.05, 0xd0bd93, 0.06);
    // round off where the road runs out
    const [ex, ez] = p[p.length - 1];
    for (const [r, col, lift, f] of [[1.25, 0xb59b75, 0.04, -2], [1.03, 0xd0bd93, 0.06, -3]]) {
      const cap = new THREE.Mesh(new THREE.CircleGeometry(r, 24), new THREE.MeshStandardMaterial({ color: col, roughness: 1, map: grainTexture('soil'), polygonOffset: true, polygonOffsetFactor: f, polygonOffsetUnits: f * 2 }));
      cap.rotation.x = -Math.PI / 2; cap.position.set(ex, height(ex, ez) + lift + 0.02, ez); cap.receiveShadow = true;
      scene.add(cap);
    }
  }
  const plaza = new THREE.Mesh(new THREE.CircleGeometry(SITES.plaza.r + 0.35, 48), new THREE.MeshStandardMaterial({ color: 0xad9f80, roughness: 1, map: grainTexture('paving'), polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
  plaza.rotation.x = -Math.PI / 2; plaza.position.y = 0.05; plaza.receiveShadow = true;
  scene.add(plaza);
  const plazaIn = new THREE.Mesh(new THREE.CircleGeometry(SITES.plaza.r, 48), new THREE.MeshStandardMaterial({ color: 0xcdbb96, roughness: 1, map: grainTexture('paving'), polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }));
  const plazaUv = plazaIn.geometry.attributes.uv;
  for (let i = 0; i < plazaUv.count; i++) plazaUv.setXY(i, plazaUv.getX(i) * 4, plazaUv.getY(i) * 4);
  plazaIn.rotation.x = -Math.PI / 2; plazaIn.position.y = 0.07; plazaIn.receiveShadow = true;
  scene.add(plazaIn);

  // ---------- scenery ----------
  const root = new THREE.Group();
  const add = g => { root.add(g); return g; };
  const toPlaza = (x, z) => P.facing(x, z, 0, 0);

  // the village
  add(P.well(0, 0));
  for (const { site: [x, z], ...o } of villageHomes) {
    add(P.cottage(x, z, toPlaza(x, z), o));
    const ry = toPlaza(x, z), fx = Math.sin(ry), fz = Math.cos(ry);
    add(P.bush(x - fz * 2.4 + fx * 1.2, z + fx * 2.4 + fz * 1.2, 0.8, 0x58b05c, pick(PETALS)));
  }
  W.homes = { cat: [-10, -9], bunny: [13, 15], bear: [-17, -13], duck: [15, 3], dog: [8, -14], frog: [-11, 12] };
  const [houseX, houseZ] = W.homes.bear;
  const houseFacing = toPlaza(houseX, houseZ);
  const frame = P.frame(houseX, houseZ, houseFacing);
  const house = P.cottage(houseX, houseZ, houseFacing, { wall: 0xffe2c8, roof: 0xd7754f, door: 0x3fa7a0, style: 'carpenter', name: 'Bruno' });
  const frameScenery = bake(frame);
  const houseScenery = bake(house);
  scene.add(frameScenery, houseScenery);
  houseScenery.visible = false;
  W.house = houseScenery;
  add(P.logPile(-20.5, -10.5, 0.9));
  const [bx, bz] = projects.bakery.site;
  const bakeryFrame = bake(P.frame(bx, bz, toPlaza(bx, bz), 'BAKERY PROJECT'));
  const courtyard = bakeryCourtyard(scene);
  const bakery = courtyard.building;
  const oven = new THREE.Group();
  oven.position.set(9.5, height(9.5, 8), 8);
  oven.add(at(box(1.05, 0.9, 0.85, 0xbf7157, 0.04, 0.16), 0, 0.45, 0));
  oven.add(at(box(0.56, 0.32, 0.04, 0x4b3140, 0.02, 0.02), 0, 0.4, 0.44));
  scene.add(bakeryFrame, oven);
  const bench = P.bench(...workbench, Math.PI / 2);
  const benchSign = P.signboard('WORKBENCH', Math.PI / 2, workbench[0], workbench[1] - 0.5);
  scene.add(bench, benchSign);
  add(P.noticeBoard(-4.4, 9, P.facing(-4.4, 9, 0, 9)));
  for (const a of [0.785, 2.356, 3.927, 5.498]) {
    const [x, z] = a === .785 ? [4.2, 8.1] : a === 3.927 ? [-4.8, -6.3] : [Math.cos(a) * 7.4, Math.sin(a) * 7.4];
    add(P.lamp(x, z));
  }
  add(P.bench(3.9, -3.9, toPlaza(3.9, -3.9)));
  add(P.bench(-3.9, 3.9, toPlaza(-3.9, 3.9)));
  for (const a of [1.2, 4.35]) { const x = Math.cos(a) * 3.9, z = Math.sin(a) * 3.9; for (let k = 0; k < 6; k++) add(P.flower(x + rand(-0.6, 0.6), z + rand(-0.6, 0.6), pick(PETALS))); }
  add(P.signpost(-3.2, 22.5, 0.15, [['VILLAGE ↑', 0.2, 0.05], ['← LILY POND', -0.2, -0.05]]));
  add(P.signpost(-2.6, -21, -0.1, [['WOODS ↑', 0.2, 0.05], ['↓ VILLAGE', -0.2, -0.05]]));
  add(P.signpost(19.5, -14.5, -0.8, [['BRIDGE →', 0.2, 0.05], ['← VILLAGE', -0.2, -0.05]]));
  add(P.signpost(-26, -2.3, 0.2, [['← HIGHLANDS', -0.2, -0.05], ['ORCHARD ↓', 0.2, 0.05]]));

  // the farm
  const F = SITES.farm;
  add(P.crops(F.x, F.z, F.w - 1, F.d - 1));
  const fx0 = F.x - F.w / 2 - 0.4, fx1 = F.x + F.w / 2 + 0.4, fz0 = F.z - F.d / 2 - 0.4, fz1 = F.z + F.d / 2 + 0.4;
  add(P.fence(fx0, fz0, fx1, fz0)); add(P.fence(fx0, fz1, fx1, fz1)); add(P.fence(fx0, fz0, fx0, fz1));
  add(P.fence(fx1, fz0, fx1, F.z - 1.4)); add(P.fence(fx1, F.z + 1.4, fx1, fz1));
  add(P.scarecrow(F.x - 3.5, F.z - 2.4, 0.6));

  // orchard
  const fruits = [0xe8463c, 0xffb347, 0x9b6bd8];
  [-46, -41, -36, -31].forEach((x, i) => [4, 9, 14].forEach((z, j) => add(P.roundTree(x + rand(-0.6, 0.6), z + rand(-0.6, 0.6), rand(1.15, 1.35), pick([0x6cc45e, 0x74c95a]), fruits[j]))));

  // the pond
  add(P.dock(-22.6, POND.z - 0.2, -Math.PI / 2, WATER));
  for (let i = 0; i < 26; i++) {
    const a = rand(0, 6.28), r = rand(1, POND.r - 2.5), x = POND.x + Math.cos(a) * r, z = POND.z + Math.sin(a) * r;
    if (x > POND.x + 7 && Math.abs(z - POND.z) < 2) continue;
    if (height(x, z) < WATER - 0.3) root.add(P.lilyPad(x, z, WATER));
  }

  // the creek and its bridge
  add(P.bridge(BRIDGE.x0, BRIDGE.x1, BRIDGE.z, bridgeDeck));
  W.deposits = new Map();
  for (const node of deposits) {
    const { x, z, kind } = node;
    let prop;
    if (kind === 'wood') prop = P.logPile(x, z, 0.45, false);
    else {
      prop = new THREE.Group();
      prop.position.set(x, height(x, z), z);
      if (kind === 'apples') {
        prop.add(at(box(0.8, 0.32, 0.65, 0xa9794a, 0.02, 0.05), 0, 0.18, 0));
        for (const dx of [-0.23, 0, 0.23]) prop.add(at(ball(0.15, 0xe74945, 0.015, 10, 8), dx, 0.37, 0));
      } else {
        prop.add(at(ball(0.58, 0xa9a2b8, 0.03, 8, 6), 0, 0.31, 0));
        if (kind === 'copper') for (const dx of [-0.18, 0, 0.2]) {
          prop.add(at(cone(0.11, 0.4, 0xe98354, 0.018, 6), dx, 0.78, 0.1));
        }
      }
    }
    const marker = P.signboard(node.name.toUpperCase(), 0, 0, 0.7);
    marker.position.y = 0.52;
    prop.add(marker);
    scene.add(prop);
    W.deposits.set(node.id, prop);
  }

  const board = P.signpost(...meadowBoard, 0, [['MEADOW PLANNING', 0, 0]]);
  scene.add(board);
  const stakes = plots.map(([x, z], index) => {
    const prop = P.signboard('PLOT ' + (index + 1), 0, x, z);
    scene.add(prop);
    return prop;
  });
  const builds = new Map();
  const palette = { lodge: [0xffd5ab, 0x718bca], workshop: [0xe2d4a3, 0x557e6b], bakehouse: [0xffdfac, 0xc56c90] };
  W.showNeighborhood = (progress, unlocked, done) => {
    board.visible = unlocked;
    stakes.forEach((stake, index) => { stake.visible = unlocked && !Object.values(progress.plots).includes(index); });
    for (const name of Object.keys(neighborhood)) {
      if (!(name in progress.plots)) continue;
      if (!builds.has(name)) {
        const [x, z] = plotProject(progress, name).site;
        const [wall, roof] = palette[name];
        const frame = bake(P.frame(x, z, 0, 'FOUNDATION', true));
        const finished = bake(P.cottage(x, z, 0, { wall, roof, door: 0xa25746, name: neighborhood[name].title }));
        const sign = P.signboard(neighborhood[name].title.toUpperCase(), 0, x - 1.9, z + 1.5);
        scene.add(frame, finished, sign);
        builds.set(name, { frame, finished });
      }
      const { frame, finished } = builds.get(name);
      finished.visible = done(name);
      frame.visible = !finished.visible;
    }
  };

  // A roadside stop between the bridge and the climb to the watchtower.
  add(P.signpost(43, -18.5, -0.45, [['WATCHTOWER →', 0.2, 0.05], ['← WILLOWBEND', -0.2, -0.05]]));
  add(P.bench(51, -21, P.facing(51, -21, 45, -24)));
  add(P.lamp(52.8, -21.1));
  add(P.signpost(55, -22.5, -0.35, [['MEADOW REST', 0.15, 0.05], ['TOWER PATH ↑', -0.2, -0.05]]));

  // the woods, and the glade at their heart
  const G = SITES.glade;
  add(P.elderTree(G.x, G.z - 3));
  for (let i = 0; i < 9; i++) {
    const a = -Math.PI / 2 + (i - 4) * 0.62 + Math.PI;
    if (Math.abs(i - 4) < 1) continue;
    add(P.standingStone(G.x + Math.cos(a + Math.PI) * 8, G.z - 3 + Math.sin(a + Math.PI) * 8, rand(0.85, 1.15)));
  }
  for (let i = 0; i < 26; i++) { const a = rand(0, 6.28), r = rand(2.5, 6); add(P.mushroom(G.x + Math.cos(a) * r, G.z - 3 + Math.sin(a) * r, rand(0.7, 1.5), pick([0xe8554e, 0xc79bff, 0xffb347]))); }

  // landmarks out in the wilds
  add(P.watchtower(SITES.tower.x, SITES.tower.z));
  const beacon = new THREE.Group();
  beacon.position.set(SITES.tower.x, height(SITES.tower.x, SITES.tower.z) + 7.2, SITES.tower.z);
  beacon.add(at(ball(0.8, 0xffab48, 0, 12, 10), 0, 0, 0));
  beacon.add(at(ball(0.54, 0xffe09a, 0, 12, 10), 0, 0.48, 0));
  const light = new THREE.PointLight(0xffb55c, 28, 23);
  beacon.add(light);
  scene.add(beacon);
  W.showProjects = (started, cottageDone, bakeryDone, ovenBuilt, beaconDone) => {
    frameScenery.visible = !cottageDone;
    houseScenery.visible = cottageDone;
    bench.visible = benchSign.visible = started;
    bakeryFrame.visible = cottageDone && !bakeryDone;
    courtyard.sync(bakeryDone);
    oven.visible = ovenBuilt && !bakeryDone;
    beacon.visible = beaconDone;
  };
  add(P.cave(SITES.cave.x, SITES.cave.z, P.facing(SITES.cave.x, SITES.cave.z, -82, -36)));
  add(P.signpost(64, -33, -0.6, [['TOWER →', 0.2, 0.05], ['← VILLAGE', -0.2, -0.05]]));
  add(P.signpost(-74, -30, 0.5, [['← CAVE', -0.2, -0.05], ['VILLAGE →', 0.2, 0.05]]));

  // ---------- nature, scattered by rules ----------
  const ringDist = (x, z) => Math.hypot(x - RING.x, z - RING.z);
  const clear = (x, z, pad, r = 0.6) => {
    const h = height(x, z);
    return h > WATER + 0.35 && h < 9 && ringDist(x, z) < LIMIT + 6 && pathDist(x, z) > pad &&
      Math.hypot(x, z) > 9 && !plots.some(([px, pz]) => Math.hypot(x - px, z - pz) < 4) && !hitSolid(x, z, r) && !onBridge(x, z) &&
      !deposits.some(node => Math.hypot(x - node.x, z - node.z) < 2.2 + r) &&
      !(Math.abs(x - F.x) < F.w / 2 + 1.5 && Math.abs(z - F.z) < F.d / 2 + 1.5) &&
      Math.hypot(x - G.x, z - G.z) > 9.5;
  };
  const inWoods = (x, z) => z < -30 && x < 24 && x > -62;
  const sample = (n, fn) => { for (let i = 0; i < n; i++) { const a = rand(0, 6.28), r = Math.sqrt(rng()) * (LIMIT + 14), x = RING.x + Math.cos(a) * r, z = RING.z + Math.sin(a) * r; if (!roomFootprint(x, z)) fn(x, z); } };

  sample(5200, (x, z) => {
    const woods = inWoods(x, z), high = x < -54, meadow = x > 38, village = Math.hypot(x, z) < 26;
    const density = woods ? 0.55 : high ? 0.12 : meadow ? 0.05 : village ? 0.03 : 0.07;
    if (rng() > density) return;
    const pad = woods ? 2.6 : 3.2;
    if (!clear(x, z, pad, woods ? 1.3 : 1.8)) return;
    if (ringDist(x, z) > LIMIT - 4 && rng() < 0.5) return;
    if (woods) {
      const k = rng();
      if (k < 0.72) add(P.pine(x, z, rand(1.1, 1.9), pick([0x3f9d74, 0x4aa87c, 0x37906a])));
      else if (k < 0.86) add(P.roundTree(x, z, rand(1.1, 1.5), pick([0x5fb86a, 0x58b05c])));
      else add(P.birch(x, z, rand(1.0, 1.3)));
    } else if (high) {
      if (rng() < 0.5) add(P.rock(x, z, rand(0.8, 2.2), pick([0xbdb6c8, 0xb2acc0, 0xc8c2d2])));
      else add(P.pine(x, z, rand(1.0, 1.6), pick([0x3f9d74, 0x4aa87c])));
    } else if (meadow) {
      add(rng() < 0.6 ? P.birch(x, z, rand(1.0, 1.4)) : P.roundTree(x, z, rand(1.1, 1.4), pick([0x74c95a, 0x6cc45e]), rng() < 0.3 ? 0xffb347 : 0));
    } else {
      const k = rng();
      if (k < 0.5) add(P.roundTree(x, z, rand(1.1, 1.5), pick([0x6cc45e, 0x74c95a, 0x5fb86a]), rng() < 0.2 ? 0xe8463c : 0));
      else if (k < 0.75) add(P.pine(x, z, rand(1.1, 1.6)));
      else add(P.bush(x, z, rand(0.9, 1.4), pick([0x58b05c, 0x62b866]), rng() < 0.5 ? pick(PETALS) : 0));
    }
  });
  // the river banks get reeds and stones
  for (let i = 0; i < 260; i++) {
    const k = Math.floor(rand(0, RIVER.length - 1)), t = rng();
    const x = lerp(RIVER[k][0], RIVER[k + 1][0], t) + rand(-6.5, 6.5), z = lerp(RIVER[k][1], RIVER[k + 1][1], t) + rand(-2, 2);
    const h = height(x, z);
    if (h < WATER + 0.05 || h > WATER + 0.9 || ringDist(x, z) > LIMIT + 4 || onBridge(x, z) || pathDist(x, z) < 1.8) continue;
    if (rng() < 0.7) { const g = new THREE.Group(); for (let r = 0; r < 4; r++) { const c3 = cone(0.05, rand(0.6, 1.1), 0x6cae54, 0.016, 5); c3.rotation.z = rand(-0.2, 0.2); g.add(at(c3, rand(-0.2, 0.2), 0.4, rand(-0.2, 0.2))); } g.add(at(cone(0.06, 0.3, 0x8a5e3c, 0.016, 6), 0.1, 1.0, 0)); g.position.set(x, h, z); root.add(g); }
    else add(P.rock(x, z, rand(0.4, 0.8), 0xc8c2d2, false));
  }
  for (let i = 0; i < 70; i++) {
    const a = rand(0, 6.28), r = rand(POND.r - 1, POND.r + 2.5), x = POND.x + Math.cos(a) * r, z = POND.z + Math.sin(a) * r;
    if (pathDist(x, z) < 2 || hitSolid(x, z, 0.4)) continue;
    const h = height(x, z); if (h < WATER - 0.1) continue;
    const g = new THREE.Group(); for (let k = 0; k < 4; k++) { const c3 = cone(0.05, rand(0.6, 1.1), 0x6cae54, 0.016, 5); c3.rotation.z = rand(-0.2, 0.2); g.add(at(c3, rand(-0.2, 0.2), 0.4, rand(-0.2, 0.2))); } g.position.set(x, h, z); root.add(g);
  }
  // flowers and grass everywhere it's green
  sample(9000, (x, z) => {
    const h = height(x, z);
    if (h < WATER + 0.45 || h > 7 || pathDist(x, z) < 1.4 || hitSolid(x, z, 0.25) || onBridge(x, z) || Math.hypot(x, z) < SITES.plaza.r + 0.6) return;
    if (Math.abs(x - F.x) < F.w / 2 && Math.abs(z - F.z) < F.d / 2) return;
    const woods = inWoods(x, z), meadow = x > 38;
    const fl = meadow ? 0.5 : woods ? 0.08 : 0.24;
    const k = rng();
    if (k < fl * 0.2) root.add(P.flower(x, z, pick(meadow ? [0xffd166, 0xffffff, 0xc79bff, 0xff8fb0] : PETALS)));
    else if (k < 0.32) root.add(P.tuft(x, z, woods ? 0x4f9a48 : 0x5fb24f));
    else if (woods && k < 0.36) root.add(P.mushroom(x, z, rand(0.6, 1.0), pick([0xe8554e, 0xffb347])));
  });

  // ---------- bake ----------
  for (const [x, z] of [[47.5, -19], [53.5, -19.2], [56, -21]]) {
    for (let i = 0; i < 5; i++) {
      add(P.flower(x + rand(-0.7, 0.7), z + rand(-0.55, 0.55), PETALS[i]));
    }
  }

  // Connect the village road, market, farm, and pond without widening the main trail.
  for (const trail of [
    [[0, 19], [-5, 23], [-12, 20], [-19, 16]],
    [[-5, 23], [-9, 30], [-16, 37], [-22, 41]],
    [[-28, -6], [-28, -2], [-28, 2], [-36, 1]],
  ]) {
    ribbon(trail, 1.65, 0xb59b75, 0.075);
    ribbon(trail, 1.25, 0xd0bd93, 0.09);
  }

  const errands = new Map();
  for (const job of villageJobs) {
    const [x, z] = job.finish;
    const [sx, sz] = job.stop;
    const stall = bake(P.stall(x - 2.2, z, 0));
    const sign = P.signboard(job.title.toUpperCase(), 0, x - 1.8, z + 1.4);
    const marker = P.signboard(job.pickup.toUpperCase(), 0, sx, sz);
    const display = new THREE.Group();
    display.position.set(x - 2.2, height(x - 2.2, z) + 1.15, z + 0.45);
    const color = { market: 0xef86bc, pond: 0x62afb6, orchard: 0xe65043 }[job.id];
    for (const offset of [-0.35, 0, 0.35]) display.add(at(ball(0.16, color, 0.015, 10, 8), offset, 0, 0));
    scene.add(stall, sign, marker, display);
    errands.set(job.id, { marker, display });
  }
  W.showErrands = states => {
    for (const [id, { marker, display }] of errands) {
      marker.visible = states[id] === 'active';
      display.visible = states[id] === 'done';
    }
  };

  const baked = bake(root, 64);
  scene.add(baked);
  W.stats = baked.userData.stats;
  baked.traverse(o => { if (o.userData.flag) W.flag = o; });

  const villageDetails = villageScenery(scene);
  const gardens = squareGardens(scene);
  W.district = gardens.report;
  const cameraEnvelope = (x, z, yaw, w, d, eave, top, roofMargin = .85) => {
    const y = groundAt(x, z);
    return [{ x, y, z, yaw, w: w / 2 + .05, d: d / 2 + .05, h: eave },
      { x, y: y + eave, z, yaw, w: w / 2 + roofMargin, d: d / 2 + roofMargin, h: top - eave }];
  };
  W.cameraBuildings = [...villageHomes.flatMap(home => cameraEnvelope(...home.site, toPlaza(...home.site), houseWidth(home.w) * HOUSE_XZ, 2.4 * HOUSE_XZ, 2.18 * HOUSE_Y, 3.8 * HOUSE_Y)),
    ...cameraEnvelope(7, 8.5, Math.PI, 3.8 * 1.3, 2.8 * 1.3, 2.7 * 1.3, 4.5 * 1.3, .95),
    ...cameraEnvelope(-17, -13, toPlaza(-17, -13), houseWidth() * HOUSE_XZ, 2.4 * HOUSE_XZ, 2.18 * HOUSE_Y, 3.7 * HOUSE_Y),
    // The courtyard tree shares Pip's narrow approach; avoid its crown as well as the roof.
    { x: 11.7, y: groundAt(11.7, 8.7) + 1.7, z: 8.7, yaw: 0, w: 1.75, d: 1.6, h: 2.1 }];
  const bal = P.balloon();
  scene.add(bal);
  W.balloon = bal;

  const villageLife = lifeScenery(scene);
  W.setLife = villageLife.sync;
  W.gather = villageLife.gather;
  const nightTop = new THREE.Color(0x172c58), nightMid = new THREE.Color(0x42567c), nightGround = new THREE.Color(0x6d6e8c);
  const dayTop = new THREE.Color(SKY.top), dayMid = new THREE.Color(SKY.mid), dayGround = new THREE.Color(SKY.bot);
  const seasonFog = new THREE.Color();
  const dayColors = { Spring: SKY.fog, Summer: 0xe8e9cd, Autumn: 0xf4debe, Winter: 0xd9e8f7 };
  let lighting = '';
  let actors = { player: null, villagers: [] };
  W.setActors = value => { actors = value; };
  W.rooms = rooms;
  W.inside = null;
  W.clearBuildings = () => W.inside ? W.cameraBuildings.filter(building => Math.hypot(building.x - W.inside.x, building.z - W.inside.z) > .1) : W.cameraBuildings;
  W.update = (dt, t, cam, day, racePoint, festival, reducedMotion) => {
    W.inside = updateRooms(dt, actors.player, actors.villagers, day);
    updateArt(t, day, reducedMotion);
    waterClock.value = reducedMotion ? 0 : t * .45;
    villageDetails.update(t, day, reducedMotion);
    gardens.update(t, day, reducedMotion);
    courtyard.update(t, day, reducedMotion);
    villageLife.update(dt, racePoint, day);
    const state = day.phase + day.season + day.weather + festival;
    if (state !== lighting) {
      lighting = state;
      const darkness = day.phase === 'Night' ? .83 : day.phase === 'Evening' ? .35 : day.weather === 'Rain' ? .22 : 0;
      daylight.intensity = lerp(1.6, festival ? 1 : .6, darkness);
      sun.intensity = lerp(day.weather === 'Rain' ? 1.2 : 2.25, .16, darkness);
      sun.color.setHex(day.phase === 'Evening' ? 0xffb77b : 0xffe4bc);
      sky.material.uniforms.top.value.copy(dayTop).lerp(nightTop, darkness);
      sky.material.uniforms.mid.value.copy(dayMid).lerp(nightMid, darkness);
      sky.material.uniforms.bot.value.copy(dayGround).lerp(nightGround, darkness);
      seasonFog.setHex(dayColors[day.season] ?? SKY.fog);
      scene.fog.color.copy(seasonFog).lerp(nightMid, darkness);
      W.sunDisk.visible = day.phase !== 'Night' && day.weather !== 'Rain';
    }
    sky.position.copy(cam.position);
    W.sunDisk.position.set(cam.position.x + 260, 150, cam.position.z - 330);
    W.sunDisk.lookAt(cam.position);
    for (const cl of W.clouds) {
      cl.position.x += (reducedMotion ? 0 : cl.userData.speed * dt) * (day.weather === 'Breezy' ? 1.6 : 1);
      if (cl.position.x > 340) cl.position.x = -340;
      cl.lookAt(cam.position.x, cl.position.y, cam.position.z);
    }
    for (const g of W.glints) { const s = Math.sin((reducedMotion ? 0 : t) * 1.8 + g.userData.ph); g.visible = s > 0.2; g.scale.x = 0.6 + s * 0.4; }
    if (W.flag) W.flag.rotation.y = reducedMotion ? 0 : Math.sin(t * 2.2) * .18;
    const ba = reducedMotion ? 0 : t * 0.018;
    bal.position.set(Math.cos(ba) * 70, 30 + Math.sin(reducedMotion ? 0 : t * .5) * 1.2, -30 + Math.sin(ba) * 60);
  };
  return W;
}
