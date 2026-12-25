// Biết giáo viên đang gọi tên ai, chắt lọc từ phần đã train và đo trước đây.
import { callName, peopleOf, plainName } from './classroom.js';

// \b của JavaScript không hiểu chữ có dấu.
const words = (list, flags = 'iu') => new RegExp(`(?<!\\p{L})(?:${list})(?!\\p{L})`, flags);
const endsWith = (list) => new RegExp(`(?<!\\p{L})(?:${list}) $`, 'iu');
const startsWith = (list) => new RegExp(`^ (?:${list})(?!\\p{L})`, 'iu');

// Từ thường và địa danh có chữ trùng tên học sinh, hay gặp nhất là khi đứng đầu câu.
const lookalikes = words([
  '(?:Hạ|Vĩnh) Long|Long An|Sơn La|Lâm Đồng|Hồ Chí Minh|(?:Trung|Hàn|Phú) Quốc|Khánh (?:Hoà|Hòa|thành)|thành phố Vinh|Châu (?:Âu|Á|Phi|Mỹ)|(?:tiếng|nước|người) (?:Nga|Đức)',
  'quốc (?:gia|ca|khánh|kỳ|hội|tế)|thảo luận|khoa học|tài (?:liệu|khoản|sản|năng)|hằng (?:ngày|tuần|năm)|ngân hàng|bảo (?:vệ|là|với|ban|tàng)|đạt (?:được|điểm|yêu cầu)',
  'kiên (?:trì|nhẫn|quyết)|duy (?:nhất|trì)|minh (?:hoạ|họa|chứng)|quang (?:hợp|cảnh|vinh)|linh (?:tinh|hoạt)|quân (?:đội|sự)|vinh (?:dự|quang)|hoàng hôn|vũ trụ|cường độ',
  'huy (?:hiệu|chương|động)|trí (?:nhớ|tuệ|óc|tưởng)|thuận (?:lợi|tiện)|thắng (?:thua|lợi|cuộc)|hương (?:vị|thơm)|đức tính|long (?:time|ago|way)',
  'my (?:name|turn|friends?|dear|mistake|bad|desk|books?|pen|teeth|breakfast|class|students?|god|family|mother|father|mom|dad)',
].join('|'), 'giu');
const quoted = /["“][^"”]*["”]/g;

const particles = 'đi|nào|nhé|nha|chưa|không|nữa|rồi|à|hả|thế|vậy|đấy|gì|sao|lên|xuống|lại|tiếp|xem|ngay|job|you|done|again|please|now|up|down';
const afterParticle = endsWith(particles);
const summoning = endsWith('mời|gọi|lượt|còn|nhờ|(?:what|how) about');
// Tên đứng sau các chữ này là đang được nhắc tới. Nhóm thứ hai thì "cô hỏi Duy" vẫn là gọi Duy, còn "em hỏi Duy" thì không.
const mentioning = endsWith([
  'cho|của|với|về|dặn|như|bằng|được|cùng|cạnh|bên|(?<!tiếp )theo|trêu|chọc|đánh|trả|đưa|quay|trỏ|vào|cười|nhại|bênh|giống|hơn|(?<!(?:theo|sau) )là|từ|sang|phiền|mượn|trách|mắng|nạt',
  '(?<!(?:cô|thầy)(?: (?!đã|vừa|sẽ)\\p{L}+)? )(?:hỏi|giúp|xin lỗi|khen|cổ vũ|chờ|đợi|nghe|nhìn|bảo|nhắc)|(?<=(?:em|con|bạn|hãy) )nhờ|(?<=(?:đừng|không|được|cứ|hay|ai|bạn|em|con) )gọi',
  'chỗ|bàn|phía|vở|bút|cặp|ý|giọng|nhóm|tổ|mẹ|bố|tên',
  "than|(?<!(?:what|how) )about|with|to|for|of|from|by|(?:be|just|more|not|look) like|help(?:ing)?|(?<!(?:me|I|will|to|['’]ll) )ask|asking|tell(?:ing)?|watch(?:ing)?",
].join('|'));
const spokenOf = startsWith('đang|bị|đã|vừa|cũng|rất|mất|không|chưa|có|còn|muốn');
const inTrouble = startsWith('bị|mất|buồn|khóc');
const besideAnother = startsWith('sao|làm sao|bị|đang|cần|nói gì|vừa|đã|cũng|mất|buồn');
const question = /\?$|(?<!\p{L})(?:chưa|không|gì|nào|sao|à|hả)[.!…]*$/iu;
const order = /(?<!\p{L})(?:đi|nhé|nha|tiếp|(?<!(?:chỗ|lúc|thế|khi|câu|bạn) )nào|please)[.!?…]*$/iu;
// "Đạt giấu cặp em à?" là đang nói với em khác về Đạt.
const endsWithListener = /(?<!các|mấy|những) (?:em|con)[.!?…]*$/iu;
const aboutListener = new RegExp(`(?<!(?<!\\p{L})(?:${particles.replace('|gì|sao', '')}|ra|vào|các|mấy|những|của)) (?:em|con)(?: (?:à|hả|đấy|thế|như thế|nữa|phải không|đúng không))?[.!?…]*$`, 'iu');

const classNames = "cả lớp|lớp(?! (?:trưởng|phó|\\d))|cả nhà|(?:các|mấy) (?:em|con|bạn)|mọi người|tất cả|everyone|everybody|class|guys|children|kids|all of you|you all";
const volunteers = 'ai|(?:em|bạn) nào|who|anyone|anybody|someone';
const opening = "nào|thôi|còn|và|rồi|giờ|bây giờ|giờ thì|thế|mời|chào|ok|okay|now|and|so|then|hello|hi|good morning|good job";
const toClass = new RegExp([
  `(?<=(?:^|[,;:] )(?:(?:${opening}),? )*)(?:${classNames})(?!\\p{L})(?! (?:đang|đều|đã|cũng) (?:chờ|đợi|nhìn|cười|nghe|biết))`,
  `(?<=(?<!\\p{L})(?:đi|nào|nhé|nha|chưa|rồi|now|up|down) )(?:${classNames})(?!\\p{L})`,
  `(?<!\\p{L})(?:${classNames})(?= ơi)`,
  '(?<!\\p{L})open your (?:note)?books',
].join('|'), 'giu');
const classOrVolunteer = words(`${classNames}|${volunteers}`);

// "Thầy tư vấn", "cô Lan" là người khác, còn "cho thầy", "cô hỏi" là giáo viên đang tự xưng.
const otherTeachers = 'tư vấn|chủ nhiệm|hiệu|phó|giáo|giám|tổng|bộ môn|thể dục|phụ trách|y tế|bảo vệ|lao công|thủ thư|toán|văn|sử|địa|lý|nhạc|tiếng|khác|kia|đó|ấy|ta|nào|bé|gái|bạn|tiên|chú|dâu|đơn|đọng|lập|độc|cô|thuốc|cũ';
const selfAddress = new RegExp(`(?<!\\p{L}|(?:[Cc]ác|những|mấy|một|hai|mỗi|[Tt]hầy) )(?:[Tt]hầy|[Cc]ô)(?!\\p{L}| (?:${otherTeachers})(?!\\p{L})| (?:dạy )?\\p{Lu}\\p{Ll})`, 'gu');

export function selfAddressIn(text) {
  const used = new Set((text.normalize('NFC').replace(quoted, '').match(selfAddress) ?? []).map((word) => word.toLowerCase()));
  return used.size === 1 ? [...used][0] : undefined;
}

// "Em", "con" chỉ một người, không phải "các em", "em nào", "em ấy" hay con vật.
const oneStudent = /(?<!\p{L}|(?:các|mấy|mỗi|từng|trẻ|anh|chị) )(?:em(?! (?:nào|ấy|đó|kia|bé))|con(?! (?:nào|ấy|đó|kia|gì|voi|khỉ|chuột|vật|số|chữ|mèo|chó|gà|chim|cá)))(?!\p{L})/iu;
export const speaksToOne = (text) => oneStudent.test(text.normalize('NFC')) && !classOrVolunteer.test(text.normalize('NFC'));

export const speaksToClass = (text) => text.normalize('NFC').search(toClass) >= 0;

export function whoIsCalled(situation, text) {
  const parts = partsOf(situation, text);
  const ids = [...new Set(parts.flatMap((part) => part.ids))];
  return { ids, isClassToo: ids.length > 0 && parts.some(({ isClass }) => isClass) };
}

// Chia lời thành từng đoạn theo người nghe. Câu không gọi ai thì nối tiếp đoạn trước.
export function partsOf(situation, text) {
  const said = text.normalize('NFC');
  const hide = (match) => '_'.repeat(match.length);
  const names = namesIn(situation);
  const plain = said.replace(quoted, hide).replace(names.lookalikes, (match, wholeName) => wholeName ?? hide(match));
  const parts = [{ ids: [], isClass: false, text: '' }];
  for (const { 0: sentence, index: start } of plain.matchAll(/[^\s.!?…][^.!?…\n]*[.!?…]*/gu)) {
    const cues = [...callsIn(sentence, names), ...classCuesIn(sentence)].sort((a, b) => a.at - b.at);
    if (cues.length === 0) parts.at(-1).text += ` ${said.slice(start, start + sentence.length)}`;
    cues.forEach(({ at, ids }, position) => {
      const from = position === 0 ? 0 : at;
      const to = cues[position + 1]?.at ?? sentence.length;
      parts.push({ ids, isClass: ids.length === 0, text: said.slice(start + from, start + to) });
    });
  }
  return parts;
}

const classCuesIn = (sentence) =>
  [...sentence.matchAll(toClass)].filter(({ 0: match, index }) => !aboutListener.test(clauseAfter(sentence.slice(index + match.length)))).map(({ index }) => ({ at: index, ids: [] }));

const clauseBefore = (before) => before.split(/[,;:] ?/).at(-1);
const clauseAfter = (after) => after.split(/[,;:]/)[0];

// Phần nghe hay bỏ dấu khi giáo viên nói tiếng Anh, còn người gõ hay bỏ chữ hoa. Hai kiểu đó chỉ tính ở chỗ rõ là đang gọi.
function namesIn(situation) {
  const people = peopleOf(situation).map(({ id, name: whole }) => {
    const name = callName(whole);
    const first = whole.slice(0, -name.length).trim();
    return { id, name, plain: plainName(name), first: `(?:(?:${[first, first.toUpperCase(), first.toLowerCase(), plainName(first), plainName(first).toLowerCase()].join('|')}) )?` };
  });
  const idOf = new Map();
  for (const { id, plain } of people) idOf.set(plain.toLowerCase(), id);
  for (const { id, name } of people) for (const spelling of spellingsOf(name)) idOf.set(spelling.toLowerCase(), id);

  const full = people.flatMap(({ name, first }) => spellingsOf(name).flatMap((spelling) => [first + spelling, first + spelling.toUpperCase()])).join('|');
  const lower = people.flatMap(({ name, first }) => spellingsOf(name).map((spelling) => first + spelling.toLowerCase())).join('|');
  const plain = people.map((person) => person.first + person.plain).join('|');
  const anyLower = `${lower}|${plain.toLowerCase()}`;
  const name = [
    `(?:${full})(?!\\p{L})`,
    `(?:${plain})(?= ơi|[,.!?…]|$| (?:can|could|will|would|do|did|are|is|what|how|why|please|you|read|stand|come|sit|go|try|tell|stop|open|look|listen|put|and)(?!\\p{L}))`,
    `(?<=(?<!\\p{L})(?:[Mm]ời|[Bb]ạn|[Ee]m) )(?:${plain})(?!\\p{L})`,
    `(?:${anyLower})(?= ơi)|(?<=^|, )(?:${anyLower})(?=[,.!?…]|$)|(?<=^|[Mm]ời (?:(?:bạn|em) )?)(?:${lower})(?!\\p{L})`,
  ].join('|');
  const friend = `(?:[Bb]ạn|[Ee]m) (?:${name})`;
  const joined = ' (?:và|and|với) ';
  const pattern = `(?<!\\p{L})(?:${friend}(?:(?:, |${joined})(?:${friend}|${name}))*|(?:${name})(?:, (?:${name})|${joined}(?:${friend}|${name}))*)`;
  // "Đăng Khoa học bài đi" là gọi Khoa. "Gia Bảo là bạn các con" vẫn là câu kể nên vẫn che.
  const wholeNames = peopleOf(situation).map((person) => person.name).join('|');
  const lookalikesHere = new RegExp(`(?<!\\p{L})(${wholeNames})(?!\\p{L}| (?:là|được)(?!\\p{L}))|${lookalikes.source}`, 'giu');
  return { idOf, pattern: new RegExp(pattern, 'gu'), lookalikes: lookalikesHere };
}

// "Thuỳ" và "Thùy" là một tên, hai cách đặt dấu.
const spellingsOf = (name) => [...new Set([name, name.replace('uỳ', 'ùy'), name.replace('ùy', 'uỳ')])];

function callsIn(sentence, { idOf, pattern }) {
  const found = [...sentence.matchAll(pattern)].map(({ 0: group, index }) => {
    const before = clauseBefore(sentence.slice(0, index));
    const after = sentence.slice(index + group.length);
    const ids = (group.toLowerCase().match(/\p{L}+/gu)).filter((word) => idOf.has(word)).map((word) => idOf.get(word));
    // "Huy, Quân sao thế?" là hỏi Huy về Quân.
    const isLastSpokenOf = group.includes(', ') && besideAnother.test(after);
    return { at: index, ids: isLastSpokenOf ? ids.slice(0, -1) : ids, how: howNamed({ sentence, group, before, after }), before, after };
  });
  const isSomeoneCalled = found.some(({ how }) => how === 'called');
  return found.filter(({ how, before, after }) =>
    how === 'called' || (how === 'maybe' && (!isSomeoneCalled || (before === '' && order.test(clauseAfter(after))))));
}

// called là gọi thẳng, maybe là tên đứng làm chủ ngữ như "Duy đọc đi", undefined là chỉ nhắc tới.
function howNamed({ sentence, group, before, after }) {
  const isAtEnd = /^(?:[,.!?…]|$)/.test(after);
  if (after.startsWith(' ơi') || (isAtEnd && afterParticle.test(before))) return 'called';
  if (mentioning.test(before) || classOrVolunteer.test(before)) return undefined;
  if (isAtEnd || summoning.test(before)) return 'called';
  const isFriend = /^bạn /iu.test(group);
  const isAsking = question.test(sentence);
  if (!isAsking && (inTrouble.test(after) || (isFriend && spokenOf.test(after)))) return undefined;
  if ((isFriend && endsWithListener.test(sentence)) || aboutListener.test(clauseAfter(after))) return undefined;
  return 'maybe';
}
