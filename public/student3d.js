import * as THREE from 'three';
import { VRMLoaderPlugin, VRMUtils } from '@pixiv/three-vrm';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const SEATED_HIPS_HEIGHT = 0.53;
const SLOWEST_REACTION_SECONDS = 0.35;
const STEP_METERS = 0.68;
const { clamp, lerp } = THREE.MathUtils;

/* Tư thế. Vị trí và hướng của tay ghi theo [ra ngoài, lên trên, về phía trước], đơn vị mét.
   Mốc: floor là sàn ngay dưới người, chest là giữa hai vai, head là gốc đầu. Mặt bàn cao 0,76 và bắt đầu từ 0,24 phía trước ghế. */

const restingHand = { anchor: 'floor', at: [0.07, 0.785, 0.33], elbow: [1, -0.4, -0.2], palm: [0, -1, 0], fingers: [-0.5, 0, 0.8], curl: 0.3, lift: 0 };
const hangingHand = { anchor: 'chest', at: [0.18, -0.4, -0.05], elbow: [0.1, 0, -1], palm: [-1, 0, 0.1], fingers: [0, -1, 0.1], curl: 0.35, lift: 0 };
const guardingHand = { anchor: 'chest', at: [0.05, 0.02, 0.17], elbow: [0.5, -1, 0], palm: [-0.5, 0, 0.9], fingers: [-0.3, 1, 0], curl: 0.5, lift: 0.2 };
const clappingHand = { anchor: 'chest', at: [0.014, 0, 0.25], elbow: [0.8, -0.8, 0], palm: [-1, 0, 0], fingers: [0, 0.75, 0.65], curl: 0.05, lift: 0 };
const pillowHand = { anchor: 'floor', at: [-0.08, 0.79, 0.4], elbow: [1, 0, 0.2], palm: [0, -1, 0], fingers: [-1, 0, 0.1], curl: 0.2, lift: 0.1 };

const seated = {
  height: 0, lean: 0.06, turn: 0, headTurn: 0, headTilt: 0.02, headRoll: 0, watch: 0.75, gazeTurn: 0, gazeUp: 0,
  left: restingHand, right: restingHand,
};
const standing = { ...seated, height: 1, lean: 0, watch: 0.9, left: hangingHand, right: hangingHand };

// `watch` là mức quay đầu về phía giáo viên. `turn` và `headTurn` dương là quay về phía bạn ngồi cạnh.
const bodyPoses = {
  attentive: seated,
  raise_hand: {
    ...seated, lean: 0.02, headTilt: -0.05,
    right: { anchor: 'chest', at: [0.17, 0.36, 0.1], elbow: [0.5, 0, 0.8], palm: [0, 0, 1], fingers: [0, 1, 0], curl: 0.05, lift: 0.3 },
  },
  call_out: {
    ...seated, height: 0.2, lean: 0.3, headTilt: -0.2, watch: 1,
    right: { anchor: 'chest', at: [0.27, 0, 0.23], elbow: [0.6, -1, 0], palm: [-0.1, 0.1, 1], fingers: [0.1, 1, 0.2], curl: 0.15, lift: 0.15 },
  },
  turn_aside: { ...seated, turn: 0.45, headTurn: 0.5, lean: 0.12, watch: 0 },
  head_down: { ...seated, lean: 0.24, headTilt: 0.55, watch: 0, gazeUp: -1 },
  laugh: { ...seated, lean: -0.02, headTilt: -0.1, watch: 0.5 },
  stand: standing,
  approach: {
    ...standing, lean: 0.1, headTilt: 0.04, watch: 1,
    left: { ...hangingHand, at: [0.21, -0.36, 0.05], curl: 1 },
    right: { ...hangingHand, at: [0.21, -0.36, 0.09], curl: 1 },
  },
  step_back: { ...standing, lean: -0.05, headTilt: 0.3, watch: 0.4 },
  film: {
    ...seated,
    right: { anchor: 'chest', at: [0.13, 0.04, 0.27], elbow: [0.5, -1, 0], palm: [0, 0, -1], fingers: [-1, 0.1, 0], curl: 0.35, lift: 0 },
  },
  scared: { ...seated, lean: -0.08, headTilt: 0.12, left: guardingHand, right: guardingHand },
  write: {
    ...seated, lean: 0.3, headTilt: 0.42, watch: 0, gazeUp: -1,
    left: { ...restingHand, at: [0.13, 0.785, 0.37] },
    right: { ...restingHand, at: [0.04, 0.82, 0.36], palm: [-0.7, -0.7, 0], fingers: [-0.45, -0.2, 0.8], curl: 0.5 },
  },
  think: {
    ...seated, lean: 0.24, headTilt: -0.04, headRoll: -0.12, watch: 0.2, gazeTurn: 0.5, gazeUp: 1,
    left: { ...restingHand, at: [-0.04, 0.785, 0.34] },
    right: { anchor: 'head', at: [0.03, -0.07, 0.06], elbow: [0.35, -0.6, 0.9], palm: [-0.5, 0.2, -0.8], fingers: [-0.3, 1, -0.2], curl: 0.75, lift: 0 },
  },
  clap: { ...seated, lean: 0.02, left: clappingHand, right: clappingHand },
  nod: seated,
  shake_head: seated,
  sleep: { ...seated, lean: 0.85, headTilt: 0.35, headTurn: 0.7, watch: 0, left: pillowHand, right: { ...pillowHand, at: [-0.08, 0.8, 0.33] } },
  go_board: { ...standing, watch: 0.7 },
  leave: standing,
  walk: { ...standing, lean: 0.05, watch: 0, left: { ...hangingHand, at: [0.18, -0.36, 0.04] }, right: { ...hangingHand, at: [0.18, -0.36, 0.04] } },
};

