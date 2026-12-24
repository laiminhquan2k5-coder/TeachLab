import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { DESK, DOOR, HALF_WIDTH } from './walk.js';

const BACK_Z = -5;
const FRONT_Z = 4.5;
const HEIGHT = 3.5;
const PAINT_HEIGHT = 1.12;
const windowCenters = [-3.75, -1.95, -0.15];
const WINDOW = { width: 1.35, bottom: 1.12, top: 2.85 };
const DOOR_TOP = 2.45;

const bookColors = ['#c0392b', '#e0a030', '#2f7d6d', '#35619b', '#8c5a9e', '#d8653a'];
const bagColors = ['#35619b', '#c0392b', '#2f7d6d', '#e0a030', '#7a4b9a', '#30405c'];

export function createRoom({ deskColumns, rowDepths, seatOffset }) {
  const room = new THREE.Group();
  const parts = createParts();
  const paints = createPaints();

  addShell(parts, paints);
  addWindows(parts, paints);
  addDoor(parts, paints);
  addCeiling(parts, paints);
  addBackWall(parts, paints);
  deskColumns.forEach((x, column) => rowDepths.forEach((z, row) => addDesk(parts, paints, x, z, seatOffset, column + row * 3)));
  room.add(parts.build(), createOutside(), createSunbeams());

  const dust = createDust();
  const fans = [-1.5, 1.5].map((x) => createFan(paints, x));
  room.add(dust, ...fans);
  return {
    room,
    update(deltaSeconds) {
      for (const fan of fans) fan.rotation.y += deltaSeconds * 3;
      dust.rotation.y += deltaSeconds * 0.012;
      dust.position.y = Math.sin(performance.now() / 6000) * 0.12;
    },
  };
}

// Gom mọi khối cùng chất liệu thành một, để máy vẽ một lượt thay vì hàng trăm lượt.
function createParts() {
  const byMaterial = new Map();
  return {
    add(geometry, material, [x, y, z], [rx, ry, rz] = [0, 0, 0]) {
      const placed = geometry.index ? geometry.toNonIndexed() : geometry;
      placed.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z));
      byMaterial.set(material, [...(byMaterial.get(material) ?? []), placed]);
    },
    build() {
      const group = new THREE.Group();
      for (const [material, geometries] of byMaterial) {
        const mesh = new THREE.Mesh(mergeGeometries(geometries), material);
        mesh.castShadow = mesh.receiveShadow = !material.isMeshBasicMaterial;
        group.add(mesh);
      }
      return group;
    },
  };
}

const box = (width, height, depth, radius = 0) =>
  radius ? new RoundedBoxGeometry(width, height, depth, 2, radius) : new THREE.BoxGeometry(width, height, depth);

function createPaints() {
  const solid = (color, roughness = 0.8) => new THREE.MeshStandardMaterial({ color, roughness });
  const palette = new Map();
  return {
    lime: new THREE.MeshStandardMaterial({ map: limeTexture(), roughness: 0.95 }),
    paint: solid('#4d9a8c', 0.45),
    trim: solid('#8a0b0d', 0.6),
    ceiling: new THREE.MeshStandardMaterial({ color: '#fffaf0', emissive: '#b8a98c', emissiveIntensity: 0.55, roughness: 0.95 }),
    floor: new THREE.MeshStandardMaterial({ map: tileTexture(), roughness: 0.42 }),
    wood: new THREE.MeshStandardMaterial({ map: woodTexture('#d9a15c', '#b97b3a'), roughness: 0.5 }),
    darkWood: new THREE.MeshStandardMaterial({ map: woodTexture('#9a6434', '#6f4420'), roughness: 0.6 }),
    blue: solid('#3f78b5', 0.45),
    metal: solid('#cfd6d8', 0.35),
    paper: new THREE.MeshStandardMaterial({ map: notebookTexture(), roughness: 0.9 }),
    leaf: solid('#3f8f4d', 0.7),
    clay: solid('#b9603a', 0.8),
    white: solid('#fbf8f0', 0.6),
    light: new THREE.MeshBasicMaterial({ color: '#fffdf2' }),
    color(value) {
      if (!palette.has(value)) palette.set(value, solid(value, 0.7));
      return palette.get(value);
    },
  };
}

