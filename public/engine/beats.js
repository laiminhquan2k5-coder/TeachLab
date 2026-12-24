import { peopleOf } from './classroom.js';
import { CONFIG } from './config.js';
import { moves } from './moves.js';
import { actionId, canMove, hiddenPhone, parseAction } from './objects.js';
import { happens, nextRandom, pick, randomBetween } from './random.js';
import { causeOf, clamp, hasOpenCause, isOnTask, isTeacherAt, remember, situationOf, studentInfo, taskOf, updateBehaviour } from './state.js';
import { isMoving } from './tasks.js';
import { changeStudent, isHarsh, isInsulting, isScary } from './utterance.js';

const reactionByBehaviour = {
  CONTRIBUTING: ['comply'], ON_TASK: ['comply'], PARTIAL: ['partial', 'deflect'], CONCEALING: ['partial', 'deflect'], OFF_TASK: ['ignore', 'deflect'],
};
const reactionByStyle = { DEFENSIVE: { pushback: 'pushback', withdraw: 'freeze' }, CRISIS: { pushback: 'blowup', withdraw: 'shutdown' } };
const scoldedReaction = { pushback: 'pushback', withdraw: 'freeze' };
const pressing = ['inquiry', 'diagnose_error', 'check_understanding', 'guided_practice'];
const guardedReactions = ['pushback', 'freeze', 'deflect', 'ignore'];
const silentReactions = ['ignore', 'freeze'];
const milderReaction = { pushback: 'deflect', freeze: 'partial', deflect: 'partial', ignore: 'deflect', partial: 'comply' };

export function reactionFor(state, id) {
  const { behaviour } = state.students[id];
  const byStyle = reactionByStyle[behaviour]?.[studentInfo(state, id).style];
  const reaction = byStyle ?? pick(state, reactionByBehaviour[behaviour]);
  const options = happens(state, CONFIG.reactionShiftP) && milderReaction[reaction] ? [reaction, milderReaction[reaction]] : [reaction];
  return { reaction, options };
}

// Bị quát hay bị doạ thì cãi hoặc co lại, kể cả khi đang ngoan. Được hỏi han riêng nhiều lần thì thôi gắt, chỉ đáp cụt.
export function reactionToTone(state, id, entry, reaction) {
  const { softness, behaviour } = state.students[id];
  const { isPublic, isClass } = entry.listeners;
  if (behaviour === 'CRISIS') return undefined;
  if (isScary(entry)) return isClass && !isInsulting(entry) ? undefined : scoldedReaction[studentInfo(state, id).style];
  // Được hỏi đích danh thì không im. Câu vu vơ không ép gì em, nên cũng chẳng có gì để cãi.
  const isSmallTalk = entry.reading.moves.length === 0;
  if (!isClass && (silentReactions.includes(reaction) || (isSmallTalk && reaction === 'pushback'))) return 'curt';
  const isPressed = isPublic && entry.reading.moves.some((name) => moves[name].isCorrective || pressing.includes(name));
  return softness > 0 && !isPressed && guardedReactions.includes(reaction) ? 'curt' : undefined;
}

/* Nhịp tự hành động của từng em, mục 9.1 */

export function runBeats(state) {
  for (const id of Object.keys(state.students)) {
    const student = state.students[id];
    if (state.t < student.nextBeatAt) continue;
    const isNudged = state.t - state.lastNudgeAt === 0;
    student.nextBeatAt = state.t + randomBetween(state, CONFIG.beats.min, CONFIG.beats.max);
    const beat = chooseBeat(state, id, isNudged);
    if (beat) return [{ kind: 'act', studentId: id, trigger: 'beat', ...beat }];
  }
  return [];
}

function chooseBeat(state, id, isNudged) {
  const student = state.students[id];
  return relapse(state, id)
    ?? signal(state, id, isNudged)
    ?? practise(state, id)
    ?? withPartner(state, id)
    ?? (happens(state, CONFIG.beats.spontaneousP) ? { beat: 'spontaneous', reaction: 'spontaneous' } : undefined)
    ?? { beat: 'behaviour', reaction: student.behaviour };
}

