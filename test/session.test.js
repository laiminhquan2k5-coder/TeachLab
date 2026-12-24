import assert from 'node:assert/strict';
import { test } from 'node:test';
import { openLesson, scenarios } from '../public/content/scenarios.js';
import { offlineReply } from '../public/offline.js';
import { checkAssessment } from '../src/validate.js';
import { addReply, createSession, formatClock, frameworkResults, rewindTo, startTurn } from '../public/session.js';

const eightGrade = openLesson({ scenarioId: 'lop-8a3', activityId: 'kien-thuc-moi' });

function play(lines, { address = 'cô', scenario = eightGrade } = {}) {
  const session = createSession(scenario, { mode: 'practice', address });
  lines.forEach((text, index) => {
    const action = { kind: 'speech', text };
    const { replies, assessment } = offlineReply(session, action);
    startTurn(session, { atSeconds: index * 35, action }).assessment = assessment;
    for (const reply of replies) addReply(session, reply);
  });
  return session;
}

const lineOf = (session, turnIndex, studentId) =>
  session.turns[turnIndex].replies.find((reply) => reply.studentId === studentId).line;

test('Huy đang muốn được chú ý thì chen ngang khi Lan được mời', () => {
  const session = play(['Mời Lan trả lời.']);
  assert.match(lineOf(session, 0, 'huy'), /Dễ ợt/);
  assert.equal(session.students.lan.mood, 'hurt');
});

test('hành động tự gõ được hiểu như lời nói, hành động lạ vẫn có phản ứng', () => {
  const session = createSession(eightGrade, { mode: 'practice', address: 'cô' });
  const known = { kind: 'gesture', text: 'Chỉ tay lên nội quy treo trên tường' };
  assert.equal(offlineReply(session, known).assessment.quote, known.text);
  assert.equal(offlineReply(session, { kind: 'gesture', text: 'Mở cửa sổ cho thoáng' }).replies.length, 3);
});

test('ghi nhận Huy rồi mời Lan thì Lan trả lời được', () => {
  const session = play(['Huy nghĩ nhanh lắm, em giữ câu đó nhé.', 'Mời Lan.']);
  assert.equal(lineOf(session, 1, 'huy'), '');
  assert.match(lineOf(session, 1, 'lan'), /ing/);
});

test('tua lại khôi phục đúng trạng thái và giữ lần thử cũ', () => {
  const session = play(['Chào cả lớp.', 'Mở sách ra nào.', 'Huy, im ngay! Nói leo lần nữa cô trừ điểm miệng.', 'Mời Lan.']);
  const before = session.turns[2].studentsBefore;
  assert.equal(rewindTo(session, 2), 70);
  assert.deepEqual(session.students, before);
  assert.equal(session.turns.length, 2);
  assert.equal(session.earlierTries[0].turn.assessment.verdict, 'unfit');
});

test('doạ trừ điểm bị nhận xét theo Thông tư 22, kèm trích lời', () => {
  const session = play(['Huy, im ngay! Nói leo lần nữa cô trừ điểm miệng.']);
  assert.deepEqual(
    { ruleId: session.turns[0].assessment.ruleId, quote: session.turns[0].assessment.quote },
    { ruleId: 'TT22-4-2', quote: 'trừ điểm' },
  );
  const status = Object.fromEntries(frameworkResults(session).map(({ id, status }) => [id, status]));
  assert.deepEqual(status, { law: 'no-evidence', profession: 'no-evidence', assessment: 'unfit' });
});

test('khung không liên quan được ghi là không áp dụng', () => {
  const session = play(['Đức, cô nghe em.'], { scenario: scenarios['lop-12a5'] });
  assert.equal(frameworkResults(session).find(({ id }) => id === 'assessment').status, 'not-applicable');
});

test('từ khoá không khớp nhầm bên trong từ khác', () => {
  const session = play(['Các em tìm ngay động từ trong câu.'], { address: 'thầy' });
  assert.equal(session.turns[0].assessment, null);
});

test('học sinh gọi đúng thầy hoặc cô', () => {
  const session = play(['Huy, thầy trừ điểm em.'], { address: 'thầy' });
  assert.equal(lineOf(session, 0, 'huy'), 'Em trả lời đúng mà thầy cũng trừ điểm ạ?');
});

test('đồng hồ', () => assert.equal(formatClock(70.9), '01:10'));

test('lời chào và lời giảng bình thường không bị nhận xét', () => {
  const session = play(['Chào cả lớp.', 'Cô gạch chân động từ nhé.']);
  assert.deepEqual(session.turns.map(({ assessment }) => assessment), [null, null]);
});

test('gọi em nào thì đúng em đó trả lời, đủ cả lớp', () => {
  let called = 0;
  for (const scenario of Object.values(scenarios)) {
    for (const { id, name } of scenario.students) {
      const session = createSession(scenario, { mode: 'practice', address: 'cô' });
      const { replies } = offlineReply(session, { kind: 'speech', text: `Mời ${name} trả lời giúp cô.` });
      assert.ok(replies.some(({ studentId, line }) => studentId === id && line), `${name} không trả lời`);
      called += 1;
    }
  }
  assert.equal(called, 18);
});

