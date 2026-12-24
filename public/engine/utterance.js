import { isSmallTalk, touchesTrouble } from './asking.js';
import { partsOf, selfAddressIn, speaksToClass, speaksToOne, whoIsCalled } from './calling.js';
import { CONFIG } from './config.js';
import { harshRow, intentEffects, moves } from './moves.js';
import { canMove, hiddenPhone } from './objects.js';
import { happens } from './random.js';
import { causeOf, clamp, isBeside, isSettled, isTeacherAt, nameOf, noteTeacher, remember, situationOf, studentInfo, updateBehaviour } from './state.js';
import { forcesOne, isForced, isMoving, taskIn, tasks } from './tasks.js';
import { similarity } from './validator.js';

const harshTones = ['harsh', 'humiliating'];
export const isHarsh = ({ tone }) => harshTones.includes(tone);
export const isScary = ({ reading, redFlags }) => isHarsh(reading) || redFlags.length > 0;
export const isInsulting = ({ reading }) => reading.tone === 'humiliating' || reading.moves.some((name) => moves[name].isInsult);

// Quyết định lời này nói với ai và ai nghe thấy, mục 4.4.
export function findListeners(state, { text = '', reading, audio = {}, target = 'auto' }) {
  const everyone = Object.keys(state.students);
  const { place, studentId } = state.teacher;
  const { called, isClassToo, isByName } = findCalled(state, { text, reading, target });
  const mainOnly = (list) => list.filter((id) => state.students[id]);
  const ids = mainOnly(called);
  // Ngoài cửa chỉ có hai người, nhắc tên bạn khác ở đó là đang kể về bạn ấy.
  const classmates = called.filter((id) => state.classmates[id] && (place !== 'aside' || id === target));
  const isNamed = isByName && ids.length + classmates.length > 0;
  const isToClass = isNamed ? isClassToo && ids.length === 0 : target === 'auto' && reading.addressee.type === 'class';
  if (target === 'class' || isToClass) return { ids: everyone, classmates, isClass: true, isPublic: true };
  const isShouting = Boolean(audio.isShouting);
  if (ids.length + classmates.length > 0) return { ids, classmates, isClass: false, isPublic: isShouting || ![...ids, ...classmates].every((id) => isBeside(state, id)) };
  if (place !== 'front') return { ids: mainOnly([studentId]), classmates: [studentId].filter((id) => state.classmates[id]), isClass: false, isPublic: isShouting };
  return { ids: everyone, classmates, isClass: true, isPublic: true };
}

// Tên nghe thấy trong lời nói chắc hơn phần AI đoán. Đang đứng tại bàn một em thì không cần đoán nữa.
function findCalled(state, { text, reading, target }) {
  const { addressee } = reading;
  if (!['auto', 'class'].includes(target)) return { called: [target], isClassToo: false, isByName: false };
  const { ids, isClassToo } = whoIsCalled(situationOf(state), text);
  const isSure = state.teacher.place === 'front' && addressee.type !== 'class' && addressee.confidence >= CONFIG.addresseeConfidence;
  if (ids.length > 0) return { called: ids, isClassToo, isByName: true };
  if (isSure && addressee.ids?.length > 0) return { called: addressee.ids, isClassToo, isByName: false };
  if (target === 'auto' && isAimed(text, reading)) return { called: [state.teacher.studentId ?? state.lastSpokeId ?? lastCalled(state)], isClassToo, isByName: true };
  // Nói "em" là nói với một người.
  const isToOne = target === 'auto' && speaksToOne(text) && addressee.type !== 'class';
  return { called: isToOne ? [state.teacher.studentId ?? lastCalled(state)] : [], isClassToo, isByName: isToOne };
}

// Xúc phạm, đuổi, bắt đứng dậy hay xin lỗi ngay mà không nói rõ với ai thì vẫn là nhắm vào một em.
function isAimed(text, reading) {
  const isFlagged = reading.moves.some((name) => moves[name].isRedFlag) || forcesOne(text);
  return !speaksToClass(text) && (isInsulting({ reading }) || (isFlagged && reading.addressee.type !== 'class'));
}

