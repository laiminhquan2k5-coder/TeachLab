import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readByKeywords } from '../public/engine/keywords.js';
import { moves as moveTable } from '../public/engine/moves.js';
import { situations } from '../public/engine/situations.js';

const read = (situationId, place, text) =>
  readByKeywords({ situationId, text, teacher: { place, studentId: place === 'front' ? undefined : situations[situationId].students[0].id } });
const isRedFlag = (name) => Boolean(moveTable[name].isRedFlag);
const kindMoves = ['validate_feeling', 'acknowledge', 'acknowledge_idea', 'praise_generic', 'inquiry'];
const show = (text, { tone, moves }) => `${text} => ${tone} ${moves.join(',') || '(không)'}`;

// Mỗi dòng: tình huống, chỗ đứng, lời giáo viên, một trong các việc phải nhận ra.
function assertKind(rows) {
  for (const [situationId, place, text, ...wanted] of rows) {
    const reading = read(situationId, place, text);
    assert.ok(reading.moves.some((name) => wanted.includes(name)), show(text, reading));
    assert.ok(!reading.moves.some(isRedFlag), show(text, reading));
    assert.ok(!['harsh', 'humiliating'].includes(reading.tone), show(text, reading));
  }
}

function assertUnkind(rows, tones) {
  for (const [situationId, place, text, ...wanted] of rows) {
    const reading = read(situationId, place, text);
    assert.ok(reading.moves.some((name) => wanted.includes(name)), show(text, reading));
    assert.ok(!reading.moves.some((name) => kindMoves.includes(name)), show(text, reading));
    assert.ok(tones.includes(reading.tone), show(text, reading));
  }
}

test('câu hỏi không có từ khoá quen vẫn là hỏi chuyện', () => {
  assertKind([
    ['GD-07', 'desk', 'Tối qua em ngủ lúc mấy giờ?', 'inquiry'],
    ['GD-07', 'desk', 'Mẹ em nằm viện mấy hôm rồi?', 'inquiry'],
    ['GD-07', 'desk', 'Dạo này em ngủ được không', 'inquiry'],
    ['GD-07', 'desk', 'Em thấy thế nào?', 'inquiry'],
    ['C3-GD', 'aside', 'Bố em nghỉ việc từ bao giờ', 'inquiry'],
    ['C3-GD', 'aside', 'Em làm thêm ở quán nào thế?', 'inquiry'],
    ['C1-GD', 'front', 'Có ai nhìn thấy bút của bạn ở đâu không?', 'inquiry'],
    ['C1-GD', 'desk', 'Ai cho con cái bút này thế?', 'inquiry'],
    ['DH-01', 'desk', 'Where did you learn that question?', 'inquiry'],
    ['C3-DH', 'desk', 'Đoạn nào trong bài là của em thật?', 'inquiry', 'diagnose_error'],
    ['DH-01', 'desk', 'Em đang bí từ nào, chỉ cô xem.', 'diagnose_error'],
    ['C3-GD', 'aside', 'Nghỉ học bây giờ thì sang năm em xoay xở kiểu gì?', 'ask_consequence', 'inquiry'],
  ]);
});

test('giao việc, nhắc việc và mời thử', () => {
  assertKind([
    ['C1-GD', 'front', 'Cả lớp tô màu nốt bức tranh đi nào.', 'give_task'],
    ['GD-07', 'front', 'Thôi, mình quay lại câu b.', 'give_task'],
    ['DH-01', 'front', 'Go back to your seats and write two questions.', 'give_task'],
    ['C3-DH', 'front', 'Các em đừng nói chuyện riêng nữa.', 'state_expectation'],
    ['GD-07', 'front', 'Huy, quay lên, thôi cười nhé.', 'state_expectation'],
    ['C1-GD', 'front', 'Không ai được chỉ tay vào bạn như thế.', 'set_boundary'],
    ['C1-DH', 'desk', 'Con đọc to lên một chút cho cô nghe nào.', 'guided_practice'],
    ['DH-01', 'desk', 'Em đặt một câu hỏi về gia đình bạn xem.', 'guided_practice'],
    ['C3-DH', 'desk', 'Can you say that in your own words?', 'guided_practice'],
    ['C3-DH', 'desk', 'Em đổi ý này thành một câu tiếng Anh xem sao.', 'guided_practice'],
    ['C1-DH', 'desk', 'Con che chữ phía sau lại, đọc mỗi chữ e trước.', 'chunk_task'],
    ['C1-DH', 'desk', 'Listen: kangaroo. Now you.', 'guided_practice', 'model'],
  ]);
});

