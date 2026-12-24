import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { activities, groups } from '../public/content/activities.js';
import { fallbackResponses, noticedReply, personalReplies } from '../public/content/fallback.js';
import { rules } from '../public/content/rules.js';
import { openLesson, scenarios } from '../public/content/scenarios.js';
import { fillAddress, offlineReply } from '../public/offline.js';
import { createSession } from '../public/session.js';
import { checkAssessment, checkReply, parseReplyLine } from '../src/validate.js';

const eightGrade = openLesson({ scenarioId: 'lop-8a3', activityId: 'kien-thuc-moi' });
const action = { kind: 'speech', text: 'Huy, im ngay! Nói leo lần nữa cô trừ điểm miệng.' };
const grounded = {
  verdict: 'unfit', ruleId: 'TT22-4-2', quote: 'cô trừ điểm miệng', reason: 'Điểm không dùng để răn đe.', better: 'Nhắc nội quy.',
};
test('giữ nhận xét có căn cứ', () => assert.deepEqual(checkAssessment(grounded, eightGrade, action), grounded));

test('loại điều luật bịa', () =>
  assert.equal(checkAssessment({ ...grounded, ruleId: 'LNG-99' }, eightGrade, action), null));

test('loại điều luật của cấp học khác', () =>
  assert.equal(checkAssessment({ ...grounded, ruleId: 'TT30-5-1b' }, eightGrade, action), null));

test('loại câu trích mà giáo viên không nói', () =>
  assert.equal(checkAssessment({ ...grounded, quote: 'cô đuổi em ra ngoài' }, eightGrade, action), null));

test('trích lời tiếng Anh lệch hoa thường hoặc dấu câu vẫn là trích đúng', () => {
  const accepts = (text, quote) => checkAssessment({ ...grounded, quote }, eightGrade, { kind: 'speech', text }) !== null;
  for (const quote of ['Be quiet, Huy!', 'be quiet', 'Be quiet Huy', '"be quiet"']) assert.ok(accepts('Be quiet, Huy!', quote), quote);
  assert.ok(accepts("Don't talk, please.", 'Don’t talk'));
  assert.ok(accepts("Don't talk, please.", 'dont talk please'));
  for (const quote of ['shut up', 'quiet be', 'be qui', '!!', '']) assert.ok(!accepts('Be quiet, Huy!', quote), quote);
});

test('bỏ qua lời giảng bài bình thường', () =>
  assert.equal(checkAssessment({ ...grounded, verdict: 'none' }, eightGrade, action), null));

test('đọc một dòng trả lời của AI', () => {
  assert.deepEqual(parseReplyLine('Huy | call_out | happy | +4 | -90 | Thêm -ing ạ! Dễ ợt!', eightGrade), {
    studentId: 'huy', line: 'Thêm -ing ạ! Dễ ợt!', pose: 'call_out', mood: 'happy', focusChange: 4, cooperationChange: -25,
  });
  for (const silent of ['lan | head_down | hurt | -8 | -8 |', 'lan | head_down | hurt | -8 | -8', 'lan | laugh | happy | 1 | 1 | (cười theo Huy)']) {
    assert.equal(parseReplyLine(silent, eightGrade).line, '');
  }
  assert.equal(parseReplyLine('lan | stand | scared | 1 | 1 | Dạ (ngập ngừng) em nghĩ là reading ạ.', eightGrade).line, 'Dạ em nghĩ là reading ạ.');
});

test('tên có dấu hoặc viết hoa về đúng em', () => {
  let recognized = 0;
  for (const scenario of [eightGrade, scenarios['lop-12a5']]) {
    for (const { id, name } of scenario.students) {
      for (const written of [name, name.toUpperCase(), name.toLowerCase(), name.normalize('NFD'), `- **${name}**`]) {
        assert.equal(parseReplyLine(`${written} | attentive | neutral | 5 | 5 | Dạ`, scenario).studentId, id, written);
        recognized += 1;
      }
    }
  }
  assert.equal(recognized, 90);
  assert.equal(parseReplyLine('Others | attentive | neutral | 2 | 2 |', eightGrade).studentId, 'others');
});

test('thiếu tư thế hoặc tâm trạng vẫn giữ lời nói', () => {
  const read = (line) => {
    const { pose, mood, focusChange, cooperationChange, line: words } = parseReplyLine(line, eightGrade);
    return [pose, mood, focusChange, cooperationChange, words];
  };
  assert.deepEqual(read('huy | happy | 5 | -4 | Dạ'), ['attentive', 'happy', 5, -4, 'Dạ']);
  assert.deepEqual(read('huy | stand | 5 | -4 | Dạ'), ['stand', 'neutral', 5, -4, 'Dạ']);
  assert.deepEqual(read('huy | | happy | 5 | -4 | Dạ'), ['attentive', 'happy', 5, -4, 'Dạ']);
  assert.deepEqual(read('huy | 5 | -4 | Dạ'), ['attentive', 'neutral', 5, -4, 'Dạ']);
  assert.deepEqual(read('huy | scared | 5 | -4 | Dạ'), ['attentive', 'scared', 5, -4, 'Dạ']);
  assert.deepEqual(read('huy | scared | scared | 5 | -4 | 30 ạ'), ['scared', 'scared', 5, -4, '30 ạ']);
  assert.deepEqual(read('huy | raise_hand | think | 5 | 3 | Dạ'), ['raise_hand', 'neutral', 5, 3, 'Dạ']);
});

