import { moods, poses } from '../public/content/scenarios.js';
import { splitByLanguage } from './voice-language.js';

const RECENT_TURNS = 4;
const MAX_UNINVITED = 2;
const MAX_SUGGESTED = 3;
const MIN_CLEAR_WORDS = 3;
const LOW = 40;

const words = (list) => new RegExp(`(?<!\\p{L})(?:${list})(?!\\p{L})`, 'iu');
const volunteer = words('em nào|bạn nào|một (?:em|bạn)|ai(?!.* em)|who(?!.* you)|anyone|anybody|someone');
const everyone = words("cả lớp|lớp mình|mình|chúng ta|các em|các bạn|mấy em|mỗi em|mỗi bạn|từng em|hai bạn|mọi người|everyone|everybody|class|guys|all of you|you all|we|let['’]s|your (?:books|notebooks|hands|eyes)|in pairs|in groups");
const oneStudent = words('em(?! ấy| đó| kia)|you|your');
const linkingStart = /^(?:thế|vậy|còn|and|so|then|why|how about|what about)(?!\p{L})/iu;
const MAX_SHORT_QUESTION_WORDS = 6;
// Địa danh có chữ trùng tên học sinh.
const places = /Hà Nội|Ha Noi|Ha Long|Hồ Chí Minh|Ho Chi Minh|Thái Lan|Hà Lan|Phần Lan|Châu (Âu|Á|Phi|Mỹ)|Khánh Hòa|nước Đức/giu;
// Tên đứng sau các chữ này là đang được nhắc tới, không phải đang được gọi.
const mentionBefore = '(?:[Cc]ho|của|với|về|dặn|nghe|[Nn]hìn|như|bằng|hỏi|giúp|được|cùng|khen|cổ vũ|cạnh|theo|than|about|with|to|for|(?:be|just|more|not|look) like)(?: [Ee]m| [Bb]ạn)? ';

const askedForEnglish = words('(?:bằng|nói|sang|thử) tiếng Anh|in English');
const askedForVietnamese = words('(?:bằng|nói|sang|thử) tiếng Việt|in Vietnamese');
const languageRules = {
  en: 'Giáo viên muốn nghe tiếng Anh. Ai đáp giáo viên thì nói tiếng Anh đúng trình độ của mình, không dịch lại. Bạn bè nói với nhau vẫn bằng tiếng Việt.',
  vi: 'Giáo viên nói tiếng Việt. Các em đáp bằng tiếng Việt, chỉ dùng tiếng Anh khi đọc bảng hoặc làm bài.',
  mixed: 'Giáo viên nói xen hai thứ tiếng. Câu hỏi bằng tiếng nào thì đáp bằng tiếng đó.',
};

// Lời nhắc tới việc đã làm, sẽ làm, không cần làm hoặc nghĩa của từ thì không phải lời bảo làm ngay.
const helperWords = '(?: (?:ai|em|bạn|nào|các|cần|phải|được|nên|có|cho|vội|giữ|you|have|need|to))*';
const nextWords = (count) => `(?: (?!(?:thì|rồi|và|then|and) )[\\p{L}\\p{N}]+){0,${count}}`;
const notNow = [
  `(?:đừng|không|chưa|khỏi|khoan|dừng|ngừng|stop|đã|đang|từng|(?<!vừa .*)vừa|(?<!why )don['’]t|do not|not|never|no need|do you|did \\p{L}+|have you)${helperWords}`,
  `(?:lát nữa|tí nữa|lần sau|hôm qua|ngày mai|về nhà|sao|(?:cô|thầy) thấy|why(?! don['’]t)|later|yesterday|tomorrow)${nextWords(5)}`,
  "(?<!(?:giúp|hộ|cho|cùng|với) )(?:cô|thầy)|I(?: will| can|['’]ll)?|let me|they",
  '(?<!từ )từ|chữ|là|word|verb|say|means?|what does',
].join('|');
const alreadyDone = `(?:${nextWords(2)} (?:xong|rất|quá|rồi(?= đấy| ạ|\\P{L}*$))|${nextWords(6)} (?:chưa(?! ai)|à|hả))(?!\\p{L})`;
const aboutMeaning = ' (?:có )?(?:nghĩa|là|tiếng Anh|means?|in (?:English|Vietnamese))(?!\\p{L})';
const request = (list) =>
  new RegExp(`(?<!\\p{L})(?<!(?<!\\p{L})(?:${notNow}) )(?:${list})(?!\\p{L})(?!${alreadyDone}|${aboutMeaning})`, 'iu');