const moodBodies = {
  shy: { headTilt: 0.16, headRoll: 0.1, gazeTurn: 0.8, gazeUp: -0.8 },
  surprised: { lean: -0.07, headTilt: -0.05 },
  confused: { headRoll: 0.2 },
  hurt: { headTilt: 0.16, gazeUp: -0.6 },
};

/* Cử động nhỏ cộng thêm vào tư thế. `seconds` tính từ lúc vào tư thế, mỗi em có nhịp riêng. */

const repeatThenStop = (seconds, period, times) => (seconds < period * times ? seconds / period : 0);

const motions = {
  write(seconds, { tempo, phase }) {
    const clock = seconds * tempo;
    if ((clock + phase) % 9 > 7.7) return { headTilt: -0.42 };
    const along = (clock * 0.4) % 1;
    return { headTurn: -0.05 + along * 0.08, right: [-0.03 + along * 0.08, 0.004 * Math.sin(clock * 15), 0.011 * Math.sin(clock * 12)] };
  },
  think: (seconds) => ({ headTurn: 0.06 * Math.sin(seconds * 0.6), headRoll: 0.03 * Math.sin(seconds * 0.9) }),
  clap(seconds, { tempo }) {
    const open = 0.055 * (1 - Math.cos(seconds * tempo * 19)) - 0.01;
    return { left: [open, 0, 0], right: [open, 0, 0], headTilt: 0.02 * Math.sin(seconds * 3) };
  },
  nod: (seconds, { tempo, beats }) => ({ headTilt: 0.32 * Math.sin(Math.PI * repeatThenStop(seconds, 0.55 / tempo, beats)) ** 2 }),
  shake_head: (seconds, { tempo, beats }) => ({ headTurn: 0.42 * Math.sin(2 * Math.PI * repeatThenStop(seconds, 0.7 / tempo, beats)) }),
  laugh(seconds, { tempo, phase }) {
    const shake = Math.abs(Math.sin(seconds * tempo * 9)) * (0.65 + 0.35 * Math.sin(seconds * 1.7 + phase));
    return { rise: 0.012 * shake, lean: 0.05 * shake, headTilt: -0.06 * shake, mouth: 0.4 * shake };
  },
  sleep: (seconds, { tempo }) => ({ lean: 0.014 * Math.sin(seconds * tempo * 1.3) }),
  raise_hand: (seconds, { tempo }) => ({ right: [0.02 * Math.sin(seconds * tempo * 2.4), 0.012 * Math.sin(seconds * tempo * 3.3), 0] }),
  call_out(seconds, { tempo }) {
    const wave = Math.sin(seconds * tempo * 8);
    return { rise: 0.02 * Math.abs(wave), right: [0.04 * wave, 0, 0.02 * wave] };
  },
  turn_aside: (seconds, { tempo }) => ({ headTilt: 0.04 * Math.sin(seconds * tempo * 2.6), headRoll: 0.04 * Math.sin(seconds * tempo * 1.7) }),
  scared(seconds) {
    const tremble = 0.004 * Math.sin(seconds * 40);
    return { left: [tremble, 0, 0], right: [tremble, 0, 0], headTurn: 0.05 * Math.sin(seconds * 1.4) };
  },
  approach: (seconds) => ({ lean: 0.025 * Math.sin(seconds * 3.2) }),
  film: (seconds, { tempo }) => ({ right: [0.01 * Math.sin(seconds * tempo), 0.008 * Math.sin(seconds * tempo * 1.4), 0] }),
  walk(seconds, { stride, stepping }) {
    const swing = 0.17 * Math.sin(stride) * stepping;
    return { left: [0, Math.abs(swing) * 0.3, -swing], right: [0, Math.abs(swing) * 0.3, swing] };
  },
};
const noMotion = { rise: 0, lean: 0, headTilt: 0, headTurn: 0, headRoll: 0, mouth: 0, left: [0, 0, 0], right: [0, 0, 0] };

