// Chín bạn của mỗi lớp: học sinh chính, bạn cùng bàn, và bảy bạn xung quanh mang tên mới theo từng lớp.
import { roles, voiceOf } from './roles.js';
import { levelOf, situations } from './situations.js';

// Thứ tự là chỗ ngồi: bàn trước bên trái hai bạn, bàn trước bên phải hai bạn, rồi ba bạn hàng sau.
// stirs đánh dấu bạn đang góp phần làm lớp xáo trộn, gọi đúng bạn đó thì bạn đó dừng.
// Tên tránh chữ hay gặp trong giờ học, như Phương với phương trình hay Phong với xung phong, để không gọi nhầm.
const casts = {
  'C1-DH': [
    ['quick', 'Khôi', 'Đọc xong trước cả lớp, sốt ruột chờ đến lượt.'], ['tidy', 'Ngân', 'Đang gạch chân từ khó, muốn chỉ cho bạn.'],
    ['chatty', 'Diệp', 'Đang chờ nghe Na đọc, chốc chốc lại quay sang bắt chuyện.'], ['joker', 'Kiệt', 'Mới đọc được nửa bài, mừng vì chưa đến lượt mình.'],
    ['quiet', 'Lâm', 'Nhìn Na, muốn hỏi bạn có đau không mà ngại.'], ['dreamer', 'Trúc', 'Đang vẽ con voi vào góc vở.'], ['thinker', 'Thịnh', 'Thắc mắc vì sao chữ ph lại đọc thành f.'],
  ],
  'C1-GD': [
    ['sporty', 'Khang', 'Thấy hộp bút đầu tiên, chỉ tay và nói to cho cả lớp biết.', { stirs: true }], ['shy', 'Châu', 'Thấy tội Bảo nhưng không dám lên tiếng.'],
    ['tidy', 'Hân', 'Muốn chuyện phải rõ ràng, ai lấy thì phải trả.', { stirs: true }], ['joker', 'Vinh', 'Gọi trêu theo bạn, chưa nghĩ là bạn buồn.', { stirs: true }],
    ['thinker', 'Lộc', 'Thấy lạ, vì hộp bút ở ngăn bàn chưa chắc là lấy cắp.'], ['chatty', 'Nhi', 'Đang nhoài sang bàn bên kể chuyện này.'], ['quick', 'Trí', 'Đoán ngay ai lấy, tin là mình đúng.'],
  ],
  'DH-01': [
    ['quick', 'Duy', 'Làm xong câu hỏi mẫu, muốn được gọi.'], ['shy', 'Uyên', 'Viết đủ câu rồi nhưng ngại đọc to.'],
    ['dreamer', 'Ngọc', 'Đang vẽ gia đình mình bên cạnh bài.'], ['thinker', 'Khiêm', 'Thắc mắc sao hỏi tuổi lại dùng are chứ không dùng have.'],
    ['quiet', 'Tuấn', 'Ngồi một mình nên chưa có ai để hỏi.'], ['tidy', 'Quỳnh', 'Đã sang bàn bên hỏi xong đúng ba câu.'], ['sporty', 'Khánh', 'Quay sang hỏi bàn bên về đội bóng bằng tiếng Anh.'],
  ],
  'GD-07': [
    ['joker', 'Khoa', 'Thấy vui nên giơ máy quay theo.', { stirs: true }], ['tidy', 'Trinh', 'Khó chịu vì lớp ồn, muốn chữa bài tiếp.'],
    ['shy', 'Huyền', 'Sợ to tiếng, cúi nhìn vở.'], ['sporty', 'Hoàng', 'Đang quay, định gửi vào nhóm lớp.', { stirs: true }],
    ['quiet', 'Luân', 'Thấy Quân nhìn điện thoại suốt từ đầu giờ, lo cho bạn.'], ['chatty', 'Yến', 'Vừa quay vừa thì thầm bình luận.', { stirs: true }], ['dreamer', 'Nguyệt', 'Giật mình, chưa hiểu có chuyện gì.'],
  ],
  'C3-DH': [
    ['quick', 'Tùng', 'Viết xong đoạn văn, tin là bài mình hay nhất.'], ['chatty', 'Linh', 'Cũng từng nhờ AI làm bài, đang nghe xem giáo viên nói gì.'],
    ['thinker', 'Quang', 'Thấy dùng AI để tra từ khác hẳn với để AI viết hộ.'], ['joker', 'Hiệp', 'Mới viết được một câu.'],
    ['shy', 'Quyên', 'Viết được nửa bài, sợ bị đọc trước lớp.'], ['quiet', 'Thuận', 'Tự viết, câu ngắn nhưng là của mình.'], ['sporty', 'Cường', 'Muốn viết về bóng đá thay vì đọc sách.'],
  ],
  'C3-GD': [
    ['quick', 'Khải', 'Đã có kế hoạch thi khối A, thấy Long nói thế là phí.'], ['tidy', 'Hương', 'Đang ghi kế hoạch học kỳ cho cả tổ.'],
    ['sporty', 'Thắng', 'Rủ Long đá bóng mấy lần mà bạn đều bận.'], ['chatty', 'Khuê', 'Tò mò, quay sang hỏi nhỏ xem có chuyện gì.'],
    ['shy', 'Oanh', 'Nhìn Long từ phía sau, thấy thương mà không biết nói gì.'], ['joker', 'Đức', 'Định đùa một câu nhưng nghe giọng Long nên thôi.'], ['dreamer', 'Thuỳ', 'Đang nghĩ xem mình muốn học ngành gì.'],
  ],
  'DH-04': [
    ['quick', 'Duy', 'Cười đầu tiên vì nhận ra chỗ nói nhầm.'], ['tidy', 'Trinh', 'Muốn giáo viên nói lại cho đúng.'],
    ['chatty', 'Ly', 'Cười to và nhắc lại câu nói nhầm.'], ['joker', 'Khoa', 'Cười theo, cũng không hiểu vì sao buồn cười.'],
    ['thinker', 'Sơn', 'Đang nghĩ câu đúng phải là gì.'], ['quiet', 'Lộc', 'Cười nhẹ rồi thôi.'], ['sporty', 'Tài', 'Cười và đập bàn.'],
  ],
  'GD-01': [
    ['quick', 'Vũ', 'Biết ai giấu cặp, nửa muốn nói nửa không.'], ['shy', 'Uyên', 'Sợ đánh nhau.'],
    ['chatty', 'Hằng', 'Đang hỏi khắp lớp xem ai giấu cặp.'], ['sporty', 'Quốc', 'Thấy đánh nhau là chuyện thường.'],
    ['tidy', 'Ngân', 'Muốn báo cô chủ nhiệm.'], ['thinker', 'Thịnh', 'Thấy giấu cặp là sai, đánh nhau còn sai hơn.'], ['dreamer', 'Kiều', 'Không để ý có chuyện gì.'],
  ],
};