// insteadOf là các tư thế AI hay viết nhầm khi em có làm theo.
const tasks = {
  board: {
    pose: 'go_board', insteadOf: ['attentive', 'approach'],
    asks: request("(?<!(?:nhìn|ngước|hướng|quay|chú ý|theo dõi|mắt)(?: \\p{L}+){0,2} |(?<!giúp )(?:cô|thầy) (?:viết|ghi|vẽ|dán|treo|chiếu)(?: \\p{L}+){0,5} )lên (?:bảng|đây|trước lớp|viết|vẽ|ghi|làm|chữa|nói|kể|trình bày|giới thiệu)|(?:come|go|step)(?: up)? to the (?:board|front)|come up here|(?:write|draw|do|put)(?: \\p{L}+){0,6} on the board"),
  },
  perform: {
    pose: 'go_board', insteadOf: ['attentive', 'approach'],
    asks: request('diễn(?! ra| tả| giải| đạt| viên| văn)|đóng vai|thuyết trình|act (?:it )?out|role[ -]?play|perform'),
  },
  write: {
    pose: 'write', insteadOf: ['attentive'],
    asks: request('chép(?! phạt| bài của)|ghi (?:bài|chép|lại|vào)|(?<!lên (?:\\p{L}+ ){0,6})viết (?:bài|lại|(?:một|hai|ba|bốn|năm|\\d+) (?:câu|từ|ví dụ))|(?:làm|viết|ghi|vẽ|trả lời)(?: [\\p{L}\\p{N}]+){0,6} (?:vào|ra) (?:vở|nháp|giấy|phiếu)|làm (?:bài|câu)(?: [\\p{L}\\p{N}]+){0,6} trong|take notes?|copy (?:it|this|that|them|these|those|the|down)|write(?: \\p{L}+){0,2} down|write(?: [\\p{L}\\p{N}]+){1,6} in(?:to)? your (?:notebooks?|books?)|write (?:an?|one|two|three|\\d+) (?:sentences?|paragraph)(?!.* on the board)'),
  },
  stand: {
    pose: 'stand', insteadOf: ['attentive', 'approach'],
    asks: request('đứng (?:hết )?(?:lên|dậy)|cả lớp đứng(?=\\P{L}*$)|stand up(?! for)|please stand|on your feet'),
  },
  sit: {
    pose: 'attentive', insteadOf: ['stand', 'approach', 'go_board'],
    asks: request("ngồi (?:hết )?(?:xuống|đi|nào|nhé)|cả lớp ngồi(?=\\P{L}*$)|mời (?:em|bạn|cả lớp|các em|\\p{Lu}\\p{L}+) ngồi|(?:về|trở lại) (?:chỗ|bàn)|sit down|(?:take|have) (?:a|your) seats?|be seated|(?:back|return) to your (?:seats?|desks?)"),
  },
  clap: {
    pose: 'clap', insteadOf: ['attentive'],
    asks: request('vỗ tay|tràng pháo tay|clap|round of applause|a big hand'),
  },
  raiseHand: {
    pose: 'raise_hand', insteadOf: ['attentive'],
    asks: request("(?<!(?:nhớ|muốn nói thì) )giơ (?:cao )?tay(?! trước khi| và chờ| và nghe| rồi (?:mới|hãy|chờ))|xung phong|(?<!remember to )raise your hands?(?! before| first)|(?:put )?(?:your )?hands up|any volunteers?"),
  },
  pairs: {
    pose: 'turn_aside', insteadOf: ['attentive'],
    asks: request("thảo luận|trao đổi|(?:theo|chia|làm|từng) (?:cặp|nhóm)|đổi vở|(?:hỏi|nói|kể|quay sang)(?: \\p{L}+){0,3} (?:bạn (?:cùng bàn|bên cạnh)|nhau)|in (?:pairs|groups)|pair up|discuss|(?:talk|turn|speak) (?:to|with) (?:your|a) (?:partners?|friends?|neighbou?rs?)|with your partners?"),
  },
  think: {
    pose: 'think', insteadOf: ['attentive'],
    asks: request('suy nghĩ(?! của| gì| sao| thế nào)|nghĩ (?:kỹ|kĩ|xem|thử|đi|trong|thêm|ra|một|\\d+)|think (?:about|carefully|hard|first|for|again)|time to think|take (?:your time|a (?:moment|minute))'),
  },
  nod: { pose: 'nod', insteadOf: ['attentive', 'stand'], asks: request('gật đầu|nod') },
  shakeHead: { pose: 'shake_head', insteadOf: ['attentive', 'stand'], asks: request('lắc đầu|shake your heads?') },
  look: {
    pose: 'attentive', insteadOf: [],
    asks: request("nhìn (?:lên|cô|thầy|về phía)|chú ý(?! của)|dừng (?:bút|tay|viết|chép|thảo luận|lại)|(?:bỏ|đặt|hạ) bút xuống|hết giờ|nghe (?:cô|thầy|bạn)|look (?:up|here|at (?:me|the board))|eyes on|listen(?: to me)?|time['’]?s up|time is up|pens down|stop writing"),
  },
};
const asksForQuiet = request("(?<!mất )trật tự|im lặng|yên lặng|suỵt|ngón tay lên môi|(?:chưa|không|đừng) ai (?:được )?nói|đừng nói(?! dối| thế)|be quiet|keep quiet|quiet,? please|silence|stop talking|no talking|(?:don['’]t|do not) (?:talk|speak|say anything|answer)");
const checksUnderstanding = words('hiểu(?: \\p{L}+){0,3} (?:chưa|không)|rõ chưa|đồng ý (?:không|chưa)|gật đầu.*lắc đầu|do(?:es)? (?:you|everyone|everybody)(?: all)? (?:understand|agree)|is (?:it|that|this|everything) clear');
const conditional = words('(?<!(?:chưa|không|đừng) )ai(?! cũng)|em nào|bạn nào|một (?:em|bạn)|nếu|who|if|anyone|anybody|someone');
// Giáo viên tự vỗ tay hay tự viết bảng thì không phải bảo các em làm.
const directive = words('ra hiệu|mời|bảo|yêu cầu|cho|để|nhắc|đề nghị|gọi|hướng dẫn|chia|signal|ask|tell|invite');
const momentaryPoses = ['raise_hand', 'call_out', 'laugh', 'clap', 'nod', 'shake_head'];
const leavesRoom = words('ra (?:ngoài|hành lang|sân)|cửa sau|go outside|leave the (?:class)?room');
// "You" và câu không có chủ ngữ chỉ tính là nói với một em khi việc đó thường dành cho một em.
const saysEm = words('em');
const personalTasks = ['board', 'perform', 'stand', 'sit', 'think', 'nod', 'shakeHead'];
const standingPoses = tasks.sit.insteadOf;
const noisyPoses = ['turn_aside', 'call_out', 'laugh'];
const upsetMoods = ['angry', 'scared'];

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
  const spoken = text.toLowerCase().match(/\p{L}+/gu) ?? [];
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

