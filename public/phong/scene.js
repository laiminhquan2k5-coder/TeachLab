// Lớp chín bạn vẽ bằng búp bê đất sét: nhìn từ bục giảng, tại bàn học sinh, hoặc ngoài cửa lớp.
import { doll } from '../dolls.js';
import { peopleOf } from '../engine/classroom.js';
import { levelOf } from '../engine/situations.js';
import { uniformOf } from './pictures.js';

// Số trong seats là thứ tự của peopleOf. Bàn sau nằm ở khoảng trống giữa các bạn hàng trước để không ai bị che mặt.
const wideTables = {
  back: [{ x: 562, y: 474, scale: 0.76, seats: [6] }, { x: 800, y: 474, scale: 0.76, seats: [7] }, { x: 1038, y: 474, scale: 0.76, seats: [8] }],
  middle: [{ x: 338, y: 712, scale: 1.05, seats: [2, 3] }, { x: 1262, y: 712, scale: 1.05, seats: [4, 5] }],
  front: [{ x: 800, y: 706, scale: 1.26, seats: [0, 1], isFocus: true }],
};
// Màn dọc xếp ba hàng trong khối 780x700, nằm giữa hai ô phía trên và thanh nói. plate phóng bảng tên để đọc được trên điện thoại.
const TALL = { width: 780, height: 700 };
const tallTables = {
  back: [{ x: 195, y: 160, scale: 0.8, plate: 1.3, seats: [6] }, { x: 390, y: 160, scale: 0.8, plate: 1.3, seats: [7] }, { x: 585, y: 160, scale: 0.8, plate: 1.3, seats: [8] }],
  middle: [{ x: 195, y: 370, scale: 0.98, plate: 1.08, plateY: 30, seats: [2, 3] }, { x: 585, y: 370, scale: 0.98, plate: 1.08, plateY: 30, seats: [4, 5] }],
  front: [{ x: 390, y: 622, scale: 1.15, plate: 1, plateY: 24, seats: [0, 1], isFocus: true }],
};
export const tablesFor = (isTall) => (isTall ? tallTables : wideTables);
// Cảnh khi đứng tại một bàn: near là chỗ các bạn ở gần, middle và back là các bàn phía sau.
// Đến bàn bên trái thì các bạn khác nằm về bên phải và ngược lại, đúng như trong lớp.
// Chừa hai góc trên cho màn hình: ô mục tiêu ở x dưới 322, y dưới 490, ô cảm xúc ở x trên 1300, y dưới 390.
const deskLayouts = [
  { seats: [0, 1], near: [594, 1014], middle: [[190, [2, 3]], [1420, [4, 5]]], back: [[368, [6]], [804, [7]], [1248, [8]]] },
  { seats: [2, 3], near: [480, 900], middle: [[1215, [0, 1]], [1480, [4, 5]]], back: [[690, [6]], [1132, [7]], [1236, [8]]] },
  { seats: [4, 5], near: [730, 1150], middle: [[122, [2, 3]], [385, [0, 1]]], back: [[368, [6]], [470, [7]], [940, [8]]] },
  { seats: [6], near: [800], middle: [[240, [2, 3]], [1205, [0, 1]], [1470, [4, 5]]], back: [[1060, [7]], [1200, [8]]] },
  { seats: [7], near: [800], middle: [[135, [2, 3]], [398, [0, 1]], [1300, [4, 5]]], back: [[450, [6]], [1150, [8]]] },
  { seats: [8], near: [800], middle: [[135, [2, 3]], [398, [0, 1]], [1300, [4, 5]]], back: [[400, [6]], [520, [7]]] },
];
const nearDesk = { y: 648, visited: 2.15, mate: 1.9 };
// Màn dọc hẹp nên các bàn phía sau dồn thành một hàng, theo thứ tự từ trái sang phải trong lớp.
const tallNearDesk = { y: 556, visited: 1.85, mate: 1.65 };
const leftToRight = [[2, 3], [6], [0, 1], [7], [8], [4, 5]];
const deskHalf = ({ length }) => (length === 1 ? 92 : 186);
function tallDeskLayoutOf(seat) {
  const scale = 0.5;
  const seats = leftToRight.find((sitting) => sitting.includes(seat));
  const others = leftToRight.filter((sitting) => sitting !== seats);
  const widths = others.map((sitting) => 2 * deskHalf(sitting) * scale);
  const gap = (TALL.width - widths.reduce((sum, width) => sum + width, 0)) / (others.length + 1);
  const xs = seats.length === 1 ? [390] : [210, 570];
  return {
    near: seats.map((other, i) => ({ seat: other, x: xs[i], y: tallNearDesk.y, scale: other === seat ? tallNearDesk.visited : tallNearDesk.mate })),
    middle: [],
    back: others.map((sitting, i) => ({ x: gap * (i + 1) + widths.slice(0, i).reduce((sum, width) => sum + width, 0) + widths[i] / 2, y: 125, scale, plate: 0.95, seats: sitting })),
  };
}
export function deskLayoutOf(seat, isTall = false) {
  if (isTall) return tallDeskLayoutOf(seat);
  const { seats, near, middle, back } = deskLayouts.find((layout) => layout.seats.includes(seat));
  return {
    near: seats.map((other, i) => ({ seat: other, x: near[i], y: nearDesk.y, scale: other === seat ? nearDesk.visited : nearDesk.mate })),
    middle: middle.map(([x, sitting]) => ({ x, y: 603, scale: 0.7, seats: sitting })),
    back: back.map(([x, sitting]) => ({ x, y: 395, scale: 0.58, seats: sitting })),
  };
}
const doorTable = { x: 0, y: -158, scale: 0.7, seats: [4, 5] };
const DESK_COVERS = 96;
const SEAT_OFFSET = 90;
const seatOffsets = ({ seats }) => (seats.length === 1 ? [0] : [-SEAT_OFFSET, SEAT_OFFSET]);
// Mỗi bạn quay sang bên nào để trao đổi, và em chính ở phía nào. Bạn ngồi một mình thì quay sang bàn gần nhất.
const partnerSides = [1, -1, 1, -1, 1, -1, 1, -1, -1];
const focusSides = [1, -1, 1, 1, -1, -1, 1, -1, -1];
const UNEASY_STRESS = 45;

// Đường đi viết cho nửa lớp bên trái, nửa bên phải là ảnh gương. Tầng behind nằm sau các bàn trước, ahead nằm trước tất cả.
const SIDE_SEATS = [2, 3, 4, 5];
const aisle = { layer: 'behind', x: 552, y: 640, scale: 0.85 };
const corner = { layer: 'ahead', x: 95, y: 882, scale: 1.2 };
const deskCorner = { layer: 'ahead', x: 120, y: 1010, scale: 1.75 };
const walkways = {
  front: {
    corner: (seat) => (SIDE_SEATS.includes(seat) ? [{ layer: 'behind', x: 80, y: 700, scale: 0.95 }, corner] : [aisle, { ...corner, x: 552 }, corner]),
    aisle: () => [{ ...aisle, y: 785, scale: 0.95 }],
    out: () => [{ layer: 'behind', x: -150, y: 640, scale: 0.9 }],
  },
  desk: {
    corner: (seat, isNear) => [isNear ? { layer: 'near', x: 60, y: 900, scale: 2 } : { layer: 'behind', x: 60, y: 760, scale: 1.2 }, deskCorner],
    out: (seat, isNear) => [isNear ? { layer: 'near', x: -260, y: 900, scale: 2 } : { layer: 'behind', x: -150, y: 700, scale: 1.1 }],
  },
  aside: {},
};
// Màn dọc chật nên mỗi bên chỉ có một chỗ đứng cạnh bàn em chính, còn tại bàn thì em được gọi đứng dậy tại chỗ.
const tallCorner = { layer: 'near', x: 78, y: 735, scale: 1 };
const tallWalkways = {
  front: {
    corner: (seat) => (seat < 2 ? [tallCorner] : [{ layer: 'behind', x: 20, y: 360, scale: 0.85 }, tallCorner]),
    out: (seat) => [seat < 2 ? { layer: 'near', x: -500, y: 735, scale: 1 } : { layer: 'behind', x: -500, y: 360, scale: 0.85 }],
  },
  desk: { out: (seat, isNear) => [isNear ? { layer: 'near', x: -600, y: 720, scale: 1.8 } : { layer: 'behind', x: -500, y: 190, scale: 0.6 }] },
  aside: {},
};
const frontSpots = ['corner', 'aisle'];
const WIDE_WIDTH = 1600;
const walkMs = { perUnit: 1.6, min: 1000, max: 1500 };
const deskPoses = ['write', 'chin', 'book', 'low', 'doodle', 'tap', 'lean'];

