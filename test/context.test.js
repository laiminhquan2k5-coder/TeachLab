import assert from 'node:assert/strict';
import { test } from 'node:test';
import { openLesson, scenarios } from '../public/content/scenarios.js';
import { describeMoment, describeSeats, describeStudents, followTasks, readMoment, readTasks, teacherLanguage } from '../src/context.js';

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
  assert.match(describeMoment(lesson, { students: {}, turns, action: speech('Các em chép bài nhé.') }), /để trống lời nói: huy/);
  assert.deepEqual(readMoment(lesson, { turns, action: speech('Huy đọc đi.') }).yielding, []);
});

test('trạng thái và chỗ ngồi được viết bằng chữ', () => {
  const students = { huy: { focus: 20, cooperation: 90, mood: 'hurt', pose: 'head_down' } };
  const lines = describeStudents(lesson, { students, turns: afterKhoi }).split('\n');
  assert.equal(lines.length, 9);
  assert.equal(lines[1], '- huy: tủi thân, đang cúi mặt xuống bàn, lơ đãng, sẵn lòng hợp tác. Câu gần nhất: "Dạ."');
  assert.match(describeSeats(scenarios['lop-12a5']), /Mai ngồi cạnh Vy.*Phong ngồi một mình/);
});

const tasksFor = (action, { students = {}, turns = [], scenario = lesson } = {}) =>
  readTasks(scenario, { students, turns, action: typeof action === 'string' ? speech(action) : action });
const summary = (action, options) => {
  const { wanted, choice, isQuiet } = tasksFor(action, options);
  const ids = Object.keys(wanted);
  const names = [...new Set(Object.values(wanted))].map((task) => {
    const doing = ids.filter((id) => wanted[id] === task);
    return `${task} ${doing.length > 4 ? 'cả lớp' : doing.join(' ')}`;
  });
  return [...names, choice && `vài em ${choice}`, isQuiet && 'yên lặng'].filter(Boolean).join(', ');
};

test('nhận ra việc giáo viên bảo làm, bằng tiếng Việt và tiếng Anh', () => {
  const orders = {
    'Các em ghi bài vào vở đi.': 'write cả lớp', 'Take notes, please.': 'write cả lớp',
    'Cả lớp đứng dậy nào.': 'stand cả lớp', 'Stand up, Khánh!': 'stand khanh',
    'Sit down, Lan.': 'sit lan', 'Các em ngồi xuống, lấy vở ra chép bài.': 'write cả lớp',
    'Huy và Hà lên bảng làm câu 1.': 'board huy ha', 'Ngọc, can you write it on the board?': 'board ngoc',
    'Lan lên bảng chép lại câu 1 nhé.': 'board lan', 'Hà với Ngọc đóng vai thử nhé.': 'perform ha ngoc',
    'Turn to your partner and talk about it.': 'pairs cả lớp', 'Các em trao đổi với bạn bên cạnh một phút.': 'pairs cả lớp',
    'Suy nghĩ một phút rồi viết ra nháp.': 'write cả lớp', 'Tuấn, em cứ suy nghĩ thêm đi.': 'think tuan',
    'Lan về chỗ, cả lớp vỗ tay nào.': 'sit lan, clap cả lớp', 'Minh gật đầu xem nào.': 'nod minh',
    'Cả lớp đứng!': 'stand cả lớp', 'Cả lớp ngồi!': 'sit cả lớp',
    'Hands up, everyone!': 'raiseHand cả lớp', 'Hết giờ, các em dừng bút.': 'look cả lớp',
  };
  for (const [text, expected] of Object.entries(orders)) assert.equal(summary(text), expected, text);
});

test('hỏi xem ai làm được thì chỉ vài em làm', () => {
  for (const text of ['Bạn nào chưa hiểu giơ tay cô xem.', 'Raise your hand if you know the answer.', 'Ai xung phong lên bảng?', 'Mời một bạn lên bảng.']) {
    assert.equal(summary(text), 'vài em raiseHand', text);
  }
  assert.equal(summary('Ai làm xong thì đứng lên.'), 'vài em stand');
});

test('phủ định, chuyện đã qua, chuyện để sau và hỏi nghĩa từ thì không phải lời bảo làm ngay', () => {
  const others = [
    'Các em đừng đứng lên nhé.', 'Không cần vỗ tay đâu.', "You don't have to write it down.", 'Don’t stand up.', 'Khoan chép bài đã.', 'Stop! Đừng vỗ tay nữa.',
    'Ai vừa vỗ tay đấy?', 'Hôm qua các em đã chép bài này rồi.', 'Các em chép ba câu vào vở xong chưa?', 'Minh chép bài của Lan à?', 'Sao em lại đứng lên thế?',
    'Lát nữa cô mời Lan lên bảng.', 'Về nhà các em chép lại ba câu này nhé.', 'Cô viết câu này lên bảng nhé.', 'I will write it on the board.',
    'Stand up nghĩa là gì?', 'How do you say vỗ tay in English?', 'Câu “They clap their hands” thuộc thì gì?', 'What do you think about it?',
    'Cả lớp mình nhớ giơ tay và nghe hết câu của bạn.', 'Tuấn ngồi đấy có nhìn rõ bảng không em?', 'Tuấn, sao từ đầu giờ em im lặng thế?', 'Lớp hôm nay trật tự quá!',
  ];
  for (const text of others) assert.equal(summary(text), '', text);
  assert.equal(summary('Không cần vỗ tay, các em chép bài đi.'), 'write cả lớp');
});