const wholeClass = { how: 'everyone', ids: [] };

// askedBefore là em đang được hỏi, tức là người mà "em" và "you" chỉ tới.
function findAddressee(scenario, { kind, text }, askedBefore) {
  const isGesture = kind !== 'speech';
  const patterns = namePatterns(scenario, isGesture);
  let addressee = isGesture ? wholeClass : { how: 'unclear', ids: askedBefore };
  for (const sentence of splitSentences(text)) addressee = nextAddressee(addressee, sentence, { scenario, patterns, askedBefore });
  return addressee.ids.length > 0 ? addressee : wholeClass;
}

const isToOne = ({ how }) => ['called', 'followUp'].includes(how);

function nextAddressee(addressee, saying, { scenario, patterns, askedBefore }) {
  const cue = findCue(saying, patterns);
  if (cue?.how === 'called') return { how: 'called', ids: idsIn(cue.names, scenario) };
  if (cue?.how === 'volunteer') return wholeClass;
  if (cue?.how === 'everyone') return isToOne(addressee) ? { ...addressee, how: 'thenEveryone' } : wholeClass;
  const isFollowUp = cue ? !isToOne(addressee) : addressee.how === 'unclear' && isFollowUpQuestion(saying);
  return isFollowUp ? { how: 'followUp', ids: askedBefore } : addressee;
}

// Đi qua mọi lượt để biết em nào đang được hỏi, và em nào nói khi chưa được gọi.
function readHistory(scenario, turns) {
  let asked = [];
  const history = turns.map(({ action, replies }) => {
    const { how, ids } = findAddressee(scenario, action, asked);
    const speakers = replies.filter(({ line }) => line).map(({ studentId }) => studentId);
    if (ids.length > 0) asked = ids;
    else if (speakers.length > 0) asked = [speakers[0]];
    return { speakers, uninvited: speakers.filter((id) => !ids.includes(id)), wasToOne: isToOne({ how }) };
  });
  return { asked, history };
}