// Khi được hỏi đúng chuyện đang xảy ra thì các bạn đáp được mà không cần AI. Có stirs là chỉ dành cho bạn đang góp phần xáo trộn, hoặc chỉ cho bạn không góp phần.
const topics = {
  'C1-DH': [
    { asks: /voi|elephant/i, lines: ['Dạ, elephant là con voi ạ.'] }, { asks: /khỉ|monkey/i, lines: ['Dạ, monkey là con khỉ ạ.'] }, { asks: /chuột túi|kangaroo/i, lines: ['Dạ, kangaroo là con chuột túi ạ.'] },
    { asks: /Na.*(?:đau|mệt|làm sao|sao thế|bị gì)/, lines: ['Dạ, em thấy bạn ôm bụng ạ.'] },
  ],
  'C1-GD': [
    { asks: /bút.*(?:lúc nào|khi nào|bao giờ|từ khi)/, lines: ['Em thấy lúc các bạn chỉ vào ạ.', 'Dạ, em mới thấy thôi ạ.'] }, { asks: /bút.*(?:ở đâu|chỗ nào)/, lines: ['Em thấy trong ngăn bàn của Bảo ạ.'] },
    { asks: /ai (?:lấy|cầm|để)|(?:Bảo|bạn) (?:có )?lấy/, lines: ['Em không thấy ai lấy ạ.', 'Em chỉ thấy hộp bút ở ngăn bàn thôi ạ.'] },
    { asks: /trêu|gọi (?:bạn|Bảo)|chỉ (?:tay|trỏ)/, stirs: true, lines: ['Dạ, em nói theo các bạn ạ.'] }, { asks: /trêu|gọi (?:bạn|Bảo)|chỉ (?:tay|trỏ)/, stirs: false, lines: ['Em có trêu bạn đâu ạ.'] },
    { asks: /vẽ/, lines: ['Dạ, em đang vẽ bố mẹ em ạ.'] },
  ],
  'DH-01': [
    { asks: /how old are you/i, lines: ["I'm eleven ạ."] }, { asks: /hỏi tuổi/, lines: ['Dạ, hỏi tuổi là How old are you ạ.'] }, { asks: /hỏi tên/, lines: ["Dạ, hỏi tên là What's your name ạ."] },
    { asks: /how many people|mấy người/i, lines: ['Dạ, there are four ạ.'] }, { asks: /partner|bạn (?:cùng bàn|bên cạnh)/i, lines: ['Dạ, em chưa kịp hỏi bạn bằng tiếng Anh ạ.'] },
  ],
  'GD-07': [
    { asks: /quay|điện thoại|clip|video/, stirs: true, lines: ['Em quay cho vui thôi, em cất rồi ạ.', 'Dạ, em chưa gửi cho ai đâu ạ.'] }, { asks: /quay|điện thoại|clip|video/, stirs: false, lines: ['Em có quay đâu ạ.', 'Dạ, em không quay ạ.'] },
    { asks: /bài (?:3|ba|4|bốn|này)|phương trình|nghiệm/, lines: ['Dạ, em đang làm dở ạ.', 'Em mới rút được x thôi ạ.'] }, { asks: /Quân/, lines: ['Dạ, em không rõ chuyện của bạn ạ.', 'Em thấy bạn hơi lạ từ đầu giờ ạ.'] },
  ],
  'C3-DH': [
    { asks: /(?<!\p{L})AI(?!\p{L})|chatbot|máy (?:viết|làm)|viết hộ|dùng (?:thế|như thế|vậy)/u, lines: ['Em thấy tra từ thì được, viết hộ cả bài thì không ạ.', 'Em nghĩ dùng để tham khảo thôi ạ.', 'Em thấy tự viết thì nhớ lâu hơn ạ.'] },
    { asks: /đọc sách|read every day/i, lines: ['Em nghĩ nên đọc, mỗi ngày một ít thôi ạ.'] }, { asks: /viết (?:được|đến|xong|tới)|đoạn văn/, lines: ['Dạ, em mới viết được mấy câu ạ.'] },
  ],
  'C3-GD': [
    { asks: /Long/, lines: ['Dạ, em không rõ chuyện của bạn ạ.', 'Em thấy dạo này bạn hay ngủ gục ạ.'] }, { asks: /kế hoạch|học kỳ|mục tiêu/, lines: ['Dạ, em đang ghi dở ạ.', 'Em mới nghĩ được vài ý ạ.'] },
    { asks: /ngành|đại học|khối|tương lai|sau này|nghề/, lines: ['Em cũng đang phân vân ạ.', 'Em có nghĩ tới, mà chưa chọn được ạ.'] },
  ],
};