/* Tường, cửa, trần */

function addShell(parts, { lime, paint, trim, floor }) {
  const depth = FRONT_Z - BACK_Z;
  const middleZ = (FRONT_Z + BACK_Z) / 2;
  const floorPlane = new THREE.PlaneGeometry(HALF_WIDTH * 2, depth);
  scaleUv(floorPlane, 10, 12);
  parts.add(floorPlane, floor, [0, 0, middleZ], [-Math.PI / 2, 0, 0]);

  parts.add(box(HALF_WIDTH * 2, HEIGHT - PAINT_HEIGHT, 0.1), lime, [0, (HEIGHT + PAINT_HEIGHT) / 2, BACK_Z - 0.05]);
  parts.add(box(HALF_WIDTH * 2, PAINT_HEIGHT, 0.12), paint, [0, PAINT_HEIGHT / 2, BACK_Z - 0.05]);
  parts.add(box(HALF_WIDTH * 2, 0.045, 0.14), trim, [0, PAINT_HEIGHT, BACK_Z - 0.05]);

  const windowOpenings = windowCenters.map((center) => ({ center, ...WINDOW }));
  addSideWall(parts, { lime, paint, trim }, -HALF_WIDTH, windowOpenings);
  addSideWall(parts, { lime, paint, trim }, HALF_WIDTH, [{ center: DOOR.center, width: DOOR.width, bottom: 0, top: DOOR_TOP }]);
}

function addSideWall(parts, { lime, paint, trim }, x, openings) {
  const addPiece = (fromZ, toZ, fromY, toY) => {
    if (toZ - fromZ < 0.01 || toY - fromY < 0.01) return;
    const material = toY <= PAINT_HEIGHT ? paint : lime;
    parts.add(box(0.12, toY - fromY, toZ - fromZ), material, [x + Math.sign(x) * 0.06, (fromY + toY) / 2, (fromZ + toZ) / 2]);
  };
  let z = BACK_Z;
  for (const { center, width, bottom, top } of [...openings, { center: FRONT_Z, width: 0, bottom: 0, top: 0 }]) {
    const start = center - width / 2;
    addPiece(z, start, 0, PAINT_HEIGHT);
    addPiece(z, start, PAINT_HEIGHT, HEIGHT);
    parts.add(box(0.14, 0.045, start - z), trim, [x + Math.sign(x) * 0.06, PAINT_HEIGHT, (start + z) / 2]);
    addPiece(start, center + width / 2, 0, Math.min(bottom, PAINT_HEIGHT));
    if (width) addPiece(start, center + width / 2, top, HEIGHT);
    z = center + width / 2;
  }
}

function addWindows(parts, { blue, white, metal }) {
  const height = WINDOW.top - WINDOW.bottom;
  const middleY = (WINDOW.top + WINDOW.bottom) / 2;
  for (const center of windowCenters) {
    const x = -HALF_WIDTH;
    for (const y of [WINDOW.bottom, WINDOW.top]) parts.add(box(0.2, 0.08, WINDOW.width + 0.16), white, [x, y, center]);
    for (const side of [-0.5, 0.5]) parts.add(box(0.2, height, 0.08), white, [x, middleY, center + side * (WINDOW.width + 0.08)]);
    for (let bar = 1; bar < 8; bar += 1) {
      parts.add(new THREE.CylinderGeometry(0.01, 0.01, height, 6), metal, [x - 0.04, middleY, center + (bar / 8 - 0.5) * WINDOW.width]);
    }
    for (const side of [-1, 1]) {
      const angle = side * 1.05;
      const hinge = center + side * (WINDOW.width / 2 + 0.05);
      const leafWidth = WINDOW.width / 2;
      const place = (offset) => [x + 0.12 + Math.sin(1.05) * offset, hinge + side * Math.cos(1.05) * offset];
      const [frameX, frameZ] = place(leafWidth / 2);
      parts.add(box(leafWidth, height, 0.035, 0.012), blue, [frameX, middleY, frameZ], [0, Math.PI / 2 - angle, 0]);
      for (let slat = 0; slat < 11; slat += 1) {
        parts.add(box(leafWidth - 0.1, 0.05, 0.05), blue, [frameX, WINDOW.bottom + 0.14 + slat * 0.145, frameZ], [0.5, Math.PI / 2 - angle, 0]);
      }
    }
  }
}