function relapse(state, id) {
  const student = state.students[id];
  const [objectId, phone] = Object.entries(state.objects).find(([, object]) => object.kind === 'phone' && object.owner === id) ?? [];
  if (!phone || isTeacherAt(state, id) || student.E >= CONFIG.relapse.belowE || student.S >= CONFIG.zones.crisis) return undefined;
  const isDue = student.relapse && state.t >= student.relapse.at;
  const isSlidingBack = !student.relapse && phone.location === 'under_desk' && hasOpenCause(student);
  if (!isDue && !isSlidingBack) return undefined;
  const to = phone.location === 'under_desk' ? 'in_hand' : 'under_desk';
  const must = actionId(objectId, phone.location, to);
  if (!isActionLegal(state, must)) return undefined;
  student.relapse = undefined;
  return { beat: 'relapse', reaction: 'relapse', must };
}

function signal(state, id, isNudged) {
  const student = state.students[id];
  // Giáo viên cứ im thì em nản dần: mỗi lần chờ lâu gấp đôi lần trước, rồi thôi hẳn.
  const count = Object.values(student.signalCounts).reduce((sum, times) => sum + times, 0);
  const isReady = state.t - student.lastSignalAt >= CONFIG.beats.signalEvery * 2 ** Math.max(0, count - 1);
  if (!isReady && !(isNudged && count === 0)) return undefined;
  const isUntold = ({ id: causeId }) => !student.causes[causeId].isAddressed && (student.signalCounts[causeId] ?? 0) < CONFIG.beats.maxSignals;
  const found = causeOf(state, id, (cause) => cause.isPrimary && isUntold(cause)) ?? causeOf(state, id, isUntold);
  if (!found || student.behaviour === 'CRISIS') return undefined;
  student.lastSignalAt = state.t;
  student.signalCounts[found.cause.id] = (student.signalCounts[found.cause.id] ?? 0) + 1;
  return { beat: 'signal', reaction: 'signal', reveal: { causeId: found.cause.id, stage: 1 } };
}

function practise(state, id) {
  const student = state.students[id];
  const hasShown = state.events[`shows_learning:${id}`] !== undefined;
  if (student.U === undefined || hasShown || !isOnTask(student) || state.t - student.lastAttemptAt < 2 * CONFIG.beats.min) return undefined;
  return { beat: 'attempt', reaction: 'attempt', attempt: attemptLearning(state, id) };
}

function withPartner(state, id) {
  const isApart = [id, studentInfo(state, id).partner.id].some((one) => isMoving(taskOf(state, one)?.name));
  if (!happens(state, CONFIG.beats.partnerP) || isApart) return undefined;
  return { beat: 'partner', reaction: 'partner', withPartner: true };
}

/* Các bạn quanh em chính thỉnh thoảng tự làm một cử chỉ, hợp với tính cách và không khí lớp */

const calmGestures = {
  quick: ['raise', 'write', 'look_clock', 'tap_pen'], shy: ['write', 'look_down', 'fidget'], tidy: ['write', 'read', 'nod', 'point'], dreamer: ['doodle', 'yawn', 'look_away', 'tilt_head'], thinker: ['think', 'read', 'scratch_head'],
  quiet: ['read', 'write', 'lean_in'], chatty: ['chat', 'whisper', 'write'], joker: ['peek', 'yawn', 'drop_pen', 'scratch_head'], sporty: ['stretch', 'tap_pen', 'drop_pen'],
};
const noisyGestures = {
  quick: ['call_out', 'chat'], shy: ['look_down', 'look_away'], tidy: ['shake_head', 'facepalm', 'sigh'], dreamer: ['sleep', 'look_away', 'doodle'], thinker: ['think', 'look_clock'],
  quiet: ['read', 'head_down'], chatty: ['whisper', 'laugh', 'call_out'], joker: ['laugh', 'point', 'call_out'], sporty: ['laugh', 'stretch', 'chat'],
};
const tenseGestures = ['look_down', 'look_away', 'scared'];
const upsetGestures = ['look_down', 'look_away', 'head_down', 'sigh'];
const gesturesAtWork = { write: ['write', 'think', 'peek'], think: ['think', 'look_away'], pairs: ['chat', 'laugh', 'nod'] };

export function idleGesture(state) {
  const { idle, classmates } = state;
  if (state.t < idle.nextAt) return [];
  idle.nextAt = state.t + randomBetween(idle, CONFIG.idle.min, CONFIG.idle.max);
  const choices = peopleOf(situationOf(state)).filter(({ id }) => classmates[id]).map(({ id, role }) => ({ id, gestures: gesturesNow(state, id, role) })).filter(({ gestures }) => gestures.length > 0);
  if (choices.length === 0) return [];
  const { id, gestures } = pick(idle, choices);
  const gesture = pick(idle, gestures.filter((name) => name !== classmates[id].lastGesture));
  classmates[id].lastGesture = gesture;
  return [{ kind: 'gesture', studentId: id, gesture }];
}