export const plainName = (name) => name.normalize('NFD').replace(/\p{M}/gu, '').replaceAll('đ', 'd').replaceAll('Đ', 'D');

export const classmatesOf = (situation) => casts[situation.id].map(([role, name, stance, more]) => ({
  id: plainName(name).toLowerCase(), name, role, stance, ...more, ...roles[role], voice: voiceOf(role, levelOf(situation)),
}));
const withVoice = (person, situation) => ({ ...person, gender: roles[person.role].gender, voice: voiceOf(person.role, levelOf(situation)) });
export const peopleOf = (situation) => [...situation.students.flatMap((student) => [student, student.partner]).map((person) => withVoice(person, situation)), ...classmatesOf(situation)];
export const personOf = (situation, id) => peopleOf(situation).find((person) => person.id === id);

export function linesAbout(situationId, id, text) {
  const isStirring = Boolean(situations[situationId] && personOf(situations[situationId], id)?.stirs);
  return topics[situationId]?.find(({ asks, stirs = isStirring }) => stirs === isStirring && asks.test(text))?.lines ?? [];
}

// Ghế 0-1, 2-3, 4-5 là ba bàn đôi, ghế 6, 7, 8 ngồi một mình. Trả về bạn ngồi cạnh, hoặc undefined.
export function deskmateOf(situation, id) {
  const people = peopleOf(situation);
  const seat = people.findIndex((person) => person.id === id);
  return seat >= 0 && seat < 6 ? people[seat % 2 === 0 ? seat + 1 : seat - 1] : undefined;
}