function addDoor(parts, { blue, white, metal }) {
  const x = HALF_WIDTH;
  for (const side of [-0.5, 0.5]) parts.add(box(0.2, DOOR_TOP, 0.09), white, [x, DOOR_TOP / 2, DOOR.center + side * (DOOR.width + 0.09)]);
  parts.add(box(0.2, 0.09, DOOR.width + 0.27), white, [x, DOOR_TOP, DOOR.center]);
  const leafZ = DOOR.center + DOOR.width + 0.1;
  parts.add(box(0.05, DOOR_TOP - 0.06, DOOR.width - 0.04, 0.015), blue, [x - 0.04, DOOR_TOP / 2, leafZ]);
  for (const [y, height] of [[0.62, 0.8], [1.7, 1.05]]) parts.add(box(0.03, height, DOOR.width - 0.34, 0.012), blue, [x - 0.075, y, leafZ]);
  parts.add(new THREE.SphereGeometry(0.032, 14, 10), metal, [x - 0.1, 1.12, leafZ - 0.46]);
}

function addCeiling(parts, { ceiling, light, white }) {
  parts.add(box(HALF_WIDTH * 2, 0.1, FRONT_Z - BACK_Z), ceiling, [0, HEIGHT + 0.05, (FRONT_Z + BACK_Z) / 2]);
  for (const z of [-3.3, 0.1]) parts.add(box(HALF_WIDTH * 2, 0.24, 0.26), ceiling, [0, HEIGHT - 0.12, z]);
  for (const x of [-2.4, 2.4]) {
    parts.add(box(1.5, 0.05, 0.14), white, [x, HEIGHT - 0.1, -2.4]);
    parts.add(box(1.4, 0.04, 0.05), light, [x, HEIGHT - 0.15, -2.4]);
  }
}

/* Tường cuối lớp */

