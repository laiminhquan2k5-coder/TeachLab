import { callBackPhrases, fallbackResponses, noticedReply, personalReplies, tellsStudents, wholeClass } from './content/fallback.js';

const capitalize = (word) => word[0].toUpperCase() + word.slice(1);

export const withoutMarks = (text) => text.normalize('NFD').replace(/\p{M}/gu, '').replaceAll('đ', 'd').replaceAll('Đ', 'D');

export function fillAddress(text, address) {
  return text.replaceAll('{cô}', address).replaceAll('{Cô}', capitalize(address));
}

// "Cô vỗ tay" và "vỗ tay" gõ vào ô việc làm là cùng một việc của giáo viên.
export const readGesture = (typed) => capitalize(typed.replace(/^(?:tôi|mình|giáo viên|(?:cô|thầy)(?: giáo)?)\s+/iu, ''));

export function offlineReply(session, action) {
  const { scenario, address, students } = session;
  const response = findResponse(session, action);
  const named = findNamedStudents(session, action);
  const reactions = answerWhenNamed(session, action, response, named, pickVariant(session, response.variants));
  const speakingOrder = Object.entries(reactions).sort(([a], [b]) => (b === scenario.lead.id) - (a === scenario.lead.id));
  const replies = speakingOrder.map(([studentId, [line, pose, mood, focusChange, cooperationChange]]) => ({
    studentId, line: fillAddress(line, address), pose, mood, focusChange, cooperationChange,
  }));
  const canAnswer = ({ studentId }) =>
    students[studentId].pose !== 'leave' || named.includes(studentId) || isCallingBack(action, address);
  return { replies: expandOthers(replies, scenario).filter(canAnswer), assessment: buildAssessment(session, response, action) };
}

export const isCallingBack = (action, address) => Boolean(findOrder(callBackPhrases, action, address));

export function expandOthers(replies, { students }) {
  const others = replies.find(({ studentId }) => studentId === 'others');
  if (!others) return replies;
  const named = replies.filter((reply) => reply !== others);
  const rest = students.filter(({ id }) => !named.some(({ studentId }) => studentId === id));
  return [...named, ...rest.map(({ id }) => ({ ...others, studentId: id, line: '' }))];
}

function findNamedStudents({ scenario, address }, { text }) {
  if (scenario.actions.some((quickAction) => quickAction.text === text)) return [];
  return scenario.students.filter(({ name }) => findPhrase(name, text, address) || hasPlainName(name, text)).map(({ id }) => id);
}

// Em nào được gọi tên thì phải lên tiếng, hoặc làm đúng việc được giao. Nếu câu soạn sẵn chưa có lời cho em đó thì dùng câu riêng của em.
function answerWhenNamed({ address }, action, { id: responseId, assessment, named: ownReactions }, named, reactions) {
  const hasLine = (id) => Boolean(reactions[id]?.[0]);
  if (named.length === 0 || (!ownReactions && named.every(hasLine))) return reactions;
  const isScolding = ['unfit', 'watch'].includes(assessment?.verdict);
  const tone = isScolding ? 'scolded' : ['praise', 'acknowledge', 'clap'].includes(responseId) ? 'praised' : 'called';
  const answer = (id) => {
    if (ownReactions) return hasLine(id) ? reactions[id] : ownReactions[id] ?? ownReactions.others;
    return action.kind === 'gesture' && tone === 'called' ? noticedReply : personalReplies[id][tone];
  };
  const isForEveryone = ownReactions && findPhrase(wholeClass, action.text, address);
  const joinsIn = ([id, [line, pose]]) => !named.includes(id) && !line && (pose === 'clap' || isForEveryone);
  return Object.fromEntries([...named.map((id) => [id, answer(id)]), ...Object.entries(reactions).filter(joinsIn)]);
}

function findResponse({ scenario, address }, action) {
  const responses = fallbackResponses[scenario.id];
  const quickAction = scenario.actions.find(({ text }) => text === action.text);
  if (quickAction) return responses.find(({ id }) => id === quickAction.response);
  const matches = ({ phrases, isOrder, isGesture }) => {
    if (isGesture && action.kind !== 'gesture') return false;
    return isOrder ? findOrder(phrases, action, address) : findPhrase(phrases.join('|'), action.text, address);
  };
  return responses.find(matches) ?? responses.at(-1);
}

// Làm cử chỉ "đứng lên" là giáo viên đứng, còn "ra hiệu cho cả lớp đứng lên" mới là bảo các em.
function findOrder(phrases, { kind, text }, address) {
  if (kind === 'gesture' && !findPhrase(tellsStudents, text, address)) return undefined;
  return findPhrase(phrases.join('|'), text, address);
}

// Máy chép tiếng Anh hay bỏ dấu tên. Chỉ nhận khi viết hoa, trừ tiếng cười "Ha ha" và địa danh như "Ha Long".
function hasPlainName(name, text) {
  const plain = withoutMarks(name);
  return new RegExp(`(?<!\\p{L})${plain}(?!\\p{L}|\\s\\p{Lu}\\p{Ll}|[\\s,-]+${plain.toLowerCase()}(?!\\p{L}))`, 'u').test(text);
}

// \b của JavaScript không hiểu chữ có dấu, nên "im" sẽ khớp nhầm trong "tìm".
function findPhrase(phrase, text, address) {
  const anyApostrophe = fillAddress(phrase, address).replaceAll("'", "['’]");
  const pattern = new RegExp(`(?<!\\p{L})(?:${anyApostrophe})(?!\\p{L})`, 'iu');
  return text.normalize('NFC').match(pattern)?.[0];
}

function pickVariant({ scenario, students, turns }, [tense, ...calm]) {
  const { id, calmFrom } = scenario.lead;
  if (students[id].cooperation < calmFrom || calm.length === 0) return tense;
  return calm[turns.length % calm.length];
}

function buildAssessment({ address }, { phrases, assessment }, action) {
  if (!assessment) return null;
  return {
    ...assessment,
    quote: action.kind === 'speech' ? findPhrase(phrases.join('|'), action.text, address) : action.text,
    better: fillAddress(assessment.better, address),
  };
}