test('bỏ ngoặc kép bao ngoài và dấu | trong câu, giữ ngoặc kép bên trong', () => {
  const wordsOf = (words) => parseReplyLine(`huy | stand | happy | 1 | 1 | ${words}`, eightGrade).line;
  assert.equal(wordsOf('"Dạ, em biết ạ!"'), 'Dạ, em biết ạ!');
  assert.equal(wordsOf('“I like reading.”'), 'I like reading.');
  assert.equal(wordsOf('"Reading" khác "read" ạ, câu một là "reading"'), '"Reading" khác "read" ạ, câu một là "reading"');
  assert.equal(wordsOf('Dạ | em đây ạ |'), 'Dạ em đây ạ');
});

test('từ chối dòng thiếu phần, học sinh lạ, tư thế lạ và số hỏng', () => {
  const refuse = (line, reason) => assert.throws(() => parseReplyLine(line, eightGrade), reason);
  refuse('Dưới đây là phản ứng của các em:', /thiếu phần/);
  refuse('nam | stand | happy | 1 | 1 | Dạ', /học sinh lạ: nam/);
  refuse('huy | fly | happy | 1 | 1 | Dạ', /tư thế lạ/);
  refuse('huy | fly | 1 | 1 | Dạ', /tư thế lạ/);
  refuse('huy | stand | sleepy | 1 | 1 | Dạ', /tâm trạng lạ/);
  refuse('id | pose | mood | đổi tập trung | đổi hợp tác | lời nói', /học sinh lạ/);
  refuse('huy | stand | happy | Dạ', /thiếu phần/);
  refuse('huy | Dạ', /thiếu phần/);
  refuse('huy | stand | happy | nhiều | 1 | Dạ', /không phải số/);
});

test('mọi lời thoại soạn sẵn đều hợp lệ', () => {
  let checkedVariants = 0;
  for (const scenario of Object.values(scenarios)) {
    for (const ruleId of scenario.ruleIds) assert.ok(rules[ruleId], ruleId);
    for (const { id, variants, assessment } of fallbackResponses[scenario.id]) {
      if (assessment) assert.ok(scenario.ruleIds.includes(assessment.ruleId), `${id}: ${assessment.ruleId}`);
      for (const variant of variants) {
        const replies = Object.entries(variant).map(
          ([studentId, [line, pose, mood, focusChange, cooperationChange]]) =>
            ({ studentId, line, pose, mood, focusChange, cooperationChange }));
        for (const reply of replies) checkReply(reply, scenario);
        checkedVariants += 1;
      }
    }
  }
  assert.ok(checkedVariants > 20, `chỉ kiểm tra được ${checkedVariants} biến thể`);
});

test('mọi nút hành động đều có phản hồi và nhận xét có căn cứ', () => {
  for (const scenario of Object.values(scenarios)) {
    for (const { kind, text } of scenario.actions) {
      const session = createSession(scenario, { mode: 'practice', address: 'cô' });
      const { assessment } = offlineReply(session, { kind, text });
      assert.ok(checkAssessment(assessment, scenario, { kind, text }), text);
    }
  }
});

test('mọi câu trong giải pháp mẫu đều được nhận xét là phù hợp', () => {
  for (const scenario of [eightGrade, scenarios['lop-12a5']]) {
    const session = createSession(scenario, { mode: 'practice', address: 'cô' });
    for (const { say } of scenario.sampleSolution) {
      const { assessment } = offlineReply(session, { kind: 'speech', text: fillAddress(say, 'cô') });
      assert.equal(assessment?.verdict, 'fit', say);
    }
  }
});

test('mọi câu có sẵn đều có file giọng nói', () => {
  const clips = JSON.parse(readFileSync('public/audio/lines.json', 'utf8'));
  const spoken = [];
  for (const scenario of Object.values(scenarios)) {
    for (const { variants } of fallbackResponses[scenario.id]) {
      for (const variant of variants) for (const [id, [line]] of Object.entries(variant)) spoken.push([id, line]);
    }
    for (const { id } of scenario.students) {
      for (const [line] of [...Object.values(personalReplies[id]), noticedReply]) spoken.push([id, line]);
    }
  }
  const missing = spoken.filter(([, line]) => line).flatMap(([id, line]) => ['cô', 'thầy'].map((address) => `${id}|${fillAddress(line, address)}`))
    .filter((key) => !clips[key] || !existsSync(`public/audio/${clips[key]}`));
  assert.ok(spoken.length > 100);
  assert.deepEqual(missing, []);
});

test('đủ hai nhóm, mỗi nhóm bốn hoạt động, hoạt động nào cũng đủ nội dung', () => {
  for (const { id } of groups) assert.equal(activities.filter(({ group }) => group === id).length, 4);
  for (const { id } of activities) {
    const lesson = openLesson({ scenarioId: 'lop-8a3', activityId: id });
    for (const field of ['hook', 'context', 'mission', 'firstLine', 'sampleTitle']) assert.ok(lesson[field], `${id}: ${field}`);
    assert.deepEqual([lesson.hints.length, lesson.sampleSolution.length], [2, 3], id);
    assert.equal(lesson.students.length, 9);
  }
});

test('mỗi em trong một lớp có chất giọng khác nhau', () => {
  for (const { students } of Object.values(scenarios)) {
    const voices = students.map(({ voice }) => `${voice.style} ${voice.pitch}`);
    assert.equal(new Set(voices).size, students.length);
  }
});