// turn, look dương là quay về phía side, mặc định là phía bạn cùng bàn, âm là quay đi. drop dương là cúi mặt.
// mild là nét mặt khi em đang bình thường, đang buồn hay cáu sẵn thì giữ nguyên nét đó.
const turned = { turn: 12, look: 6, isTurned: true };
const chatting = { ...turned, pose: '', mood: 'happy', isChatting: true };
export const gestureLooks = {
  write: { pose: 'write' }, read: { pose: 'book' }, doodle: { pose: 'doodle', mood: 'happy' }, peek: { pose: 'write', turn: 14, look: 8, drop: 4, isPeeking: true },
  tap_pen: { pose: 'tap', mild: 'sulky', look: 6, drop: -4 }, drop_pen: { pose: 'drop', mood: 'surprised', turn: 10, look: 5, drop: 6 },
  phone: { pose: 'low', mild: 'calm' }, look_clock: { pose: 'watch', mild: 'worried' },
  think: { pose: 'chin', turn: -5, look: -5, drop: -8, mild: 'calm', mark: 'dots' }, tilt_head: { pose: '', mild: 'worried', isTilting: true, mark: 'ask' }, scratch_head: { pose: 'scratch', mild: 'worried', look: 4, drop: 4 },
  look_down: { pose: '', mild: 'shy', drop: 15, isLookingDown: true }, look_away: { pose: '', mild: 'sulky', turn: -17, look: -6, drop: 2, isAverted: true },
  nod: { mild: 'calm', isNodding: true, mark: 'nod' }, shake_head: { pose: '', mild: 'worried', isShaking: true, mark: 'shake' },
  cross_arms: { pose: 'crossed', mood: 'angry', turn: -6 }, stand: { pose: '', mood: 'angry', isStanding: true, isFlushed: true }, facepalm: { pose: 'facepalm', mood: 'tired' }, sigh: { pose: '', mood: 'tired', isSighing: true, mark: 'puff' },
  shrug: { pose: 'shrug', mild: 'sulky', isShrugging: true }, stretch: { pose: 'stretch', mood: 'yawn', isStretching: true }, yawn: { pose: 'yawn', mood: 'yawn' },
  fidget: { pose: 'fidget', mild: 'worried', drop: 5, isFidgeting: true }, plead: { pose: 'plead', mood: 'worried', drop: -3 }, scared: { pose: 'scared', mood: 'afraid', isScared: true }, step_back: { pose: '', mood: 'afraid', isSteppingBack: true },
  cover_face: { pose: 'cover', mood: 'sad', isLookingDown: true }, wipe_tears: { pose: 'wipe', mood: 'weepy', hasTears: true }, bow: { pose: '', mood: 'shy', drop: 15, isBowing: true },
  head_down: { pose: 'crossed', mood: 'sleepy', isHeadDown: true }, sleep: { pose: 'crossed', mood: 'sleepy', isAsleep: true, mark: 'sleep' },
  raise: { pose: 'raise', mood: 'happy' }, call_out: { pose: 'raise', mood: 'happy', isReaching: true, isChatting: true }, speak_up: { pose: '', mood: 'calm', isStanding: true },
  lean_in: { pose: 'lean', mild: 'calm', drop: -4, isLeaning: true }, thumbs_up: { pose: 'thumb', mood: 'happy' }, clap: { pose: 'clap', mood: 'happy' }, laugh: { pose: '', mood: 'laugh', isLaughing: true },
  point: { pose: 'point_left', mild: 'calm', turn: -8, look: -6 }, chat: chatting, whisper: { ...turned, pose: 'whisper', mood: 'happy' },
};
const tenseMoods = ['worried', 'afraid', 'sad', 'weepy', 'angry', 'sulky', 'shy'];

const behaviourLooks = {
  OFF_TASK: { pose: 'chin', mood: 'sleepy' }, CONCEALING: { pose: 'write', mood: 'calm' }, PARTIAL: { pose: 'write', mood: 'worried' }, ON_TASK: { pose: 'write', mood: 'calm' }, CONTRIBUTING: { pose: 'raise', mood: 'happy' },
};
const styleLooks = {
  DEFENSIVE: { pushback: { pose: 'crossed', mood: 'angry', isFlushed: true }, withdraw: { mood: 'shy', isFlushed: true, isLookingDown: true } },
  CRISIS: { pushback: { mood: 'angry', isFlushed: true, isStanding: true }, withdraw: { pose: 'cover', mood: 'sad', hasTears: true, isFlushed: true } },
};

export const taskLooks = {
  write: { pose: 'write' }, stand: { pose: '', isStanding: true }, raise: { pose: 'raise', mood: 'happy' }, think: gestureLooks.think, pairs: chatting,
  nod: gestureLooks.nod, shake: gestureLooks.shake_head, clap: { pose: 'clap', mood: 'happy' }, listen: { pose: '', drop: -7, isLookingUp: true },
  board: { pose: '', isStanding: true }, front: { pose: '', isStanding: true }, out: { pose: '' },
};

// Cử chỉ thay cho dáng đang có, nhưng đang làm việc được giao thì tay vẫn làm việc đó.
function withGesture(look, gesture, task) {
  if (!gesture) return look;
  const { mild, ...change } = gestureLooks[gesture];
  const mood = change.mood ?? (mild && !tenseMoods.includes(look.mood) ? mild : look.mood);
  const { side, turn, drop, isTurned, isChatting, isLookingDown, isLookingUp, mark, ...kept } = look;
  return { ...kept, look: 0, ...change, mood, ...(task && 'pose' in task ? { pose: look.pose } : {}) };
}

// Em chính theo việc của riêng em, rồi việc cả lớp đang làm nếu em bình tĩnh.
function mainTaskOf(state, id) {
  const joinsClass = !styleLooks[state.students[id].behaviour] && state.teacher.place !== 'aside' && !state.classTask?.isForSome;
  return state.mainTask ?? (joinsClass ? state.classTask : undefined);
}