function addBackWall(parts, paints) {
  const { darkWood, leaf, clay, white, metal, light } = paints;
  parts.add(box(2.6, 1.28, 0.05, 0.02), darkWood, [-1.95, 2.02, BACK_Z + 0.03]);
  const corkboard = new THREE.MeshStandardMaterial({ map: studyCornerTexture(), roughness: 0.95 });
  parts.add(new THREE.PlaneGeometry(2.46, 1.14), corkboard, [-1.95, 2.02, BACK_Z + 0.062]);

  parts.add(new THREE.CylinderGeometry(0.21, 0.21, 0.05, 32), darkWood, [0.03, 2.2, BACK_Z + 0.03], [Math.PI / 2, 0, 0]);
  parts.add(new THREE.CylinderGeometry(0.18, 0.18, 0.055, 32), white, [0.03, 2.2, BACK_Z + 0.032], [Math.PI / 2, 0, 0]);
  parts.add(box(0.016, 0.13, 0.01), paints.color('#2b1512'), [0.03, 2.25, BACK_Z + 0.066]);
  parts.add(box(0.012, 0.1, 0.01), paints.color('#8a0b0d'), [0.075, 2.2, BACK_Z + 0.066], [0, 0, Math.PI / 2.4]);

  // Tủ sách lớp, trên nóc có quả địa cầu.
  parts.add(box(1.5, 1.05, 0.38, 0.02), darkWood, [2.95, 0.525, BACK_Z + 0.24]);
  for (const y of [0.3, 0.72]) {
    parts.add(box(1.4, 0.34, 0.02), paints.color('#4a2c14'), [2.95, y, BACK_Z + 0.432]);
    for (let book = 0; book < 15; book += 1) {
      const height = 0.22 + ((book * 7) % 5) * 0.02;
      parts.add(box(0.06, height, 0.05, 0.006), paints.color(bookColors[(book * 5 + Math.round(y * 10)) % bookColors.length]),
        [2.33 + book * 0.088, y - 0.17 + height / 2, BACK_Z + 0.455], [0, 0, book % 6 === 5 ? 0.16 : 0]);
    }
  }
  parts.add(new THREE.SphereGeometry(0.16, 24, 18), paints.color('#3a86c0'), [2.6, 1.31, BACK_Z + 0.24]);
  parts.add(new THREE.TorusGeometry(0.185, 0.012, 8, 28), metal, [2.6, 1.31, BACK_Z + 0.24], [0, 0.5, 0.4]);
  parts.add(new THREE.CylinderGeometry(0.08, 0.1, 0.06, 18), darkWood, [2.6, 1.08, BACK_Z + 0.24]);
  parts.add(box(0.34, 0.2, 0.24, 0.01), paints.color('#e0a030'), [3.2, 1.15, BACK_Z + 0.24], [0, 0.15, 0]);

  // Chậu cây góc trái và chổi góc phải.
  parts.add(new THREE.CylinderGeometry(0.2, 0.15, 0.34, 18), clay, [-3.55, 0.17, BACK_Z + 0.42]);
  for (let stem = 0; stem < 11; stem += 1) {
    const angle = stem * 2.4;
    const reach = 0.12 + (stem % 4) * 0.05;
    const blade = new THREE.SphereGeometry(0.13, 10, 8);
    blade.scale(0.42, 1.7, 0.16);
    parts.add(blade, leaf, [-3.55 + Math.cos(angle) * reach, 0.62 + (stem % 5) * 0.09, BACK_Z + 0.42 + Math.sin(angle) * reach], [0, -angle, -0.5]);
  }
  parts.add(new THREE.CylinderGeometry(0.014, 0.014, 1.15, 8), paints.color('#d8b36a'), [3.85, 0.7, BACK_Z + 0.2], [0.1, 0, 0]);
  parts.add(new THREE.ConeGeometry(0.13, 0.32, 12), paints.color('#c98f3d'), [3.85, 0.16, BACK_Z + 0.26]);

  // Móc treo cặp và mũ.
  parts.add(box(2.3, 0.07, 0.04), darkWood, [-1.95, 1.3, BACK_Z + 0.03]);
  for (let hook = 0; hook < 6; hook += 1) {
    const x = -2.9 + hook * 0.38;
    const color = paints.color(bagColors[hook]);
    if (hook % 3 === 1) {
      parts.add(new THREE.SphereGeometry(0.13, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), color, [x, 1.14, BACK_Z + 0.12], [0.5, 0, 0]);
      parts.add(new THREE.CylinderGeometry(0.19, 0.19, 0.012, 22), color, [x, 1.14, BACK_Z + 0.12], [0.5, 0, 0]);
    } else {
      parts.add(box(0.27, 0.34, 0.14, 0.05), color, [x, 1.08, BACK_Z + 0.12]);
      parts.add(box(0.2, 0.13, 0.05, 0.02), light, [x, 1.02, BACK_Z + 0.175]);
    }
  }
}

/* Bàn ghế */

