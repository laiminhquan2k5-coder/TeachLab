import * as THREE from 'three';
import { createPosters, createRoom } from './room3d.js';
import { createStudent, loadCharacters } from './student3d.js';
import { createFloor, isAtDesk, layout } from './walk.js';

const placeOfPose = { stand: 'desk', approach: 'front', step_back: 'back', go_board: 'board', leave: 'outside' };
const placeOf = ({ pose }) => placeOfPose[pose] ?? 'seat';
// Hai lớp dùng cùng số lượng mỗi kiểu nhân vật, nên chỉ cần nạp một lần.
const characterCounts = { 'boy-short': 3, 'boy-long': 2, 'girl-long': 2, 'girl-bob': 2 };

const NARROWEST_VIEW_METERS = 4.3;
const CAMERA_POSITION = new THREE.Vector3(0, 1.42, 2.6);
const CAMERA_TARGET = new THREE.Vector3(0, 1.05, -0.6);
const ABOVE_HEAD = new THREE.Vector3(0, 0.27, 0);
const WARM_UP_FRAMES = 30;
const SMOOTH_FRAME_SECONDS = 1 / 30;
const LONGEST_FRAME_SECONDS = 0.2;

export async function createClassroom(container, { mouthLevel }) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.shadowMap.enabled = true;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.05;
  container.append(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 40);
  camera.position.copy(CAMERA_POSITION);
  camera.lookAt(CAMERA_TARGET);
  addLights(scene);

  await document.fonts.load('800 66px "Be Vietnam Pro"', 'Nội quy');
  const { room, update: updateRoom } = createRoom(layout);
  scene.add(room);
  const characters = new Map(await Promise.all(Object.entries(characterCounts).map(
    async ([name, count]) => [name, await loadCharacters(`characters/${name}.vrm`, count)])));

  let students = new Map();
  // Chỗ trên đầu mỗi em lúc mới vào lớp, để bảng tên hàng sau ở lại bàn khi em đi chỗ khác.
  const seatedHeads = new Map();
  let floor = createFloor({});
  let cast = new THREE.Group();
  let pixelRatio = Math.min(devicePixelRatio, 2);
  let frameCount = 0;
  let measuredSeconds = 0;
  let coveredTop = 0;
  const isMotionReduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clock = new THREE.Timer();

  function resize() {
    const { clientWidth, clientHeight } = container;
    if (clientWidth === 0 || clientHeight === 0) return;
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(clientWidth, clientHeight, false);
    const { paddingTop, paddingRight, paddingBottom } = getComputedStyle(container);
    coveredTop = parseFloat(paddingTop);
    const freeWidth = clientWidth - parseFloat(paddingRight);
    const freeHeight = clientHeight - coveredTop - parseFloat(paddingBottom);
    camera.aspect = freeWidth / freeHeight;
    camera.setViewOffset(freeWidth, freeHeight, 0, -coveredTop, clientWidth, clientHeight);
    const halfWidthAngle = Math.atan(NARROWEST_VIEW_METERS / 2 / CAMERA_POSITION.z);
    const neededFov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(halfWidthAngle) / camera.aspect));
    camera.fov = Math.min(84, Math.max(34, neededFov));
    camera.updateProjectionMatrix();
    // Đổi cỡ làm khung hình bị xoá trắng, nên vẽ lại ngay.
    renderer.render(scene, camera);
  }
  new ResizeObserver(resize).observe(container);
  resize();

  // Máy yếu thì bỏ bóng đổ và giảm độ nét để hình không giật.
  function lightenWhenSlow(frameSeconds) {
    if (frameCount > WARM_UP_FRAMES * 3) return;
    frameCount += 1;
    if (frameCount <= WARM_UP_FRAMES) return;
    measuredSeconds += frameSeconds;
    if (frameCount < WARM_UP_FRAMES * 3 || measuredSeconds / (WARM_UP_FRAMES * 2) < SMOOTH_FRAME_SECONDS) return;
    pixelRatio = 1;
    renderer.shadowMap.enabled = false;
    scene.traverse(({ material }) => { for (const item of [material ?? []].flat()) item.needsUpdate = true; });
    resize();
  }

  function toScreen(point) {
    const { x, y } = point.project(camera);
    return { x: ((x + 1) / 2) * container.clientWidth, y: ((1 - y) / 2) * container.clientHeight - coveredTop };
  }

  const frameListeners = [];
  renderer.setAnimationLoop((timestamp) => {
    clock.update(timestamp);
    const time = clock.getElapsed();
    const delta = Math.min(clock.getDelta(), LONGEST_FRAME_SECONDS);
    lightenWhenSlow(clock.getDelta());
    floor.advance(isMotionReduced ? Infinity : delta);
    for (const [id, student] of students) student.update(isMotionReduced ? 0 : time, delta, mouthLevel(id), floor.whereIs(id));
    if (!isMotionReduced) updateRoom(delta);
    renderer.render(scene, camera);
    for (const listener of frameListeners) listener();
  });

  return {
    onFrame: (listener) => frameListeners.push(listener),

    seat(scenario) {
      scene.remove(cast);
      cast = new THREE.Group();
      scene.add(cast);
      const waiting = new Map([...characters].map(([name, copies]) => [name, [...copies]]));
      floor = createFloor(Object.fromEntries(scenario.students.map(({ id, seat }) => [id, seat])));
      for (const { id, start } of scenario.students) floor.send(id, placeOf(start));
      floor.advance(Infinity);
      students = new Map(scenario.students.map(({ id, character, seat, ...looks }) => {
        const student = createStudent(waiting.get(character).pop(), {
          ...scenario, ...looks, isInFront: seat[1] === 0, friendSide: findFriendSide(scenario.students, id), teacher: CAMERA_POSITION,
        });
        cast.add(student.root);
        student.update(0, 10, 0, floor.whereIs(id));
        student.settleHair();
        seatedHeads.set(id, student.headPosition().add(ABOVE_HEAD));
        return [id, student];
      }));
      cast.add(createPosters(scenario));
    },

    show(states) {
      for (const [id, state] of Object.entries(states)) {
        students.get(id).show(state);
        floor.send(id, placeOf(state));
      }
    },

    screenPosition(studentId) {
      const { headPosition } = students.get(studentId);
      const { x, z, isPresent, motion, place, seat } = floor.whereIs(studentId);
      const isBehindDesk = isAtDesk({ x, z });
      // Em bước tới phía trước, như Đức lúc mở bài, thì che mất bàn mình nên bảng tên đi theo người.
      const isUpFront = !isBehindDesk && ['front', 'back'].includes(place);
      const nameplate = isUpFront ? new THREE.Vector3(x, 1, z + 0.15) : new THREE.Vector3(seat.x, 0.6, seat.z + 0.6);
      return {
        head: toScreen(headPosition().add(ABOVE_HEAD)),
        seatedHead: toScreen(seatedHeads.get(studentId).clone()),
        desk: toScreen(nameplate),
        isPresent,
        isAtDesk: motion !== 'walking' && (isBehindDesk || isUpFront),
      };
    },
  };
}