// Dáng của em chính lúc này: hành vi, việc đang làm, đồ đang cầm, rồi đến cử chỉ vừa làm.
export function lookOf(state, student, gesture, isClose) {
  const { behaviour } = state.students[student.id];
  const base = styleLooks[behaviour]?.[student.style] ?? behaviourLooks[behaviour];
  const doing = mainTaskOf(state, student.id);
  const task = doing && { mood: 'calm', ...taskLooks[doing.pose] };
  const phone = Object.values(state.objects).find(({ kind, owner }) => kind === 'phone' && owner === student.id);
  const held = phone?.location === 'in_hand' && !['crossed', 'cover'].includes(base.pose) ? { pose: 'phone' } : phone?.location === 'under_desk' && isClose ? { pose: 'low' } : {};
  const look = withGesture({ ...student.doll, ...base, ...task, ...held }, gesture, task);
  const isUneasy = state.students[student.id].S > UNEASY_STRESS && ['happy', 'calm'].includes(look.mood ?? 'calm');
  return isUneasy ? { ...look, mood: 'worried' } : look;
}

const quietLooks = {
  quick: { pose: 'write', look: 4 }, shy: { pose: 'write', isLookingDown: true }, tidy: { pose: 'write' }, dreamer: { pose: 'chin', look: 9 }, thinker: { pose: 'chin', look: -4 },
  quiet: { pose: 'book' }, chatty: { pose: 'write', mood: 'happy' }, joker: { pose: 'chin', look: 5 }, sporty: { pose: 'write', look: -5 },
};
const onlookerLooks = {
  shy: { mood: 'shy', isLookingDown: true }, tidy: { pose: 'crossed', mood: 'worried' }, dreamer: { mood: 'surprised' }, thinker: { pose: 'chin', mood: 'worried' }, quiet: { mood: 'worried' },
};
const talkativeRoles = ['joker', 'chatty', 'sporty', 'quick', 'dreamer'];
const talkerCounts = { restless: 3, noisy: 5 };
const eagerRoles = ['quick', 'sporty', 'chatty', 'tidy', 'joker'];
const VOLUNTEERS = 3;

const volunteersIn = (state, people) => eagerRoles.flatMap((role) => people.slice(1).filter((person) => person.role === role && !state.classmates[person.id].isUpset)).slice(0, VOLUNTEERS);

function taskOf(state, people, seat) {
  const person = people[seat];
  if (seat === 0) return mainTaskOf(state, person.id);
  const { classTask } = state;
  const joinsClass = classTask && (!classTask.isForSome || volunteersIn(state, people).includes(person));
  return state.classmates[person.id].task ?? (joinsClass ? classTask : undefined);
}

function moodLook(state, { role, stirs }, seat, hasStopped) {
  const mood = classMood(state);
  const isPartner = seat === 1;
  if (mood === 'frozen') return { mood: 'worried' };
  if (mood === 'calm' || hasStopped) return quietLooks[role];
  if (disturbanceIn(state)) {
    if (isPartner) return { pose: 'write', mood: 'worried' };
    if (mood === 'laughing') return onlookerLooks[role] ?? { mood: 'laugh' };
    if (stirs) return mood === 'filming' ? { pose: 'film', mood: 'happy' } : { ...turned, side: focusSides[seat], pose: 'point_right', mood: 'surprised' };
    return onlookerLooks[role] ?? { ...turned, side: focusSides[seat], mood: 'happy' };
  }
  return !isPartner && talkativeRoles.slice(0, talkerCounts[mood]).includes(role) ? chatting : quietLooks[role];
}

// Dáng của các bạn khác: việc được giao riêng, việc cả lớp đang làm, không khí lớp, rồi đến cử chỉ vừa làm.
function classmateLook(state, people, seat, gesture) {
  const person = people[seat];
  const { isUpset, hasStopped } = state.classmates[person.id];
  const doing = taskOf(state, people, seat);
  const task = doing && taskLooks[doing.pose];
  const look = task ?? (isUpset ? {} : moodLook(state, person, seat, hasStopped));
  return withGesture({ ...person.doll, ...look, ...(isUpset ? { mood: 'sad', isLookingDown: true } : {}) }, gesture, task);
}

// Học sinh cấp 1 thấp hơn, cấp 3 cao hơn.
const bodySizes = { 1: 0.92, 2: 1, 3: 1.05 };