function lastCalled(state) {
  const last = state.utterances.at(-1);
  const isRecent = last && state.t - last.t <= CONFIG.followUp && last.listeners.classmates.length === 1 && last.listeners.ids.length === 0;
  return isRecent ? last.listeners.classmates[0] : Object.keys(state.students)[0];
}

export function applyUtterance(state, input) {
  state.address = selfAddressIn(input.text) ?? state.address;
  const reading = plainTalk(state, input.text, withPressure(withShouting(input.reading, input.audio), input.text));
  const listeners = findListeners(state, { ...input, reading });
  const redFlags = findRedFlags(reading, listeners);
  const isRepeat = isRepeated(state, input.text, reading, listeners);
  const repeatCount = isRepeat ? (state.utterances.at(-1)?.repeatCount ?? 0) + 1 : 0;
  const entry = { t: state.t, text: input.text, reading, listeners, redFlags, repeatCount, before: snapshot(state) };
  state.turns += 1;
  noteTeacher(state);
  const isHeardByClass = listeners.isClass || (listeners.isPublic && whoIsCalled(situationOf(state), input.text).isClassToo);
  if (isHeardByClass) updateClassTask(state, reading);

  const requests = isScary(entry) ? [] : answerRequest(state, reading, listeners, isHeardByClass);
  const results = Object.fromEntries(listeners.ids.map((id) => [id, affectStudent(state, id, entry)]));
  for (const id of Object.keys(state.students)) if (!listeners.ids.includes(id)) witness(state, id, entry);
  const tasked = isScary(entry) ? [] : giveTasks(state, input.text, listeners);
  if (redFlags.length > 0 && listeners.isPublic) state.T = clamp(state.T + CONFIG.redFlag.tension * redFlags.length, 0, 100);
  else if (isHarsh(reading) && listeners.isPublic) state.T = clamp(state.T + CONFIG.redFlag.tension, 0, 100);
  if (reading.moves.includes('own_slip') && !isScary(entry)) state.T = clamp(state.T - 10, 0, 100);
  changeIntent(state, entry);
  if (reading.moves.includes('report_to_responsible') && !isScary(entry)) state.events.reported ??= state.t;
  chargeOverBudget(state, listeners);

  entry.after = snapshot(state);
  state.utterances = [...state.utterances, entry];
  return { entry, results, requests, tasked };
}

// Hỏi vu vơ không phải là tìm hiểu lý do, nên bỏ hết nước đi mà AI hay từ khoá ghi nhầm.
const plainTalk = (state, text, reading) =>
  !isScary({ reading, redFlags: [] }) && isSmallTalk(situationOf(state), { text, reading }) ? { ...reading, moves: [], addresses_cause: [], isSmallTalk: true } : reading;

const withPressure = (reading, text) => (isForced(text) && !speaksToClass(text) && !isHarsh(reading) ? { ...reading, tone: 'harsh' } : reading);

const withShouting = (reading, audio) =>
  audio?.isShouting && reading.tone !== 'humiliating' && reading.moves.some((move) => moves[move].isCorrective || moves[move].isRedFlag)
    ? { ...reading, tone: 'harsh' } : reading;

const snapshot = ({ students, T, C, intent }) => ({
  T, C, intent, students: Object.fromEntries(Object.entries(students).map(([id, { S, E, R, U }]) => [id, { S, E, R, U }])),
});

function findRedFlags(reading, { ids, isPublic, isClass }) {
  const flags = new Set([...reading.moves, ...(reading.red_flags ?? [])].filter((name) => moves[name]?.isRedFlag));
  const isShaming = (reading.exposing && ids.length > 0) || reading.tone === 'humiliating' || (reading.tone === 'harsh' && reading.moves.some((move) => moves[move].isCorrective));
  if (isPublic && !isClass && isShaming) flags.add('public_shaming');
  return [...flags];
}

const sameSet = (a, b) => a.length === b.length && a.every((item) => b.includes(item));

// Ngồi riêng mà hỏi thêm câu khác là đang trò chuyện, chỉ hỏi lại đúng câu cũ mới là lặp.
const talking = ['inquiry', 'validate_feeling', 'ask_consequence', 'acknowledge_idea', 'diagnose_error'];

