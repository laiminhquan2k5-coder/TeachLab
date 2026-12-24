import { moods, poses } from '../public/content/scenarios.js';
import { splitByLanguage } from './voice-language.js';

const RECENT_TURNS = 4;
const MAX_UNINVITED = 2;
const MAX_SUGGESTED = 3;
const MIN_CLEAR_WORDS = 3;

const words = (list) => new RegExp(`(?<!\\p{L})(?:${list})(?!\\p{L})`, 'iu');
const volunteer = words('em nào|bạn nào|ai(?!.* em)|who(?!.* you)|anyone|anybody');
const everyone = words("cả lớp|lớp mình|mình|chúng ta|các em|các bạn|mấy em|mỗi em|mỗi bạn|từng em|hai bạn|mọi người|everyone|everybody|class|guys|all of you|you all|we|let['’]s|your (?:books|notebooks|hands|eyes)|in pairs|in groups");
const oneStudent = words('em(?! ấy| đó| kia)|you|your');
const linkingStart = /^(?:thế|vậy|còn|and|so|then|why|how about|what about)(?!\p{L})/iu;
const MAX_SHORT_QUESTION_WORDS = 6;
// Địa danh có chữ trùng tên học sinh.
const places = /Hà Nội|Ha Noi|Ha Long|Hồ Chí Minh|Ho Chi Minh|Thái Lan|Hà Lan|Phần Lan|Châu (Âu|Á|Phi|Mỹ)|Khánh Hòa|nước Đức/giu;
// Tên đứng sau các chữ này là đang được nhắc tới, không phải đang được gọi.
const mentionBefore = '(?:cho|của|với|về|dặn|nghe|[Nn]hìn|như|bằng|hỏi|giúp|được|cùng|khen|cổ vũ|cạnh|theo|than|about|with|to|for|(?:be|just|more|not|look) like)(?: [Ee]m| [Bb]ạn)? ';

const askedForEnglish = words('(?:bằng|nói|sang|thử) tiếng Anh|in English');
const askedForVietnamese = words('(?:bằng|nói|sang|thử) tiếng Việt|in Vietnamese');
const languageRules = {
  en: 'Giáo viên muốn nghe tiếng Anh. Ai đáp giáo viên thì nói tiếng Anh đúng trình độ của mình, không dịch lại. Bạn bè nói với nhau vẫn bằng tiếng Việt.',
  vi: 'Giáo viên nói tiếng Việt. Các em đáp bằng tiếng Việt, chỉ dùng tiếng Anh khi đọc bảng hoặc làm bài.',
  mixed: 'Giáo viên nói xen hai thứ tiếng. Câu hỏi bằng tiếng nào thì đáp bằng tiếng đó.',
};

const splitSentences = (text) =>
  text.normalize('NFC').replace(places, '').split(/(?<=[.!?…])\s+|\n/).map((sentence) => sentence.trim()).filter(Boolean);
const countWords = (text) => text.match(/\p{L}[\p{L}\p{M}]*/gu)?.length ?? 0;

// Lời nói lẫn hai thứ tiếng thì tính theo câu hỏi cuối, không có câu hỏi thì theo câu cuối đủ dài.
export function teacherLanguage(text) {
  const sentences = splitSentences(text);
  const main = sentences.findLast((sentence) => sentence.endsWith('?')) ?? sentences.findLast((sentence) => countWords(sentence) >= MIN_CLEAR_WORDS) ?? text;
  const englishWords = splitByLanguage(main).filter(({ language }) => language === 'en').reduce((sum, part) => sum + countWords(part.text), 0);
  const share = englishWords / countWords(main);
  if (share >= 0.6) return 'en';
  return share >= 0.35 ? 'mixed' : 'vi';
}

function replyLanguage({ kind, text }) {
  if (kind !== 'speech' || askedForVietnamese.test(text)) return 'vi';
  return askedForEnglish.test(text) ? 'en' : teacherLanguage(text);
}

