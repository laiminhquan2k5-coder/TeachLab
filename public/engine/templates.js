// Câu dự phòng, dùng khi AI chậm, lỗi, chưa bật, hoặc viết sai hai lần.
// Chọn theo phản ứng và theo việc giáo viên vừa làm: hỏi, nhờ, dỗ, nhắc, đề nghị. Câu nào cũng phải hợp với mọi lời cùng loại.
import { linesAbout } from './classroom.js';
import { nextRandom } from './random.js';
import { roles } from './roles.js';
import { taskIn } from './tasks.js';

const words = (list) => new RegExp(`(?<!\\p{L})(?:${list})(?!\\p{L})`, 'iu');
const isQuestion = new RegExp([
  '\\?\\s*$', "^(?:\\p{L}+, )?(?:what|why|when|where|who|how|do|does|did|are|is)(?!\\p{L})",
  '(?<!\\p{L})(?:gì|(?<!không )sao|(?:ở|tới|đến) đâu(?: rồi)?|mấy|bao giờ|bao nhiêu|thế nào|không|chưa|à|hả|chứ|nhỉ|(?:câu|cái|chỗ|lúc|khi|bạn|chữ|người|hôm) nào)(?: (?:thế|vậy|ạ|em|con|hả|này))*[\\s.!…]*$',
].join('|'), 'iu');
const offers = words([
  '(?:đồng ý|được|chịu) (?:không|chứ)', '(?:mình|cô trò|chúng ta) (?:có thể|thử|cùng)', '(?:em|con) cứ(?! (?:nói|kể|viết|làm|đọc))', 'nếu (?:em|con) (?:muốn|cần)', '(?:em|con) có muốn',
  '(?:lát nữa|tí nữa|mai|hôm sau|chiều nay|ra chơi|cuối giờ|tuần sau)(?=.*(?:nhé|nha|chứ))', "shall we|let['’]s|how about|would you like|do you want",
].join('|'));
const talkKinds = [
  ['ack', /^(?:\p{L}+(?: ơi)?, )?(?:ừ|ừm|ờ|ok|okay|(?:thế|vậy) (?:à|hả)|được rồi|yes|yeah|i see|all ?right)(?: (?:em|con|nhé|nhỉ))*[\s.!?…]*$/iu],
  ['sorry', words("(?:cô|thầy) (?:xin lỗi|nhầm|lỡ)|(?<!\\p{L} )xin lỗi (?:em|con|cả lớp|các)|my mistake|(?<!say )sorry")],
  ['survey', words('(?:ai|(?:bạn|em|con) nào)(?! cũng)(?=.* (?:giơ tay|thì)(?!\\p{L}))|who (?:has|have|did)')],
  ['invite', words('(?:ai|(?:bạn|em|con) nào) (?:biết|xung phong|trả lời|đọc|nhắc lại|kể lại|nói lại|giúp|muốn|có thể|dám|thử|lên|nghĩ ra|nhớ|giải thích)|xung phong|who (?:can|knows|wants)|any volunteers?|anyone')],
  ['order', words('(?:can|could|will|would) you(?! (?:tell|guess))|(?:giúp|hộ) (?:cô|thầy)(?=.*được không)')],
  ['offer', offers],
  ['opinion', words('thấy (?:(?!có thấy).)*(?:ổn|thế nào|ra sao|đúng|sai|hợp lý|công bằng|nên|hay)|nghĩ (?:sao|thế nào|gì về)|theo (?:em|con)|ý kiến (?:em|con|của)|có nên|do you think')],
  ['ask', isQuestion],
  ['speak', words("(?:nói|kể|phát biểu|trình bày)(?: (?:tiếp|thử|ra|cho|với|cô|thầy|nghe|xem|ý kiến))* (?:đi|nào|xem)|(?:em|con) cứ (?:nói|kể)|(?:cô|thầy) (?:đang )?nghe (?:đây|em|con)|go ahead|speak up|tell me")],
  ['comfort', words("đừng (?:khóc|sợ|lo|buồn|ngại)|không sao|bình tĩnh|(?:cô|thầy) (?:tin|hiểu|thương|cũng|ở (?:đây|cạnh)|không (?:nghĩ|trách|giận|mắng|phạt))|ai cũng (?:có lúc|từng|sai)|vất vả|don['’]t (?:cry|worry|be)|it['’]s ok(?:ay)?|never mind")],
  ['threat', words('không điểm|(?:trừ|hạ) điểm|điểm (?:kém|không|0)|mời phụ huynh|gọi (?:bố mẹ|phụ huynh)|kỷ luật|đuổi học|bad marks?|zero')],
  ['remind', words("đừng|bớt|thôi (?:ngay|đi|nào|nói|cười|trêu)|dừng|ngừng|trật tự|im (?:lặng|đi|ngay)|không (?:được|nên|vui)|phạt|ngồi (?:xuống|yên)|để bạn|chờ|nghiêm túc|stop|don['’]t|quiet|sit down|wait")],
  ['thanks', words("(?<!(?:em|con|hãy|bạn) )cảm ơn|thank you|thanks")],
  ['praise', words("giỏi|(?:hay|tốt) (?:lắm|quá)|đúng rồi|chính xác|khen|well done|(?:good|great|nice) (?:job|work|try|idea)|very good|excellent")],
  ['listen', words('nghe (?:cô|thầy|bạn)|nhìn (?:cô|thầy|lên|bảng)|chú ý|(?<!(?:will|to) )listen|look (?:at|here)')],
  ['order', words("(?:cho|giúp|hộ) (?:cô|thầy)|mời|hãy|thử|tiếp|(?:đi|nhé|nha|nào)(?=[\\s.!…]*$|,)|please|^(?:\\p{L}+, )?(?:now,? )?(?:try|say|read|write|turn|open|ask|tell|make|finish|answer|repeat|come|go|put)")],
  ['call', /^\p{Lu}\p{L}*(?: (?:ơi|à|này))?[\s.!…]*$/u],
];
// Câu mẫu tiếng Anh sau dấu hai chấm và lời trong ngoặc là thứ để học, không phải lời hỏi.
const samples = /:\s*[A-Z][\x20-\x7e’…]*?(?:[.!?…]+|$)|["“][^"”]*["”]/g;

export function talkOf(text) {
  const sentences = text.normalize('NFC').replace(samples, '.').split(/(?<=[.!?…])\s+/).filter((sentence) => /\p{L}/u.test(sentence));
  for (const sentence of sentences.reverse()) {
    const kind = talkKinds.find(([, pattern]) => pattern.test(sentence))?.[0] ?? (taskIn(sentence) && 'order');
    if (kind) return kind;
  }
  return 'tell';
}

// Loại lời không có câu riêng thì mượn câu của loại gần nhất, cuối cùng là câu trung tính.
const nearest = { survey: 'ask', invite: 'ask', opinion: 'ask', praise: 'comfort', threat: 'remind' };

const silent = null;
// Chịu hợp tác: em chính lúc nghe theo, và các bạn khác.
const willing = {
  vi: {
    ask: ['Dạ, {cô} cho em nghĩ một chút ạ.', 'Dạ, em cũng không rõ lắm ạ.', 'Dạ, em chưa biết trả lời thế nào ạ.', 'Dạ, em nghĩ mãi mà chưa ra ạ.', 'Dạ, em chưa chắc đâu ạ.', 'Dạ, {cô} gợi ý cho em với ạ.'],
    opinion: ['Em thấy cũng được ạ.', 'Em thấy có cái được, có cái chưa ạ.', 'Em nghĩ mỗi bạn một ý ạ.', 'Em thấy hơi khó nói ạ.', 'Em cũng chưa nghĩ kỹ ạ.', 'Em thấy bình thường ạ.'],
    survey: ['Dạ, em ạ.', 'Dạ, có em ạ.', 'Em cũng thế ạ.', 'Em nữa ạ.', 'Dạ, em giơ tay đây ạ.', 'Em có ạ.'],
    invite: ['Em ạ!', 'Để em thử ạ!', 'Em xin thử ạ.', 'Cho em thử với ạ!', 'Em làm trước nhé {cô}!', 'Dạ, có em ạ!'],
    order: ['Dạ, em làm đây ạ.', 'Vâng, em làm ngay ạ.', 'Vâng, để em làm ạ.', 'Dạ, em bắt đầu đây ạ.', 'Vâng, em thử ạ.', 'Vâng ạ.'],
    listen: ['Dạ, em nghe ạ.', 'Vâng, em đang nghe ạ.', 'Dạ, em chú ý đây ạ.', 'Dạ, em theo dõi đây ạ.', 'Vâng, {cô} nói đi ạ.', 'Vâng ạ.'],
    remind: ['Vâng, em biết rồi ạ.', 'Dạ, em nhớ rồi ạ.', 'Dạ, em sửa ngay ạ.', 'Vâng, em thôi ạ.', 'Dạ, em xin lỗi {cô} ạ.', 'Vâng, em chú ý hơn ạ.'],
    comfort: ['Dạ, em cảm ơn {cô} ạ.', 'Vâng, em đỡ rồi ạ.', 'Dạ, em nghe {cô} ạ.', 'Vâng, có {cô} em yên tâm ạ.', 'Dạ, em ổn rồi ạ.', 'Dạ... em hết buồn rồi ạ.'],
    praise: ['Dạ, em cảm ơn {cô} ạ.', 'Hì, em cảm ơn {cô} ạ.', 'Dạ, em sẽ cố gắng tiếp ạ.', 'Em vui quá ạ!', 'Thật ạ?', 'Dạ, em làm tiếp đây ạ.'],
    offer: ['Vâng, thế cũng được ạ.', 'Dạ, em làm thế ạ.', 'Vâng, em nghe {cô} ạ.', 'Dạ, thế thì em thử ạ.', 'Dạ, được ạ.', 'Vâng, thế thì tốt quá ạ.'],
    greet: ['Dạ, {cô} cần gì ạ?', 'Em đang làm đây ạ.', 'Dạ, {cô} gọi em ạ?', 'Dạ, em nghe ạ.', 'Vâng, em đây ạ.', 'Dạ, {cô} xem giúp em với ạ.'],
    tell: ['Dạ, em hiểu rồi ạ.', 'Vâng ạ.', 'Dạ, em nghe ạ.', 'Vâng, em nhớ rồi ạ.', 'Dạ, em biết rồi ạ.', 'Dạ.'],
  },
  en: {
    ask: ['Let me think, teacher.', 'I am not sure, teacher.', "I don't know how to say, teacher.", 'Can you help me, teacher?', 'It is hard, teacher.', 'Um... I forget, teacher.'],
    opinion: ['I think it is okay.', 'I think... some good, some not good.', 'It is hard to say, teacher.', 'I think it is normal.', 'Every person think different.', 'I am not sure yet.'],
    survey: ['Me, teacher.', 'Yes, me too.', 'I do, teacher.', 'Here, teacher.', 'Yes... me.', 'Teacher, me too.'],
    invite: ['Me, teacher!', 'I can try!', 'Let me try, teacher!', 'I want to try.', 'I go first, teacher!', 'Can I try?'],
    order: ['Yes, teacher.', 'Okay, teacher.', 'Yes... I do it now.', 'Okay, I try.', 'I start now, teacher.', 'Yes, I can do it.'],
    remind: ['Sorry, teacher.', 'Okay, teacher. I stop.', 'Yes, I remember.', 'I am sorry, teacher.', 'Okay... I am quiet now.', 'Yes, I know.'],
    comfort: ['Thank you, teacher.', 'I am okay, teacher.', 'I feel better now.', 'Yes... thank you.', 'Okay, I am fine now.', 'Thank you, I try again.'],
    praise: ['Thank you, teacher!', 'Really? Thank you!', 'I am happy, teacher!', 'Thank you! I try more.', 'Yes! Thank you.', 'I like it, teacher!'],
    offer: ['Okay, teacher.', 'Yes, I agree.', 'That is good, teacher.', 'Okay, I try it.', 'Yes, I can do that.', 'I think it is okay.'],
    greet: ['Hello, teacher.', 'Yes, teacher?', 'Do you need me, teacher?', 'Hi, teacher.', 'I am working, teacher.', 'Here, teacher.'],
    tell: ['Yes, teacher.', 'Okay, teacher.', 'I understand, teacher.', 'Yes, I listen.', 'Okay, I know.', 'I see, teacher.'],
  },
};

// Lời xin lỗi, cảm ơn, ừ, gọi tên, bảo nói đi: đáp ngắn theo phép lịch sự, em đang khó chịu thì cộc hơn.
const courtesy = {
  vi: {
    sorry: ['Dạ, không sao đâu ạ.', 'Dạ, có gì đâu ạ.', 'Vâng, không sao ạ.', 'Dạ, {cô} nói thế em ngại lắm ạ.', 'Em quên rồi mà {cô}.', 'Dạ, chuyện nhỏ mà {cô}.'],
    thanks: ['Dạ, không có gì ạ.', 'Dạ, có gì đâu ạ.', 'Vâng, không có gì đâu ạ.', 'Hì, có gì đâu {cô}.', 'Dạ, chuyện nhỏ ạ.', 'Dạ, có tí thôi ạ.'],
    ack: ['Dạ.', 'Vâng ạ.', 'Dạ vâng ạ.', 'Vâng, {cô}.', 'Dạ, {cô}.', 'Dạ... vâng.'],
    speak: ['Dạ, {cô} muốn em nói về chuyện gì ạ?', 'Dạ, nói gì ạ?', 'Dạ, em chưa biết nói gì ạ.', 'Dạ, ý em cũng giống các bạn ạ.', 'Dạ, em nghĩ cũng bình thường ạ.', 'Dạ, {cô} hỏi chuyện gì ạ?'],
    call: ['Dạ?', 'Dạ, {cô} gọi em ạ?', 'Dạ, em đây ạ.', 'Dạ, em nghe ạ.', 'Vâng, có em ạ.', 'Dạ, gì thế ạ?'],
  },
  en: {
    sorry: ['It is okay, teacher.', 'No problem, teacher.', "That's all right, teacher.", 'It is fine, teacher.', 'I am okay, teacher.', 'Never mind, teacher.'],
    thanks: ['You are welcome, teacher.', 'No problem, teacher.', "It's nothing, teacher.", 'Welcome, teacher!', "That's okay, teacher.", 'I am happy to help.'],
    ack: ['Yes, teacher.', 'Okay, teacher.', 'Okay.', 'Yes.', 'Right, teacher.', 'Mm, yes.'],
    speak: ['What do I say, teacher?', 'About what, teacher?', 'I think the same, teacher.', 'Um... I have no idea yet.', 'What do you want to hear, teacher?', 'I think it is normal.'],
    call: ['Yes, teacher?', 'Yes?', 'I am here, teacher.', 'Me, teacher?', 'Teacher?', 'Yes, what is it?'],
  },
};
const gruff = {
  vi: {
    sorry: ['Không sao ạ.', 'Có gì đâu ạ.', 'Em quên rồi ạ.', 'Bỏ qua đi ạ.', 'Em có để bụng đâu.', 'Không sao, em quen rồi.'],
    thanks: ['Không có gì ạ.', 'Có gì đâu ạ.', 'Chuyện nhỏ ạ.', 'Có tí thôi ạ.', 'Bình thường mà {cô}.', 'Không phải cảm ơn em đâu.'],
    ack: ['Thế ạ.', 'Thế thôi ạ?', 'Rồi ạ.', 'Rồi sao nữa ạ?', 'Ra thế ạ.', 'Thế thì thôi ạ.'],
    speak: ['Nói gì ạ?', 'Em có gì để nói đâu.', '{Cô} hỏi chuyện gì ạ?', 'Em chưa nghĩ ra ạ.', 'Nói thì cũng thế thôi ạ.', 'Khó nói lắm ạ.'],
    call: ['Gì ạ?', 'Sao ạ?', 'Em đây.', '{Cô} gọi em ạ?', 'Có gì không ạ?', 'Lại em ạ?'],
  },
  en: {
    sorry: ['It is okay.', 'Never mind.', 'No problem.', 'Fine.', 'I forget it already.', "It's nothing."],
    thanks: ['No problem.', 'It is nothing.', "That's okay.", 'Just a small thing.', 'Okay, welcome.', 'It is normal.'],
    ack: ['Okay.', 'Yes.', 'Fine.', 'So?', 'That is all?', 'Right.'],
    speak: ['Say what?', 'About what?', 'I have nothing to say.', 'Hard to say.', "I don't know.", 'What do you want to hear?'],
    call: ['Here.', 'Yes?', 'Me again?', 'I am here.', 'What is it?', 'Hm?'],
  },
};
const politeKinds = ['comply', 'partial', 'deflect', 'answer', 'stop'];
const gruffKinds = ['pushback', 'curt', 'annoyed', 'upset'];

// Chuyện vu vơ thì ai cũng đáp được ngay, không phải nghĩ. Cột thứ ba dành cho cấp 1.
const smallTalk = [
  [/which do you (?:like|prefer)|do you (?:like|prefer) .* or /i, ['Dạ, both ạ.']],
  [/do you (?:like|play|have)/i, ['Dạ, yes, I do ạ.']],
  [/colou?r/i, ['Dạ, blue ạ.']],
  [/(?:did you|do you) eat|breakfast/i, ['Dạ, I eat phở ạ.']],
  [/tóc.*(?:tết|buộc)|(?:tết|buộc) tóc/i, ['Dạ, mẹ em làm cho ạ.']],
  [/(?:áo|giày|cặp|bút|vòng).*(?:mua|đâu|ai)/i, ['Dạ, mẹ em mua cho ạ.']],
  [/nuôi|chó|mèo/i, ['Dạ, có một con mèo ạ.']],
  [/biết (?:bơi|hát|nấu|sửa|đàn|chơi|vẽ)/i, ['Dạ, em biết một ít thôi ạ.']],
  [/màu gì/i, ['Dạ, màu xanh ạ.']],
  [/cuối tuần|nghỉ hè|du lịch|nghỉ tết/i, ['Dạ, em ở nhà là nhiều ạ.']],
  [/trời|thời tiết/i, ['Dạ, em thấy cũng dễ chịu ạ.']],
  [/(?:đi học|đến trường|đi về|về nhà) (?:bằng|với|cùng|thế nào)|ai (?:đưa|đón|chở)/i, ['Dạ, em đi xe đạp ạ.'], ['Dạ, mẹ đưa em đi ạ.']],
  [/ăn (?:sáng|trưa|cơm|gì)|đói/i, ['Dạ, em ăn rồi ạ.']],
  [/thích/i, ['Dạ, em thích nhiều lắm, khó chọn ạ.']],
  [/có (?:xem|đi|chơi|nghe) .*không/i, ['Dạ, thỉnh thoảng thôi ạ.']],
  [/(?:có|còn) mệt|(?:khoẻ|khỏe) không/i, ['Dạ, em bình thường ạ.']],
];
const chat = {
  vi: ['Dạ, cũng bình thường ạ.', 'Dạ, cũng như mọi hôm ạ.', 'Dạ, em không để ý ạ.', 'Dạ, em chưa nghĩ tới bao giờ ạ.', 'Dạ, em cũng không nhớ rõ ạ.', 'Sao tự nhiên {cô} hỏi thế ạ?'],
  en: ['Just normal, teacher.', 'The same every day, teacher.', 'I never think about it.', 'I like many things, teacher.', 'Um... I am okay.', 'Why do you ask, teacher?'],
};

const bank = {
  vi: {
    comply: willing.vi,
    partial: {
      ask: ['Dạ... {cô} hỏi khó quá ạ.', 'Dạ... để em nhớ đã ạ.', 'Dạ... em nói sau được không ạ?', 'Dạ... em chưa nghĩ kỹ ạ.', 'Dạ... khó nói lắm ạ.', 'Vâng... {cô} chờ em nghĩ tí.'],
      order: ['Vâng... em làm nốt chỗ này đã.', 'Em đang làm mà {cô}.', 'Dạ... tí nữa ạ.', 'Vâng... từ từ em làm ạ.', 'Dạ... em làm được một ít rồi ạ.', 'Vâng... {cô} chờ em tí.'],
      offer: ['Vâng... để em xem đã ạ.', 'Dạ... chắc cũng được ạ.', 'Vâng... thử xem sao ạ.', 'Dạ... để em tính đã ạ.', 'Vâng... lát nữa em trả lời ạ.', 'Dạ... em cũng chưa chắc ạ.'],
      tell: ['Dạ... thế ạ.', 'Vâng... em nghe rồi ạ.', 'Dạ... vâng ạ.', 'Vâng... em biết ạ.', 'Dạ... em hiểu ạ.', 'Vâng... cũng đúng ạ.'],
    },
    deflect: {
      ask: ['Sao {cô} lại hỏi thế ạ?', 'Dạ... em không biết nói sao ạ.', 'Chuyện đó để lúc khác được không ạ?', '{Cô} hỏi khó thế ạ.', 'Thôi, {cô} hỏi chuyện khác đi ạ.', 'Dạ... cũng không có gì để kể ạ.'],
      order: ['Dạ... tí nữa em làm ạ.', 'Em đang dở tay tí ạ.', 'Từ từ đã {cô} ơi.', 'Dạ... lát nữa được không ạ?', 'Để các bạn làm trước đi ạ.', 'Vội gì đâu {cô}.'],
      offer: ['Để em xem đã ạ.', 'Lúc đấy rồi tính ạ.', 'Dạ... chắc không cần đâu ạ.', 'Em tự lo được ạ.', 'Thôi, phiền {cô} lắm ạ.', 'Dạ... để hôm khác đi ạ.'],
      remind: ['Em có làm gì đâu ạ.', 'Các bạn cũng thế mà {cô}.', 'Có mỗi tí thôi mà {cô}.', 'Dạ... em quên mất ạ.', 'Em có để ý đâu ạ.', 'Ơ, em tưởng được ạ.'],
      comfort: ['Em có sao đâu ạ.', 'Dạ... không có gì đâu ạ.', '{Cô} cứ kệ em ạ.', 'Em bình thường mà {cô}.', 'Dạ... chuyện nhỏ thôi ạ.', 'Thôi, mình nói chuyện khác đi ạ.'],
      tell: ['Dạ... thế ạ?', 'Em nghe rồi ạ.', 'Dạ... để em xem đã ạ.', 'Vâng... cứ từ từ ạ.', 'Thế ạ? Em không để ý.', 'Dạ... em biết thế ạ.'],
    },
    pushback: {
      ask: ['{Cô} hỏi cái đó làm gì ạ?', 'Chuyện của em mà {cô}.', 'Em không muốn trả lời.', 'Sao {cô} cứ hỏi em thế?', 'Nói ra thì được gì ạ?', '{Cô} hỏi bạn khác đi.'],
      order: ['Em chưa muốn làm.', 'Thế thì để làm gì ạ?', 'Để em yên một lúc đi.', 'Em không thích.', '{Cô} cứ để em thế đi.', 'Lát nữa em làm, {cô} đừng giục.'],
      offer: ['Em không cần đâu.', 'Thế thì có khác gì đâu ạ.', 'Em tự lo được.', '{Cô} đừng ép em.', '{Cô} tính hết rồi còn hỏi em làm gì.', 'Tuỳ {cô}, em sao cũng được.'],
      remind: ['Em có làm gì sai đâu!', 'Sao lúc nào cũng là em?', 'Các bạn cũng thế, sao {cô} chỉ nói em?', 'Em biết rồi, {cô} không phải nhắc.', 'Có gì đâu mà {cô} nói.', 'Em có ảnh hưởng đến ai đâu.'],
      threat: ['{Cô} cho thì em chịu.', 'Có thế mà {cô} cũng doạ em.', 'Vâng, {cô} muốn làm gì thì làm.', 'Thế thì em cũng đành chịu.', 'Doạ thế thì em cũng vậy thôi.', '{Cô} chưa nghe em nói đã phạt.'],
      comfort: ['Em không sao hết.', 'Ai cũng nói thế mà.', '{Cô} có ở trong chuyện này đâu.', '{Cô} không phải lo cho em.', 'Nói thế thì ai chẳng nói được.', 'Thôi, {cô} không hiểu đâu.'],
      tell: ['Thôi, {cô} không hiểu đâu.', 'Vâng, {cô} nói gì chẳng đúng.', 'Thì em có nói gì đâu.', '{Cô} nói thế thì em chịu.', 'Thế nào cũng được, tuỳ {cô}.', 'Em nghe rồi, thế thôi ạ?'],
    },
    curt: {
      ask: ['Khó nói lắm ạ.', 'Em chưa nghĩ ra ạ.', 'Thì... cũng thế thôi ạ.', 'Em không biết nữa ạ.', 'Em không để ý ạ.', 'Nói ra dài lắm ạ.'],
      order: ['Tí nữa ạ.', 'Từ từ ạ.', 'Em biết rồi ạ.', 'Lát nữa ạ.', 'Em đang làm ạ.', 'Cũng được ạ.'],
      offer: ['Để em xem đã.', 'Sao cũng được ạ.', 'Tuỳ {cô} ạ.', 'Em chưa biết.', 'Chắc không cần đâu ạ.', 'Cũng được ạ.'],
      tell: ['Thế ạ.', 'Em không sao.', 'Em nghe rồi ạ.', 'Em biết ạ.', 'Bình thường ạ.', 'Cũng được ạ.'],
    },
    freeze: [silent, 'Dạ...', 'Em...', 'Dạ... em...', silent], ignore: [silent], shutdown: [silent],
    blowup: ['Em không nói nữa!', 'Đừng có bắt em nói nữa!', 'Để em yên đi!', 'Em không muốn nghe nữa!', 'Đủ rồi, em mệt lắm rồi!', 'Em chịu hết nổi rồi!'],
    hesitate: ['Để em nghĩ đã ạ...', 'Em... em chưa biết nữa.', 'Thôi, để lúc khác được không ạ?', 'Dạ... em sợ không được đâu ạ.', 'Em chưa chắc ạ...', 'Mai em trả lời được không ạ?'],
    agree: ['Thế cũng được ạ.', 'Vâng, em làm thế.', 'Dạ, em đồng ý ạ.', 'Vâng, em thử xem ạ.', 'Dạ, em nghe {cô} ạ.', 'Vâng, cứ thế đi ạ.'],
    annoyed: ['Em nghe rồi mà {cô}.', 'Biết rồi ạ.', '{Cô} nói câu này rồi mà.', 'Vâng, em nhớ rồi.', '{Cô} nhắc mãi thế ạ.', 'Em có quên đâu ạ.'],
    puzzled: ['Em cất rồi mà {cô}.', 'Ơ, em có cầm đâu ạ?', 'Dạ? Cái nào cơ ạ?', 'Ơ, có ở chỗ em đâu ạ?', 'Ơ, {cô} bảo cái gì ạ?', 'Em để gọn rồi mà {cô}.'],
    hurt: [silent, 'Dạ...', 'Em có cố ý đâu...', 'Em xin lỗi ạ...', 'Em biết rồi mà...', 'Sao {cô} nói em thế ạ...'],
    upset: {
      ask: ['Em không biết ạ.', '{Cô} hỏi bạn khác đi ạ.', 'Em không muốn nói ạ.', 'Dạ... em không rõ.', 'Em chịu ạ.', 'Dạ... để lúc khác ạ.'],
      tell: ['Vâng...', 'Dạ... em biết rồi ạ.', 'Em nghe rồi ạ.', 'Dạ...', 'Vâng, sao cũng được ạ.', 'Vâng, em hiểu rồi.'],
    },
  },
  en: {
    comply: willing.en,
    partial: {
      ask: ['Um... later, teacher.', 'It is hard to say...', 'I think... wait, teacher.', 'Um... a little.', 'I am not sure...', 'Wait me a minute, teacher.'],
      tell: ['Yes... wait me a minute.', 'I am doing, teacher.', 'Yes... I know.', 'Okay... slowly.', 'Yes... I hear you.', 'Um... okay.'],
    },
    deflect: {
      ask: ['Why do you ask, teacher?', 'Khó quá ạ... can we talk later?', 'You can ask my friend, teacher.', 'Um... nothing, teacher.', 'It is a long story, teacher.', 'I forget, teacher.'],
      tell: ['Later, teacher.', 'It is okay, teacher.', 'I am busy now, teacher.', 'Um... I see.', 'Wait, teacher, từ từ ạ.', 'My friends first, teacher.'],
    },
    pushback: {
      ask: ['Why do you ask me?', "I don't want to say.", 'It is my business.', 'Ask my friend, teacher.', 'Why always me?', 'What for?'],
      remind: ['I do nothing wrong!', "It's not my fault!", 'Why only me?', 'My friends do it too!', 'I know already!', 'It is only a little!'],
      tell: ["You don't understand.", "I don't like it.", 'I hear you already.', 'Leave me alone, please.', "I don't want it.", 'Not now, teacher.'],
    },
    curt: ['Nothing much.', "I don't know.", 'So so.', 'Hard to say.', 'I am fine.', 'Maybe.'],
    freeze: [silent, 'Um...', 'I...', 'Um... I...', silent], ignore: [silent], shutdown: [silent],
    blowup: ["I don't want to talk!", 'Stop, please!', 'Leave me alone!', 'I am tired!', "I don't want to listen!", 'Enough, teacher!'],
    hesitate: ['Um... let me think.', "I don't know, teacher...", 'Can I answer tomorrow?', 'Maybe... later?', 'I am not sure yet...', 'Um... it is hard for me.'],
    agree: ['Okay, teacher. I will do it.', 'Yes, I agree.', 'Okay, I try.', 'Yes, I can do that.', 'That is okay, teacher.', 'Yes... okay.'],
    annoyed: ['You said it already, teacher.', 'Yes, I know...', 'I remember, teacher.', 'Again, teacher?', 'I heard it, teacher.', 'Yes, yes, teacher.'],
    puzzled: ['But it is in my bag, teacher.', 'What, teacher?', 'I have nothing, teacher.', 'Which one, teacher?', 'It is not here, teacher.', 'Sorry? What is it?'],
    hurt: [silent, 'Sorry, teacher...', 'I only try, teacher...', "I didn't want that...", 'I know...', 'Um...'],
    upset: ['Yes...', 'Okay, teacher...', 'I know, teacher...', 'Um...', 'I hear you...', 'Okay...'],
  },
};
// Em nhút nhát thì né tránh khác em hay cãi: ngại, xin làm sau, chứ không vặn lại giáo viên.
const timid = {
  deflect: {
    ask: ['Dạ... em không biết nói thế nào ạ.', 'Em... em ngại nói lắm ạ.', 'Dạ... em nói sau được không ạ?', 'Em... em cũng không rõ ạ.', 'Dạ... {cô} hỏi bạn khác trước được không ạ?', 'Dạ... khó nói lắm ạ.'],
    order: ['Dạ... tí nữa em làm ạ.', 'Dạ... em đang làm dở ạ.', 'Em làm chậm lắm ạ.', 'Dạ... em làm một mình được không ạ?', 'Em... em ngồi đây một lúc nhé {cô}?', 'Dạ... em chưa làm được ạ.'],
    offer: ['Dạ... để tí nữa được không ạ?', 'Em... em ngại lắm ạ.', 'Dạ... có phải làm ngay không ạ?', '{Cô} đi cùng em nhé?', 'Dạ... em nghĩ đã ạ.', 'Em... em sợ lắm ạ.'],
    remind: ['Dạ... em có làm gì đâu ạ.', 'Em không cố ý đâu ạ.', 'Dạ... em quên mất ạ.', 'Dạ... tại em không để ý ạ.', 'Em... em tưởng được ạ.', 'Em có nói gì đâu ạ.'],
    comfort: ['Dạ... thật không ạ?', 'Dạ... em không sao đâu ạ.', 'Dạ... em cảm ơn {cô} ạ.', 'Dạ... em biết ạ.', 'Em... em muốn ngồi yên một lúc ạ.', 'Dạ... vâng ạ.'],
    tell: ['Dạ... thế ạ.', 'Vâng... em nghe ạ.', 'Dạ... em hiểu rồi ạ.', 'Dạ... em nhớ rồi ạ.', 'Em... vâng ạ.', 'Dạ... em không để ý ạ.'],
  },
  pushback: ['Em không muốn đâu ạ...', 'Thôi, em không làm đâu ạ.', '{Cô} đừng bắt em ạ...', 'Em muốn ngồi yên thôi ạ.', 'Em không thích đâu ạ...', 'Để em tự làm ạ...'],
};

// Em tự nói nhỏ với bạn cùng bàn, chưa ai hỏi gì, nên câu đầu phải tự có nghĩa và đúng chuyện của lớp đó. Câu sau là bạn đáp lại.
const partnerTalk = {
  'C1-DH': {
    idle: [['Cậu thích con nào nhất, voi hay khỉ?', 'Tớ thích khỉ, nó leo cây giỏi.'], ['Cậu đi sở thú bao giờ chưa?', 'Tớ đi rồi, voi to lắm!']],
    working: [['Con này tiếng Anh là gì ấy nhỉ?', 'Monkey, con khỉ đấy.'], ['Cậu đọc đến trang nào rồi?', 'Tớ đọc xong trang này rồi.']],
    tense: [['Tớ hơi đau bụng.', 'Cậu có muốn xuống phòng y tế không?'], ['Sắp đến lượt tớ chưa cậu?', 'Chưa đâu, còn mấy bạn nữa.'], [silent, 'Cậu đỡ đau chưa?']],
  },
  'C1-GD': {
    idle: [['Cậu vẽ gì đấy?', 'Tớ vẽ mẹ tớ, mà chưa tô màu được.'], ['Nhà cậu có mấy người?', 'Nhà tớ có bốn người.']],
    working: [['Tớ vẽ thêm cái cây được không?', 'Được, cậu vẽ cạnh cái nhà ấy.'], ['Cho tớ mượn cục tẩy nhé?', 'Ừ, cậu lấy đi.']],
    tense: [['Tớ không lấy của cậu đâu...', 'Thế sao bút lại ở ngăn bàn cậu?'], ['Các bạn nhìn tớ mãi...', 'Cậu nói với {cô} đi.'], [silent, 'Cậu cho tớ xin lại hộp bút nhé.']],
  },
  'DH-01': {
    idle: [['Tí ra chơi đá cầu không?', 'Làm xong bài đã, {cô} nhìn kìa.'], ['Hay mình nói tiếng Việt cho nhanh?', 'Không được, {cô} bảo nói tiếng Anh mà.']],
    working: [['Cậu hỏi tớ trước đi.', 'OK. What is your name?'], ['Cậu viết được mấy câu rồi?', 'Tớ được hai câu rồi.']],
    tense: [['{Cô} xem vở tớ kìa.', 'Thì cậu viết lại bằng tiếng Anh đi.'], ['Chắc tớ phải viết lại mất.', 'Để tớ chỉ cho một câu.'], [silent, 'Cậu đừng đùa nữa, làm đi.']],
  },
  'DH-04': {
    idle: [['Nãy cả lớp cười gì thế?', '{Cô} nói nhầm brush với have đấy.'], ['Trưa nay cậu ăn gì?', 'Tớ ăn phở.']],
    working: [['Từ này đọc thế nào nhỉ?', 'Breakfast, bữa sáng đấy.'], ['Cho tớ xem vở cậu một tí nhé?', 'Ừ, đây.']],
    tense: [['{Cô} có gọi tớ nữa không nhỉ?', 'Chắc không đâu.'], ['Tớ ngại quá.', 'Có sao đâu, ai cũng cười mà.'], [silent, 'Cậu hiểu bài chưa?']],
  },
  'GD-01': {
    idle: [['Tan học cậu về luôn không?', 'Tớ về luôn.'], ['Bao giờ mới hết giờ nhỉ?', 'Sắp rồi, mười phút nữa.']],
    working: [['Kế hoạch tuần tới ghi gì đấy?', 'Ghi trực nhật với lao động.'], ['Tuần này tổ mình trực nhật à?', 'Ừ, tổ mình đấy.']],
    tense: [['Cặp tớ để đâu cậu biết không?', 'Tớ không biết, cậu hỏi {cô} đi.'], ['Tớ bực lắm rồi đấy.', 'Thôi, đánh nhau là to chuyện đấy.'], [silent, 'Cậu bình tĩnh đã.']],
  },
  'GD-07': {
    idle: [['Mấy giờ rồi cậu?', 'Còn nửa tiếng nữa mới hết giờ.'], ['Bao giờ mới ra chơi nhỉ?', 'Hết tiết này là ra rồi.']],
    working: [['Bài 3 rút x hay rút y?', 'Rút x cho nhanh.'], ['Cậu làm đến bài mấy rồi?', 'Tớ đang làm bài 4.']],
    tense: [['Nãy các bạn quay tớ à?', 'Ừ, nhưng cậu bình tĩnh đã.'], ['Tớ chỉ muốn yên một lúc thôi.', 'Ừ, tớ không hỏi nữa.'], [silent, 'Cậu có sao không?']],
  },
  'C3-DH': {
    idle: [['Tự viết lâu thật đấy.', 'Thì cứ viết từng câu một.'], ['Cậu hay đọc sách gì?', 'Tớ hay đọc truyện ngắn.']],
    working: [['Câu mở đoạn cậu viết gì đấy?', 'Tớ viết là học sinh nên đọc mỗi ngày.'], ['Should với must dùng thế nào nhỉ?', 'Should nhẹ hơn, kiểu nên làm.']],
    tense: [['Giờ phải viết lại từ đầu à?', 'Viết ba câu thôi, tớ giúp.'], ['Tớ có chép của ai đâu.', 'Thì cậu nói cho {cô} biết cậu làm thế nào.'], [silent, 'Cậu thử tự viết một câu xem.']],
  },
  'C3-GD': {
    idle: [['Tớ chợp mắt một tí nhé.', 'Ừ, {cô} xuống thì tớ gọi.'], ['Còn tiết nào nữa không cậu?', 'Hết tiết này là về rồi.']],
    working: [['Kế hoạch này ghi gì bây giờ?', 'Ghi mấy môn cậu muốn kéo điểm.'], ['Cậu ghi mục tiêu gì thế?', 'Tớ ghi qua môn Toán.']],
    tense: [['Cả lớp nhìn tớ làm gì không biết.', 'Kệ các bạn đi.'], ['Tớ mệt thật mà.', 'Thì cậu nói với {cô} một tiếng đi.'], [silent, 'Cậu có sao không?']],
  },
};
const pairsFor = (situationId, behaviour, isTense) => {
  const { idle, working, tense } = partnerTalk[situationId];
  return isTense ? [tense] : behaviour === 'OFF_TASK' ? [idle, working] : [working, idle];
};

const gestures = {
  OFF_TASK: ['doodle', 'chat', 'yawn', 'sleep', 'head_down', 'tap_pen'], CONCEALING: ['write', 'peek', 'scratch_head'], PARTIAL: ['write', 'peek', 'think', 'tap_pen'], ON_TASK: ['write', 'read', 'lean_in'],
  CONTRIBUTING: ['raise', 'lean_in', 'call_out'], DEFENSIVE: ['cross_arms', 'look_away', 'call_out', 'head_down'], CRISIS: ['stand', 'cover_face', 'step_back'],
  relapse: ['phone'], signal: ['fidget', 'tap_pen', 'look_away'], spontaneous: ['drop_pen', 'sigh', 'look_clock', 'stretch'],
  comply: ['nod', 'thumbs_up', 'lean_in', 'write'], partial: ['scratch_head', 'peek', 'tap_pen', 'write'], deflect: ['shrug', 'scratch_head', 'look_clock', 'shake_head', 'look_away'], ignore: ['look_away', 'doodle', 'head_down'],
  pushback: ['cross_arms', 'call_out', 'shake_head', 'shrug', 'look_away'], curt: ['shrug', 'sigh', 'scratch_head', 'look_away'],
  freeze: ['look_down', 'cover_face', 'scared', 'plead'], blowup: ['stand', 'step_back'], shutdown: ['cover_face', 'head_down'], hesitate: ['fidget', 'scratch_head', 'tilt_head', 'look_down'], agree: ['nod', 'bow', 'thumbs_up'], annoyed: ['shrug', 'sigh', 'facepalm', 'look_clock'], puzzled: ['tilt_head', 'scratch_head', 'shrug'],
  reveal: ['look_down', 'fidget', 'scratch_head'], attempt: ['speak_up'], partner: ['chat', 'whisper'], joking: ['whisper', 'laugh'],
  stop: ['nod', 'scratch_head', 'look_down'], hurt: ['head_down', 'wipe_tears', 'look_down', 'look_away'], upset: ['sigh', 'shrug', 'look_down', 'look_away'],
};
// Nhận việc nào thì làm đúng dáng của việc đó, việc phải đi lại thì chỉ gật.
const taskGestures = { write: 'write', raise: 'raise', think: 'think', shake: 'shake_head', clap: 'clap' };
// Câu đã nói rõ ý thì cử chỉ theo câu, không theo vai.
const gesturesByLine = [
  [/xin lỗi|sorry/i, ['bow', 'scratch_head', 'look_down']],
  [/cảm ơn|thank/i, ['nod', 'thumbs_up', 'bow']],
  [/nghĩ|nhớ (?:lại|đã)|khoan|xem lại|gợi ý|think|wait|moment|minute/i, ['think', 'scratch_head', 'tap_pen', 'tilt_head']],
  [/(?:cho|chờ) (?:em|con)|được không ạ|please/i, ['plead', 'raise']],
  [/không (?:biết|rõ|chắc|nhớ)|chưa (?:chắc|biết|rõ)|quên|chịu (?:ạ|thôi)|khó|don't know|not sure|forget|hard/i, ['shake_head', 'shrug', 'scratch_head', 'tilt_head']],
  [/ngại|sợ|quietly/i, ['look_down', 'fidget']],
  [/(?:ổn|đỡ) rồi|hết buồn|yên tâm|feel better/i, ['wipe_tears', 'nod', 'lean_in']],
  [/đang nghe|(?:em|con) nghe ạ|chú ý|theo dõi|listen/i, ['lean_in', 'nod']],
  [/ghi dở|ghi nhớ|notebook/i, ['write', 'read']],
  [/đang vẽ/i, ['doodle']],
  [/^(?:Dạ, )?(?:có )?(?:em|con) (?:ạ|nữa)|giơ tay|^me,/i, ['raise', 'call_out']],
];
// Nhịp thứ hai, ngay khi nói xong: cãi xong thì quay đi, nhận lời xong thì bắt tay vào việc.
const followUps = {
  comply: ['write', 'lean_in', 'read'], partial: ['tap_pen', 'peek', 'look_clock', 'stretch'], deflect: ['tap_pen', 'look_clock', 'doodle', 'look_away'], pushback: ['cross_arms', 'tap_pen', 'sigh', 'look_away'], curt: ['fidget', 'tap_pen', 'look_clock'], blowup: ['step_back', 'cross_arms'],
  freeze: ['fidget', 'look_down', 'plead'], shutdown: ['head_down'], hesitate: ['think', 'fidget', 'tap_pen'], agree: ['lean_in', 'write', 'thumbs_up'], annoyed: ['tap_pen', 'sigh', 'look_away'], puzzled: ['tilt_head', 'peek'],
  reveal: ['fidget', 'sigh', 'look_down'], attempt: ['lean_in', 'nod', 'tilt_head'], signal: ['look_away', 'tap_pen', 'sigh'], answer: ['lean_in', 'tap_pen', 'tilt_head', 'peek'], greet: ['lean_in', 'write', 'read'], stop: ['write', 'read', 'lean_in'], hurt: ['fidget', 'head_down', 'wipe_tears', 'look_away'], upset: ['tap_pen', 'sigh', 'look_away'],
};
export const gestureNames = [...new Set([gestures, followUps, ['point'], taskGestures, gesturesByLine.map(([, names]) => names), Object.values(roles).map(({ answerGestures }) => answerGestures)].flatMap((group) => Object.values(group).flat()))];

const voiceByReaction = {
  pushback: 'sulky', curt: 'mutter', blowup: 'loud', freeze: 'shaky', hesitate: 'mutter', annoyed: 'sulky', deflect: 'mutter', partial: 'mutter', reveal: 'shaky', partner: 'whisper', signal: 'mutter', agree: 'normal', comply: 'normal', stop: 'mutter', hurt: 'sulky', upset: 'sulky', joking: 'whisper',
};
const withdrawnGestures = { CRISIS: ['cover_face', 'scared'], DEFENSIVE: ['look_down', 'head_down', 'fidget'], reveal: ['look_down', 'fidget', 'wipe_tears'] };

// Bạn vừa bị mắng thì mấy lượt sau vẫn dỗi, không đáp hào hứng ngay.
const kindOf = ({ isClassmate, behaviour, reaction }, role, isTense) => {
  if (isClassmate && behaviour === 'DEFENSIVE' && ['answer', 'comply'].includes(reaction)) return 'upset';
  return reaction === 'partner' && role === 'joker' && behaviour === 'OFF_TASK' && !isTense ? 'joking' : reaction;
};

const askings = ['ask', 'opinion', 'survey', 'invite'];

function talkFor({ teacherUtterance, isClassmate, reaction }) {
  if (reaction === 'greet') return 'greet';
  if (!teacherUtterance) return reaction === 'stop' ? 'remind' : 'tell';
  const { text, tone, isToMe } = teacherUtterance;
  const talk = ['harsh', 'humiliating'].includes(tone) ? 'remind' : talkOf(text);
  if (reaction === 'stop' && !courtesy.vi[talk]) return 'remind';
  if (isClassmate && reaction === 'comply' && [...askings, 'tell'].includes(talk)) return 'order';
  // Nhắc cả lớp thì em chính không cãi như thể mình bị nhắc riêng.
  return talk === 'remind' && !isClassmate && !isToMe ? 'tell' : talk;
}

const linesIn = (table, talk) => (Array.isArray(table) ? table : table[talk] ?? table[nearest[talk]] ?? table.tell);

// Các nhóm câu theo thứ tự ưu tiên: đúng chuyện đang xảy ra, đúng tính cách, rồi mới tới câu chung.
function linesFor(brief, kind, talk, { role, level, style }) {
  const { isClassmate, language, reaction, teacherUtterance, situationId, studentId } = brief;
  const isVietnamese = language === 'vi';
  const manners = gruffKinds.includes(kind) ? gruff : politeKinds.includes(kind) ? courtesy : undefined;
  if (manners?.[language][talk]) return [manners[language][talk]];
  if (!isClassmate && kind !== 'answer') return [linesIn((isVietnamese && style === 'withdraw' && timid[kind]) || bank[language][kind] || [silent], talk)];
  if (kind === 'upset') return [linesIn(bank[language].upset, reaction === 'comply' ? 'tell' : talk)];
  const { lines, linesEn } = roles[role] ?? {};
  if (kind === 'hurt') return [isVietnamese ? lines.hurt : [], bank[language].hurt];
  const isAsked = askings.includes(talk);
  const [, usual = [], little = usual] = (isVietnamese && (isAsked || !isClassmate) && smallTalk.find(([pattern]) => pattern.test(teacherUtterance?.text))) || [];
  const casual = level === 1 ? little : usual;
  // Em chính chỉ ra answer khi bộ máy đã chắc là hỏi chuyện vu vơ.
  if (!isClassmate) return [casual, chat[language]];
  const about = isVietnamese && ['ask', 'opinion'].includes(talk) ? linesAbout(situationId, studentId, teacherUtterance.text) : [];
  const own = isVietnamese ? { ...lines, ask: lines?.ask[level] } : { ask: linesEn };
  return [about, casual, own[talk] ?? [], linesIn(willing[language], talk)];
}

// Bạn được nhắc hay được dỗ thì không đứng lên trả lời như lúc được hỏi.
const wayOf = (kind, talk) => (kind !== 'answer' || askings.includes(talk) ? kind : ['remind', 'threat'].includes(talk) ? 'stop' : 'comply');

function gesturesFor({ behaviour, task, lastGesture }, kind, line, role, style) {
  if (kind === 'comply' && task) return [taskGestures[task.pose] ?? 'nod'];
  if (kind === 'greet') return roles[role].greetGestures;
  const list = gesturesByLine.find(([pattern]) => pattern.test(line ?? ''))?.[1] ?? ((style === 'withdraw' && (withdrawnGestures[kind] ?? withdrawnGestures[behaviour])) || (kind === 'answer' && roles[role]?.answerGestures) || gestures[kind] || gestures[behaviour]);
  const others = list.filter((name) => name !== lastGesture);
  return others.length > 0 ? others : list;
}

// dice đi cùng cả buổi nên nhớ luôn những gì đã dùng. Hết cái mới thì lấy cái đã dùng lâu nhất.
function pickNew(dice, memory, lists, recent = []) {
  dice[memory] ??= [];
  const used = [...dice[memory], ...recent];
  const unused = lists.map((list) => list.filter((item) => !used.includes(item))).find((list) => list.length > 0);
  const picked = unused ? unused[Math.floor(nextRandom(dice) * unused.length)] : lists.flat().reduce((oldest, item) => (used.lastIndexOf(item) < used.lastIndexOf(oldest) ? item : oldest));
  dice[memory].push(picked);
  return picked;
}

export function templateAct(brief, dice, { address = 'cô', style = 'pushback', self = 'em', role, level = self === 'con' ? 1 : 2 } = {}) {
  const { reaction, behaviour, innerState, situationId, allowedActions, reveal, attempt, avoidLines } = brief;
  const inOwnWords = (line) => speakTo(self === 'con' ? callSelfCon(line) : line, address);
  const isPartnerBeat = reaction === 'partner';
  const isTense = ['DEFENSIVE', 'CRISIS'].includes(behaviour) || /(?<!hơi )căng/.test(innerState);
  const kind = kindOf(brief, role, isTense);
  const said = talkFor(brief);
  const way = wayOf(kind, said);
  const [talk, reply] = isPartnerBeat ? pickNew(dice, 'talks', pairsFor(situationId, behaviour, isTense)) : [];
  const lists = reveal.ideas ? [reveal.ideas] : isPartnerBeat ? [[talk]] : linesFor(brief, kind, said, { role, level, style });
  const speech = attempt?.join(' ') ?? pickNew(dice, 'said', lists.map((list) => list.map(inOwnWords)), avoidLines);
  const gesture = pickNew(dice, 'moved', [gesturesFor(brief, way, speech, role, style)]);
  const later = (followUps[way] ?? []).filter((name) => name !== gesture);
  return {
    speech, action: allowedActions.length === 1 ? allowedActions[0] : 'gesture', gesture, gestureAfter: later.length > 0 ? pickNew(dice, 'moved', [later]) : undefined,
    voiceStyle: voiceByReaction[kind] ?? 'normal', partner: reply ? { speech: speakTo(reply, address), voiceStyle: 'whisper' } : null, isTemplate: true,
  };
}

const callSelfCon = (line) => line && line.replace(/(?<!\p{L})em(?!\p{L})/gu, 'con').replace(/(?<!\p{L})Em(?!\p{L})/gu, 'Con');
const capitalize = (word) => word[0].toUpperCase() + word.slice(1);
export const speakTo = (line, address) => line && line.replaceAll('{cô}', address).replaceAll('{Cô}', capitalize(address));
