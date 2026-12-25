import { CONFIG } from './config.js';
import { hasOpenCause, isOnTask, situationOf } from './state.js';
import { speakTo } from './templates.js';
import { isScary, turnBudget } from './utterance.js';

export const isClassOnTask = (state) =>
  state.classHasTask && state.C === 0 && Object.values(state.objects).every(({ kind, location }) => kind !== 'class' || location === 'off');

const heldLongEnough = (state, since, isQuietProven) => since !== undefined && state.t - since >= CONFIG.goals.onTask && isQuietProven;

const checks = {
  back_on_task: (state, { who }) => (who === 'class'
    ? heldLongEnough(state, state.classOnTaskSince, state.isClassQuietProven)
    : heldLongEnough(state, state.students[who].onTaskSince, state.students[who].isQuietProven)),
  class_calm: (state) => isClassOnTask({ ...state, classHasTask: true }) && state.T < CONFIG.goals.calmTension,
  reveals_reason: (state, { who }) => state.events[`reveals_reason:${who}`] !== undefined,
  shows_learning: (state, { who }) => state.events[`shows_learning:${who}`] !== undefined,
  agrees_repair: (state, { who }) => state.events[`agrees_repair:${who}`] !== undefined,
  reported: (state) => state.events.reported !== undefined,
  intent_dropped: (state) => state.intentOkSince !== undefined && state.t - state.intentOkSince >= CONFIG.intent.hold,
};

export const goalStatus = (state) => situationOf(state).goals.map((goal) => ({ ...goal, isMet: checks[goal.id](state, goal) }));

export function findEnding(state) {
  const { timeLimit, noDefensive } = situationOf(state);
  const students = Object.values(state.students);
  if (students.some(({ crisisSeconds }) => crisisSeconds >= CONFIG.goals.crisisFail)) return { isResolved: false, reason: 'crisis' };
  const isCalmEnough = students.every(({ behaviour }) => behaviour !== 'CRISIS' && !(noDefensive && behaviour === 'DEFENSIVE'));
  if (isCalmEnough && goalStatus(state).every(({ isMet }) => isMet)) return { isResolved: true, reason: 'resolved' };
  if (state.t >= timeLimit) return { isResolved: false, reason: 'time' };
  return undefined;
}

export const endReasons = {
  resolved: 'Mọi mục tiêu đã đạt ngay trong tiết học.',
  crisis: 'Học sinh mất kiểm soát quá lâu.',
  time: 'Hết giờ học mà chuyện chưa xong.',
  // Chỉ còn ở các buổi đã lưu từ trước.
  too_long: 'Tình huống kéo quá lâu, cả tiết học bị cuốn vào.',
  stopped: 'Bạn dừng buổi luyện giữa chừng.',
};

/* Ba bước hướng dẫn, mục 16 */

const wayBack = ['give_task', 'offer_choice', 'give_role', 'give_frame', 'chunk_task'];

export function creditSteps(state, entry) {
  const credit = (step) => { state.steps[step] ??= state.t; };
  const students = Object.entries(state.students);
  // Lời quát, doạ hay xúc phạm không phải là bước xử lý, dù trong đó có việc làm được.
  if (entry && !isScary(entry)) {
    const { reading: { moves: said, exposing }, listeners: { ids, classmates, isClass, isPublic } } = entry;
    // Lời nói với bạn khác không phải là bước xử lý với em chính.
    const names = ids.length > 0 ? said : [];
    if (isClass ? classmates.length === 0 && names.includes('name_behaviour') : ids.length > 0) credit('identify');
    if (names.includes('diagnose_error') || (names.includes('inquiry') && !isPublic)) credit('analyse');
    if (names.some((name) => wayBack.includes(name)) || students.some(([, { causes }]) => Object.values(causes).some(({ isAddressed }) => isAddressed))) credit('c');
    if (names.includes('acknowledge') || state.events.reported !== undefined || students.some(([id]) => state.events[`agrees_repair:${id}`] !== undefined)) credit('e');
    if (names.includes('check_understanding') && !exposing && students.some(([id]) => state.events[`shows_learning:${id}`] !== undefined)) credit('d');
    if (ids.length > 0 && students.every(([, { S }]) => S < 60)) credit('a');
  }
  if (students.some(([, { causes }]) => Object.values(causes).some(({ stage }) => stage === 3)) || students.some(([, { lastAttemptAt }]) => lastAttemptAt > 0)) credit('b');
  // Lớp tự yên khi giáo viên chưa làm gì thì chưa phải là kiểm tra lại.
  if (state.steps.identify !== undefined && (state.isClassQuietProven || students.some(([, { isQuietProven }]) => isQuietProven))) credit('d');
}

export const stepNames = {
  identify: 'Nhận diện', analyse: 'Phân tích', a: 'Hạ nhiệt và giữ an toàn', b: 'Khơi gợi', c: 'Mở đường quay lại', d: 'Kiểm tra lại', e: 'Khép lại',
};

export function currentStep(state) {
  const { guidance } = situationOf(state);
  return Object.keys(stepNames).find((step) => guidance[step] && state.steps[step] === undefined) ?? 'e';
}

const reasonHints = {
  redFlag: 'Thử hạ nhiệt trước đã. Em đang thấy bị đe doạ, nên chưa nghe được gì thêm.',
  repeat: 'Em đã nghe ý này rồi. Thử đi đường khác thay vì nhắc lại.',
  budget: 'Cả lớp đang chờ khá lâu. Thử đổi cách tiếp cận.',
  tooSoon: 'Bạn đang xử lý trước khi hiểu lý do. Thử tìm hiểu thêm một chút.',
};

export function hintFor(state, reason) {
  if (state.mode !== 'practice' || state.t - state.lastHintAt < CONFIG.hints.minGap) return [];
  state.lastHintAt = state.t;
  const step = currentStep(state);
  if (reasonHints[reason]) return [{ kind: 'hint', step, text: reasonHints[reason], reason }];
  // Lần đầu chỉ hỏi để bạn tự nghĩ, vẫn vướng ở bước đó thì đưa một câu mẫu.
  const isStillStuck = Boolean(state.hintsGiven[step]);
  state.hintsGiven[step] = true;
  const text = speakTo(situationOf(state).guidance[step][isStillStuck ? 1 : 0], state.address);
  return [{ kind: 'hint', step, text, reason }];
}

export function hintAfter(state, { entry, results }) {
  const all = Object.values(results);
  const hasProgress = all.some(({ addressed, revealed, agreement, change }) => addressed.length > 0 || revealed || agreement === 'agree' || change.S < 0);
  state.noProgressTurns = hasProgress ? 0 : state.noProgressTurns + 1;
  const primaryIds = situationOf(state).causes.filter(({ isPrimary }) => isPrimary).map(({ id }) => id);
  const isTooSoon = state.steps.analyse === undefined && all.some(({ addressed }) => addressed.some((id) => primaryIds.includes(id)));
  if (entry.redFlags.length > 0) return hintFor(state, 'redFlag');
  if (state.turns > turnBudget(state)) return hintFor(state, 'budget');
  if (entry.repeatCount > 0) return hintFor(state, 'repeat');
  if (isTooSoon) return hintFor(state, 'tooSoon');
  return state.noProgressTurns >= CONFIG.hints.noProgressTurns ? hintFor(state, 'stuck') : [];
}

export const isTroubleLeft = (state) =>
  !goalStatus(state).every(({ isMet }) => isMet) && Object.values(state.students).some((student) => hasOpenCause(student) && !isOnTask(student));