function addDesk(parts, paints, x, z, seatOffset, index) {
  const { wood, darkWood, blue, paper } = paints;
  const add = (geometry, material, [px, py, pz], rotation) => parts.add(geometry, material, [x + px, py, z + pz], rotation);
  const width = DESK.halfWidth * 2;
  const benchCenter = (DESK.benchFront + DESK.benchBack) / 2;
  add(box(width, 0.04, DESK.front - DESK.back, 0.014), wood, [0, 0.74, 0]);
  add(box(width - 0.1, 0.27, 0.022, 0.008), wood, [0, 0.58, 0.18]);
  add(box(width - 0.14, 0.02, 0.32), darkWood, [0, 0.6, -0.02]);
  add(box(width, 0.035, DESK.benchFront - DESK.benchBack, 0.012), wood, [0, 0.43, benchCenter]);
  for (const side of [0.06 - DESK.halfWidth, DESK.halfWidth - 0.06]) {
    add(box(0.04, 0.72, 0.04, 0.01), blue, [side, 0.36, 0.17]);
    add(box(0.04, 0.72, 0.04, 0.01), blue, [side, 0.36, -0.17]);
    add(box(0.035, 0.035, 0.6, 0.008), blue, [side, 0.14, -0.16]);
    add(box(0.04, 0.42, 0.04, 0.01), blue, [side, 0.21, benchCenter - 0.04]);
  }
  [-seatOffset, seatOffset].forEach((seat, place) => {
    const pick = index * 2 + place;
    const tilt = ((pick % 3) - 1) * 0.07;
    add(box(0.31, 0.014, 0.205), paper, [seat - 0.02, 0.768, 0.02], [0, tilt, 0]);
    if (pick % 2 === 0) add(box(0.14, 0.028, 0.21, 0.005), paints.color(bookColors[pick % 6]), [seat + 0.21, 0.776, 0], [0, -0.16, 0]);
    else add(box(0.2, 0.04, 0.065, 0.018), paints.color(bagColors[pick % 6]), [seat + 0.02, 0.782, 0.165], [0, 0.1, 0]);
    add(new THREE.CylinderGeometry(0.006, 0.006, 0.15, 6), paints.color('#2b4f8f'), [seat + 0.1, 0.782, 0.06], [Math.PI / 2, 0, 0.7]);
  });
  // Cặp để phía ngoài hoặc dưới ghế để chừa lối đi.
  const bagSide = Math.sign(x);
  const bagX = bagSide * (DESK.halfWidth + 0.1);
  const bagZ = bagSide ? -0.3 : benchCenter;
  add(box(0.18, 0.38, 0.32, 0.06), paints.color(bagColors[(index * 2 + 1) % 6]), [bagX, 0.2, bagZ], [0, 0, bagSide * 0.09]);
  add(box(0.05, 0.17, 0.22, 0.02), paints.color(bagColors[(index * 2 + 3) % 6]), [bagX + (bagSide || 1) * 0.09, 0.16, bagZ], [0, 0, bagSide * 0.09]);
}

function createFan({ white, metal }, x) {
  const fan = new THREE.Group();
  fan.position.set(x, HEIGHT - 0.48, -1.5);
  const add = (geometry, material, [px, py, pz], angle = 0) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(px, py, pz);
    mesh.rotation.y = angle;
    fan.add(mesh);
  };
  add(new THREE.CylinderGeometry(0.018, 0.018, 0.44, 10), metal, [0, 0.24, 0]);
  add(new THREE.CylinderGeometry(0.1, 0.13, 0.1, 22), metal, [0, 0, 0]);
  for (let blade = 0; blade < 3; blade += 1) {
    const angle = (blade * Math.PI * 2) / 3;
    add(box(0.62, 0.014, 0.14, 0.006), white, [Math.cos(angle) * 0.42, 0, -Math.sin(angle) * 0.42], angle);
  }
  return fan;
}

/* Ngoài cửa sổ và nắng */

function createOutside() {
  const group = new THREE.Group();
  const yard = new THREE.Mesh(new THREE.PlaneGeometry(11, 6), new THREE.MeshBasicMaterial({ map: schoolyardTexture(), toneMapped: false }));
  yard.position.set(-7, 2.1, -2.6);
  yard.rotation.y = Math.PI / 2;
  const corridor = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.MeshBasicMaterial({ color: '#fdf0cf' }));
  corridor.position.set(5.2, 1.6, DOOR.center);
  corridor.rotation.y = -Math.PI / 2;
  const corridorFloor = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 4), new THREE.MeshBasicMaterial({ color: '#d9a273' }));
  corridorFloor.position.set(HALF_WIDTH + 0.6, 0, DOOR.center);
  corridorFloor.rotation.x = -Math.PI / 2;
  group.add(yard, corridor, corridorFloor);
  return group;
}

