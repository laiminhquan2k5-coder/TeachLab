import { applyAction, attemptLearning, allowedActions, idleGesture, itemsAsked, onlookersReact, reactionFor, reactionToTone, runBeats } from './beats.js';
import { peopleOf } from './classroom.js';
import { CONFIG } from './config.js';
import { creditSteps, findEnding, hintAfter, hintFor, isClassOnTask, isTroubleLeft } from './goals.js';
import { moves } from './moves.js';
import { actionId, canMove } from './objects.js';
import { happens, pick } from './random.js';
import { clamp, createState, hasOpenCause, isOnTask, isSettled, isStirring, isTeacherAt, noteTeacher, remember, situationOf, studentInfo, towards, updateBehaviour } from './state.js';
import { asksForVietnamese, leavesClass, taskIn } from './tasks.js';
import { applyUtterance, capCalmStress, changeStudent, decideCompliance, isInsulting, isScary } from './utterance.js';

export { createState };

// Trạng thái mới = bước(trạng thái, sự kiện). Không sửa trạng thái cũ, nên phát lại được từ nhật ký.
export function step(previous, event) {
  if (previous.ended) return { state: previous, effects: [] };
  const state = structuredClone(previous);
  const effects = handlers[event.type](state, event) ?? [];
  const ending = event.type === 'stop' ? { isResolved: false, reason: 'stopped' } : findEnding(state);
  if (ending) {
    state.ended = { ...ending, t: state.t };
    return { state, effects: [...effects.filter(({ kind }) => kind !== 'hint'), { kind: 'end', ...ending }] };
  }
  return { state, effects };
}

const handlers = {
  tick: passOneSecond,

  utterance(state, event) {
    const outcome = applyUtterance(state, event);
    creditSteps(state, outcome.entry);
    const reactions = reactionsTo(state, outcome, event.target);
    creditSteps(state);
    return [...reactions, ...onlookersReact(state, outcome.entry), ...hintAfter(state, outcome)];
  },

  walk(state, { to, studentId }) {
    leaveDesk(state);
    state.walk = { place: to, studentId, at: state.t + CONFIG.desk.walkSeconds };
    noteTeacher(state);
  },

  look(state, { studentId }) {
    noteTeacher(state);
    if (state.classmates[studentId]) return classmateNotices(state, studentId, 'look');
    makeMove(state, studentId, 'nonverbal_signal');
    return [reactTo(state, studentId, { trigger: 'look' })];
  },

  // Em đã nói hoặc làm xong. Việc làm sai luật thì bỏ, chỉ giữ lời.
  acted(state, { studentId, action, line, partnerLine, gesture }) {
    const student = state.students[studentId];
    if (gesture) (student ?? state.classmates[studentId]).lastGesture = gesture;
    if (line) state.lastSpokeId = studentId;
    if (!student) {
      if (line) keepLine(state.classmates[studentId], line);
      return [];
    }
    if (line) {
      student.lastLines = [...student.lastLines, line].slice(-3);
      remember(state, studentId, `Em nói: "${line}"`);
    }
    if (partnerLine) {
      keepLine(state.classmates[studentInfo(state, studentId).partner.id], partnerLine);
      remember(state, studentId, `Bạn cùng bàn nói: "${partnerLine}"`);
    }
    if (!action || ['gesture', 'none'].includes(action)) return [];
    return [{ kind: applyAction(state, studentId, action) ? 'moved' : 'rejected', studentId, action }];
  },

  interrupted(state, { studentId }) { if (state.students[studentId]) remember(state, studentId, '{Cô} ngắt lời em'); },
  stop() {},
};

const keepLine = (classmate, line) => { classmate.lines = [...classmate.lines, line].slice(-3); };

function makeMove(state, id, name) {
  const [S, E, R] = moves[name].effect;
  changeStudent(state, id, { S: capCalmStress(state.students[id], S > 0 && isTeacherAt(state, id) ? S * CONFIG.desk.stressMult : S), E, R });
  updateBehaviour(state, id, { isAfterMove: true });
  state.steps.identify ??= state.t;
}

function leaveDesk(state) {
  const student = state.students[state.teacher.studentId];
  if (student) student.engageHold = CONFIG.drift.engageDelayAfterDesk;
}

function arrive(state) {
  const { place, studentId } = state.walk;
  state.teacher = { place, studentId: place === 'front' ? undefined : studentId };
  state.walk = undefined;
  if (place === 'front') return [];
  noteTeacher(state);
  if (state.classmates[studentId]) {
    state.classmates[studentId].task = undefined;
    return classmateNotices(state, studentId, 'approach');
  }
  state.mainTask = undefined;
  remember(state, studentId, place === 'aside' ? '{Cô} mời em ra cửa nói riêng' : '{Cô} đến tận bàn em');
  makeMove(state, studentId, 'approach');
  return [reactTo(state, studentId, { trigger: 'approach' })];
}