/* Bạn vừa nói trước lớp thì vài em phản ứng ngay, mỗi em theo tính cách của mình */

const reactingGestures = {
  scary: { any: ['look_down', 'scared', 'look_away'], tidy: ['facepalm', 'look_down'], joker: ['head_down', 'look_away'], thinker: ['shake_head', 'look_down'] },
  slip: { any: ['laugh', 'tilt_head'], shy: ['lean_in'], chatty: ['whisper', 'laugh'], thinker: ['tilt_head'], quiet: ['lean_in'] },
  praise: { any: ['clap', 'thumbs_up'], shy: ['nod', 'lean_in'], quiet: ['nod'], dreamer: ['nod', 'clap'] },
  question: { any: ['think', 'raise'], shy: ['look_down', 'think'], dreamer: ['tilt_head'], joker: ['scratch_head'], quiet: ['think'], tidy: ['raise', 'read'], quick: ['raise', 'call_out'] },
  boundary: { any: ['nod', 'lean_in'], joker: ['scratch_head', 'look_down'], chatty: ['look_down', 'nod'], sporty: ['look_down', 'tap_pen'] },
  talk: { any: ['lean_in', 'tilt_head'], dreamer: ['doodle', 'look_away'], sporty: ['tap_pen'], quick: ['nod', 'lean_in'] },
};
const praises = ['acknowledge', 'acknowledge_idea', 'praise_generic'];
const boundaries = ['set_boundary', 'state_expectation', 'name_behaviour'];

function momentOf({ text, reading, redFlags, listeners }) {
  const has = (names) => names.some((name) => reading.moves.includes(name));
  if (isHarsh(reading) || redFlags.length > 0) return 'scary';
  if (has(['own_slip'])) return 'slip';
  if (has(praises)) return 'praise';
  if (has(boundaries)) return 'boundary';
  return listeners.isClass && text.includes('?') ? 'question' : 'talk';
}

export function onlookersReact(state, entry) {
  const { idle, classmates } = state;
  const { isPublic, classmates: called } = entry.listeners;
  if (!isPublic || (state.classTask && !state.classTask.isForSome)) return [];
  const moment = momentOf(entry);
  const waiting = peopleOf(situationOf(state)).filter(({ id }) => classmates[id] && !classmates[id].task && !called.includes(id) && (moment === 'scary' || !classmates[id].isUpset));
  idle.nextAt = state.t + randomBetween(idle, CONFIG.idle.min, CONFIG.idle.max);
  return Array.from({ length: Math.min(CONFIG.idle.onlookers[moment] ?? CONFIG.idle.onlookers.any, waiting.length) }, () => {
    const [{ id, role }] = waiting.splice(Math.floor(nextRandom(idle) * waiting.length), 1);
    const gestures = reactingGestures[moment][role] ?? reactingGestures[moment].any;
    const others = gestures.filter((name) => name !== classmates[id].lastGesture);
    const gesture = pick(idle, others.length > 0 ? others : gestures);
    classmates[id].lastGesture = gesture;
    return { kind: 'gesture', studentId: id, gesture };
  });
}

function gesturesNow(state, id, role) {
  const { isUpset, task } = state.classmates[id];
  if (task) return [];
  if (isUpset) return upsetGestures;
  if (isClassTense(state)) return tenseGestures;
  if (state.classTask && !state.classTask.isForSome) return gesturesAtWork[state.classTask.pose] ?? [];
  const isNoisy = state.C > 0 || Object.values(state.objects).some(({ kind, location }) => kind === 'class' && location === 'on');
  return (isNoisy ? noisyGestures : calmGestures)[role];
}

function isClassTense({ T, t, utterances }) {
  const last = utterances.at(-1);
  const isJustScolded = last?.listeners.isPublic && t - last.t <= CONFIG.idle.tenseAfterScolding && (isHarsh(last.reading) || last.redFlags.length > 0);
  return T > 60 || Boolean(isJustScolded);
}

/* Thử làm bài, mục 11.2 */

