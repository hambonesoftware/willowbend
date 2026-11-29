import * as THREE from 'three';
import { at, bake, box, cyl, ball } from './gfx.js';
import { storyMaterial } from './art-materials.js';
import { addBoxSolid, addRoomFloor, height } from './layout.js';
import { locations } from './life.js';
import { HOUSE_XZ, houseWidth } from './house-size.js';

export const rooms = [];
// This cottage is built after the landscape pass, so reserve its interior before
// scattering trees and grass as well as after the visible house is registered.
const playerPlot = { x: locations.home[0] + 3, z: locations.home[1] + 2, yaw: -2.2, sx: HOUSE_XZ, w: houseWidth(), d: 2.4 };
export function visible(object) {
  for (let node = object; node; node = node.parent) if (!node.visible) return false;
  return true;
}
export function roomLocal(room, x, z) {
  const c = Math.cos(room.yaw), s = Math.sin(room.yaw), dx = x - room.x, dz = z - room.z;
  return [(c * dx - s * dz) / room.sx, (s * dx + c * dz) / room.sx];
}
export function roomContains(room, actor) {
  const [x, z] = roomLocal(room, actor.x, actor.z);
  return visible(room.root) && Math.abs(x) < room.w / 2 - .07 && Math.abs(z) < room.d / 2 - .07;
}
export function roomFootprint(x, z) {
  const inside = room => { const [lx, lz] = roomLocal(room, x, z); return Math.abs(lx) < room.w / 2 + .2 && Math.abs(lz) < room.d / 2 + .2; };
  return inside(playerPlot) || rooms.some(inside);
}
export function roomPoint(room, x, z) {
  const c = Math.cos(room.yaw), s = Math.sin(room.yaw);
  return [room.x + room.sx * (c * x + s * z), room.z + room.sx * (-s * x + c * z)];
}
export function finishRoom(group, { x, z, yaw, w, d, sx, sy, door, doorX = 0, opening = 1.34, openingHeight = 1.88, name = 'Cottage', style }) {
  // Clone by material once per property so a cutaway affects only this house.
  const materials = new Map();
  group.traverse(object => {
    if (!object.isMesh) return;
    const source = object.material;
    if (!materials.has(source.uuid)) {
      const clone = source.clone(); clone.onBeforeCompile = source.onBeforeCompile; clone.customProgramCacheKey = source.customProgramCacheKey;
      clone.userData.roomBase = { opacity: source.opacity, transparent: source.transparent, depthWrite: source.depthWrite };
      materials.set(source.uuid, clone);
    }
    object.material = materials.get(source.uuid);
  });
  group.scale.set(sx, sy, sx);
  group.position.set(x, height(x, z), z); group.rotation.y = yaw;
  const root = bake(group, 100);
  root.userData.keep = true;
  const interior = new THREE.Group(); interior.position.copy(group.position); interior.rotation.y = yaw; interior.scale.set(sx, sy, sx);
  const wood = storyMaterial(0xb69b70, 'wood'), linen = storyMaterial(0xd9c9a7, 'cloth'), green = storyMaterial(0x8b9b7a, 'cloth');
  interior.add(at(box(w - .12, .08, d - .12, wood, 0, .015), 0, .05, 0));
  const innerWall = storyMaterial(style === 'rain' ? 0xd2ded5 : 0xe2d4b4, 'plaster');
  interior.add(at(box(w - .15, .95, .055, innerWall, 0, .015), 0, .55, -d / 2 + .085),
    at(box(w - .12, .06, .08, wood, 0), 0, .12, -d / 2 + .10));
  for (const side of [-1, 1]) interior.add(at(box(.055, .65, d - .16, innerWall, 0, .015), side * (w / 2 - .085), .4, 0),
    at(box(.08, .05, d - .13, wood, 0), side * (w / 2 - .09), .75, 0));
  const rug = cyl(.65, .65, .012, storyMaterial(style === 'rain' ? 0x94aaa3 : 0xb4a18b, 'cloth'), 0, 28);
  rug.scale.z = .72; interior.add(at(rug, 0, .096, 0));
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const point = (lx, lz) => [x + sx * (c * lx + s * lz), z + sx * (-s * lx + c * lz)];
  const enabled = () => visible(root);
  function solid(lx, lz, hw, hd) { addBoxSolid(...point(lx, lz), hw * sx, hd * sx, yaw, enabled); }
  // The front wall has two piers and a real doorway between them.
  solid(-w / 2, 0, .06, d / 2); solid(w / 2, 0, .06, d / 2); solid(0, -d / 2, w / 2, .06);
  const left = -w / 2, right = w / 2, a = doorX - opening / 2, b = doorX + opening / 2;
  solid((left + a) / 2, d / 2, (a - left) / 2, .06);
  solid((b + right) / 2, d / 2, (right - b) / 2, .06);
  if (style === 'stones') solid(-w / 2 - .32, -.15, .36, .67);
  if (style === 'herbs') for (const side of [-1, 1]) solid(w / 2 + .76, side * .65 - .05, .035, .035);
  if (style === 'bakery') {
    interior.add(at(box(w * .72, .55, .38, wood, 0, .035), 0, .36, -d * .36));
    for (let i = 0; i < 4; i++) {
      const loaf = ball(.12, storyMaterial(0xcfa56d), 0, 10, 7); loaf.scale.z = 1.3;
      interior.add(at(loaf, -.55 + i * .36, .7, -d * .36));
    }
    solid(0, -d * .36, w * .36, .2);
  } else {
    interior.add(at(box(.90, .23, 1.80, wood, 0, .04), -w * .28, .22, 0),
      at(box(.86, .11, 1.70, green, 0, .035), -w * .28, .39, 0),
      at(box(.70, .09, .26, linen, 0, .04), -w * .28, .49, -.65));
    solid(-w * .28, 0, .45, .90);
    const shelf = new THREE.Group();
    for (const side of [-1, 1]) shelf.add(at(box(.05, 1.08, .25, wood, 0), side * .29, .62, 0));
    for (const y of [.22, .62, 1.02]) shelf.add(at(box(.65, .05, .29, wood, 0), 0, y, 0));
    for (let i = 0; i < 4; i++) shelf.add(at(box(.07, .26, .15, storyMaterial(i % 2 ? 0xa58a79 : 0x8e9f86, 'cloth'), 0, .01), -.19 + i * .12, .78, 0));
    interior.add(at(shelf, w * .28, 0, -d * .34)); solid(w * .28, -d * .34, .33, .17);
  }
  const furnishing = bake(interior, 100); furnishing.visible = false; root.add(furnishing);
  const light = new THREE.PointLight(0xffd5a0, 5, 7, 2); light.position.set(x, height(x, z) + 3.2, z); light.visible = false; root.add(light);
  // The room floor and the outside threshold meet with a small, walkable step.
  addRoomFloor({ x, z, yaw, w: w / 2 * sx, d: d / 2 * sx, y: height(x, z) + .09 * sy, enabled });
  const room = { root, x, z, yaw, w, d, sx, sy, door, doorX, opening, openingHeight, name, fade: 1, light, furnishing,
    exterior: [...materials.values()], doorBase: door?.quaternion.clone() };
  rooms.push(room); root.userData.room = room;
  return root;
}