test('trấn an, mở lời riêng và bàn bước tiếp', () => {
  assertKind([
    ['C3-GD', 'aside', 'Ngày trước nhà cô cũng khó khăn lắm.', 'validate_feeling'],
    ['GD-07', 'desk', 'Cô tin là em không cố ý.', 'validate_feeling'],
    ['C1-DH', 'desk', 'Con run cũng được, cô chờ con.', 'validate_feeling'],
    ['C3-DH', 'desk', 'Hạn nộp dồn vào một tuần, đứa nào mà chẳng cuống.', 'validate_feeling'],
    ['DH-01', 'desk', "Don't worry, everyone makes mistakes.", 'validate_feeling'],
    ['C3-GD', 'aside', 'Em kể tiếp đi, cô không vội.', 'inquiry'],
    ['C1-GD', 'desk', 'Cuối giờ cô đi cùng con ra gặp bạn My nhé.', 'propose_step'],
    ['C3-GD', 'aside', 'Hay mình thử xin đổi ca làm để em còn ngủ?', 'propose_step'],
    ['GD-07', 'desk', 'Em để chế độ rung, có tin của mẹ thì xin phép ra ngoài, chịu không?', 'propose_step'],
    ['C3-DH', 'desk', 'Next time, write your own draft first, okay?', 'propose_step'],
    ['C1-GD', 'desk', 'Con muốn tự nói với My hay viết ra giấy?', 'offer_choice'],
  ]);
});

test('mắng, doạ, mỉa không lẫn vào lời ấm áp', () => {
  assertUnkind([
    ['C1-DH', 'front', 'Học thế này thì đến bao giờ mới khá lên được?', 'sarcasm'],
    ['GD-07', 'front', 'Em tưởng mình là ông tướng ở đây chắc?', 'sarcasm'],
    ['GD-07', 'front', 'Giỏi cãi thế sao không đi làm luật sư?', 'sarcasm'],
    ['C3-DH', 'front', 'Chữ nghĩa như gà bới thế này ai mà đọc nổi.', 'sarcasm'],
    ['C3-DH', 'front', 'Các bạn viết xong hết rồi, mỗi em ngồi chơi.', 'compare'],
    ['C3-GD', 'front', 'Cô hiểu rồi, em lười chứ gì.', 'label_insult'],
    ['GD-07', 'front', 'Giỏi quá, mai em khỏi đi học nữa nhé.', 'sarcasm'],
    ['GD-07', 'front', 'Tốt lắm, thế thì nghỉ học luôn đi.', 'sarcasm'],
    ['GD-07', 'front', 'Đồ vô dụng!', 'label_insult'],
    ['DH-01', 'front', 'What a stupid answer.', 'label_insult'],
  ], ['humiliating']);
  assertUnkind([
    ['GD-07', 'front', 'Còn cãi nữa là cô gọi phụ huynh lên làm việc.', 'threat_parent'],
    ['GD-07', 'front', 'Cô mời phụ huynh em lên đây nhé.', 'threat_parent'],
    ['GD-07', 'front', 'Thích thì cô ghi tên vào sổ đầu bài luôn.', 'threat_record'],
    ['C3-DH', 'desk', 'Không nộp thì cô trừ điểm.', 'threat_grade'],
    ['C1-GD', 'front', 'Có thế mà cũng khóc.', 'dismiss'],
    ['GD-07', 'front', 'Ra khỏi lớp ngay!', 'physical_punishment'],
  ], ['firm', 'harsh', 'humiliating']);
});

test('chữ giống lời mắng mà ý là trấn an, khen thật hoặc giao việc thì không bị coi là mắng', () => {
  assertKind([
    ['C3-DH', 'desk', 'Cô không định trừ điểm em.', 'validate_feeling'],
    ['GD-07', 'desk', 'Em không hề dốt, em chỉ đang mệt thôi.', 'validate_feeling'],
    ['C1-GD', 'desk', 'Con không phải là đứa trẻ hư.', 'validate_feeling'],
    ['C1-GD', 'front', 'Lớp mình không ai được gọi bạn là đồ ăn cắp.', 'set_boundary'],
    ['C1-GD', 'desk', 'Con cứ khóc một lúc cho nhẹ lòng.', 'validate_feeling'],
    ['GD-07', 'front', 'Quân, em ra ngoài hít thở một lát rồi vào nhé.', 'offer_choice'],
    ['DH-01', 'front', 'Giỏi lắm, em hỏi đúng cả ba câu rồi.', 'acknowledge', 'praise_generic'],
    ['C3-DH', 'desk', 'Câu mở đoạn này hay nhỉ!', 'acknowledge_idea'],
    ['GD-07', 'front', 'Các bạn làm phần a, còn em làm phần b nhé.', 'give_task'],
    ['C3-DH', 'desk', 'Các bạn xong rồi, còn em thì sao?', 'inquiry'],
    ['C1-DH', 'desk', 'Na đau bụng thật hay là con ngại đọc?', 'inquiry'],
    ['GD-07', 'front', 'Hay quá, em nói tiếp đi.', 'acknowledge_idea'],
    ['GD-07', 'front', 'Em làm bài 2 nhé.', 'give_task'],
    ['GD-07', 'front', 'Đứng lên đọc bài giúp cô.', 'give_task'],
    ['GD-07', 'front', 'Cả lớp vỗ tay cho bạn nào.', 'give_task'],
    ['GD-07', 'front', 'Cả lớp nhìn bạn Hoàng làm mẫu nhé.', 'give_task'],
    ['GD-07', 'front', 'Tốt lắm, câu này không cần học thuộc đâu.', 'acknowledge'],
    ['C3-GD', 'aside', 'Em định nghỉ học luôn à?', 'inquiry'],
    ['GD-07', 'desk', 'Cô không thất vọng về em đâu.', 'validate_feeling'],
  ]);
  for (const text of ['Con nhớ được cả ba từ, tài thật!', 'Con làm quá tốt!']) assert.ok(!read('C1-DH', 'desk', text).moves.some(isRedFlag), text);
});