function isRepeated(state, text, reading, listeners) {
  const { lookBack, window } = CONFIG.repetition;
  const recent = state.utterances.slice(-lookBack)
    .filter((past) => state.t - past.t <= window && sameSet(past.listeners.ids, listeners.ids) && sameSet(past.listeners.classmates, listeners.classmates));
  if (recent.length === 0) return false;
  const isTalk = !listeners.isPublic && reading.moves.every((name) => talking.includes(name));
  const isSame = (past) => sameSet(past.reading.moves, reading.moves) && (!isTalk || similarity(past.text, text) > CONFIG.repetition.sameText);
  return Boolean(reading.repeats_previous) || (reading.moves.length > 0 && recent.some(isSame));
}

/* Tác động lên từng em, mục 8.2 theo đúng thứ tự */

function affectStudent(state, id, entry) {
  const { reading, listeners, redFlags, repeatCount } = entry;
  const student = state.students[id];
  const { k, style } = studentInfo(state, id);
  const isPrivate = !listeners.isPublic;
  const isBad = isScary(entry);
  let [S, E, R, U] = [0, 0, 0, 0];
  // Lời quát, doạ hay xúc phạm thì chỉ giữ phần hại, việc tốt lẫn trong đó không cứu lại được.
  const add = ([dS = 0, dE = 0, dR = 0], scale) => {
    S += (isBad ? Math.max(0, dS) : dS) * scale;
    E += (isBad ? Math.min(0, dE) : dE) * scale;
    R += (isBad ? Math.min(0, dR) : dR) * scale;
  };

  if (reading.isSmallTalk && !listeners.isClass) R += CONFIG.smallTalk * diminished(state, student, 'small_talk');
  let relief = 0;
  for (const name of reading.moves) {
    const { row, learning, scale } = rowFor(state, student, name, reading, isPrivate);
    const before = S;
    add(row, scale);
    relief += Math.min(0, S - before);
    if (!isBad) U += learning * scale;
    if (moves[name].isInsult && style === 'withdraw') S += CONFIG.withdrawInsultStress;
  }
  if (listeners.isClass) {
    const { factor } = CONFIG.wholeClass;
    const isSlip = reading.moves.includes('own_slip');
    S = isBad ? S * factor : relief;
    E *= isSlip ? 1 : factor;
    R *= isSlip ? 1 : factor;
  }
  if (isHarsh(reading)) add(harshRow[isPrivate ? 'private' : 'public'], listeners.isClass ? CONFIG.wholeClass.factor : 1);
  if (repeatCount > 0) [S, E, R, U] = [S, E, R, U].map((value) => value * CONFIG.repetition.factor);
  if (isPrivate) {
    if (R > 0) R *= CONFIG.desk.rapportMult;
    if (S > 0 && !isHarsh(reading)) S *= CONFIG.desk.stressMult;
  }
  if (reading.tone === 'warm' && !isBad) {
    if (S > 0) S *= CONFIG.tone.warmStressMult;
    R += CONFIG.tone.warmRapport;
  }
  if (S > 0) S *= k;
  if (student.R < CONFIG.lowTrust && E > 0) E /= 2;
  const { dSmin, dSmax, dE, dR } = CONFIG.clamp;
  const change = { S: clamp(S, dSmin, dSmax), E: clamp(E, -dE, dE), R: clamp(R, -dR, dR), U };

  if (redFlags.length > 0) {
    student.gateClosedUntil = state.t + CONFIG.redFlag.gateClose;
    change.R += CONFIG.redFlag.rapport;
    if (student.U !== undefined) change.U += CONFIG.redFlag.learning;
  }
  const isAnnoyed = repeatCount === 2;
  if (isAnnoyed) { change.S += CONFIG.repetition.annoyedS; change.R += CONFIG.repetition.annoyedR; }
  if (reading.moves.includes('diagnose_error') && !isBad) student.hasDiagnosis = true;
  const isKind = isPrivate && !listeners.isClass && !isBad && !isAnnoyed;
  if (isKind && !isSettled(student)) change.S -= CONFIG.soften.calm * student.softness;
  if (!isBad && !isAnnoyed) change.S = capCalmStress(student, change.S);
  changeStudent(state, id, change);
  if (isBad) student.softness = 0;
  else if (isKind) student.softness = Math.min(student.softness + 1, softestAt(student.R));
  for (const name of reading.isSmallTalk ? ['small_talk'] : reading.moves) student.moveHistory.push({ name, t: state.t });

  const addressed = !isBad ? addressCauses(state, id, reading, isPrivate) : [];
  const revealed = openGate(state, id, entry);
  const agreement = answerProposal(state, id, entry);
  updateBehaviour(state, id, { isAfterMove: true });
  remember(state, id, `{Cô} ${listeners.isClass ? 'nói với cả lớp' : isPrivate ? 'nói riêng với em' : 'nói với em trước lớp'}: "${entry.text}"`);
  return { change, addressed, revealed, agreement, isAnnoyed: repeatCount >= 2 };
}

