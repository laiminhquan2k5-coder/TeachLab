import { deskmateOf, peopleOf, personOf } from './classroom.js';
import { CONFIG } from './config.js';
import { situations } from './situations.js';

export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
export const towards = (value, goal, amount) => (value < goal ? Math.min(goal, value + amount) : Math.max(goal, value - amount));

export const isOnTask = ({ behaviour }) => ['ON_TASK', 'CONTRIBUTING'].includes(behaviour);

export function createState(situationId, { seed = 1, mode = 'practice', language = 'vi', address = 'cô' } = {}) {
  const situation = situations[situationId];
  const state = {
    situationId, seed, mode, language, address,
    t: 0, turns: 0, T: situation.T, C: situation.C,
    // Buổi nào cũng bắt đầu ở bục giảng, nhìn thấy cả lớp.
    teacher: { place: 'front', studentId: undefined },
    walk: undefined,
    lastInputAt: 0, lastNudgeAt: 0, lastSpokeId: undefined,
    contagionAt: 0, awayAt: 0,
    objects: structuredClone(situation.objects), actionTimes: {},
    intent: situation.intent?.start, intentOkSince: undefined,
    classHasTask: situation.classHasTask, classOnTaskSince: undefined, isClassQuietProven: false,
    utterances: [], events: {}, steps: {}, hintsGiven: {}, noProgressTurns: 0, lastHintAt: -Infinity,
    ended: undefined,
    classTask: undefined, mainTask: undefined,
    // Hạt giống riêng cho cử chỉ của các bạn, để không làm lệch chuỗi ngẫu nhiên của em chính.
    idle: { seed: seed + 1, nextAt: CONFIG.idle.min },
    students: {}, classmates: {},
  };
  for (const { id, start, S0, E0, R0 } of situation.students) {
    state.students[id] = {
      ...start, S0, E0, R0, U: situation.learning?.owner === id ? situation.learning.start : undefined,
      behaviour: undefined, onTaskSince: undefined, isQuietProven: false, returnedAt: undefined, crisisSeconds: 0,
      softness: 0, shown: [], lastTried: undefined, signalCounts: {},
      lastStressAt: 0, engageHold: CONFIG.drift.engageDelay, wasEngaged: false,
      gateClosedUntil: 0, hasDiagnosis: false, lastAttemptAt: -Infinity, lastSignalAt: 0,
      causes: Object.fromEntries(situation.causes.filter(({ owner }) => owner === id).map((cause) => [cause.id, { stage: 1, isAddressed: false, addressedAt: undefined }])),
      moveHistory: [], requests: {}, relapse: undefined, pendingRequest: undefined,
      nextBeatAt: 4, memory: [], lastLines: [],
    };
    updateBehaviour(state, id, { isAfterMove: true });
  }
  for (const { id } of peopleOf(situation)) if (!state.students[id]) state.classmates[id] = { lines: [], isUpset: false, hasStopped: false, task: undefined };
  return state;
}

// Giáo viên vừa nói, nhìn hoặc đi lại, nên các em lại có cớ để ra tín hiệu.
export function noteTeacher(state) {
  state.lastInputAt = state.t;
  for (const student of Object.values(state.students)) student.signalCounts = {};
}

export const situationOf = (state) => situations[state.situationId];
export const studentInfo = (state, id) => situationOf(state).students.find((student) => student.id === id);
export const nameOf = (state, id) => personOf(situationOf(state), id).name;
export const isSettled = ({ behaviour }) => !['DEFENSIVE', 'CRISIS'].includes(behaviour);

// Việc một em đang làm: việc được giao riêng, không có thì việc cả lớp đang làm.
export function taskOf(state, id) {
  const classTask = state.classTask?.isForSome ? undefined : state.classTask;
  if (state.classmates[id]) return state.classmates[id].task ?? classTask;
  return state.mainTask ?? (isSettled(state.students[id]) && state.teacher.place !== 'aside' ? classTask : undefined);
}

export const isTeacherAt = ({ teacher }, id) => ['desk', 'aside'].includes(teacher.place) && teacher.studentId === id;
// Bạn cùng bàn cũng nghe được khi giáo viên đến bàn một em.
export const isBeside = (state, id) => isTeacherAt(state, id) || (state.teacher.place === 'desk' && deskmateOf(situationOf(state), id)?.id === state.teacher.studentId);
export const isStirring = (state, id) => Boolean(personOf(situationOf(state), id).stirs) && !state.classmates[id].hasStopped;
export const hasOpenCause = ({ causes }) => Object.values(causes).some(({ isAddressed }) => !isAddressed);

export function causeOf(state, studentId, matches) {
  const cause = situationOf(state).causes.find((item) => item.owner === studentId && matches(item));
  return cause && { cause, progress: state.students[studentId].causes[cause.id] };
}

export function remember(state, id, text) {
  const student = state.students[id];
  const clock = `${Math.floor(state.t / 60)}:${String(Math.floor(state.t % 60)).padStart(2, '0')}`;
  student.memory = [...student.memory, `${clock} ${text}`].slice(-12);
}

const levels = ['OFF_TASK', 'PARTIAL', 'ON_TASK', 'CONTRIBUTING'];

export function updateBehaviour(state, id, { isAfterMove = false } = {}) {
  const student = state.students[id];
  const wasOnTask = isOnTask(student);
  student.behaviour = nextBehaviour(state, id, student, isAfterMove);
  if (!isSettled(student)) state.mainTask = undefined;
  if (isOnTask(student) && !wasOnTask) {
    student.onTaskSince = state.t;
    student.returnedAt = state.t;
    student.isQuietProven = false;
  }
  if (!isOnTask(student)) student.onTaskSince = undefined;
}

function nextBehaviour(state, id, { S, E, level = levelFor(E) }, isAfterMove) {
  const student = state.students[id];
  student.level = isAfterMove ? levelFor(E) : levelWithHysteresis(E, level);
  if (S >= CONFIG.zones.crisis) return 'CRISIS';
  if (S >= CONFIG.zones.defensive) return 'DEFENSIVE';
  return student.level < 2 && isTeacherAt(state, id) ? 'CONCEALING' : levels[student.level];
}

const levelFor = (E) => CONFIG.zones.E.filter((edge) => E >= edge).length;

// Mỗi giây chỉ đổi một bậc, và phải vượt ngưỡng 3 điểm, để hành vi không nhấp nháy.
function levelWithHysteresis(E, level) {
  const { E: edges, hysteresis } = CONFIG.zones;
  if (level < edges.length && E >= edges[level] + hysteresis) return level + 1;
  if (level > 0 && E < edges[level - 1] - hysteresis) return level - 1;
  return level;
}