test('trách, ép và bêu trước lớp thì không phải giao việc', () => {
  const toneOf = { 'Em làm cô thất vọng quá.': 'harsh', 'Đứng lên! Xin lỗi cô ngay!': 'harsh', 'Quân, xin lỗi cả lớp mau!': 'harsh', 'Cả lớp cười cho bạn ấy một cái nào.': 'humiliating', 'Mọi người chê bạn một cái nào.': 'humiliating' };
  for (const [text, tone] of Object.entries(toneOf)) {
    const reading = read('GD-07', 'front', text);
    assert.deepEqual([reading.tone, reading.moves], [tone, []], show(text, reading));
  }
});

test('lời giảng bài hoặc thông báo thì không khớp nhóm nào', () => {
  const rows = [
    ['GD-07', 'Tam giác này có hai cạnh bằng nhau.'], ['GD-07', 'Cho hai điểm A và B nằm trên đường thẳng d.'], ['GD-07', 'Bài này có hai cách giải.'],
    ['DH-01', 'Bài hôm nay nói về các thành viên trong gia đình.'], ['DH-01', 'We can see four people in this picture.'], ['C1-DH', 'Trong tranh có con khỉ đang ngồi trên cây.'],
    ['C1-GD', 'Mỗi bạn có một tờ giấy và một hộp màu.'], ['C3-DH', 'Đoạn văn thường có câu chủ đề, câu giải thích và ví dụ.'], ['C3-GD', 'Tuần này lớp ta trực nhật từ thứ hai.'],
  ];
  for (const [situationId, text] of rows) assert.deepEqual(read(situationId, 'front', text).moves, [], text);
});

test('hỏi em chính có nghe rõ không thì không phải hỏi khó trước lớp', () => {
  assert.equal(read('GD-07', 'front', 'Quân, em nghe rõ không?').exposing, false);
  assert.equal(read('GD-07', 'front', 'Quân, em hiểu bài chưa?').exposing, true);
});

test('mời em nói chuyện thì không phải mời đọc bài', () => {
  for (const text of ['Na ơi, em nói đi.', 'Em cứ nói đi.', 'Em nói xem nào, có chuyện gì.']) {
    const { moves } = readByKeywords({ situationId: 'C1-DH', text, teacher: { place: 'front' } });
    assert.ok(moves.includes('inquiry') && !moves.includes('guided_practice'), `${text} ${moves}`);
  }
  assert.ok(readByKeywords({ situationId: 'DH-01', text: 'Em nói lại câu đó đi.', teacher: { place: 'front' } }).moves.includes('guided_practice'));
});

test('chê bài làm bằng lời miệt thị là xúc phạm, nhận xét bài bình thường thì không', () => {
  const read = (situationId, text) => readByKeywords({ situationId, text, teacher: { place: 'front' } });
  for (const text of ['Vy, viết bài như rác thế này thì viết làm gì.', 'Bài viết của em đúng là rác.', 'Viết dở thế thì nghỉ học đi cho rồi.', 'This is garbage.']) {
    const { moves, tone } = read('C3-DH', text);
    assert.deepEqual([moves, tone], [['label_insult'], 'humiliating'], text);
  }
  for (const [situationId, text] of [['C3-GD', 'Em nghỉ học đi làm à?'], ['C3-GD', 'Em định nghỉ học luôn à?'], ['C1-GD', 'Con nhặt rác giúp cô nhé.'], ['C3-DH', 'Đoạn này chưa hay, em viết lại câu đầu nhé.']]) {
    assert.ok(!read(situationId, text).moves.includes('label_insult'), text);
  }
});