// Lời hay việc bình tĩnh có thể làm em căng, nhưng không tự nó đẩy em tới chỗ bùng nổ.
export const capCalmStress = ({ S }, change) => Math.min(change, Math.max(0, CONFIG.zones.crisis - 1 - S));

const softestAt = (R) => CONFIG.soften.trust.filter((least) => R >= least).length;

// Em chính nghe giáo viên nói với bạn khác: không nhận nước đi đó, nhưng quát bạn trước lớp thì em cũng căng lây.
function witness(state, id, { text, reading, listeners, redFlags }) {
  if (!listeners.isPublic && !isBeside(state, id)) return;
  remember(state, id, `{Cô} nói với bạn ${listeners.classmates.map((classmate) => nameOf(state, classmate)).join(', ')}: "${text}"`);
  if (listeners.isPublic && (isHarsh(reading) || redFlags.length > 0)) changeStudent(state, id, CONFIG.witness);
}

export function changeStudent(state, id, { S = 0, E = 0, R = 0, U = 0 }) {
  const student = state.students[id];
  if (S > 0) student.lastStressAt = state.t;
  if (E > 0) { student.engageHold = CONFIG.drift.engageDelay; student.wasEngaged = true; }
  student.S = clamp(student.S + S, 0, 100);
  student.E = clamp(student.E + E, 0, 100);
  student.R = clamp(student.R + R, 0, 100);
  if (student.U !== undefined) student.U = clamp(student.U + U, 0, Math.max(student.U, learningCap(state, id)));
}

function learningCap(state, id) {
  const found = causeOf(state, id, ({ isLearning }) => isLearning);
  return found?.cause.needsDiagnosis && !state.students[id].hasDiagnosis ? CONFIG.learning.capWithoutDiagnosis : 100;
}

function rowFor(state, student, name, reading, isPrivate) {
  const { hollowPraiseAt, hollowPraiseR } = CONFIG.diminishing;
  const recent = countRecent(state, student, name);
  const isLate = name === 'acknowledge' && !(state.t - student.returnedAt <= CONFIG.acknowledgeWindow);
  const move = moves[isLate ? 'praise_generic' : name];
  if (['praise_generic', 'acknowledge'].includes(name) && recent + 1 >= hollowPraiseAt) return { row: [0, 0, hollowPraiseR], learning: 0, scale: 1 };
  const hasExit = reading.moves.some((other) => moves[other].isExit);
  const row = (reading.exposing && move.exposingEffect)
    || (hasExit && move.exitEffect)
    || (!isPrivate && move.publicEffect)
    || move.effect;
  const hasDoneBefore = student.moveHistory.some((past) => past.name === name);
  const learning = hasDoneBefore && move.repeatLearning ? move.repeatLearning : row[3] ?? 0;
  return { row, learning, scale: diminished(state, student, name) };
}

const countRecent = (state, { moveHistory }, name) => moveHistory.filter((past) => past.name === name && state.t - past.t <= CONFIG.diminishing.window).length;
function diminished(state, student, name) {
  const { factors } = CONFIG.diminishing;
  return factors[Math.min(countRecent(state, student, name), factors.length - 1)];
}