const faces = {
  happy: { relaxed: 0.9 },
  neutral: {},
  bored: { sad: 0.25, blink: 0.35 },
  hurt: { sad: 0.95 },
  angry: { angry: 1 },
  scared: { sad: 0.55, Surprised: 0.6 },
  shy: { relaxed: 0.45, sad: 0.35, blink: 0.2 },
  surprised: { Surprised: 1 },
  confused: { sad: 0.45, angry: 0.2, blinkLeft: 0.25 },
};
const poseFaces = { laugh: { happy: 0.9 }, sleep: { blink: 1 } };
const expressionNames = ['happy', 'relaxed', 'sad', 'angry', 'Surprised', 'blink', 'blinkLeft', 'oh'];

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
  // Tóc chỉ đung đưa theo đầu, không bay ngang ra sau khi đi nhanh.
  for (const joint of vrm.springBoneManager.joints) joint.center = vrm.scene;
  return vrm;
}

const headPosition = (vrm) => vrm.humanoid.getRawBoneNode('head').getWorldPosition(new THREE.Vector3());

export function createStudent(vrm, { wearsScarf, headHeight, hairColor, hasGlasses = false, isInFront, friendSide, teacher, start }) {
  const bone = (name) => vrm.humanoid.getNormalizedBoneNode(name);
  const root = new THREE.Group();
  root.add(vrm.scene);
  const showDetail = dress(vrm, { wearsScarf, hairColor });
  vrm.scene.userData.glasses.visible = hasGlasses;

  const hips = bone('hips');
  hips.userData.standingHeight ??= hips.position.y;
  const scale = headHeight / vrm.scene.userData.headHeight;
  vrm.scene.scale.setScalar(scale);

  const phone = findProp(vrm, 'phone');
  const pen = findProp(vrm, 'pen');
  const arms = { left: findArm(bone, 'left'), right: findArm(bone, 'right') };
  // structuredClone vẫn giữ hai tay chung một đối tượng, nên phải tách qua JSON.
  const current = JSON.parse(JSON.stringify(seated));
  const motion = JSON.parse(JSON.stringify(noMotion));
  const face = Object.fromEntries(expressionNames.map((name) => [name, 0]));
  const rhythm = { phase: Math.random() * 9, tempo: 0.85 + Math.random() * 0.3, beats: Math.random() < 0.5 ? 2 : 3, stride: 0, stepping: 0 };
  let state = start;
  let nextState = start;
  let secondsToReact = 0;
  let bodyName = start.pose;
  let poseSeconds = 0;
  let nextBlinkAt = 2 + Math.random() * 3;

  function chooseBody(place) {
    const wanted = { walking: 'walk', rising: 'walk', waiting: bodyName }[place.motion] ?? state.pose;
    if (wanted === bodyName) return;
    bodyName = wanted;
    poseSeconds = 0;
  }

  function moveAlong({ x, z, heading, motion: walkMotion }, deltaSeconds) {
    const meters = Math.hypot(x - root.position.x, z - root.position.z);
    root.position.set(x, 0, z);
    root.rotation.y += shortestTurn(heading - root.rotation.y) * easeAmount(12, deltaSeconds);
    rhythm.stepping = lerp(rhythm.stepping, walkMotion === 'walking' ? 1 : 0, easeAmount(12, deltaSeconds));
    if (walkMotion === 'walking') rhythm.stride += (meters / STEP_METERS) * Math.PI;
  }

  function applyPose(time) {
    const breath = Math.sin(time * 1.6 + rhythm.phase) * 0.012;
    const sway = Math.sin(time * 0.45 + rhythm.phase * 2) * 0.05;
    const { stride, stepping } = rhythm;
    const bob = -0.04 * stepping * Math.abs(Math.sin(stride));
    hips.position.y = lerp(SEATED_HIPS_HEIGHT / scale, hips.userData.standingHeight, current.height) + (motion.rise + bob) / scale;
    const lean = current.lean + motion.lean;
    turnBone(hips, 0, current.turn * 0.3, 0);
    turnBone(bone('spine'), lean * 0.6 + breath, current.turn * 0.35, 0);
    turnBone(bone('chest'), lean * 0.4, current.turn * 0.35, 0);

    const toTeacher = shortestTurn(Math.atan2(teacher.x - root.position.x, teacher.z - root.position.z) - root.rotation.y);
    const headTurn = clamp(current.headTurn + motion.headTurn + current.watch * (toTeacher + sway), -1.1, 1.1);
    const headTilt = current.headTilt + motion.headTilt;
    const headRoll = current.headRoll + motion.headRoll + breath;
    turnBone(bone('neck'), headTilt * 0.4, headTurn * 0.4, headRoll * 0.4);
    turnBone(bone('head'), headTilt * 0.6, headTurn * 0.6, headRoll * 0.6);
    vrm.lookAt.yaw = 90 * current.gazeTurn;
    vrm.lookAt.pitch = -90 * current.gazeUp;

    for (const [side, legStride] of [['left', stride], ['right', stride + Math.PI]]) {
      const hip = lerp(-1.5, -0.45 * stepping * Math.sin(legStride), current.height);
      const knee = lerp(1.5, stepping * (0.15 + 0.85 * Math.max(0, Math.cos(legStride))), current.height);
      turnBone(bone(`${side}UpperLeg`), hip, 0, 0);
      turnBone(bone(`${side}LowerLeg`), knee, 0, 0);
      turnBone(bone(`${side}Foot`), -(hip + knee) * 0.6, 0, 0);
    }
  }

  // Đổi vị trí tay từ mốc của tư thế về toạ độ tính từ chỗ đứng của em đó.
  function locateHand(side, { anchor, at: [out, up, forward] }) {
    const outward = side === 'left' ? 1 : -1;
    if (anchor === 'floor') return [out * outward, up, forward];
    if (anchor === 'head') return root.worldToLocal(bone('head').localToWorld(new THREE.Vector3(-out * outward, up, -forward))).toArray();
    const chest = arms.left.upper.getWorldPosition(new THREE.Vector3()).lerp(arms.right.upper.getWorldPosition(new THREE.Vector3()), 0.5);
    return root.worldToLocal(chest).add(new THREE.Vector3(out * outward, up, forward)).toArray();
  }

  function applyArms(pose, amount, { deskAhead }) {
    hips.updateWorldMatrix(true, true);
    for (const side of ['left', 'right']) {
      const outward = side === 'left' ? 1 : -1;
      const goal = { ...pose[side], at: locateHand(side, pose[side]) };
      delete goal.anchor;
      for (const name of ['elbow', 'palm', 'fingers']) goal[name] = [goal[name][0] * outward, ...goal[name].slice(1)];
      const deskEdge = deskAhead - 0.1;
      moveTowards(current[side], passDeskEdge(current[side], goal, deskEdge), amount);
      const [out, up, forward] = motion[side];
      const position = new THREE.Vector3(...current[side].at).add(new THREE.Vector3(out * outward, up, forward));
      if (current[side].at[2] < deskEdge) position.z = Math.min(position.z, deskEdge);
      reach(arms[side], root, position, current[side]);
    }
  }

  function applyFace(time, amount, mouthLevel) {
    const wanted = poseFaces[bodyName] ?? faces[state.mood];
    for (const name of expressionNames) {
      face[name] = lerp(face[name], wanted[name] ?? 0, amount);
      vrm.expressionManager.setValue(name, face[name]);
    }
    vrm.expressionManager.setValue('aa', Math.max(mouthLevel, motion.mouth));
    if (time < nextBlinkAt || wanted.happy || wanted.blink === 1) return;
    vrm.expressionManager.setValue('blink', 1);
    if (time > nextBlinkAt + 0.12) nextBlinkAt = time + 2 + Math.random() * 4;
  }

  return {
    root,
    show(wanted) {
      if (wanted.pose !== nextState.pose || wanted.mood !== nextState.mood) secondsToReact = Math.random() * SLOWEST_REACTION_SECONDS;
      nextState = wanted;
    },
    headPosition: () => headPosition(vrm),
    // time bằng 0 nghĩa là người xem muốn bớt chuyển động, khi đó chỉ đổi tư thế, không nhúc nhích thêm.
    update(time, deltaSeconds, mouthLevel, place) {
      const isStill = time === 0;
      secondsToReact -= deltaSeconds;
      if (isStill || secondsToReact <= 0) state = nextState;
      chooseBody(place);
      if (!isStill) poseSeconds += deltaSeconds;
      moveAlong(place, deltaSeconds);

      const amount = easeAmount(6, deltaSeconds);
      const pose = bodyPoses[bodyName];
      const { left, right, ...posture } = pose;
      posture.turn *= friendSide;
      posture.headTurn *= friendSide;
      if (bodyName !== 'walk' && bodyName !== 'sleep') {
        for (const [name, extra] of Object.entries(moodBodies[state.mood] ?? {})) posture[name] += extra;
      }
      moveTowards(current, posture, amount);
      moveTowards(motion, { ...noMotion, ...motions[bodyName]?.(poseSeconds, rhythm) }, easeAmount(24, deltaSeconds));
      applyPose(time);
      applyArms(pose, amount, place);
      applyFace(time, amount, mouthLevel);
      phone.visible = bodyName === 'film';
      pen.visible = bodyName === 'write';
      showDetail(isInFront || place.z > 0);
      root.visible = place.isPresent;
      vrm.update(Math.min(deltaSeconds, 0.05));
    },
    settleHair: () => vrm.springBoneManager.reset(),
  };
}