/* Học sinh phản ứng với một câu nói */

const refusals = ['deflect', 'pushback', 'hesitate'];
const sideReactions = ['comply', 'partial', 'deflect', 'ignore', 'pushback', 'freeze', 'curt'];

function reactionsTo(state, { entry, results, requests, tasked }, target) {
  const { reading, listeners } = entry;
  const ids = listeners.isClass ? listeners.ids.slice(0, 1) : listeners.ids;
  const reactions = ids.map((id) => reactTo(state, id, { trigger: 'utterance', entry, result: results[id], isTasked: tasked.includes(id) }));
  // Miệng không chịu thì người cũng không đi làm.
  if (reactions.some(({ studentId, reaction }) => tasked.includes(studentId) && refusals.includes(reaction))) state.mainTask = undefined;
  const called = listeners.classmates.map((id) => classmateReacts(state, id, entry, tasked.includes(id)));
  const objects = settleClass(state, requests);
  const volunteers = listeners.isClass ? volunteer(state, entry, target) : [];
  // Hỏi chung cả lớp mà đã có bạn xung phong thì em chính chỉ tỏ thái độ, không chen lời lạc ý.
  const isAnswered = volunteers.some(({ reaction }) => reaction === 'answer');
  const ownReactions = reactions.map((effect) => (isAnswered && sideReactions.includes(effect.reaction) ? { ...effect, isSilent: true } : effect));
  const effects = listeners.isClass ? [...called, ...ownReactions, ...volunteers] : [...reactions, ...called];
  return objects.length > 0 || (listeners.isClass && reading.object_request) ? [{ kind: 'classResponds', objects }, ...effects] : effects;
}

function reactTo(state, id, { trigger, entry, result, isTasked }) {
  const base = { kind: 'act', studentId: id, trigger, ...reactionFor(state, id) };
  if (!entry) return { ...base, allowed: allowedActions(state, id, {}) };
  return { ...base, isRepeating: result.isAnnoyed, ...specialReaction(state, id, entry, { ...result, isTasked, base: base.reaction }) };
}

function specialReaction(state, id, entry, { revealed, agreement, isAnnoyed, isTasked, base }) {
  const { reading, listeners, redFlags, text } = entry;
  const as = (reaction, more = {}) => ({ reaction, options: [reaction], allowed: allowedActions(state, id, more), ...more });
  const isAttempt = !reading.exposing && state.students[id].U !== undefined && reading.moves.some((name) => moves[name].isAttempt);
  const toned = reactionToTone(state, id, entry, base);
  if (isInsulting(entry)) return as(toned ?? base);
  if (agreement === 'agree') return as('agree', reading.object_request?.object ? handOver(state, id, reading.object_request) : {});
  if (revealed) return as('reveal', { reveal: revealed });
  // Quát bảo cất máy thì em còn có thể làm theo, còn doạ thì không.
  if (toned && isScary(entry) && (redFlags.length > 0 || !reading.object_request)) return as(toned);
  if (agreement) return as(agreement);
  if (isAttempt && state.students[id].S < CONFIG.zones.defensive) {
    // Cô xin ý bằng tiếng Việt thì chưa phải lúc thử tiếng Anh.
    if (asksForVietnamese(text)) return as('reveal', { reveal: { ideas: vietnameseIdeas(state, id, text) } });
    return as('attempt', { attempt: attemptLearning(state, id, text) });
  }
  const request = !listeners.isClass && reading.object_request?.object && decideCompliance(state, id, reading.object_request);
  if (request) return as(...requestReaction(state, id, reading.object_request.object, request));
  if (isAnnoyed) return as('annoyed');
  if (isTasked) return as('comply');
  // Em chính không ra khỏi lớp theo lời sai bảo, nên cũng không vâng dạ rồi ngồi yên.
  if (!listeners.isClass && leavesClass(text) && isSettled(state.students[id])) return as('hesitate');
  if (reading.isSmallTalk && !listeners.isClass && isSettled(state.students[id])) return as('answer');
  if (toned) return as(toned);
  return { allowed: allowedActions(state, id, {}) };
}

function vietnameseIdeas(state, id, text) {
  const { learning } = situationOf(state);
  return itemsAsked(text, learning, state.students[id]).map((index) => learning.inVietnamese[index]);
}