const has = (list) => new RegExp(`(?<!\\p{L})(?:${list})(?!\\p{L})`, 'iu');
const wantsAll = has('cả (?:hai|ba|bài|đoạn|mấy câu)|tất cả|hết|all|both');
const places = [has('câu (?:số |thứ )?(?:đầu|đầu tiên|một|nhất|1)|first (?:one|sentence|question)'), has('câu (?:số |thứ )?(?:hai|2)|second (?:one|sentence|question)'), has('câu (?:số |thứ )?(?:ba|3|cuối)|(?:third|last) (?:one|sentence|question)')];
const wantsAgain = has('lại|again|once more');
const wantsTwo = has('hai câu|two (?:\\p{L}+ )?(?:sentences|questions)');
const wantsOne = has('(?:một|từng) (?:câu|ý|từ)|câu (?:này|đó|tiếp|tiếp theo|khác|nữa)|(?:one|next) (?:\\p{L}+ )?(?:sentence|question|word|line|one)');

// Cô nêu câu nào thì là câu đó, cô xin mấy câu thì lấy những câu em chưa làm được trước, không nói gì thì cả bài.
export function itemsAsked(text, { keys }, { shown, lastTried }) {
  const every = keys.map((_, index) => index);
  if (wantsAll.test(text)) return every;
  const named = every.filter((index) => has(keys[index]).test(text));
  if (named.length > 0) return named;
  const placed = every.filter((index) => places[index].test(text));
  if (placed.length > 0) return placed;
  if (wantsAgain.test(text) && lastTried) return lastTried;
  const count = wantsTwo.test(text) ? 2 : wantsOne.test(text) ? 1 : every.length;
  const isShown = (index) => shown.includes(index);
  return [...every.filter((index) => !isShown(index)), ...every.filter(isShown)].slice(0, count).sort((a, b) => a - b);
}

export function attemptLearning(state, id, text = '') {
  const student = state.students[id];
  const { target, correct, wrong } = situationOf(state).learning;
  const asked = itemsAsked(text.normalize('NFC'), situationOf(state).learning, student);
  const { full, randomP, practice, successEngage } = CONFIG.learning;
  const luck = happens(state, randomP) ? (nextRandom(state) < 0.5 ? -1 : 1) : 0;
  const count = clamp(Math.round((target * student.U) / full) + luck, 0, target);
  const learning = causeOf(state, id, ({ isLearning }) => isLearning);
  if (learning.progress.isAddressed) changeStudent(state, id, { U: practice, E: count > 0 ? successEngage : 0 });
  student.lastAttemptAt = state.t;
  student.lastTried = asked;
  student.shown = correct.map((_, index) => index).filter((index) => student.shown.includes(index) || (asked.includes(index) && index < count));
  if (student.shown.length >= target) state.events[`shows_learning:${id}`] ??= state.t;
  return { count, target, items: asked.map((index) => (index < count ? correct[index] : wrong[index])) };
}

/* Hành động với đồ vật: chỉ bộ máy được đổi chỗ, mục 5.3 */

export function isActionLegal(state, id, isRequested = false) {
  const action = parseAction(id);
  const object = action && state.objects[action.objectId];
  return Boolean(object) && object.location === action.from && canMove(object, action.to, isRequested)
    && !(state.t - (state.actionTimes[id] ?? -Infinity) < CONFIG.relapse.sameActionGap);
}

// Em được chọn trong các việc này. Lấy điện thoại ra chỉ xảy ra qua nhịp ngựa quen đường cũ.
export function allowedActions(state, id, { must }) {
  if (must) return [must];
  const hiding = Object.entries(state.objects)
    .filter(([, { kind, owner, location }]) => kind === 'phone' && owner === id && location === 'in_hand')
    .map(([objectId]) => actionId(objectId, 'in_hand', 'under_desk'))
    .filter((action) => isActionLegal(state, action));
  return [...(state.students[id].behaviour === 'CRISIS' ? [] : hiding), 'gesture', 'none'];
}

export function applyAction(state, id, action) {
  const student = state.students[id];
  const isRequested = student.pendingRequest === action;
  if (!isActionLegal(state, action, isRequested)) return false;
  const { objectId, to } = parseAction(action);
  const object = state.objects[objectId];
  object.location = to;
  state.actionTimes[action] = state.t;
  remember(state, id, `Em đổi chỗ ${object.name}: ${action.split(':')[1]}`);
  if (isRequested) {
    student.pendingRequest = undefined;
    planRelapse(state, id, to);
  }
  return true;
}

function planRelapse(state, id, to) {
  const student = state.students[id];
  if (!hiddenPhone.includes(to) && to !== 'on_desk_face_down') return;
  if (!hasOpenCause(student) && !happens(state, CONFIG.relapse.afterAddressedP)) return;
  student.relapse = { at: state.t + randomBetween(state, CONFIG.relapse.min, CONFIG.relapse.max) };
}

export { updateBehaviour };