// Đưa tay lên bàn thì nhấc qua mép trước, rút tay về thì lùi khỏi mép rồi mới hạ.
function passDeskEdge(current, goal, deskEdge) {
  const [, height, forward] = goal.at;
  const isBehind = current.at[2] < deskEdge;
  if (height > 0.95 || isBehind === forward < deskEdge) return goal;
  const [out] = current.at;
  return isBehind ? { ...goal, at: [out, 0.9, deskEdge + 0.02] } : { ...current, at: [out, 0.84, deskEdge - 0.04] };
}

const easeAmount = (speed, seconds) => 1 - Math.exp(-speed * seconds);
const shortestTurn = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));

/* Tay với tới một điểm, khuỷu tay gập theo hướng cho trước */

const fingerNames = ['Index', 'Middle', 'Ring', 'Little'].flatMap((finger) => ['Proximal', 'Intermediate', 'Distal'].map((joint) => finger + joint));

function findArm(bone, side) {
  const [shoulder, upper, lower, hand] = ['Shoulder', 'UpperArm', 'LowerArm', 'Hand'].map((part) => bone(side + part));
  return { side, shoulder, upper, lower, hand, fingers: fingerNames.map((name) => bone(side + name)), alongArm: lower.position.clone().normalize() };
}

const down = new THREE.Vector3(0, -1, 0);
const front = new THREE.Vector3(0, 0, -1);