// Nhận cả tên không dấu viết hoa, vì phần nghe hay bỏ dấu khi giáo viên nói tiếng Anh.
function namePatterns({ students }, isGesture) {
  const spellings = students.flatMap(({ id, name }) => {
    const lowerCase = name.toLowerCase();
    return [name, id[0].toUpperCase() + id.slice(1), `^${lowerCase}`, `${lowerCase}(?= ơi)`];
  });
  const name = `(?:[Ee]m |[Bb]ạn )?(?:${spellings.join('|')})(?!\\p{L})`;
  const names = `${name}(?:(?:, | và | and | với )${name})*`;
  const before = isGesture ? '(?<!\\p{L})' : `(?<!\\p{L}|${mentionBefore})`;
  return {
    calledOut: new RegExp(`(?:^|, )${names}|${before}${names}(?= ơi|[,.!?…]|$)`, 'u'),
    called: new RegExp(before + names, 'u'),
  };
}

function idsIn(text, { students }) {
  const spoken = text.toLowerCase().match(/\p{L}+/gu);
  return spoken.map((word) => students.find(({ id, name }) => [id, name.toLowerCase()].includes(word))?.id).filter(Boolean);
}

// Câu hỏi cụt như "Vì sao?" hay "What color is it?" chỉ có nghĩa khi hỏi tiếp em vừa trả lời.
const isFollowUpQuestion = (sentence) =>
  sentence.endsWith('?') && (linkingStart.test(sentence) || sentence.split(/\s+/).length <= MAX_SHORT_QUESTION_WORDS);

// Gọi thẳng như "Lan ơi" hay "Thank you, Lan" được tính trước, còn lại lấy chữ chỉ người đứng sớm nhất trong câu.
function findCue(sentence, { calledOut, called }) {
  const names = calledOut.exec(sentence)?.[0];
  if (names) return { how: 'called', names };
  return Object.entries({ called, volunteer, everyone, oneStudent })
    .map(([how, pattern]) => ({ how, match: pattern.exec(sentence) }))
    .filter(({ match }) => match)
    .sort((a, b) => a.match.index - b.match.index)
    .map(({ how, match }) => ({ how, names: match[0] }))[0];
}

// askedBefore là em đang được hỏi, tức là người mà "em" và "you" chỉ tới.
function findAddressee(scenario, { kind, text }, askedBefore) {
  const isGesture = kind !== 'speech';
  const patterns = namePatterns(scenario, isGesture);
  const wholeClass = { how: 'everyone', ids: [] };
  let addressee = isGesture ? wholeClass : { how: 'unclear', ids: askedBefore };
  for (const sentence of splitSentences(text)) {
    const cue = findCue(sentence, patterns);
    const isToOne = ['called', 'followUp'].includes(addressee.how);
    if (cue?.how === 'called') addressee = { how: 'called', ids: idsIn(cue.names, scenario) };
    if (cue?.how === 'volunteer') addressee = wholeClass;
    if (cue?.how === 'everyone') addressee = isToOne ? { ...addressee, how: 'thenEveryone' } : wholeClass;
    if (cue?.how === 'oneStudent' && !isToOne) addressee = { how: 'followUp', ids: askedBefore };
    if (!cue && addressee.how === 'unclear' && isFollowUpQuestion(sentence)) addressee = { how: 'followUp', ids: askedBefore };
  }
  return addressee.ids.length > 0 ? addressee : wholeClass;
}

// Đi qua mọi lượt để biết em nào đang được hỏi, và em nào nói khi chưa được gọi.
function readHistory(scenario, turns) {
  let asked = [];
  const history = turns.map(({ action, replies }) => {
    const { ids } = findAddressee(scenario, action, asked);
    const speakers = replies.filter(({ line }) => line).map(({ studentId }) => studentId);
    if (ids.length > 0) asked = ids;
    else if (speakers.length > 0) asked = [speakers[0]];
    return { speakers, uninvited: speakers.filter((id) => !ids.includes(id)) };
  });
  return { asked, history };
}