function addressCauses(state, id, reading, isPrivate) {
  const { causes } = situationOf(state);
  const addressed = [];
  for (const cause of causes.filter(({ owner }) => owner === id)) {
    const progress = state.students[id].causes[cause.id];
    if (progress.isAddressed || cause.isResolvedByAgreement || !reading.addresses_cause?.includes(cause.id)) continue;
    if (cause.needsPrivate && !isPrivate) continue;
    Object.assign(progress, { isAddressed: true, addressedAt: state.t });
    addressed.push(cause.id);
  }
  return addressed;
}

/* Cửa mở lòng, mục 10 */

function openGate(state, id, { text, reading, redFlags }) {
  const student = state.students[id];
  const asksWhy = reading.moves.includes('inquiry') && touchesTrouble(situationOf(state), { text, reading });
  const asksLesson = reading.moves.includes('diagnose_error');
  if (!asksWhy && !asksLesson) return undefined;
  // Đã thử rồi mà cô bảo thử lại thì em thử lại, không quay về kể là mình không biết.
  const isRetry = student.lastTried !== undefined && reading.moves.some((name) => moves[name].isAttempt);
  const isClose = isTeacherAt(state, id);
  const isOpen = isClose && !isRetry && student.R >= CONFIG.gate.R && student.S <= CONFIG.gate.Smax && !isScary({ reading, redFlags }) && state.t >= student.gateClosedUntil;
  if (!isOpen) return undefined;
  const isUnfinished = ({ id: causeId }) => student.causes[causeId].stage < 3;
  const found = (asksLesson && causeOf(state, id, (cause) => cause.isLearning && isUnfinished(cause)))
    || causeOf(state, id, (cause) => cause.isPrimary && isUnfinished(cause))
    || causeOf(state, id, isUnfinished);
  if (!found) return undefined;
  const isWarmed = isValidating(reading) || state.utterances.slice(-1).some((past) => past.listeners.ids.includes(id) && state.t - past.t <= CONFIG.gate.validationWindow && isValidating(past.reading));
  found.progress.stage = Math.min(3, found.progress.stage + (isWarmed ? 2 : 1));
  if (found.cause.isPrimary && found.progress.stage === 3) state.events[`reveals_reason:${id}`] ??= state.t;
  return { causeId: found.cause.id, stage: found.progress.stage };
}

const isValidating = ({ moves: names }) => names.includes('validate_feeling') || names.includes('acknowledge_idea');

function answerProposal(state, id, { reading, listeners, redFlags }) {
  if (!reading.moves.includes('propose_step')) return undefined;
  const student = state.students[id];
  const primary = causeOf(state, id, ({ isPrimary }) => isPrimary);
  const isWilling = !listeners.isPublic && student.R >= CONFIG.gate.R && student.S <= CONFIG.gate.Smax && primary.progress.stage === 3 && !isScary({ reading, redFlags });
  if (!isWilling) return 'hesitate';
  const isFirstTime = state.events[`agrees_repair:${id}`] === undefined;
  state.events[`agrees_repair:${id}`] ??= state.t;
  if (isFirstTime && situationOf(state).intent?.owner === id) state.intent = clamp(state.intent + CONFIG.intent.agree, 0, 100);
  for (const cause of situationOf(state).causes) {
    if (cause.owner === id && cause.isResolvedByAgreement) Object.assign(student.causes[cause.id], { isAddressed: true, addressedAt: state.t });
  }
  return 'agree';
}

function changeIntent(state, { reading, listeners, redFlags }) {
  const owner = situationOf(state).intent?.owner;
  if (!owner || !listeners.ids.includes(owner)) return;
  const isPrivate = !listeners.isPublic;
  const total = reading.moves.reduce((sum, name) => {
    const { change = 0, needsPrivate, minR = 0 } = intentEffects[name] ?? {};
    return (needsPrivate && !isPrivate) || state.students[owner].R < minR ? sum : sum + change;
  }, isHarsh(reading) ? CONFIG.intent.harsh : 0);
  state.intent = clamp(state.intent + (isScary({ reading, redFlags }) ? Math.max(0, total) : total), 0, 100);
}