function reach({ side, shoulder, upper, lower, hand, fingers, alongArm }, root, position, { elbow, palm, fingers: pointing, curl, lift }) {
  setBone(shoulder, rotationAbout('z', lift), side);
  shoulder.updateWorldMatrix(false, true);
  const toWorld = (direction) => new THREE.Vector3(...direction).applyQuaternion(root.quaternion).normalize();
  const start = upper.getWorldPosition(new THREE.Vector3());
  const scale = upper.getWorldScale(new THREE.Vector3()).x;
  const upperLength = lower.position.length() * scale;
  const lowerLength = hand.position.length() * scale;
  const line = root.localToWorld(position.clone()).sub(start);
  const span = clamp(line.length(), 0.08, (upperLength + lowerLength) * 0.995);
  line.normalize();
  const bendSide = toWorld(elbow).projectOnPlane(line).normalize();
  const cosine = clamp((upperLength ** 2 + span ** 2 - lowerLength ** 2) / (2 * upperLength * span), -1, 1);
  const upperLine = line.clone().multiplyScalar(cosine).addScaledVector(bendSide, Math.sqrt(1 - cosine ** 2));
  const lowerLine = line.clone().multiplyScalar(span).addScaledVector(upperLine, -upperLength);
  const inside = bendSide.negate();

  turnInWorld(upper, orientation(alongArm, front, upperLine, inside));
  // Cẳng tay xoay một nửa, bàn tay xoay nốt, để cổ tay không bị vặn.
  turnInWorld(lower, orientation(alongArm, front, lowerLine, inside).slerp(orientation(alongArm, down, lowerLine, toWorld(palm)), 0.5));
  turnInWorld(hand, orientation(alongArm, down, toWorld(pointing), toWorld(palm)));
  for (const finger of fingers) setBone(finger, rotationAbout('z', -1.4 * curl), side);
}

