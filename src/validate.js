import { moods, poses } from '../public/content/scenarios.js';

const MAX_CHANGE = 25;
const MAX_LINE_LENGTH = 200;
const verdicts = ['fit', 'watch', 'unfit'];

export class InvalidAnswer extends Error {}

function check(condition, message) {
  if (!condition) throw new InvalidAnswer(message);
}

function limitChange(value) {
  check(Number.isFinite(value), `mức thay đổi không phải số: ${value}`);
  return Math.round(Math.min(MAX_CHANGE, Math.max(-MAX_CHANGE, value)));
}

// Mỗi dòng của AI có dạng: id | pose | mood | đổi tập trung | đổi hợp tác | lời nói
export function parseReplyLine(text, scenario) {
  const [studentId, pose, mood, focusChange, cooperationChange, ...words] = text.split('|').map((field) => field.trim());
  check(cooperationChange !== undefined, `dòng thiếu phần: ${text}`);
  return checkReply({
    studentId: studentId.toLowerCase(), pose, mood,
    focusChange: Number(focusChange), cooperationChange: Number(cooperationChange), line: withoutStageDirections(words.join('|')),
  }, scenario);
}

// AI đôi khi tả cử chỉ trong ngoặc, ví dụ (cười), mà lời nói thì sẽ được đọc thành tiếng.
const withoutStageDirections = (words) => words.replace(/\([^)]*\)/g, '').replace(/\s+/g, ' ').trim();

export function checkReply({ studentId, line, pose, mood, focusChange, cooperationChange }, scenario) {
  const isKnown = studentId === 'others' || scenario.students.some(({ id }) => id === studentId);
  check(isKnown, `học sinh lạ: ${studentId}`);
  check(line.length <= MAX_LINE_LENGTH, `lời nói của ${studentId} quá dài`);
  check(Object.hasOwn(poses, pose), `tư thế lạ: ${pose}`);
  check(Object.hasOwn(moods, mood), `tâm trạng lạ: ${mood}`);
  return {
    studentId, line, pose, mood,
    focusChange: limitChange(focusChange),
    cooperationChange: limitChange(cooperationChange),
  };
}

// Trả về null khi nhận xét dẫn sai điều luật hoặc trích sai lời giáo viên.
export function checkAssessment(answer, scenario, action) {
  const { verdict, ruleId, quote, reason, better } = answer;
  const isGrounded =
    verdicts.includes(verdict) &&
    scenario.ruleIds.includes(ruleId) &&
    typeof quote === 'string' && quote.trim() !== '' &&
    normalize(action.text).includes(normalize(quote)) &&
    typeof reason === 'string' && reason.trim() !== '' &&
    typeof better === 'string';
  return isGrounded ? { verdict, ruleId, quote, reason, better } : null;
}

const normalize = (text) => text.normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim();