export const motionNames = {
  isStanding: 'is-standing', isNodding: 'is-nodding', isShaking: 'is-shaking', isLookingDown: 'is-looking-down', isLookingUp: 'is-looking-up', isTurned: 'is-turned', isAverted: 'is-averted', isPeeking: 'is-peeking', isChatting: 'is-chatting',
  isLaughing: 'is-laughing', isHeadDown: 'is-head-down', isAsleep: 'is-asleep', isReaching: 'is-reaching', isScared: 'is-scared', isSteppingBack: 'is-stepping-back', isBowing: 'is-bowing', isLeaning: 'is-leaning', isTilting: 'is-tilting',
  isFidgeting: 'is-fidgeting', isShrugging: 'is-shrugging', isStretching: 'is-stretching', isSighing: 'is-sighing',
};
// Dáng nào cũng có transform đứng yên, để người bật giảm chuyển động vẫn nhận ra.
// Chuyển động lặp không ghi điểm đầu 0%, nếu ghi thì nó đè lên đoạn trượt từ dáng cũ và em bị giật.
export const motionStyle = `<style>
  .person .bob { animation-delay: var(--beat); }
  .person.is-looking-down .head { transform: translateY(12px) rotate(calc(var(--side) * -3deg)); }
  .person.is-looking-up .head { transform: translateY(-5px); }
  .person.is-turned .head { transform: translateX(calc(var(--side) * 6px)) rotate(calc(var(--side) * 5deg)); }
  .person.is-averted .head { transform: translateX(calc(var(--side) * -8px)) rotate(calc(var(--side) * -6deg)); }
  .person.is-peeking { transform: translateX(calc(var(--side) * 8px)) rotate(calc(var(--side) * 3deg)); }
  .person.is-tilting .head { transform: rotate(13deg); }
  .person.is-shrugging .head { transform: translateY(8px) rotate(-6deg); }
  .person.is-sighing .head { transform: translateY(8px) rotate(3deg); }
  .person.is-sighing .bob { animation: sigh 2.4s ease-in-out infinite; }
  @keyframes sigh { 35% { transform: translateY(-7px); } 75% { transform: translateY(4px); } }
  .person.is-nodding .head { transform: translateY(4px); animation: deep-nod .52s ease-in-out 4; }
  .person.is-nodding .face { animation: nod-face .52s ease-in-out 4; }
  @keyframes deep-nod { 50% { transform: translateY(14px); } }
  @keyframes nod-face { 50% { transform: translateY(9px); } }
  .person.is-shaking .head { transform: rotate(-4deg); animation: shake .56s ease-in-out 4; }
  .person.is-shaking .face { animation: shake-face .56s ease-in-out 4; }
  @keyframes shake { 25% { transform: translateX(-7px) rotate(-4deg); } 75% { transform: translateX(7px) rotate(4deg); } }
  @keyframes shake-face { 25% { transform: translateX(-13px); } 75% { transform: translateX(13px); } }
  .person:is(.is-chatting, .is-speaking) .mouth { transform: scale(1.1, 1.8); }
  .person.is-chatting:not(.is-speaking) .mouth { animation: chat 2.8s linear var(--beat) infinite; }
  @keyframes chat { 0%, 16%, 32%, 48%, 100% { transform: none; } 8%, 24%, 40% { transform: scale(1.1, 2.1); } }
  .clap-left, .clap-right { animation: clap calc(.3s - var(--beat, 0s) * .02) ease-in-out infinite alternate; }
  .clap-right { animation-name: clap-back; }
  @keyframes clap { to { transform: translateX(-15.6px) scaleX(.66); } }
  @keyframes clap-back { to { transform: translateX(15.6px) scaleX(.66); } }
  .person.is-laughing { transform: translateY(-6px); }
  .person.is-laughing .head { transform: translateY(2px) rotate(-2deg); animation: laugh .22s ease-in-out infinite alternate; }
  @keyframes laugh { to { transform: translateY(-5px) rotate(2deg); } }
  .person.is-head-down .head { transform: translateY(84px) rotate(5deg); }
  .person.is-asleep .head { transform: translateY(66px) rotate(13deg); }
  .person.is-head-down .hair-back { transform: translateY(84px); }
  .person.is-asleep .hair-back { transform: translateY(66px); }
  .person.is-reaching { transform: translateY(-26px) scale(1.05); }
  .person.is-scared { transform: translateY(6px) scale(.9); }
  .person.is-scared .head { transform: translate(-1.6px, 5px); animation: tremble .12s linear infinite alternate; }
  @keyframes tremble { to { transform: translate(1.6px, 5px); } }
  .person.is-leaning { transform: translateY(12px) scale(1.09); }
  .person.is-stretching { transform: translateY(-12px); }
  .person.is-stepping-back { transform: translateY(-58px) scale(.88); }
  .person.is-bowing :is(.head, .hair-back) { transform: translateY(32px); animation: bow 1.9s ease-in-out; }
  @keyframes bow { 25%, 70% { transform: translateY(50px) scale(1.05); } }
  .person.is-fidgeting { transform: rotate(-2deg); }
  .person.is-fidgeting .bob { animation: sway 1.5s ease-in-out infinite; }
  @keyframes sway { 25% { transform: rotate(-1.4deg); } 75% { transform: rotate(3.6deg); } }
  .is-fidgeting .eye { animation: dart 1.7s steps(1) infinite; }
  @keyframes dart { from { transform: translateX(-4px); } 50% { transform: translateX(5px); } }
  .fidget-left, .fidget-right { animation: twiddle .3s ease-in-out infinite alternate; }
  .fidget-right { animation-name: twiddle-back; }
  @keyframes twiddle { to { transform: translateY(-9px); } }
  @keyframes twiddle-back { to { transform: translateY(7px); } }
  .write-hand { animation: scribble calc(1.3s - var(--beat, 0s) * .1) linear infinite; }
  @keyframes scribble { 15% { transform: translate(-9px, -3px); } 30% { transform: translate(-6px, 2px); } 50% { transform: translate(1px, -3px); } 65% { transform: translate(4px, 2px); } 80% { transform: translate(9px, -2px); } }
  .person .wavehand { transform-box: view-box; transform-origin: 0 0; animation-name: hand-wave; }
  @keyframes hand-wave { 50% { transform: translate(46px, -142px) rotate(-7deg) translate(-46px, 142px); } }
  .scratch-hand { animation: scratch .5s ease-in-out infinite; }
  @keyframes scratch { 25% { transform: translate(-7px, 4px); } 75% { transform: translate(7px, -4px); } }
  .wipe-hand { animation: wipe 1s ease-in-out infinite; }
  @keyframes wipe { 25% { transform: translate(-8px, 0); } 75% { transform: translate(5px, 10px); } }
  .person .tears { animation: drip 1.5s ease-in infinite; }
  @keyframes drip { from { transform: translateY(-3px); } 70% { opacity: 1; } to { transform: translateY(15px); opacity: .3; } }
  .tap-hand { animation: tap .24s ease-in infinite alternate; }
  @keyframes tap { to { transform: translate(46px, -140px) rotate(-13deg) translate(-46px, 140px); } }
  .falling-pen { transform-box: fill-box; transform-origin: 50% 50%; animation: fall .7s ease-in; }
  @keyframes fall { from { transform: translate(-12px, -46px) rotate(-70deg); } }
  .marks { pointer-events: none; }
  .mark-sleep { animation: snore 2.6s ease-out infinite backwards; }
  .mark-sleep + .mark-sleep { animation-delay: 1.3s; }
  @keyframes snore { from { transform: translate(-8px, 26px); opacity: 0; } 40% { opacity: 1; } to { transform: translate(10px, -18px); opacity: 0; } }
  .mark-puff { animation: puff 2.4s ease-out infinite; }
  @keyframes puff { from { transform: translate(-22px, -4px); opacity: 0; } 50% { opacity: 1; } to { transform: translate(14px, 6px); opacity: 0; } }
  .person.is-walking .bob { animation: step .46s ease-in-out infinite; }
  @keyframes step { 50% { transform: none; } 25% { transform: translateY(-9px) rotate(-3deg); } 75% { transform: translateY(-9px) rotate(3deg); } }
  .person, [data-seat] { cursor: pointer; }
  .is-tall .person.is-standing { transform: translateY(-22px); }
  .is-desk .far { filter: blur(1.4px); opacity: 1; }
</style>`;

const letter = (sign, x, y, size) => `<text class="mark-${sign === 'z' ? 'sleep' : 'ask'}" x="${x}" y="${y}" font-size="${size}" fill="#2F6FE0" font-family="Baloo 2" font-weight="800">${sign}</text>`;
const arcs = (d) => `<path d="${d}" stroke="#2F6FE0" stroke-width="4.5" stroke-linecap="round" fill="none"/>`;
// Các dấu nằm ngang má, không cao hơn đỉnh đầu, để không đè lên bảng tên của hàng sau.
export const marks = {
  sleep: letter('z', 62, -166, 28) + letter('z', 80, -188, 34), ask: letter('?', 66, -194, 46),
  shake: arcs('M-79 -232 q-10 18 0 36 M-91 -224 q-6 10 0 20 M79 -232 q10 18 0 36 M91 -224 q6 10 0 20'), nod: arcs('M71 -226 q12 -10 24 0 M71 -188 q12 10 24 0'),
  dots: '<ellipse cx="91" cy="-222" rx="22" ry="14" fill="#fff"/><circle cx="72" cy="-203" r="4.5" fill="#fff"/><g fill="#2F6FE0"><circle cx="82" cy="-222" r="3.4"/><circle cx="91" cy="-222" r="3.4"/><circle cx="100" cy="-222" r="3.4"/></g>',
  puff: '<g class="mark-puff" fill="#fff" stroke="#9fb9ea" stroke-width="2.5"><circle cx="46" cy="-170" r="7"/><circle cx="72" cy="-166" r="7"/><circle cx="59" cy="-171" r="11"/></g>',
};
const drawPerson = (look) => doll(look) + (look.mark ? `<g class="marks">${marks[look.mark]}</g>` : '');

// Tay, chân mày, đầu và hướng mặt trượt từ dáng đang có sang dáng mới, kể cả khi đổi giữa chừng.
const GLIDE_MS = 380;
const glidingStyles = ['d', 'cx', 'cy', 'transform'];
const partsOf = (person) => [...person.querySelectorAll('[data-part]')];
function shapesOf(person) {
  return new Map(partsOf(person).map((part) => {
    const style = getComputedStyle(part);
    return [part.dataset.part, Object.fromEntries(glidingStyles.map((name) => [name, style[name]]))];
  }));
}
function glideFrom(shapes, person) {
  for (const part of partsOf(person)) if (shapes.has(part.dataset.part)) part.animate([shapes.get(part.dataset.part), {}], { duration: GLIDE_MS, easing: 'ease-in-out' });
}

const standAt = ({ x, y, scale }) => `translate(${x}px, ${y}px) scale(${scale})`;
// Cảnh chỉ vẽ một lần, mỗi giây chỉ thay phần thân của ai vừa đổi dáng.
const personAt = ({ id }, spot, beat) =>
  `<g data-home="${id}"><g style="transform:${standAt(spot)}"><g class="person" data-person="${id}" style="--beat:-${beat}s"><g class="bob" data-part="body"></g></g></g></g>`;
