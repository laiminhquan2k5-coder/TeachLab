import assert from 'node:assert/strict';
import { test } from 'node:test';
import { openLesson, scenarios } from '../public/content/scenarios.js';
import { describeMoment, describeSeats, describeStudents, readMoment, teacherLanguage } from '../src/context.js';

const lesson = openLesson({ scenarioId: 'lop-8a3', activityId: 'kien-thuc-moi' });
const speech = (text) => ({ kind: 'speech', text });
const turn = (text, ...speakers) => ({ action: speech(text), replies: speakers.map((studentId) => ({ studentId, line: 'Dạ.' })) });
const afterKhoi = [turn('Khôi, em đọc câu 2 đi.', 'khoi', 'huy')];
const addresseeOf = (action, turns = afterKhoi) => {
  const { how, ids } = readMoment(lesson, { turns, action: typeof action === 'string' ? speech(action) : action }).addressee;
  return [how, ...ids].join(' ');
};

const calls = {
  'Lan ơi, em thử xem.': 'called lan',
  'tuấn ơi, em nghe rõ không?': 'called tuan',
  'Khanh, can you help me?': 'called khanh',
  'Is it right, Tuan?': 'called tuan',
  'Mời bạn Ngọc.': 'called ngoc',
  'Châu với Huy lên bảng giúp cô.': 'called chau huy',
  'Cả lớp khen Lan nào! Hà nói tiếp đi.': 'called ha',
  'Khánh, sao em không ngồi yên? Why can’t you be like Lan?': 'called khanh',
  'Thank you, Khánh. Now open your books.': 'thenEveryone khanh',
};
const followUps = {
  'Em giải thích cho bạn Minh nhé.': 'followUp khoi',
  'And what do you think?': 'followUp khoi',
  'Who did you go with?': 'followUp khoi',
  'Hay lắm! Vì sao?': 'followUp khoi',
  'Em kể cho cả lớp nghe đi.': 'followUp khoi',
  'Trong bài hôm nay, từ nào khó nhớ và khó đọc nhất?': 'unclear khoi',
};
const wholeClass = {
  'Hello everyone!': 'everyone',
  'Các em nhìn lên bảng nào.': 'everyone',
  'Bạn nào giúp được Khôi?': 'everyone',
  'Mình cùng đọc nhé.': 'everyone',
  'Em nào từng đi Hà Nội rồi?': 'everyone',
  'Who can tell me the answer?': 'everyone',
};

for (const [title, sayings] of Object.entries({ 'gọi tên có dấu hoặc không dấu': calls, 'nói tiếp với em vừa được hỏi': followUps, 'nói với cả lớp': wholeClass })) {
  test(`nhận ra giáo viên ${title}`, () => {
    for (const [text, expected] of Object.entries(sayings)) assert.equal(addresseeOf(text), expected, text);
  });
}

test('đầu buổi chưa hỏi ai thì "em" và "you" là cả lớp', () => {
  assert.equal(addresseeOf('How are you?', []), 'everyone');
});

test('cả lớp vừa được hỏi thì "em" là em trả lời đầu tiên, dù chuyện đã lâu', () => {
  const longAgo = [turn('Ai đọc câu 1 nào?', 'ha', 'minh'), ...Array(15).fill(turn('Cả lớp chép bài nhé.'))];
  assert.equal(addresseeOf('Em đọc lại đi.', longAgo), 'followUp ha');
});

test('việc làm hướng tới em được nhắc tên, không nhắc ai thì là cả lớp', () => {
  assert.equal(addresseeOf({ kind: 'gesture', text: 'Đặt tờ giấy xuống bàn của Lan' }), 'called lan');
  assert.equal(addresseeOf({ kind: 'gesture', text: 'Đứng yên chờ' }), 'everyone');
});

test('biết giáo viên nói tiếng gì, và ưu tiên thứ tiếng được yêu cầu', () => {
  const languages = {
    'Khánh, can you read it?': 'en', 'Giỏi quá! What color is it?': 'en', 'Từ like với enjoy khác gì nhau?': 'vi',
    'Hello everyone! Hôm nay mình học bài mới.': 'vi', 'Các em ơi, where is Văn Miếu?': 'mixed',
    'Khôi, only ten minutes for one sentence. Amazing.': 'en', 'Good job, Lan. Em ngồi xuống đi.': 'vi',
  };
  for (const [text, expected] of Object.entries(languages)) assert.equal(teacherLanguage(text), expected, text);
  const replyIn = (text) => readMoment(lesson, { turns: [], action: speech(text) }).language;
  assert.equal(replyIn('Ngọc nói bằng tiếng Anh nhé.'), 'en');
  assert.equal(replyIn('Can you say that in Vietnamese?'), 'vi');
});

test('em nói chen hai lượt thì nhường, được gọi tên thì vẫn nói', () => {
  const turns = [turn('Minh đọc đi.', 'minh', 'huy'), turn('Lan đọc đi.', 'lan', 'huy'), turn('Hà đọc đi.', 'ha', 'chau')];
  const { yielding, quiet } = readMoment(lesson, { turns, action: speech('Các em chép bài nhé.') });
  assert.deepEqual(yielding, ['huy']);
  assert.deepEqual(quiet, ['khoi', 'tuan', 'ngoc']);
  assert.match(describeMoment(lesson, { turns, action: speech('Các em chép bài nhé.') }), /để trống lời nói: huy/);
  assert.deepEqual(readMoment(lesson, { turns, action: speech('Huy đọc đi.') }).yielding, []);
});

test('trạng thái và chỗ ngồi được viết bằng chữ', () => {
  const students = { huy: { focus: 20, cooperation: 90, mood: 'hurt', pose: 'head_down' } };
  const lines = describeStudents(lesson, { students, turns: afterKhoi }).split('\n');
  assert.equal(lines.length, 9);
  assert.equal(lines[1], '- huy: tủi thân, cúi mặt xuống bàn, lơ đãng, sẵn lòng hợp tác. Câu gần nhất: "Dạ."');
  assert.match(describeSeats(scenarios['lop-12a5']), /Mai ngồi cạnh Vy.*Phong ngồi một mình/);
});
