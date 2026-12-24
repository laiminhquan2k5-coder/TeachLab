import * as THREE from 'three';
import { VRMLoaderPlugin, VRMUtils } from '@pixiv/three-vrm';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const SEATED_HIPS_HEIGHT = 0.53;
const ARM_DROP = 1.32;

const restingArm = { swing: -0.5, spread: 0.1, bend: -1.15, fold: 0.7 };
const hangingArm = { swing: 0, spread: 0.02, bend: -0.12, fold: 0 };
const guardedArm = { swing: -0.7, spread: 0.02, bend: -2.2, fold: 0.5 };
const sittingLegs = { hip: -1.5, knee: 1.5 };
const standingLegs = { hip: 0, knee: 0 };

const seated = {
  height: 0, forward: 0, lean: 0.06, turn: 0, headTurn: 0, headTilt: 0.02,
  left: restingArm, right: restingArm, legs: sittingLegs,
};
const standing = { ...seated, height: 1, lean: 0, left: hangingArm, right: hangingArm, legs: standingLegs };

const bodyPoses = {
  attentive: seated,
  raise_hand: { ...seated, headTilt: -0.06, right: { swing: -2.9, spread: 0.05, bend: -0.1, fold: 0 } },
  call_out: { ...seated, height: 0.12, lean: 0.3, headTilt: -0.2, right: { swing: -1.7, spread: 0.35, bend: -0.8, fold: 0.1 } },
  turn_aside: { ...seated, turn: 0.4, headTurn: 0.55 },
  head_down: { ...seated, lean: 0.22, headTilt: 0.5 },
  laugh: { ...seated, lean: -0.05, headTilt: -0.12 },
  stand: standing,
  approach: {
    ...standing, forward: 1.25, lean: 0.1,
    left: { swing: 0.12, spread: 0.12, bend: -0.5, fold: 0.2 },
    right: { swing: -0.25, spread: 0.12, bend: -0.7, fold: 0.2 },
  },
  step_back: { ...standing, forward: 0.4, lean: -0.04, headTilt: 0.3 },
  film: { ...seated, right: { swing: -1.05, spread: 0.05, bend: -1.15, fold: 0.15 } },
  scared: { ...seated, lean: -0.08, headTilt: 0.1, left: guardedArm, right: guardedArm },
  leave: standing,
};

const faces = {
  happy: { relaxed: 0.9 },
  neutral: {},
  bored: { sad: 0.25, blink: 0.35 },
  hurt: { sad: 0.95 },
  angry: { angry: 1 },
  scared: { sad: 0.55, Surprised: 0.6 },
};
const laughingFace = { happy: 0.9 };
const expressionNames = ['happy', 'relaxed', 'sad', 'angry', 'Surprised', 'blink'];

// Tạo nhiều học sinh từ một file nhân vật. Các bản dùng chung ảnh bề mặt để đỡ tốn bộ nhớ.
export async function loadCharacters(url, count) {
  const file = await (await fetch(url)).arrayBuffer();
  const sharedTextures = new Map();
  const characters = [];
  for (let copy = 0; copy < count; copy += 1) characters.push(await readCharacter(file, sharedTextures));
  return characters;
}

async function readCharacter(file, sharedTextures) {
  const loader = new GLTFLoader();
  loader.register((parser) => ({
    name: 'shared-textures',
    loadTexture(index) {
      if (!sharedTextures.has(index)) sharedTextures.set(index, parser.loadTexture(index));
      return sharedTextures.get(index);
    },
  }));
  loader.register((parser) => new VRMLoaderPlugin(parser));
  const { vrm } = (await loader.parseAsync(file, '')).userData;
  VRMUtils.rotateVRM0(vrm);
  vrm.scene.traverse((object) => { object.frustumCulled = false; });
  vrm.scene.updateMatrixWorld(true);
  vrm.scene.userData.headHeight = headPosition(vrm).y;
  vrm.scene.userData.glasses = addGlasses(vrm);
  return vrm;
}

const headPosition = (vrm) => vrm.humanoid.getRawBoneNode('head').getWorldPosition(new THREE.Vector3());