const layer = (name) => `<g data-layer="${name}"></g>`;

const part = (left, top, w, h, r, fill) => `<rect x="${left}" y="${top}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`;

const plateWidth = (name) => Math.max(96, name.length * 12 + 20);

function nameplates({ x, y, scale, seats, isFocus, plate = seats.length === 1 ? 1 : 0.82, plateY = 40 }, sitting) {
  const plates = sitting.map(({ id, name }, i) => `<g data-seat="${id}" transform="translate(${seatOffsets({ seats })[i]} ${plateY}) scale(${plate})">${part(-plateWidth(name) / 2, -19, plateWidth(name), 36, 13, isFocus && i === 0 ? '#fff' : '#fbe7c2')}<text y="7" text-anchor="middle" font-family="Baloo 2" font-weight="700" font-size="23" fill="#14315E">${name}</text></g>`);
  return `<g transform="translate(${x} ${y}) scale(${scale})">${plates.join('')}</g>`;
}

function desk({ x, y, scale, seats, isFocus }, sitting) {
  const half = deskHalf(seats);
  const [book, cover] = isFocus ? ['#2F6FE0', '#F2A623'] : ['#9db7e8', '#f3cf8d'];
  return `<g transform="translate(${x} ${y}) scale(${scale})" ${isFocus || seats.length === 1 ? `data-seat="${sitting[0].id}"` : ''}><ellipse cy="120" rx="${half * 1.08}" ry="16" fill="#6b4517" opacity=".22"/>
    ${part(14 - half, 18, 2 * half - 28, 100, 10, 'url(#deskfront)')}${part(14 - half, 18, 2 * half - 28, 16, 0, 'rgb(90 55 15 / .22)')}${part(-half, 0, 2 * half, 27, 11, 'url(#desk)')}${part(8 - half, 3, 2 * half - 16, 5, 3, 'rgb(255 255 255 / .5)')}
    ${seats.length === 1 ? '' : part(-128, -7, 76, 10, 3, '#fff')}${part(half - 138, -8, 80, 11, 3, book)}${part(half - 130, -16, 64, 9, 3, cover)}</g>`;
}

const windowAt = (x, y, scale) => `<g transform="translate(${x} ${y}) scale(${scale})"><rect width="210" height="226" rx="18" fill="url(#frame)"/><svg x="12" y="12" width="186" height="202" viewBox="0 0 186 202"><rect width="186" height="202" rx="10" fill="url(#bgsky)"/><circle cx="138" cy="52" r="21" fill="#ffe08a"/><g class="drift" fill="#fff"><ellipse cx="40" cy="62" rx="26" ry="11"/><ellipse cx="58" cy="54" rx="19" ry="12"/></g><path d="M0 176 q44 -52 88 -20 t98 -14 V202 H0Z" fill="#a9d8a2"/><path d="M0 190 q60 -30 186 -8 V202 H0Z" fill="#8cc78a"/></svg>
    <path d="M105 12 V214 M12 116 H198" stroke="#e6c48f" stroke-width="8"/><path d="M-14 -6 H224" stroke="#b98343" stroke-width="9" stroke-linecap="round"/><path d="M-10 -4 q48 96 2 222 h34 q30 -124 -2 -222Z M220 -4 q-48 96 -2 222 h-34 q-30 -124 2 -222Z" fill="#fff" opacity=".82"/></g>`;

const lampAt = (x) => `<g transform="translate(${x} 0)"><ellipse cy="60" rx="190" ry="110" fill="url(#lamplight)"/><path d="M0 -900 V34" stroke="#8a6a3c" stroke-width="5"/><path d="M-44 58 Q-38 32 0 32 Q38 32 44 58Z" fill="#2F6FE0"/><ellipse cy="58" rx="44" ry="8" fill="#fff6d8"/></g>`;

const books = ['#E0473C', '#F2A623', '#2F6FE0', '#22a06b', '#14315E', '#f6d79c'];
const globe = `<g transform="translate(46 0)"><path d="M-22 0 H22 L14 -9 H-14Z" fill="#8a5a24"/><path d="M0 -8 V-16" stroke="#8a5a24" stroke-width="6"/><path d="M-24 -66 A34 34 0 1 0 28 -26" fill="none" stroke="#F2A623" stroke-width="5" stroke-linecap="round"/><circle cy="-44" r="27" fill="#5b9bf3"/><path d="M-20 -58 q14 -12 22 -2 q2 10 -8 14 q0 12 -10 10 q-10 -8 -4 -22Z M8 -42 q12 -6 17 2 q-2 14 -12 16 q-10 -6 -5 -18Z" fill="#6cc28f"/><path d="M-16 -62 q8 -8 18 -7" stroke="#fff" stroke-opacity=".6" stroke-width="5" fill="none" stroke-linecap="round"/></g>`;
const bookcase = `<g transform="translate(1136 304)">${globe}<rect width="156" height="128" rx="10" fill="url(#desk)"/>${[8, 68].map((y, row) => `<rect x="8" y="${y}" width="140" height="52" rx="5" fill="#a87436"/>${Array.from({ length: 10 - row * 3 }, (_, i) => `<rect x="${13 + i * 13}" y="${y + 8 + (i * 7 + row * 4) % 13}" width="11" height="${44 - (i * 7 + row * 4) % 13}" rx="2.5" fill="${books[(i + row * 2) % 6]}"/>`).join('')}`).join('')}
    <rect x="108" y="96" width="34" height="24" rx="4" fill="#E0473C"/><g fill="#fff"><circle cx="118" cy="105" r="2.5"/><circle cx="132" cy="110" r="2.5"/></g><rect x="102" y="-20" width="40" height="20" rx="4" fill="#2F6FE0"/><rect x="106" y="-31" width="32" height="12" rx="4" fill="#F2A623"/></g>`;
const plant = '<g transform="translate(372 432)"><path d="M0 -36 q-46 -30 -40 -74 q36 18 40 74 q-14 -66 8 -98 q26 40 -8 98 q8 -56 48 -66 q4 48 -48 66" fill="#3f9d6b"/><path d="M0 -40 q-28 -26 -30 -52 M2 -42 q-4 -44 6 -76 M4 -42 q14 -34 34 -46" stroke="#2f7f55" stroke-width="3" fill="none"/><path d="M-28 -40 H28 L20 4 H-20Z" fill="#E0473C"/><rect x="-32" y="-46" width="64" height="14" rx="6" fill="#ee6a5f"/></g>';

const trims = { 1: ['#ffd98a', '#f4c25c'], 2: ['#c3d9ff', '#a4c4fb'], 3: ['#a9bbdc', '#8ea5cf'] };

// Chữ Baloo 2 đậm rộng khoảng nửa cỡ chữ, tên môn dài thì chữ nhỏ lại cho vừa bảng.
const BOARD_TEXT_WIDTH = 345;
export const boardFontSize = (title) => Math.min(31, BOARD_TEXT_WIDTH / (title.length * 0.5));
const boardPanel = (left, top, width, height, writing) => `<g transform="translate(${left} ${top})"><rect x="4" y="7" width="${width}" height="${height}" rx="18" fill="#14315E" opacity=".1"/><rect width="${width}" height="${height}" rx="18" fill="url(#frame)"/><rect x="10" y="10" width="${width - 20}" height="${height - 20}" rx="11" fill="url(#board)"/>
    ${writing}</g>`;