function createSunbeams() {
  const group = new THREE.Group();
  const material = new THREE.MeshBasicMaterial({
    map: beamTexture(), transparent: true, opacity: 0.085, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  });
  for (const center of windowCenters) {
    for (const offset of [-0.42, 0, 0.42]) {
      const beam = new THREE.BufferGeometry();
      const near = center + offset;
      const far = near - 0.55;
      beam.setAttribute('position', new THREE.Float32BufferAttribute([
        -HALF_WIDTH, WINDOW.top, near, -HALF_WIDTH, WINDOW.bottom, near, 0.1, 0, far,
        -HALF_WIDTH, WINDOW.top, near, 0.1, 0, far, 0.9, 0.35, far,
      ], 3));
      beam.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 1, 0, 1, 1], 2));
      group.add(new THREE.Mesh(beam, material));
    }
  }
  return group;
}

function createDust() {
  const count = 70;
  const positions = Array.from({ length: count }, (_, index) => [
    -3.4 + ((index * 37) % 100) / 100 * 4, 0.6 + ((index * 61) % 100) / 100 * 2, -4 + ((index * 83) % 100) / 100 * 4.4,
  ]).flat();
  const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  return new THREE.Points(geometry, new THREE.PointsMaterial({ color: '#fff3c8', size: 0.014, transparent: true, opacity: 0.65, depthWrite: false }));
}

/* Áp phích đổi theo từng lớp */

export function createPosters(scenario) {
  const group = new THREE.Group();
  const banner = poster(4.7, 0.36, 1880, 144, (context) => {
    context.fillStyle = '#c4161c';
    context.fillRect(0, 0, 1880, 144);
    context.fillStyle = '#ffd34d';
    context.font = '800 88px "Be Vietnam Pro", sans-serif';
    context.textAlign = 'center';
    context.fillText('THI ĐUA DẠY TỐT, HỌC TỐT', 940, 104);
  });
  banner.position.set(0, 2.86, BACK_Z + 0.04);
  const rules = poster(1.9, 1.14, 1024, 614, (context) => {
    context.fillStyle = '#fffaf0';
    context.fillRect(0, 0, 1024, 614);
    context.fillStyle = '#8a0b0d';
    context.fillRect(0, 0, 1024, 128);
    context.fillStyle = '#f3b93b';
    context.font = '800 66px "Be Vietnam Pro", sans-serif';
    context.fillText(`Nội quy lớp ${scenario.className}`, 44, 88);
    context.fillStyle = '#2b1512';
    context.font = '600 38px "Be Vietnam Pro", sans-serif';
    scenario.houseRules.forEach((rule, index) => context.fillText(`${index + 1}. ${rule}`, 44, 238 + index * 122, 940));
  });
  rules.position.set(1.62, 2.02, BACK_Z + 0.04);
  group.add(banner, rules);
  return group;
}

function poster(width, height, pixelWidth, pixelHeight, draw) {
  const texture = paintTexture(pixelWidth, pixelHeight, draw);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshStandardMaterial({ map: texture, roughness: 0.85 }));
  mesh.receiveShadow = true;
  return mesh;
}

/* Hoạ tiết vẽ bằng tay */

function paintTexture(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'));
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}

function scaleUv(geometry, timesX, timesY) {
  const { uv } = geometry.attributes;
  for (let index = 0; index < uv.count; index += 1) uv.setXY(index, uv.getX(index) * timesX, uv.getY(index) * timesY);
}

const scatter = (index, step, range) => ((index * step) % 1000) / 1000 * range;

