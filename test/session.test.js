import assert from 'node:assert/strict';
import { test } from 'node:test';
import { openLesson, scenarios } from '../public/content/scenarios.js';
import { offlineReply } from '../public/offline.js';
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