const stateOf = ({ id, start }, students) => students[id] ?? start;
const isUpset = ({ mood }) => upsetMoods.includes(mood);

// wanted là việc của từng em, choice là việc chỉ vài em hợp nhất làm.
export function readTasks(scenario, { students, turns, action }) {
  const result = { wanted: {}, choice: undefined, isQuiet: false, checksUnderstanding: checksUnderstanding.test(action.text) };
  const text = action.text.replace(/["“][^"”]*["”]/g, '');
  if (leavesRoom.test(text)) return result;
  const isGesture = action.kind !== 'speech';
  const { asked, history } = readHistory(scenario, turns);
  const lastWasToOne = history.at(-1)?.wasToOne;
  const patterns = namePatterns(scenario, isGesture);
  const states = scenario.students.map((student) => ({ id: student.id, ...stateOf(student, students) }));
  const isClassUpset = states.filter(isUpset).length > states.length / 3;
  const praised = idsIn(text, scenario);
  const personallyAsked = new Set();

  const askClass = (task, isConditional) => {
    if (isClassUpset || (task === 'perform' && !isConditional)) return;
    if (isConditional || task === 'board') {
      result.choice = ['board', 'perform'].includes(task) ? 'raiseHand' : task;
      return;
    }
    for (const state of states) {
      const isBusy = personallyAsked.has(state.id) || isUpset(state) || (task === 'clap' && praised.includes(state.id));
      if (!isBusy && isSeatedFor(task, state)) result.wanted[state.id] = task;
    }
  };
  const askOne = (task, ids) => {
    for (const { id, mood } of states.filter((state) => ids.includes(state.id))) {
      personallyAsked.add(id);
      const staysAtBoard = result.wanted[id] === 'board' && task === 'write';
      if (mood !== 'angry' && !staysAtBoard) result.wanted[id] = task;
    }
  };

  let addressee = isGesture ? wholeClass : { how: 'unclear', ids: asked };
  for (const sentence of splitSentences(text)) {
    addressee = nextAddressee(addressee, sentence, { scenario, patterns, askedBefore: asked });
    let listener = addressee;
    if (sentence.endsWith('?')) result.isQuiet = false;
    for (const clause of sentence.split(/[,;:]\s*/)) {
      listener = nextAddressee(listener, clause, { scenario, patterns, askedBefore: asked });
      if (!isToOne(listener) && asksForQuiet.test(clause)) result.isQuiet = !isClassUpset;
      const asks = tasksIn(isGesture ? afterDirective(clause) : clause);
      const isNamed = listener.how === 'called' || (listener.how === 'followUp' && saysEm.test(sentence));
      const isImplied = (listener.how === 'followUp' || (listener.how === 'unclear' && lastWasToOne)) && asks.every((task) => personalTasks.includes(task));
      for (const task of asks) {
        if ((isNamed || isImplied) && listener.ids.length > 0) askOne(task, listener.ids);
        else askClass(task, conditional.test(sentence));
      }
    }
  }
  if (result.isQuiet) {
    for (const { id, pose } of states) if (noisyPoses.includes(pose)) result.wanted[id] ??= 'look';
  }
  return result;
}

// AI viết tư thế chung chung thì đổi sang việc được bảo làm, trừ khi em đang bực, đang sợ hoặc không chịu làm.
export function followTasks(reply, { wanted, isQuiet }) {
  const { pose, insteadOf } = tasks[wanted[reply.studentId]] ?? { insteadOf: [] };
  if (isUpset(reply) || reply.cooperationChange < 0) return reply;
  if (insteadOf.includes(reply.pose)) return { ...reply, pose };
  return isQuiet && !reply.line && noisyPoses.includes(reply.pose) ? { ...reply, pose: pose ?? 'attentive' } : reply;
}

// Em nào AI quên nhắc tới thì lặng lẽ làm theo, chừa em đang bực, đang sợ và một em lơ đãng nhất.
export function silentFollowers(scenario, { students }, { wanted }, forgottenIds) {
  const followers = scenario.students
    .map((student) => ({ studentId: student.id, ...stateOf(student, students) }))
    .filter((state) => forgottenIds.has(state.studentId) && wanted[state.studentId] && !isUpset(state));
  const energy = ({ focus, cooperation }) => Math.min(focus, cooperation);
  const [restless] = followers.filter((state) => energy(state) < LOW && wanted[state.studentId] !== 'sit').sort((a, b) => energy(a) - energy(b));
  return followers.filter((state) => state !== restless).map(({ studentId, mood }) => ({
    studentId, line: '', pose: tasks[wanted[studentId]].pose, mood, focusChange: 2, cooperationChange: 1,
  }));
}

const tasksIn = (clause) =>
  Object.keys(tasks).map((task) => ({ task, at: clause.search(tasks[task].asks) })).filter(({ at }) => at >= 0).sort((a, b) => a.at - b.at).map(({ task }) => task);

const afterDirective = (clause) => clause.match(directive) ? clause.slice(clause.search(directive)) : '';

// Em đang ở trên bảng thì đứng đó tới khi được cho về, em đang đứng vẫn nhìn lên được.
const isSeatedFor = (task, { pose }) => task === 'sit' || !(task === 'look' ? standingPoses : ['go_board']).includes(pose);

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

export function describeMoment(scenario, { students, turns, action }) {
  const { addressee, language, yielding, quiet } = readMoment(scenario, { turns, action });
  const tasksNow = readTasks(scenario, { students, turns, action });
  const lines = [describeAddressee(addressee, action), languageRules[language], ...describeTasks(scenario, tasksNow)];
  if (action.kind !== 'speech') lines.unshift('Người làm việc trong <giao_vien> là giáo viên. Các em nhìn thấy và phản ứng, chỉ làm theo khi được ra hiệu.');
  if (!tasksNow.isQuiet) lines.push(`Cần thêm người nói thì ưu tiên em lâu chưa nói: ${quiet.join(', ')}.`);
  if (yielding.length > 0) lines.push(`Vừa nói chen nhiều nên lượt này bắt buộc để trống lời nói: ${yielding.join(', ')}.`);
  return lines.map((line) => `- ${line}`).join('\n');
}

function describeTasks({ students }, { wanted, choice, isQuiet, checksUnderstanding }) {
  const lines = Object.entries(tasks).flatMap(([task, { pose }]) => {
    const ids = Object.keys(wanted).filter((id) => wanted[id] === task);
    if (ids.length === 0) return [];
    if (ids.length <= students.length / 2) return `${ids.join(', ')} được bảo làm việc này ngay: pose ${pose}. Em nào không làm thì pose và lời nói cùng cho thấy vì sao.`;
    return `Cả lớp được bảo làm việc này ngay: pose ${pose}. Em có dòng riêng cũng dùng ${pose}, nhiều nhất một em lơ đãng hoặc đang bực làm khác. Dòng cuối bắt buộc là others với pose ${pose}.`;
  });
  if (choice) lines.push(`Việc này chỉ dành cho em nào hợp với điều giáo viên nói: hai đến bốn em dùng pose ${tasks[choice].pose}, mỗi em một dòng, các em khác thì không.`);
  if (checksUnderstanding) lines.push('Các em trả lời bằng cử chỉ: hiểu thì nod, chưa hiểu thì shake_head hoặc raise_hand, đúng sức học từng em. Nhiều nhất hai em nói.');
  if (isQuiet) lines.push('Giáo viên muốn yên lặng. Mọi dòng đều để trống lời nói.');
  return lines;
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
    const { mood, pose, focus, cooperation } = stateOf({ id, start }, students);
    const lastLine = turns.flatMap(({ replies }) => replies).findLast(({ studentId, line }) => studentId === id && line)?.line;
    const attention = level(focus, 'lơ đãng', 'chú ý vừa', 'rất chú ý');
    const willingness = level(cooperation, 'không muốn hợp tác', 'hợp tác vừa', 'sẵn lòng hợp tác');
    const posture = `${momentaryPoses.includes(pose) ? 'vừa' : 'đang'} ${poses[pose]}`;
    const state = [moods[mood], pose !== 'attentive' && posture, attention, willingness].filter(Boolean).join(', ');
    return `- ${id}: ${state}. ${lastLine ? `Câu gần nhất: "${lastLine}"` : 'Chưa nói câu nào.'}`;
  }).join('\n');
}

const level = (percent, low, middle, high) => (percent < LOW ? low : percent < 70 ? middle : high);

export function describeSeats({ students }) {
  const deskOf = ({ seat: [column, row] }) => `${column}-${row}`;
  const desks = [...new Set(students.map(deskOf))].map((desk) => students.filter((student) => deskOf(student) === desk).map(({ name }) => name));
  return desks.map((names) => (names.length > 1 ? names.join(' ngồi cạnh ') : `${names[0]} ngồi một mình`)).join(', ');
}