export function updateRooms(dt, player, villagers, day) {
  if (!player) return null;
  let inside = null;
  const actors = [player, ...villagers];
  for (const room of rooms) {
    if (!visible(room.root)) continue;
    const entered = roomContains(room, player); if (entered) inside = room;
    room.light.visible = entered;
    const target = entered ? .10 : 1;
    room.fade += (target - room.fade) * Math.min(1, dt * 12);
    room.furnishing.visible = entered || room.fade < .99;
    for (const material of room.exterior) {
      const base = material.userData.roomBase;
      material.opacity = base.opacity * room.fade; material.transparent = base.transparent || room.fade < .99; material.depthWrite = base.depthWrite && room.fade >= .99;
      if (material.emissive?.getHex()) material.emissiveIntensity = day.phase === 'Night' ? .9 : day.phase === 'Evening' ? .63 : 0;
    }
    if (room.door) {
      const near = actors.some(actor => { const [x, z] = roomLocal(room, actor.x, actor.z); return Math.abs(x - room.doorX) < 1.2 && Math.abs(z - room.d / 2) < 1.25; });
      room.angle = (room.angle ?? 0) + ((near ? -Math.PI * .52 : 0) - (room.angle ?? 0)) * Math.min(1, dt * 12);
      room.door.quaternion.copy(room.doorBase).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), room.angle));
    }
  }
  return inside;
}
