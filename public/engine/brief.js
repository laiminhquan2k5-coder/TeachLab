// Bản tóm tắt gửi cho AI đóng vai, mục 14.2. Chỉ có chữ, không gửi con số.
import { locationNames } from './objects.js';
import { causeText } from './situations.js';
import { isBeside, isStirring, nameOf, situationOf, taskOf } from './state.js';
import { asksForVietnamese } from './tasks.js';

const band = (value, edges, names) => names[edges.filter((edge) => value > edge).length];
const stressWords = (S) => band(S, [20, 40, 60, 80], ['thoải mái', 'hơi căng', 'căng', 'rất căng', 'mất kiểm soát']);
const engagementWords = (E) => band(E, [20, 40, 55, 75], ['không để tâm tới bài', 'lơ đãng', 'làm cho có', 'đang làm bài', 'hăng hái']);
const trustWords = (R) => band(R, [20, 40, 55, 75], ['không tin giáo viên', 'dè chừng giáo viên', 'tạm tin giáo viên', 'tin giáo viên', 'rất tin giáo viên']);

const MAX_WORDS = { reveal: 30, signal: 18, partner: 12, curt: 8 };
// Ngoài câu tiếng Anh, em chỉ kịp thêm một lời ngắn, để không đọc sang câu cô chưa xin.
const WORDS_AROUND_ATTEMPT = 15;
const countWords = (lines) => lines.join(' ').split(/\s+/).length;

export function makeBrief(state, effect) {
  const { studentId, trigger, reaction, options = [reaction], allowed = ['gesture', 'none'], reveal, attempt, withPartner = false, isRepeating = false } = effect;
  const about = state.classmates[studentId] ? classmateBrief(state, studentId) : studentBrief(state, studentId, reveal);
  const last = state.utterances.at(-1);
  const isAnswering = trigger === 'utterance' && last;
  const isPublic = isAnswering ? last.listeners.isPublic : !isBeside(state, studentId);
  const isToMe = isAnswering && (about.isClassmate ? last.listeners.classmates.includes(studentId) : !last.listeners.isClass);
  return {
    trigger, situationId: state.situationId, language: isAnswering && asksForVietnamese(last.text) ? 'vi' : state.language, studentId, ...about, reaction, reactionOptions: options,
    attempt: attempt?.items,
    world: {
      teacherPosition: teacherPositionFor(state, studentId),
      channel: isPublic ? 'cả lớp nghe thấy' : 'riêng',
      objects: Object.values(state.objects).map(({ name, location }) => `${name}: ${locationNames[location]}`),
      atmosphere: state.T > 60 ? 'cả lớp im phăng phắc, căng thẳng' : state.C >= 2 ? 'lớp ồn, mất tập trung' : 'lớp bình thường',
    },
    allowedActions: allowed,
    teacherUtterance: isAnswering ? { text: last.text, isToMe, tone: last.reading.tone, isRepeating } : undefined,
    task: taskOf(state, studentId), lastGesture: (state.classmates[studentId] ?? state.students[studentId]).lastGesture,
    // Bảo nói lại thì lặp câu cũ là đúng.
    ...(attempt ? { avoidLines: [] } : {}),
    withPartner, maxWords: attempt ? countWords(attempt.items) + WORDS_AROUND_ATTEMPT : MAX_WORDS[reaction] ?? 15,
  };
}

function studentBrief(state, id, reveal) {
  const { S, E, R, behaviour, memory, lastLines } = state.students[id];
  return { innerState: `${stressWords(S)}, ${engagementWords(E)}, ${trustWords(R)}`, behaviour, reveal: revealFor(state, id, reveal), memory, avoidLines: lastLines };
}

// Bạn khác không có chuyện riêng, và không được nói lộ chuyện của em chính.
function classmateBrief(state, id) {
  const { isUpset, lines } = state.classmates[id];
  const [innerState, behaviour] = isUpset ? ['rất căng, lơ đãng, dè chừng giáo viên', 'DEFENSIVE']
    : isStirring(state, id) ? ['thoải mái, không để tâm tới bài, tạm tin giáo viên', 'OFF_TASK'] : ['thoải mái, đang làm bài, tin giáo viên', 'ON_TASK'];
  const forbiddenTerms = situationOf(state).causes.flatMap(({ revealTerms }) => [...revealTerms[2], ...revealTerms[3]]);
  const heard = state.utterances.slice(-4, -1).filter(({ listeners }) => listeners.isPublic || listeners.classmates.includes(id));
  return { isClassmate: true, innerState, behaviour, reveal: { maySay: 'nothing', forbiddenTerms }, memory: heard.map(({ text, listeners }) => `{Cô} nói ${listeners.isPublic ? 'trước lớp' : 'riêng với em'}: "${text}"`), avoidLines: lines };
}

function teacherPositionFor(state, id) {
  const { place, studentId } = state.teacher;
  if (place === 'front') return 'trên bục giảng';
  if (place === 'aside') return 'ngoài cửa lớp, chỉ có hai người';
  return isBeside(state, id) ? 'ngay cạnh bàn em' : `ở bàn của ${nameOf(state, studentId)}`;
}

function revealFor(state, studentId, reveal) {
  const { causes } = situationOf(state);
  const forbiddenTerms = causes.filter(({ owner }) => owner === studentId).flatMap(({ id, revealTerms }) => {
    const { stage } = state.students[studentId].causes[id];
    return [2, 3].filter((level) => level > stage).flatMap((level) => revealTerms[level]);
  });
  if (!reveal) return { maySay: 'nothing', forbiddenTerms };
  if (reveal.ideas) return { maySay: 'plain', ideas: reveal.ideas, forbiddenTerms };
  const cause = causeText(causes.find(({ id }) => id === reveal.causeId), state.language);
  const ideas = { 1: cause.signals, 2: [cause.stage2], 3: [cause.stage3] }[reveal.stage];
  return { maySay: { 1: 'hint', 2: 'close', 3: 'plain' }[reveal.stage], ideas, forbiddenTerms };
}