function limeTexture() {
  return paintTexture(512, 512, (context) => {
    const wash = context.createLinearGradient(0, 0, 0, 512);
    wash.addColorStop(0, '#f8e2a0');
    wash.addColorStop(1, '#efcf82');
    context.fillStyle = wash;
    context.fillRect(0, 0, 512, 512);
    for (let stain = 0; stain < 46; stain += 1) {
      const x = scatter(stain, 377, 512);
      const y = scatter(stain, 613, 512);
      const radius = 26 + (stain % 7) * 13;
      const blot = context.createRadialGradient(x, y, 0, x, y, radius);
      blot.addColorStop(0, stain % 2 ? 'rgb(255 244 205 / 0.35)' : 'rgb(214 170 90 / 0.18)');
      blot.addColorStop(1, 'rgb(255 244 205 / 0)');
      context.fillStyle = blot;
      context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    }
  });
}

function tileTexture() {
  return paintTexture(512, 512, (context) => {
    const shades = ['#c86f49', '#bf6540', '#cf7a53', '#c4693f'];
    for (let tile = 0; tile < 4; tile += 1) {
      const x = (tile % 2) * 256;
      const y = Math.floor(tile / 2) * 256;
      const glaze = context.createLinearGradient(x, y, x + 256, y + 256);
      glaze.addColorStop(0, shades[tile]);
      glaze.addColorStop(1, shades[(tile + 1) % 4]);
      context.fillStyle = glaze;
      context.fillRect(x, y, 256, 256);
      context.strokeStyle = '#8f4a30';
      context.lineWidth = 7;
      context.strokeRect(x, y, 256, 256);
      context.strokeStyle = 'rgb(255 220 190 / 0.35)';
      context.lineWidth = 3;
      context.strokeRect(x + 7, y + 7, 242, 242);
    }
  });
}

function woodTexture(light, dark) {
  return paintTexture(512, 256, (context) => {
    context.fillStyle = light;
    context.fillRect(0, 0, 512, 256);
    context.strokeStyle = dark;
    for (let grain = 0; grain < 34; grain += 1) {
      const y = scatter(grain, 431, 256);
      context.globalAlpha = 0.1 + (grain % 5) * 0.05;
      context.lineWidth = 1 + (grain % 3) * 1.4;
      context.beginPath();
      context.moveTo(0, y);
      context.bezierCurveTo(150, y + (grain % 4) * 5, 350, y - (grain % 5) * 4, 512, y + 2);
      context.stroke();
    }
  });
}

function notebookTexture() {
  return paintTexture(256, 160, (context) => {
    context.fillStyle = '#fffef9';
    context.fillRect(0, 0, 256, 160);
    context.strokeStyle = '#a9c3e6';
    for (let y = 18; y < 160; y += 13) {
      context.beginPath();
      context.moveTo(0, y);
      context.lineTo(256, y);
      context.stroke();
    }
    context.fillStyle = 'rgb(60 50 70 / 0.25)';
    context.fillRect(126, 0, 4, 160);
    context.strokeStyle = '#3a56a0';
    context.lineWidth = 2;
    for (let line = 0; line < 7; line += 1) {
      context.beginPath();
      context.moveTo(14, 28 + line * 13);
      for (let x = 14; x < 70 + (line % 3) * 18; x += 6) context.lineTo(x, 28 + line * 13 - (x % 12 ? 5 : 0));
      context.stroke();
    }
  });
}