const classBoard = ({ grade, subject, boardLines: [topic, , ...samples] }) => {
  const title = `Lớp ${grade}, ${subject.split(',')[0]}`;
  if (samples.length === 0) {
    return boardPanel(590, 200, 420, 138, `<text x="210" y="62" text-anchor="middle" font-family="Baloo 2" font-size="${boardFontSize(title)}" font-weight="700" fill="#fff">${title}</text><text x="210" y="99" text-anchor="middle" font-family="Playwrite VN" font-size="15" fill="#eafaf2" opacity=".85">${topic}</text>`);
  }
  // Có mẫu câu thì bảng rộng ra chứ không cao lên: phía trên là đồng hồ, phía dưới là tóc các bạn hàng sau.
  return boardPanel(520, 180, 560, 158, `<text x="28" y="38" font-size="23" font-weight="700" fill="#fff">${title}</text><text x="532" y="37" text-anchor="end" font-family="Playwrite VN" font-size="15" fill="#eafaf2" opacity=".85">${topic}</text><path d="M28 50 H532" stroke="#fff" stroke-opacity=".3" stroke-width="2"/>
    ${samples.map((sample, i) => `<text x="28" y="${74 + i * 27}" font-size="23" font-weight="500" fill="#fff">${sample}</text>`).join('')}`);
};

// Màn dọc có ô mục tiêu ở góc trái, nên bảng có mẫu câu dồn sang phải và phóng to cho dễ đọc.
function tallBoard(situation, { width, left, top }) {
  const hasSamples = situation.boardLines.length > 2;
  const scale = hasSamples ? Math.min(1.45, width * 0.63 / 560) : 0.86;
  const [x, y] = hasSamples ? [width * 0.355 - 520 * scale, top - 30 - 338 * scale] : [left + TALL.width / 2 - 800 * scale, top - 470];
  return `<g transform="translate(${x} ${y}) scale(${scale})">${classBoard(situation)}</g>`;
}

// Hai bức tường bên chụm vào để căn phòng trông nhỏ và ấm.
function wall(situation) {
  const level = levelOf(situation);
  const [trim, groove] = trims[level];
  const sideWall = '<path d="M0 0 H150 V432 L0 540Z" fill="#fbdfa3"/><path d="M0 356 L150 300 V432 L0 540Z" fill="' + groove + '"/><path d="M0 350 L150 294 V304 L0 362Z" fill="#fff"/><path d="M0 532 L150 426 V434 L0 544Z" fill="#fff" opacity=".8"/>';
  return `<rect y="-900" width="1600" height="902" fill="#fff8e4"/><rect width="1600" height="430" fill="url(#wallwarm)"/>${[400, 800, 1200].map(lampAt).join('')}
    <rect y="302" width="1600" height="128" fill="${trim}"/><rect y="294" width="1600" height="12" rx="4" fill="#fff"/><rect y="306" width="1600" height="6" fill="#14315E" opacity=".07"/>
    <rect y="430" width="1600" height="470" fill="url(#floor)"/>${Array.from({ length: 21 }, (_, i) => `<path d="M${800 + (i - 10) * 66} 430 L${800 + (i - 10) * 230} 900" stroke="#a87436" stroke-opacity=".09" stroke-width="3"/>`).join('')}<rect y="426" width="1600" height="8" fill="#fff" opacity=".8"/>
    <ellipse cx="800" cy="676" rx="620" ry="150" fill="${trim}" opacity=".55"/>${sideWall}<g transform="translate(1600 0) scale(-1 1)">${sideWall}</g>
    ${windowAt(326, 176, 0.68)}${classBoard(situation)}${plant}${bookcase}`;
}

// Màn dọc: tường kéo lên hết phía trên, sàn kéo xuống hết phía dưới, khối chỗ ngồi đặt vào giữa.
function tallRoom(situation, { width, height, left, top }) {
  const [trim] = trims[levelOf(situation)];
  const horizon = top + 128;
  const middle = left + TALL.width / 2;
  return `<rect width="${width}" height="${horizon}" fill="url(#wallwarm)"/><rect y="${horizon - 128}" width="${width}" height="128" fill="${trim}"/><rect y="${horizon - 136}" width="${width}" height="12" fill="#fff"/>
    <rect y="${horizon}" width="${width}" height="${height}" fill="#dfbd8b"/><rect y="${horizon - 4}" width="${width}" height="8" fill="#fff" opacity=".8"/><ellipse cx="${middle}" cy="${top + 520}" rx="430" ry="210" fill="${trim}" opacity=".5"/>
    ${width > 900 ? tallBoard(situation, { width, left, top }) : ''}<g transform="translate(${left - 330} ${horizon - 430})">${plant}</g><g transform="translate(${width - 120 - 1136 * 0.75} ${horizon - 432 * 0.75}) scale(.75)">${bookcase}</g>`;
}

const sunlight = '<path d="M326 200 H466 L980 900 H420Z" fill="url(#sunray)" style="pointer-events:none;filter:blur(22px)"/>';

const disturbanceIn = ({ objects }) => Object.values(objects).find(({ kind, location }) => kind === 'class' && location === 'on');

export function classMood(state) {
  if (state.T > 60) return 'frozen';
  const disturbance = disturbanceIn(state);
  if (disturbance) return disturbance.mood;
  return state.C >= 2 ? 'noisy' : state.C === 1 ? 'restless' : 'calm';
}

const phrases = {
  CRISIS: { pushback: 'Mất bình tĩnh', withdraw: 'Co lại hẳn' }, DEFENSIVE: { pushback: 'Đang chống đối', withdraw: 'Đang thu mình' },
  OFF_TASK: 'Không để ý bài', CONCEALING: 'Có vẻ đang làm bài', PARTIAL: 'Làm bài cầm chừng', ON_TASK: 'Đang làm bài', CONTRIBUTING: 'Đang hăng hái',
};
export function describeStudent(state, { id, style }) {
  const { behaviour } = state.students[id];
  const phrase = phrases[behaviour];
  if (state.teacher.place === 'aside' && typeof phrase === 'string') return 'Đang nghe bạn nói';
  return phrase[style] ?? phrase;
}