// Hướng của bạn ngồi gần nhất cùng hàng: 1 là bên phải màn hình, -1 là bên trái.
function findFriendSide(classmates, studentId) {
  const xOf = ({ seat: [column, , side] }) => layout.deskColumns[column] + side * layout.seatOffset;
  const student = classmates.find(({ id }) => id === studentId);
  const offsets = classmates.filter(({ id, seat }) => id !== studentId && seat[1] === student.seat[1]).map((mate) => xOf(mate) - xOf(student));
  return Math.sign(offsets.sort((a, b) => Math.abs(a) - Math.abs(b))[0]);
}

function addLights(scene) {
  scene.add(new THREE.HemisphereLight('#eaf4ff', '#e6b98f', 1.75));
  const towardsClass = new THREE.DirectionalLight('#fff4e0', 0.95);
  towardsClass.position.set(1.5, 3, 5);
  const sun = new THREE.DirectionalLight('#ffdf9e', 3.1);
  sun.position.set(-8.4, 6, -0.4);
  sun.target.position.set(0, 0, -1.7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.radius = 4;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.02;
  Object.assign(sun.shadow.camera, { left: -5.5, right: 5.5, top: 4.5, bottom: -4.5, near: 1, far: 18 });
  scene.add(towardsClass, sun, sun.target);
}