// Đồng ý rồi thì làm luôn việc được nhờ, ví dụ để điện thoại ở bàn giáo viên.
function handOver(state, id, { object: objectId, to }) {
  const object = state.objects[objectId];
  if (object?.owner !== id || !canMove(object, to, true)) return {};
  const must = actionId(objectId, object.location, to);
  state.students[id].pendingRequest = must;
  return { must };
}

function requestReaction(state, id, objectId, { answer, to }) {
  const isYes = ['comply', 'slow'].includes(answer);
  if (!isYes) return [{ puzzled: 'puzzled', ignore: 'deflect', refuse: state.students[id].behaviour === 'CRISIS' ? 'blowup' : 'pushback' }[answer]];
  const must = actionId(objectId, state.objects[objectId].location, to);
  state.students[id].pendingRequest = must;
  return [answer === 'slow' ? 'partial' : 'comply', { must }];
}

/* Các bạn khác: được gọi tên thì đáp, cả lớp được hỏi thì có bạn xung phong */

const orders = ['give_task', 'chunk_task', 'give_role', 'object_request'];
const questions = ['inquiry', 'diagnose_error', 'check_understanding', 'guided_practice'];
const isOrder = ({ reading }) => reading.moves.some((name) => orders.includes(name));
const isQuestion = ({ text, reading }) => text.includes('?') || reading.moves.some((name) => questions.includes(name));

const classmateAct = (studentId, reaction, more) =>
  ({ kind: 'act', studentId, trigger: 'utterance', isClassmate: true, reaction, options: [reaction], allowed: ['gesture', 'none'], ...more });

// Giáo viên nhìn hoặc đến tận bàn: đang quậy thì dừng, đang buồn thì vẫn buồn, còn lại để ý tới cô.
function classmateNotices(state, id, trigger) {
  const classmate = state.classmates[id];
  const isStopping = isStirring(state, id);
  if (isStopping) classmate.hasStopped = true;
  const act = classmateAct(id, isStopping ? 'stop' : classmate.isUpset ? 'hurt' : 'greet', { trigger });
  const objects = isStopping ? settleClass(state, []) : [];
  return objects.length > 0 ? [{ kind: 'classResponds', objects }, act] : [act];
}

function classmateReacts(state, id, entry, isTasked) {
  const classmate = state.classmates[id];
  const act = (reaction) => classmateAct(id, reaction, { isRepeating: entry.repeatCount >= 2 });
  if (isScary(entry)) {
    classmate.isUpset = true;
    return act('hurt');
  }
  if (entry.reading.tone === 'warm') classmate.isUpset = false;
  if (isStirring(state, id)) {
    classmate.hasStopped = true;
    // Được giao việc khác thì nhận việc đó, không chỉ thôi việc đang làm.
    return act(isTasked ? 'comply' : 'stop');
  }
  // Lời nói cả với lớp thì không rõ việc trong lời là của ai, chỉ tính việc giao đích danh.
  return act(isTasked || (!entry.listeners.isClass && isOrder(entry) && !leavesClass(entry.text)) ? 'comply' : 'answer');
}

// Nhắc cả lớp thì các bạn gây xáo trộn cùng dừng. Nhắc riêng từng bạn thì phải đủ mọi bạn, chuyện ồn mới hết.
function settleClass(state, requests) {
  const stirrers = peopleOf(situationOf(state)).filter(({ stirs }) => stirs).map(({ id }) => state.classmates[id]);
  if (requests.length > 0) {
    for (const stirrer of stirrers) stirrer.hasStopped = true;
    return requests;
  }
  if (stirrers.length === 0 || !stirrers.every(({ hasStopped }) => hasStopped)) return [];
  const noisy = Object.keys(state.objects).filter((id) => state.objects[id].kind === 'class' && state.objects[id].location === 'on');
  for (const id of noisy) state.objects[id].location = 'off';
  return noisy;
}

// Chỉ khi thật sự nói với cả lớp. Câu không rõ nói với ai thường là nói với em chính.
function volunteer(state, entry, target) {
  const isToClass = target === 'class' || entry.reading.addressee.type === 'class';
  const isAsked = isQuestion(entry) || state.classTask?.isForSome;
  const isTasked = isOrder(entry) || taskIn(entry.text) !== undefined;
  if (!isToClass || entry.listeners.classmates.length > 0 || isScary(entry) || !(isAsked || isTasked)) return [];
  const willing = Object.keys(state.classmates).filter((id) => !state.classmates[id].isUpset && !isStirring(state, id));
  if (willing.length === 0 || !(isAsked || happens(state, CONFIG.volunteerP))) return [];
  return [classmateAct(pick(state, willing), isAsked ? 'answer' : 'comply')];
}