export function readMoment(scenario, { turns, action }) {
  const { asked, history } = readHistory(scenario, turns);
  const addressee = findAddressee(scenario, action, asked);
  const others = scenario.students.map(({ id }) => id).filter((id) => !addressee.ids.includes(id));
  const uninvitedCount = (id) => history.slice(-RECENT_TURNS).filter(({ uninvited }) => uninvited.includes(id)).length;
  const lastSpokeAt = (id) => history.findLastIndex(({ speakers }) => speakers.includes(id));
  const yielding = others.filter((id) => uninvitedCount(id) >= MAX_UNINVITED);
  const quiet = others.filter((id) => !yielding.includes(id)).sort((a, b) => lastSpokeAt(a) - lastSpokeAt(b)).slice(0, MAX_SUGGESTED);
  return { addressee, language: replyLanguage(action), yielding, quiet };
}

export function describeMoment(scenario, { turns, action }) {
  const { addressee, language, yielding, quiet } = readMoment(scenario, { turns, action });
  const lines = [describeAddressee(addressee, action), languageRules[language]];
  lines.push(`Cần thêm người nói thì ưu tiên em lâu chưa nói: ${quiet.join(', ')}.`);
  if (yielding.length > 0) lines.push(`Vừa nói chen nhiều nên lượt này bắt buộc để trống lời nói: ${yielding.join(', ')}.`);
  return lines.map((line) => `- ${line}`).join('\n');
}

function describeAddressee({ how, ids }, { kind }) {
  const who = ids.join(', ');
  if (how === 'everyone') return 'Giáo viên đang hướng tới cả lớp. Một đến ba em đáp lời.';
  if (kind !== 'speech') return `Việc làm này hướng tới ${who}. Viết dòng của ${who} trước, có thể không nói gì.`;
  const answersFirst = `Dòng đầu tiên là ${who}, đáp đúng điều vừa được hỏi hoặc được nhờ. Sau đó thêm nhiều nhất một bạn nói.`;
  return {
    called: `Giáo viên đang nói với ${who}. ${answersFirst}`,
    followUp: `Giáo viên không gọi tên, nhưng đang nói tiếp với ${who}. ${answersFirst}`,
    thenEveryone: `Giáo viên nói với ${who} rồi nói với cả lớp. ${who} được hỏi hoặc được nhờ thì đáp trước.`,
    unclear: `Giáo viên không gọi tên ai. Nếu là nói tiếp chuyện với ${who} thì ${who} đáp trước, nếu là câu mới cho cả lớp thì một đến ba em hợp nhất đáp.`,
  }[how];
}

export function describeStudents(scenario, { students, turns }) {
  return scenario.students.map(({ id, start }) => {
    const { mood, pose, focus, cooperation } = students[id] ?? start;
    const lastLine = turns.flatMap(({ replies }) => replies).findLast(({ studentId, line }) => studentId === id && line)?.line;
    const attention = level(focus, 'lơ đãng', 'chú ý vừa', 'rất chú ý');
    const willingness = level(cooperation, 'không muốn hợp tác', 'hợp tác vừa', 'sẵn lòng hợp tác');
    const state = [moods[mood], pose !== 'attentive' && poses[pose], attention, willingness].filter(Boolean).join(', ');
    return `- ${id}: ${state}. ${lastLine ? `Câu gần nhất: "${lastLine}"` : 'Chưa nói câu nào.'}`;
  }).join('\n');
}

const level = (percent, low, middle, high) => (percent < 40 ? low : percent < 70 ? middle : high);

export function describeSeats({ students }) {
  const deskOf = ({ seat: [column, row] }) => `${column}-${row}`;
  const desks = [...new Set(students.map(deskOf))].map((desk) => students.filter((student) => deskOf(student) === desk).map(({ name }) => name));
  return desks.map((names) => (names.length > 1 ? names.join(' ngồi cạnh ') : `${names[0]} ngồi một mình`)).join(', ');
}