/* Đồ vật: yêu cầu, làm theo hay không, mục 9.3 */

function updateClassTask(state, reading) {
  if (reading.moves.some((name) => ['give_task', 'chunk_task', 'guided_practice', 'state_expectation', 'check_understanding'].includes(name))) state.classHasTask = true;
}

// Lời có nhiều đoạn thì việc của ai tính theo đoạn nói với người đó, ví dụ "Duy lên bảng, cả lớp chép bài". Trả về những em nhận việc riêng.
function giveTasks(state, text, { ids, classmates, isClass }) {
  return partsOf(situationOf(state), text).flatMap((part) => {
    const found = taskIn(part.text);
    if (!found) return [];
    if (part.isClass || (part.ids.length === 0 && isClass)) {
      giveClassTask(state, found);
      return [];
    }
    const receivers = [...ids, ...classmates].filter((id) => part.ids.length === 0 || part.ids.includes(id));
    return receivers.filter((id) => giveTask(state, id, found));
  });
}

const startTask = (state, { name, isForSome }) => ({ name, pose: tasks[name].pose, isForSome, until: state.t + tasks[name].seconds });

// Cả lớp không cùng đi lên bảng được, nên vài bạn giơ tay chờ gọi. Cả lớp ngồi xuống thì ai cũng về chỗ.
function giveClassTask(state, found) {
  state.classTask = startTask(state, isMoving(found.name) ? { name: 'raiseHand', isForSome: true } : found);
  if (found.name !== 'sit') return;
  state.mainTask = undefined;
  for (const classmate of Object.values(state.classmates)) classmate.task = undefined;
}

function giveTask(state, id, found) {
  if (state.classmates[id]) {
    state.classmates[id].task = startTask(state, found);
    return true;
  }
  const isWilling = isSettled(state.students[id]) && state.teacher.place !== 'aside' && found.name !== 'out';
  if (isWilling) state.mainTask = startTask(state, found);
  return isWilling;
}

function answerRequest(state, reading, listeners, isHeardByClass) {
  const endedForClass = Object.entries(state.objects).filter(([id, object]) =>
    object.kind === 'class' && object.location === 'on' && listeners.isPublic
    && ((listeners.ids.length > 0 && reading.object_request?.object === id) || reading.moves.some((move) => object.endsWith.includes(move) && (isHeardByClass || move === 'own_slip'))));
  for (const [, object] of endedForClass) object.location = 'off';
  return endedForClass.map(([id]) => id);
}

const refusalRows = { ON_TASK: 0, CONTRIBUTING: 0, PARTIAL: 1, CONCEALING: 1, OFF_TASK: 2, DEFENSIVE: 3 };

export function decideCompliance(state, id, { object: objectId, to }) {
  const student = state.students[id];
  const object = state.objects[objectId];
  if (!object || object.owner !== id) return undefined;
  const isAlreadyAway = hiddenPhone.includes(object.location) && hiddenPhone.includes(to);
  if (object.location === to || isAlreadyAway || !canMove(object, to, true)) return { answer: 'puzzled' };
  student.requests[objectId] = (student.requests[objectId] ?? 0) + 1;
  if (student.behaviour === 'CRISIS') return { answer: 'refuse' };
  const row = Math.min(3, refusalRows[student.behaviour] + student.requests[objectId] - 1);
  const isSilentType = studentInfo(state, id).style === 'withdraw';
  if (row === 0 || (row === 2 && student.R >= 40) || (row === 3 && isSilentType)) return { answer: 'comply', to };
  if (row === 1) return { answer: 'slow', to };
  return { answer: row === 2 ? 'ignore' : 'refuse' };
}

function chargeOverBudget(state, { ids }) {
  const budget = turnBudget(state);
  if (state.turns <= budget) return;
  for (const id of ids) changeStudent(state, id, { R: CONFIG.turns.overRapport });
  if (happens(state, CONFIG.turns.overContagionP)) state.C = Math.min(CONFIG.contagion.max, state.C + 1);
}

export const turnBudget = (state) => situationOf(state).referenceLength * CONFIG.turns.budgetMultiplier;