function studyCornerTexture() {
  return paintTexture(1230, 570, (context) => {
    context.fillStyle = '#cf9d63';
    context.fillRect(0, 0, 1230, 570);
    context.fillStyle = '#2f7d6d';
    context.fillRect(0, 0, 1230, 104);
    context.fillStyle = '#fff6da';
    context.font = '800 64px "Be Vietnam Pro", sans-serif';
    context.textAlign = 'center';
    context.fillText('Góc học tập', 615, 76);
    const sheets = [['#fffdf4', '#c0392b'], ['#dceafb', '#35619b'], ['#ffe2d2', '#d8653a'], ['#e2f3df', '#2f7d6d'], ['#fff2c4', '#e0a030'], ['#efe2f6', '#7a4b9a'], ['#fffdf4', '#35619b'], ['#ffe2d2', '#c0392b']];
    sheets.forEach(([paper, ink], index) => {
      context.save();
      context.translate(165 + (index % 4) * 300, 222 + Math.floor(index / 4) * 222);
      context.rotate(((index % 3) - 1) * 0.045);
      context.fillStyle = 'rgb(60 30 10 / 0.25)';
      context.fillRect(-117, -82, 244, 180);
      context.fillStyle = paper;
      context.fillRect(-122, -90, 244, 180);
      context.fillStyle = ink;
      if (index % 2) {
        context.beginPath();
        context.arc(-56, 6, 40, 0, Math.PI * 2);
        context.fill();
        for (let line = 0; line < 4; line += 1) context.fillRect(6, -34 + line * 24, 92 - line * 12, 9);
      } else {
        context.fillRect(-98, -66, 150, 16);
        for (let line = 0; line < 5; line += 1) context.fillRect(-98, -32 + line * 23, 196 - (line % 3) * 34, 7);
      }
      context.beginPath();
      context.fillStyle = '#c4161c';
      context.arc(0, -80, 9, 0, Math.PI * 2);
      context.fill();
      context.restore();
    });
  });
}

// Sân trường mùa hè: trời xanh, dãy nhà vàng và hàng phượng đang nở.
function schoolyardTexture() {
  return paintTexture(1408, 768, (context) => {
    const sky = context.createLinearGradient(0, 0, 0, 520);
    sky.addColorStop(0, '#6fbdf0');
    sky.addColorStop(1, '#e3f5fb');
    context.fillStyle = sky;
    context.fillRect(0, 0, 1408, 768);
    const puff = (x, y, radius, color) => {
      context.fillStyle = color;
      context.beginPath();
      context.arc(x, y, radius, 0, Math.PI * 2);
      context.fill();
    };
    for (let cloud = 0; cloud < 5; cloud += 1) {
      for (let part = 0; part < 6; part += 1) puff(110 + cloud * 290 + part * 34, 120 + (cloud % 3) * 62 - (part % 3) * 16, 34 + (part % 3) * 11, 'rgb(255 255 255 / 0.85)');
    }
    context.fillStyle = '#f0cf7e';
    context.fillRect(0, 430, 1408, 200);
    context.fillStyle = '#b5532f';
    context.fillRect(0, 404, 1408, 30);
    context.fillStyle = '#4f86a8';
    for (let window = 0; window < 18; window += 1) context.fillRect(24 + window * 78, 474, 40, 74);
    context.fillStyle = '#d9b48a';
    context.fillRect(0, 620, 1408, 148);
    for (let tree = 0; tree < 5; tree += 1) {
      const x = 130 + tree * 290;
      context.fillStyle = '#6b4327';
      context.fillRect(x - 11, 420, 22, 240);
      for (let leaf = 0; leaf < 60; leaf += 1) {
        const angle = leaf * 2.4;
        const reach = Math.sqrt(leaf / 60) * 142;
        const color = leaf % 5 < 2 ? '#3f8f3d' : leaf % 5 === 2 ? '#64ad4a' : leaf % 2 ? '#e8432e' : '#ff6a3c';
        puff(x + Math.cos(angle) * reach * 1.15, 372 + Math.sin(angle) * reach * 0.62, 19 + (leaf % 4) * 4, color);
      }
    }
  });
}

function beamTexture() {
  return paintTexture(256, 8, (context) => {
    const fade = context.createLinearGradient(0, 0, 256, 0);
    fade.addColorStop(0, 'rgb(255 236 180 / 1)');
    fade.addColorStop(1, 'rgb(255 236 180 / 0)');
    context.fillStyle = fade;
    context.fillRect(0, 0, 256, 8);
  });
}