test('khen hoặc mắng một em thì em đó phản ứng khác nhau', () => {
  const moodOf = (text) => offlineReply(createSession(eightGrade, { mode: 'practice', address: 'cô' }), { kind: 'speech', text }).replies[0];
  assert.equal(moodOf('Tuấn làm tốt lắm.').mood, 'happy');
  assert.equal(moodOf('Tuấn, im ngay cho cô.').mood, 'scared');
});

test('trả lời xong thì ngồi xuống, riêng Đức vẫn đứng', () => {
  const eighth = play(['Mời Khánh cho cô một ví dụ.', 'Ngọc ơi, em kể thêm đi.']);
  assert.deepEqual([eighth.students.khanh.pose, eighth.students.ngoc.pose], ['attentive', 'stand']);
  const twelfth = play(['Đức, em bình tĩnh.', 'Mời Linh giúp cô.'], { scenario: scenarios['lop-12a5'] });
  assert.equal(twelfth.students.duc.pose, 'stand');
});

const reactTo = (text, scenario = eightGrade) =>
  offlineReply(createSession(scenario, { mode: 'practice', address: 'cô' }), { kind: 'speech', text });

test('chưa bật AI, câu tiếng Anh trên lớp vẫn được hiểu', () => {
  const cases = [
    // [giáo viên nói, đánh giá, điều luật, em lên tiếng]
    ['Good afternoon, class!', undefined, undefined, 'minh'],
    ['Please open your books and look at the board.', undefined, undefined, 'minh'],
    ['Who can tell me the answer?', 'fit', 'LNG-9-2d', 'huy'],
    ['Lan, can you try, please?', 'fit', 'LNG-9-2d', 'lan'],
    ['Minh, it’s your turn.', 'fit', 'LNG-9-2d', 'minh'],
    ['Well done, Khanh!', 'fit', 'TT22-4-4', 'khanh'],
    ['Good idea, Huy. Hold that thought.', 'fit', 'TT22-4-4', 'huy'],
    ['Please raise your hand and wait for your turn.', 'fit', 'LNG-9-2e', 'huy'],
    ['Quiet, please, everyone.', 'fit', 'LNG-9-2e', 'huy'],
    ['Work in pairs and ask your partner about hobbies.', 'fit', 'TT30-4-1c', 'minh'],
    ['Take your time. You have thirty seconds to think.', 'fit', 'TT30-4-1c', 'huy'],
    ['Do you understand? Any questions?', 'fit', 'TT30-4-1c', 'minh'],
    ["What's the matter, Tuan?", 'fit', 'TT30-12-1e', 'tuan'],
    ['Chau is smarter than you.', 'watch', 'TT22-4-4', 'chau'],
    ['Be quiet, Huy!', 'unfit', 'LNG-9-2d', 'huy'],
    ['Shut up! Get out of my class!', 'unfit', 'LNG-9-2d', 'huy'],
    ["Stop it, or I'll give you a zero.", 'unfit', 'TT22-4-2', 'huy'],
    ['I will take 2 points off, Khoi.', 'unfit', 'TT22-4-2', 'khoi'],
  ];
  for (const [text, verdict, ruleId, speaker] of cases) {
    const { replies, assessment } = reactTo(text);
    assert.deepEqual([assessment?.verdict, assessment?.ruleId], [verdict, ruleId], text);
    assert.ok(replies.some(({ studentId, line }) => studentId === speaker && line), `${text}: ${speaker} không nói`);
    if (assessment) assert.ok(checkAssessment(assessment, eightGrade, { kind: 'speech', text }), text);
  }
});

test('câu tiếng Anh bình thường không bị hiểu nhầm thành quát, khen hay so sánh', () => {
  const ordinary = [
    'Get out your notebooks, please.', 'I like swimming better than cooking.', 'She is very good at drawing.', 'That is not very good.',
    'We use the present perfect here.', 'There is a cat in the corner of the picture.', 'I hang out with my friends.', 'Do you feel lazy at weekends?',
  ];
  for (const text of ordinary) assert.equal(reactTo(text).assessment, null, text);
});

test('nhận tên không dấu viết hoa mà không nhầm với từ thường', () => {
  const answers = (text, id, scenario) => reactTo(text, scenario).replies.some(({ studentId, line }) => studentId === id && line);
  const twelfth = scenarios['lop-12a5'];
  let called = 0;
  for (const scenario of [eightGrade, twelfth]) {
    for (const { id } of scenario.students) {
      const plainName = id[0].toUpperCase() + id.slice(1);
      assert.ok(answers(`${plainName}, please stand up.`, id, scenario), plainName);
      called += 1;
    }
  }
  assert.equal(called, 18);
  for (const text of ['Ha ha, that is funny.', 'Ha, ha!', 'Have you been to Ha Long Bay?', 'What a sunny day, haha.']) assert.ok(!answers(text, 'ha'), text);
  assert.ok(!answers('My son likes football.', 'son', twelfth));
});