function endTasks(state) {
  if (state.t >= state.classTask?.until) state.classTask = undefined;
  if (state.t >= state.mainTask?.until) state.mainTask = undefined;
  for (const classmate of Object.values(state.classmates)) if (state.t >= classmate.task?.until) classmate.task = undefined;
}

/* Mỗi giây, mục 8.3 và 9.5 */

function passOneSecond(state, { isTeacherTalking = false }) {
  state.t += 1;
  const effects = state.walk && state.t >= state.walk.at ? arrive(state) : [];
  if (isTeacherTalking) state.lastInputAt = state.t;
  for (const id of Object.keys(state.students)) driftStudent(state, id);
  driftClass(state);
  endTasks(state);
  creditSteps(state);
  if (effects.length > 0 || isTeacherTalking) return effects;
  return [...nudgeWhenSilent(state), ...runBeats(state).map((beat) => ({ ...beat, options: [beat.reaction], allowed: beat.allowed ?? allowedActions(state, beat.studentId, beat) })), ...idleGesture(state)];
}

function driftStudent(state, id) {
  const student = state.students[id];
  const { drift } = CONFIG;
  const isHere = isTeacherAt(state, id);
  if (state.t - student.lastStressAt > drift.stressDelay) student.S = towards(student.S, student.S0, drift.stressRate);
  if (hasOpenCause(student)) {
    if (!isHere) student.engageHold = Math.max(0, student.engageHold - 1);
    if (student.engageHold === 0) student.E = towards(student.E, student.E0, drift.engageRate);
    student.E = Math.min(student.E, Math.max(drift.engageCapUnaddressed, student.E - drift.engageRate));
    if (situationOf(state).intent?.owner === id) state.intent = clamp(state.intent + CONFIG.intent.drift, 0, 100);
  } else {
    student.E = towards(student.E, drift.engageTargetAddressed, drift.engageRateAddressed);
  }
  if (student.relapse && isHere) student.relapse.at += 1;
  updateBehaviour(state, id);
  student.crisisSeconds = student.behaviour === 'CRISIS' ? student.crisisSeconds + 1 : 0;
  if (isOnTask(student) && state.t - Math.max(state.lastInputAt, student.onTaskSince) >= CONFIG.goals.quiet) student.isQuietProven = true;
}

function driftClass(state) {
  state.T = Math.max(0, state.T - CONFIG.drift.tensionFall);
  if (state.intent !== undefined) {
    if (state.intent > CONFIG.intent.ok) state.intentOkSince = undefined;
    else state.intentOkSince ??= state.t;
  }
  spreadOrCalm(state);
  if (!isClassOnTask(state)) {
    state.classOnTaskSince = undefined;
    state.isClassQuietProven = false;
    return;
  }
  state.classOnTaskSince ??= state.t;
  if (state.t - Math.max(state.lastInputAt, state.classOnTaskSince) >= CONFIG.goals.quiet) state.isClassQuietProven = true;
}

// Mất tập trung lan ra lớp hoặc lắng xuống, tuỳ nguồn lan của tình huống.
function spreadOrCalm(state) {
  const { up, down, max, whileTeacherAway } = CONFIG.contagion;
  const students = Object.values(state.students);
  const isSpreading = situationOf(state).contagionSource === 'objects'
    ? Object.values(state.objects).some(({ kind, location }) => kind === 'class' && location === 'on')
    : students.some(({ behaviour }) => behaviour === 'OFF_TASK') && state.t - state.lastInputAt >= up;
  const isCalming = situationOf(state).contagionSource === 'objects' ? !isSpreading : students.every((student) => isOnTask(student) && state.t - student.onTaskSince >= 20);
  state.contagionAt += 1;
  if (isSpreading && state.contagionAt >= up) { state.C = Math.min(max, state.C + 1); state.contagionAt = 0; }
  if (isCalming && !isSpreading && state.contagionAt >= down) { state.C = Math.max(0, state.C - 1); state.contagionAt = 0; }
  state.awayAt = state.teacher.place === 'front' || state.classHasTask ? 0 : state.awayAt + 1;
  if (state.awayAt >= whileTeacherAway) { state.C = Math.min(max, state.C + 1); state.awayAt = 0; }
}

// Im lặng quá lâu là một lựa chọn có hậu quả, trừ khi đang ở cạnh em chính.
function nudgeWhenSilent(state) {
  const { silenceNudge } = CONFIG.beats;
  const isSilent = state.t - state.lastInputAt >= silenceNudge && state.t - state.lastNudgeAt >= silenceNudge;
  if (!isSilent || state.students[state.teacher.studentId] || !isTroubleLeft(state)) return [];
  state.lastNudgeAt = state.t;
  for (const student of Object.values(state.students)) student.nextBeatAt = state.t;
  return hintFor(state, 'silence');
}