export function createStudent(vrm, { wearsScarf, headHeight, hairColor, hasGlasses = false, isInFront }) {
  const bone = (name) => vrm.humanoid.getNormalizedBoneNode(name);
  const root = new THREE.Group();
  root.add(vrm.scene);
  dress(vrm, { wearsScarf, hairColor, isInFront });
  vrm.scene.userData.glasses.visible = hasGlasses;

  const hips = bone('hips');
  hips.userData.standingHeight ??= hips.position.y;
  const scale = headHeight / vrm.scene.userData.headHeight;
  vrm.scene.scale.setScalar(scale);

  const phone = findPhone(vrm);
  // structuredClone vẫn giữ hai tay chung một đối tượng, nên phải tách qua JSON.
  const current = JSON.parse(JSON.stringify(seated));
  const face = Object.fromEntries(expressionNames.map((name) => [name, 0]));
  const phase = Math.random() * 10;
  let state = { pose: 'attentive', mood: 'neutral' };
  let nextBlinkAt = 2 + Math.random() * 3;

  function applyPose(time) {
    const breath = Math.sin(time * 1.6 + phase) * 0.012;
    const giggle = state.pose === 'laugh' ? Math.abs(Math.sin(time * 9)) * 0.05 : 0;
    vrm.scene.position.z = current.forward;
    hips.position.y = THREE.MathUtils.lerp(SEATED_HIPS_HEIGHT / scale, hips.userData.standingHeight, current.height);
    turnBone(hips, 0, current.turn * 0.4, 0);
    turnBone(bone('spine'), current.lean + breath, current.turn * 0.6, 0);
    turnBone(bone('neck'), current.headTilt * 0.4 + giggle, current.headTurn * 0.4, breath);
    turnBone(bone('head'), current.headTilt * 0.6, current.headTurn * 0.6, breath * 1.5);
    for (const side of ['left', 'right']) {
      const { swing, spread, bend, fold } = current[side];
      const upperArm = rotationAbout('x', swing).multiply(rotationAbout('z', spread - ARM_DROP)).multiply(rotationAbout('x', fold));
      setBone(bone(`${side}UpperArm`), upperArm, side);
      setBone(bone(`${side}LowerArm`), rotationAbout('y', bend), side);
      turnBone(bone(`${side}UpperLeg`), current.legs.hip, 0, 0);
      turnBone(bone(`${side}LowerLeg`), current.legs.knee, 0, 0);
    }
  }

  function applyFace(time, amount, mouthLevel) {
    const wanted = state.pose === 'laugh' ? laughingFace : faces[state.mood];
    for (const name of expressionNames) {
      face[name] = THREE.MathUtils.lerp(face[name], wanted[name] ?? 0, amount);
      vrm.expressionManager.setValue(name, face[name]);
    }
    vrm.expressionManager.setValue('aa', mouthLevel);
    if (time < nextBlinkAt || wanted.happy) return;
    vrm.expressionManager.setValue('blink', 1);
    if (time > nextBlinkAt + 0.12) nextBlinkAt = time + 2 + Math.random() * 4;
  }

  return {
    root,
    show(nextState) { state = nextState; },
    headPosition: () => headPosition(vrm),
    update(time, deltaSeconds, mouthLevel) {
      const amount = 1 - Math.exp(-6 * deltaSeconds);
      moveTowards(current, bodyPoses[state.pose], amount);
      applyPose(time);
      applyFace(time, amount, mouthLevel);
      phone.visible = state.pose === 'film';
      root.visible = state.pose !== 'leave';
      vrm.update(deltaSeconds);
    },
    settleHair: () => vrm.springBoneManager.reset(),
  };
}

const materialsOf = ({ material }) => [material].flat();

function dress(vrm, { wearsScarf, hairColor, isInFront }) {
  vrm.scene.traverse((object) => {
    if (!object.isSkinnedMesh) return;
    const [surface] = materialsOf(object);
    if (surface.name.includes('AccessoryNeck')) object.visible = wearsScarf;
    if (surface.name.includes('_HAIR') && hairColor) {
      surface.color.set(hairColor);
      surface.shadeColorFactor.set(hairColor).multiplyScalar(0.5);
    }
    // Hàng sau bỏ viền và bóng đổ cho nhẹ máy.
    object.castShadow = isInFront;
    if (!isInFront) object.material = surface;
  });
}

function addGlasses(vrm) {
  const glasses = new THREE.Group();
  const frame = new THREE.MeshStandardMaterial({ color: '#23262e', roughness: 0.4 });
  const [left, right] = ['leftEye', 'rightEye'].map((name) =>
    vrm.humanoid.getRawBoneNode(name).getWorldPosition(new THREE.Vector3()));
  const lensDepth = left.z + 0.052;
  for (const { x, y } of [left, right]) {
    const lens = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.0026, 8, 28), frame);
    lens.position.set(x * 1.12, y - 0.004, lensDepth);
    lens.scale.y = 0.86;
    glasses.add(lens);
  }
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(left.x - right.x) * 1.12 - 0.058, 0.004, 0.004), frame);
  bridge.position.set(0, left.y, lensDepth);
  glasses.add(bridge);
  vrm.humanoid.getRawBoneNode('head').attach(glasses);
  return glasses;
}

function findPhone(vrm) {
  const hand = vrm.humanoid.getRawBoneNode('rightHand');
  const existing = hand.getObjectByName('phone');
  if (existing) return existing;
  const phone = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.015, 0.15), new THREE.MeshStandardMaterial({ color: '#1c1c22' }));
  phone.name = 'phone';
  phone.position.set(0.08, -0.03, 0);
  hand.add(phone);
  return phone;
}

function moveTowards(current, target, amount) {
  for (const [key, goal] of Object.entries(target)) {
    if (typeof goal === 'object') moveTowards(current[key], goal, amount);
    else current[key] += (goal - current[key]) * amount;
  }
}

const axes = { x: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, 1, 0), z: new THREE.Vector3(0, 0, 1) };
const rotationAbout = (axis, angle) => new THREE.Quaternion().setFromAxisAngle(axes[axis], angle);

// Các góc ở trên viết cho người quay mặt về +Z, tay phải là ảnh gương của tay trái.
// Nhân vật VRM 0 quay mặt về -Z nên trục x và z phải đảo dấu.
function setBone(node, { x, y, z, w }, side) {
  const mirror = side === 'right' ? -1 : 1;
  node.quaternion.set(-x, y * mirror, -z * mirror, w);
}

function turnBone(node, x, y, z) {
  setBone(node, new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z)));
}