test('giáo viên tự vỗ tay hay tự viết bảng thì không phải bảo lớp làm', () => {
  const gesture = (text) => summary({ kind: 'gesture', text });
  for (const text of ['Vỗ tay', 'Giơ tay', 'Đi xuống cạnh Lan', 'Đưa khăn giấy cho Hà', 'Ngồi xuống cạnh Tuấn', 'Vỗ tay cho Lan', 'Viết ba câu lên bảng', 'Gật đầu với Tuấn']) assert.equal(gesture(text), '', text);
  assert.equal(gesture('Ra hiệu cho cả lớp đứng lên'), 'stand cả lớp');
  assert.equal(gesture('Vẫy tay gọi Hà lên bảng'), 'board ha');
  const momentOf = (action) => describeMoment(lesson, { students: {}, turns: [], action });
  assert.match(momentOf({ kind: 'gesture', text: 'Vỗ tay' }), /Người làm việc trong <giao_vien> là giáo viên/);
  assert.doesNotMatch(momentOf(speech('Cả lớp vỗ tay nào.')), /Người làm việc/);
});

test('câu không có chủ ngữ là nói với em vừa được gọi, trừ việc của cả lớp', () => {
  assert.equal(summary('Đứng lên nào.', { turns: afterKhoi }), 'stand khoi');
  assert.equal(summary('Vỗ tay nào!', { turns: afterKhoi }), 'clap cả lớp');
  assert.equal(summary('Sit down, please.', { turns: [turn('Everybody, stand up!', 'tuan')] }), 'sit cả lớp');
});

test('bảo yên lặng thì em đang ồn quay lại, hỏi tiếp cả lớp thì hết yên lặng', () => {
  assert.equal(summary('Trật tự nào cả lớp!'), 'look minh, yên lặng');
  assert.equal(tasksFor('Trật tự nào. Ai đọc câu 1?').isQuiet, false);
  assert.match(describeMoment(lesson, { students: {}, turns: [], action: speech('Chưa ai được nói nhé.') }), /để trống lời nói/);
});

test('em đang ở bảng thì đứng đó tới khi được cho về, bạn được khen không tự vỗ tay', () => {
  const students = { lan: { focus: 75, cooperation: 60, mood: 'happy', pose: 'go_board' } };
  assert.equal(tasksFor('Các em chép bài nhé.', { students }).wanted.lan, undefined);
  assert.equal(tasksFor('Cả lớp về chỗ nào.', { students }).wanted.lan, 'sit');
  const { wanted } = tasksFor('Cả lớp vỗ tay khen Lan nào.');
  assert.deepEqual([wanted.lan, wanted.huy], [undefined, 'clap']);
});

test('lớp đang sợ hoặc được cho ra ngoài thì không ép', () => {
  const scenario = scenarios['lop-12a5'];
  assert.equal(summary('Cả lớp ngồi xuống.', { scenario }), '');
  assert.equal(summary('Đức, em ngồi xuống đi.', { scenario }), '');
  assert.equal(summary('Các em đứng lên, ra hành lang bằng cửa sau.'), '');
});

test('tư thế chung chung đổi theo việc được bảo, em không chịu làm thì giữ nguyên', () => {
  const tasks = { wanted: { lan: 'board', minh: 'write', huy: 'sit' }, isQuiet: false };
  const poseOf = (studentId, pose, change = {}) =>
    followTasks({ studentId, line: '', pose, mood: 'neutral', focusChange: 1, cooperationChange: 1, ...change }, tasks).pose;
  assert.deepEqual([poseOf('lan', 'approach'), poseOf('minh', 'attentive'), poseOf('huy', 'go_board')], ['go_board', 'write', 'attentive']);
  assert.deepEqual([poseOf('lan', 'head_down'), poseOf('minh', 'turn_aside'), poseOf('ha', 'attentive')], ['head_down', 'turn_aside', 'attentive']);
  assert.equal(poseOf('minh', 'attentive', { cooperationChange: -4 }), 'attentive');
  assert.equal(poseOf('huy', 'approach', { mood: 'angry' }), 'approach');
});
