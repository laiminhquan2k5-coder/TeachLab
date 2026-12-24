import { moods, poses } from '../public/content/scenarios.js';
import { withoutMarks } from '../public/offline.js';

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
// AI đôi khi viết thiếu pose hoặc mood, hoặc ghi tư thế vào ô mood, khi đó vẫn giữ lời nói của em.
export function parseReplyLine(text, scenario) {
  const [name, ...fields] = text.split('|').map((field) => field.trim());
  const labels = [];
  while (labels.length < 2 && fields.length && !isNumber(fields[0])) labels.push(fields.shift());
  const [focusChange, cooperationChange, ...words] = fields;
  check(cooperationChange !== undefined, `dòng thiếu phần: ${text}`);
  const hasOnlyMood = labels.length === 1 && Object.hasOwn(moods, labels[0]);
  const [pose, mood] = hasOnlyMood ? ['', labels[0]] : labels;
  const isPoseAsMood = Object.hasOwn(poses, mood) && !Object.hasOwn(moods, mood);
  return checkReply({
    studentId: toStudentId(name), pose: pose || 'attentive', mood: isPoseAsMood || !mood ? 'neutral' : mood,
    focusChange: Number(focusChange), cooperationChange: Number(cooperationChange),
    line: withoutOuterQuotes(withoutStageDirections(words.join(' '))),
  }, scenario);
}

const isNumber = (field) => field !== '' && Number.isFinite(Number(field));

const toStudentId = (name) => withoutMarks(name).toLowerCase().replace(/[^a-z]/g, '');

// AI đôi khi tả cử chỉ trong ngoặc, ví dụ (cười), mà lời nói thì sẽ được đọc thành tiếng.
const withoutStageDirections = (words) => words.replace(/\([^)]*\)/g, '').replace(/\s+/g, ' ').trim();

const withoutOuterQuotes = (words) => words.replace(/^(?:"([^"]*)"|“([^”]*)”)$/, '$1$2').trim();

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
    typeof quote === 'string' && onlyWords(quote) !== '' &&
    ` ${onlyWords(action.text)} `.includes(` ${onlyWords(quote)} `) &&
    typeof reason === 'string' && reason.trim() !== '' &&
    typeof better === 'string';
  return isGrounded ? { verdict, ruleId, quote, reason, better } : null;
}

const onlyWords = (text) => text.normalize('NFC').toLowerCase().replace(/['’]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