export function createScene(container, { onPersonChosen }) {
  let situation;
  let people;
  let place;
  // Các bạn ở bàn giáo viên đang đứng cạnh, trống khi ở bục giảng.
  let near = [];
  let drawn = {};
  const gestures = {};
  // Ai đang rời chỗ, và chỗ ngồi của từng người trong góc nhìn này.
  const away = new Map();
  const homes = {};
  // Khung vẽ theo cỡ màn hình lúc này, và trạng thái vừa vẽ để vẽ lại khi khung đổi.
  let frame;
  let shown;
  const stillness = matchMedia('(prefers-reduced-motion: reduce)');
  container.addEventListener('click', ({ target }) => {
    const chosen = target.closest('[data-person], [data-seat]');
    if (chosen) onPersonChosen(chosen.dataset.person ?? chosen.dataset.seat);
  });

  const resized = (spot) => ({ ...spot, scale: spot.scale * bodySizes[levelOf(situation)] });

  function personIn(seat, x, y, scale) {
    homes[people[seat].id] = resized({ x, y, scale });
    return personAt(people[seat], homes[people[seat].id], (seat * 0.7) % 3);
  }

  const peopleAt = ({ seats }) => seats.map((seat) => people[seat]);
  const named = (spots) => spots.map((spot) => nameplates(spot, peopleAt(spot))).join('');

  function table(spot) {
    const { x, y, scale, seats } = spot;
    const offsets = seatOffsets(spot);
    const sitting = seats.map((seat, i) => personIn(seat, x + offsets[i] * scale, y + DESK_COVERS * scale, scale)).join('');
    return sitting + desk(spot, peopleAt(spot));
  }
  const seated = (spots) => spots.map(table).join('');

  // Bảng tên nằm trên tất cả, để bạn nào giơ tay hay vươn vai cũng không che mất tên của bạn khác.
  function frontView() {
    const { back, middle, front } = tablesFor(frame.isTall);
    const [{ x, y }] = front;
    return `${frame.isTall ? '' : wall(situation) + sunlight}${seated(back)}${layer('behind')}<ellipse cx="${x}" cy="${y - 20}" rx="${frame.isTall ? 300 : 420}" ry="230" fill="url(#spot)" style="pointer-events:none"/>${seated(middle)}${layer('near')}${seated(front)}${named([...back, ...middle, ...front])}${layer('ahead')}`;
  }

  function deskView() {
    const { middle, back } = deskLayoutOf(near[0].seat, frame.isTall);
    // Em đang được đến vẽ sau cùng để không bị bạn cùng bàn che.
    const sitting = [...near].sort((a, b) => a.scale - b.scale).map(({ seat, x, y, scale }) => personIn(seat, x, y + DESK_COVERS * scale, scale)).join('');
    return `${frame.isTall ? '' : `<g style="filter:blur(2.5px)">${wall(situation)}${sunlight}</g>`}<g class="far">${seated(back)}${seated(middle)}${named([...back, ...middle])}${layer('behind')}</g>${sitting}${layer('near')}<g data-slot="desk"></g>${layer('ahead')}`;
  }

  function asideView() {
    return `<path d="M0 520 q200 -90 420 -40 t480 -20 t700 30 V900 H0Z" fill="#a9d8a2"/>
      <rect y="640" width="1600" height="900" fill="#e8d3b4"/><g fill="#fff"><rect y="560" width="1050" height="22" rx="8"/>${Array.from({ length: 9 }, (_, i) => `<rect x="${40 + i * 118}" y="575" width="18" height="90" rx="6"/>`).join('')}</g>
      <g transform="translate(1080 90)"><rect width="420" height="640" rx="20" fill="url(#frame)"/><rect x="24" y="24" width="372" height="616" rx="10" fill="#ffefc2"/><g class="far" transform="translate(210 610)">${table(doorTable)}${named([doorTable])}</g></g>
      ${personAt(people[0], { x: 700, y: 868, scale: 2.05 }, 0)}`;
  }

  const views = { front: frontView, desk: deskView, aside: asideView };

  // Màn dọc thì hai ô phía trên và thanh nói chiếm chừng này điểm ảnh, theo phong.css, đã tính cả một dòng lời giáo viên.
  const SHORTEST_CLASS = 230;
  const tallMargins = (width) => (width <= 620 ? { above: 310, below: 112 } : { above: 404, below: 88 });

  function measureFrame() {
    const { clientWidth, clientHeight } = container;
    if (clientWidth >= clientHeight) {
      // Màn ngang không đủ rộng thì thu cho vừa bề ngang, tường kéo lên lấp phần trên.
      const seen = place === 'front' ? 1290 : WIDE_WIDTH;
      const isNarrow = clientWidth / clientHeight < seen / 900;
      return { isTall: false, viewBox: isNarrow ? `${(WIDE_WIDTH - seen) / 2} 0 ${seen} 900` : '0 0 1600 900', fit: isNarrow ? 'xMidYMax meet' : 'xMidYMid slice' };
    }
    const { above, below } = tallMargins(clientWidth);
    const scale = Math.min(clientWidth / TALL.width, Math.max(clientHeight - above - below, SHORTEST_CLASS) / TALL.height);
    const [width, height] = [clientWidth / scale, clientHeight / scale];
    return { isTall: true, viewBox: `0 0 ${width} ${height}`, fit: 'xMidYMid slice', width, height, left: (width - TALL.width) / 2, top: height - below / scale - TALL.height };
  }

  const DOOR_SCALE = 0.86;
  function drawView() {
    const view = views[place]();
    const { isTall, width, height, left, top } = frame;
    if (place === 'aside') {
      const sky = `<rect y="-900" width="${isTall ? width : WIDE_WIDTH}" height="${isTall ? height + 900 : 1800}" fill="url(#bgsky)"/>`;
      return sky + (isTall ? `<g transform="translate(${left - 471} ${top - 56}) scale(${DOOR_SCALE})">${view}</g>` : view);
    }
    if (!isTall) return view;
    const room = tallRoom(situation, frame);
    return `${place === 'desk' ? `<g style="filter:blur(2.5px)">${room}</g>` : room}<g transform="translate(${left} ${top})">${view}</g>`;
  }

  const isNear = (seat) => near.some((spot) => spot.seat === seat);
  const sceneWidth = () => (frame.isTall ? TALL.width : WIDE_WIDTH);
  const isLeft = (seat) => homes[people[seat].id].x < sceneWidth() / 2;
  const waysHere = () => (frame.isTall ? tallWalkways : walkways)[place];

  // Đang đứng ngoài bàn thì không có gì để viết, chống tay hay gục xuống.
  const onFeet = (look) => ({ ...look, pose: deskPoses.includes(look.pose) ? '' : look.pose, isStanding: false, isHeadDown: false, isAsleep: false, isLookingDown: look.isLookingDown || look.isHeadDown });

  function lookIn(state, seat) {
    const gesture = gestures[people[seat].id];
    const look = seat === 0 ? lookOf(state, people[0], gesture, place === 'aside' || isNear(0)) : { ...(seat > 1 ? uniformOf(situation.grade) : {}), ...classmateLook(state, people, seat, gesture) };
    const sided = { ...look, side: look.side ?? partnerSides[seat], drop: look.drop ?? (look.isLookingDown ? 13 : undefined) };
    return away.has(people[seat].id) || (place === 'aside' && seat === 0) ? onFeet(sided) : sided;
  }

  // Mỗi bên lớp có góc phía trước rồi đến lối đi giữa hai bàn. Hết chỗ, hoặc giáo viên đang đứng ngay bàn mình, thì đứng dậy tại chỗ.
  function spotFor(state, seat) {
    const pose = taskOf(state, people, seat)?.pose;
    if (!['board', 'front', 'out'].includes(pose) || (pose === 'front' && isNear(seat))) return undefined;
    if (pose === 'out') return waysHere().out && 'out';
    const held = away.get(people[seat].id)?.spot;
    if (frontSpots.includes(held)) return held;
    const taken = people.filter((person, other) => other !== seat && isLeft(other) === isLeft(seat)).map(({ id }) => away.get(id)?.spot);
    return frontSpots.find((spot) => waysHere()[spot] && !taken.includes(spot));
  }

  const pathTo = (seat, spot) => waysHere()[spot](seat, isNear(seat)).map((point) => resized(isLeft(seat) ? point : { ...point, x: sceneWidth() - point.x }));

  // Đi từng đoạn, mỗi đoạn nằm ở một tầng để không giẫm lên mặt bạn khác.
  async function walk(walker, points, isReturning) {
    const lengths = points.slice(1).map(({ x, y }, i) => Math.hypot(x - points[i].x, y - points[i].y));
    const total = lengths.reduce((sum, length) => sum + length, 0);
    const milliseconds = stillness.matches ? 0 : Math.min(walkMs.max, Math.max(walkMs.min, total * walkMs.perUnit));
    for (const [i, length] of lengths.entries()) {
      const [from, to] = [points[i], points[i + 1]];
      const { layer: level } = isReturning ? from : to;
      container.querySelector(`[data-layer="${level}"]`).append(walker);
      walker.style.transform = standAt(to);
      await walker.animate([{ transform: standAt(from) }, { transform: standAt(to) }], (milliseconds * length) / total).finished;
      if (!walker.isConnected) return;
    }
  }

  async function sendTo(seat, spot, isInstant) {
    const { id } = people[seat];
    const now = away.get(id);
    if (now?.isWalking || now?.spot === spot) return;
    const person = container.querySelector(`[data-person="${id}"]`);
    const walker = person.parentElement;
    // Đang ở góc này mà có việc ở chỗ khác thì về bàn trước rồi mới đi tiếp.
    const isReturning = Boolean(now);
    const path = [homes[id], ...pathTo(seat, now?.spot ?? spot)];
    const trip = { spot: now?.spot ?? spot, isWalking: true };
    away.set(id, trip);
    if (isInstant) {
      container.querySelector(`[data-layer="${path.at(-1).layer}"]`).append(walker);
      walker.style.transform = standAt(path.at(-1));
    } else {
      person.classList.add('is-walking');
      await walk(walker, isReturning ? path.reverse() : path, isReturning);
      if (!walker.isConnected) return;
      person.classList.remove('is-walking');
    }
    trip.isWalking = false;
    if (!isReturning) return;
    away.delete(id);
    container.querySelector(`[data-home="${id}"]`).append(walker);
  }

  // Điện thoại và vở chỉ của em chính, nên chỉ hiện khi đang ở bàn em chính.
  function bigDesk(state) {
    const [first, last] = [near[0].x, near.at(-1).x];
    const isMainDesk = isNear(0);
    const phone = isMainDesk && Object.values(state.objects).find(({ kind, owner }) => kind === 'phone' && owner === people[0].id);
    const lines = isMainDesk && container.dataset.notebook ? JSON.parse(container.dataset.notebook) : [];
    const written = lines.slice(0, 4).map((line, i) => `<text x="24" y="${27 + i * 23}" font-size="16" fill="#213C77">${line}</text>`).join('');
    const reach = frame.isTall ? 200 : 380;
    const [left, right] = near.length === 1 ? [first - 350, first + 350] : [first - reach, last + reach];
    const plates = near.map(({ seat, x }) => `<g data-seat="${people[seat].id}" transform="translate(${x} 688) scale(1.2)">${part(-plateWidth(people[seat].name) / 2 - 4, -19, plateWidth(people[seat].name) + 8, 37, 13, seat === 0 ? '#fff' : '#fbe7c2')}<text y="8" text-anchor="middle" font-family="Baloo 2" font-weight="700" font-size="25" fill="#14315E">${people[seat].name}</text></g>`).join('');
    return `<g transform="translate(0 ${near[0].y - nearDesk.y})">${part(left + 40, 690, right - left - 80, 230, 0, 'url(#deskfront)')}${part(left + 40, 696, right - left - 80, 22, 0, 'rgb(90 55 15 / .2)')}${part(left, 640, right - left, 62, 22, 'url(#desk)')}${part(left + 20, 645, right - left - 40, 9, 5, 'rgb(255 255 255 / .45)')}
      <g transform="translate(${lines.length ? Math.max(left + 10, first - 315) : first - 200} ${lines.length ? 712 : 640})">${lines.length ? `<rect width="425" height="${18 + lines.length * 23}" rx="10" fill="#fff" stroke="#c9d6ef" stroke-width="3"/><path d="M14 0 V${18 + lines.length * 23}" stroke="#E0473C" stroke-opacity=".4" stroke-width="2"/>${written}` : '<rect width="230" height="22" rx="6" fill="#fff"/><path d="M20 11 H210" stroke="#c9d6ef" stroke-width="3"/>'}</g>
      ${phone?.location === 'on_desk_face_down' ? part(first + 90, 640, 92, 20, 8, '#14315E') : ''}
      ${part(last + (near.length === 1 ? 130 : 30), 636, 180, 20, 6, '#2F6FE0')}${part(last + (near.length === 1 ? 140 : 40), 622, 160, 16, 5, '#F2A623')}${plates}</g>`;
  }

  // Tới nơi mới đổi góc nhìn. Đi từ bàn này sang bàn khác thì place vẫn là desk, chỉ em được đến là khác.
  function standBeside({ teacher }) {
    place = teacher.place;
    frame = measureFrame();
    near = place === 'desk' ? deskLayoutOf(people.findIndex(({ id }) => id === teacher.studentId), frame.isTall).near : [];
    drawn = {};
  }

  // Xoay điện thoại hay kéo cửa sổ thì vẽ lại, còn màn ngang bình thường thì khung không đổi.
  new ResizeObserver(() => {
    if (!shown || container.clientWidth === 0 || measureFrame().viewBox === frame.viewBox) return;
    standBeside(shown);
    render(shown);
  }).observe(container);

  function render(state) {
    shown = state;
    const isNewView = !drawn.people;
    if (isNewView) {
      away.clear();
      container.innerHTML = `<svg class="view is-${place}${frame.isTall ? ' is-tall' : ''}" viewBox="${frame.viewBox}" preserveAspectRatio="${frame.fit}" overflow="visible" aria-hidden="true">${motionStyle}${drawView()}</svg>`;
      drawn = { people: {} };
    }
    people.forEach(({ id }, seat) => {
      const person = container.querySelector(`[data-person="${id}"]`);
      if (!person) return;
      sendTo(seat, spotFor(state, seat), isNewView);
      const look = lookIn(state, seat);
      const body = drawPerson(look);
      const motions = Object.keys(motionNames).filter((motion) => look[motion]);
      const drawing = `${motions} ${look.side} ${body}`;
      if (drawn.people[id] === drawing) return;
      drawn.people[id] = drawing;
      const shapes = shapesOf(person);
      person.firstElementChild.innerHTML = body;
      person.style.setProperty('--side', look.side);
      for (const [motion, name] of Object.entries(motionNames)) person.classList.toggle(name, motions.includes(motion));
      if (!stillness.matches) glideFrom(shapes, person);
    });
    if (place !== 'desk') return;
    const top = bigDesk(state);
    if (drawn.top !== top) container.querySelector('[data-slot="desk"]').innerHTML = drawn.top = top;
  }

  // Bạn không có mặt trong góc nhìn này thì lời hiện phía các bạn ở xa.
  function headPosition(id) {
    const head = (container.querySelector(`[data-person="${id}"] .head`) ?? container.querySelector('.far'))?.getBoundingClientRect();
    const box = container.parentElement.getBoundingClientRect();
    return head && { x: head.left + head.width / 2 - box.left, top: head.top - box.top, bottom: head.bottom - box.top };
  }

  return {
    render,
    open(nextSituation, state) {
      situation = nextSituation;
      people = peopleOf(situation);
      for (const id of Object.keys(gestures)) delete gestures[id];
      delete container.dataset.notebook;
      standBeside(state);
      render(state);
    },
    // Bước tới bàn: phóng về phía em được chọn rồi mới đổi góc nhìn.
    startWalking(to, studentId) {
      const head = studentId && headPosition(studentId);
      const { width, height } = container.getBoundingClientRect();
      container.style.transformOrigin = head ? `${(100 * head.x) / width}% ${(100 * head.bottom) / height}%` : '';
      container.dataset.walking = to;
    },
    arrive(state) {
      standBeside(state);
      delete container.dataset.walking;
      render(state);
    },
    setGesture(id, gesture, state) {
      if (gesture) gestures[id] = gesture;
      else delete gestures[id];
      render(state);
    },
    writeOnNotebook(lines, state) { container.dataset.notebook = JSON.stringify(lines); render(state); },
    setSpeaking(id, isSpeaking) { container.querySelector(`[data-person="${id}"]`)?.classList.toggle('is-speaking', isSpeaking); },
    headPosition,
  };
}