function orientation(restAlong, restAcross, along, across) {
  return frameOf(along, across).multiply(frameOf(restAlong, restAcross).invert());
}

function frameOf(along, across) {
  const x = along.clone().normalize();
  const z = x.clone().cross(across).normalize();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, z.clone().cross(x), z));
}

function turnInWorld(node, turn) {
  node.quaternion.copy(node.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(turn));
}

const materialsOf = ({ material }) => [material].flat();

// Trả về hàm bật tắt viền và bóng đổ. Em ngồi xa thì tắt cho nhẹ máy.
function dress(vrm, { wearsScarf, hairColor }) {
  const meshes = [];
  vrm.scene.traverse((object) => {
    if (!object.isSkinnedMesh) return;
    object.userData.outlined ??= object.material;
    const [surface] = materialsOf(object);
    if (surface.name.includes('AccessoryNeck')) object.visible = wearsScarf;
    if (surface.name.includes('_HAIR') && hairColor) {
      surface.color.set(hairColor);
      surface.shadeColorFactor.set(hairColor).multiplyScalar(0.5);
    }
    meshes.push({ object, outlined: object.userData.outlined, surface });
  });
  let isDetailed;
  return (wanted) => {
    if (wanted === isDetailed) return;
    isDetailed = wanted;
    for (const { object, outlined, surface } of meshes) {
      object.castShadow = wanted;
      object.material = wanted ? outlined : surface;
    }
  };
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

const props = {
  phone: { size: [0.075, 0.015, 0.15], position: [0.08, -0.03, 0], tilt: 0, color: '#1c1c22' },
  pen: { size: [0.009, 0.13, 0.009], position: [0.085, -0.025, -0.02], tilt: 0.6, color: '#2b4f8f' },
};

function findProp(vrm, name) {
  const hand = vrm.humanoid.getRawBoneNode('rightHand');
  const existing = hand.getObjectByName(name);
  if (existing) return existing;
  const { size, position, tilt, color } = props[name];
  const prop = new THREE.Mesh(new THREE.BoxGeometry(...size), new THREE.MeshStandardMaterial({ color }));
  prop.name = name;
  prop.position.set(...position);
  prop.rotation.z = tilt;
  hand.add(prop);
  return prop;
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
