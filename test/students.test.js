import assert from 'node:assert/strict';
import { test } from 'node:test';
import { moods, poses, scenarios } from '../public/content/scenarios.js';
import { parseReplyLine } from '../src/validate.js';

const TONES = ['bình thường', 'khen thật', 'mỉa mai', 'quát mắng'];
const toneOf = ({ reactions }) => reactions.split('\n')[0].replace('giọng | ', '');
const replyLines = ({ reactions }) => reactions.split('\n').slice(1);
const readExamples = (scenario) =>
  scenario.examples.map((example) => replyLines(example).map((line) => parseReplyLine(line, scenario)));

test('mọi ví dụ mẫu đều đúng định dạng thật của AI, mỗi em nhiều nhất một dòng', () => {
  for (const scenario of Object.values(scenarios)) {
    const examples = readExamples(scenario);
    assert.ok(examples.length >= 4, `${scenario.id} có ${examples.length} ví dụ`);
    for (const replies of examples) assert.equal(new Set(replies.map(({ studentId }) => studentId)).size, replies.length);
    // parseReplyLine tự điền tư thế và tâm trạng còn thiếu, nên phải xem thẳng từng ô.
    for (const line of scenario.examples.flatMap(replyLines)) {
      const [, pose, mood] = line.split(' | ');
      assert.ok(pose in poses && mood in moods, line);
    }
  }
});

test('ví dụ nào cũng mở đầu bằng dòng giọng, mỗi lớp có cả quát mắng lẫn mỉa mai', () => {
  for (const { id, examples } of Object.values(scenarios)) {
    for (const example of examples) assert.ok(TONES.includes(toneOf(example)), `${id}: ${example.teacher}`);
    for (const tone of ['mỉa mai', 'quát mắng']) assert.ok(examples.some((example) => toneOf(example) === tone), `${id} thiếu ${tone}`);
  }
});

test('bị mỉa hay bị quát thì không em nào vui hoặc hợp tác hơn, được khen thật thì ngược lại', () => {
  const direction = { 'mỉa mai': -1, 'quát mắng': -1, 'khen thật': 1 };
  let checked = 0;
  for (const scenario of Object.values(scenarios)) {
    const examples = readExamples(scenario);
    scenario.examples.forEach((example, index) => {
      const expected = direction[toneOf(example)];
      if (!expected) return;
      for (const { mood, cooperationChange } of examples[index]) {
        assert.equal(Math.sign(cooperationChange), expected, example.teacher);
        assert.equal(mood === 'happy', expected > 0, example.teacher);
        checked += 1;
      }
    });
  }
  assert.ok(checked >= 10, `chỉ xem được ${checked} dòng`);
});

test('ví dụ của lớp 8A3 dùng đủ tư thế và tâm trạng mới, có em chỉ làm mà không nói', () => {
  const replies = readExamples(scenarios['lop-8a3']).flat();
  for (const pose of ['write', 'think', 'clap', 'nod', 'shake_head', 'sleep', 'go_board']) {
    assert.ok(replies.some((reply) => reply.pose === pose), `thiếu ${pose}`);
  }
  for (const mood of ['shy', 'surprised', 'confused']) assert.ok(replies.some((reply) => reply.mood === mood), `thiếu ${mood}`);
  assert.ok(replies.some(({ studentId, line }) => studentId !== 'others' && !line));
});

test('trong ví dụ của lớp 12A5, Đức có dòng riêng mỗi khi dùng others, không tấn công hay rời lớp', () => {
  let ofDuc = 0;
  for (const replies of readExamples(scenarios['lop-12a5'])) {
    const duc = replies.find(({ studentId }) => studentId === 'duc');
    if (replies.some(({ studentId }) => studentId === 'others')) assert.ok(duc);
    if (!duc) continue;
    assert.ok(['stand', 'approach', 'step_back'].includes(duc.pose), duc.pose);
    ofDuc += 1;
  }
  assert.ok(ofDuc >= 5);
});

test('gọi tên em nào trong ví dụ thì chính em đó có phản ứng', () => {
  let called = 0;
  for (const scenario of Object.values(scenarios)) {
    const examples = readExamples(scenario);
    scenario.examples.forEach(({ teacher }, index) => {
      const words = teacher.match(/\p{L}+/gu);
      for (const { id } of scenario.students.filter(({ name }) => words.includes(name))) {
        assert.ok(examples[index].some(({ studentId }) => studentId === id), `${teacher}: thiếu ${id}`);
        called += 1;
      }
    });
  }
  assert.ok(called >= 8, `chỉ có ${called} lần gọi tên`);
});

test('ví dụ của lớp 8A3 cho cả chín em lên tiếng, không em nào nói quá một phần tư', () => {
  const speakers = readExamples(scenarios['lop-8a3']).flat().filter(({ line }) => line).map(({ studentId }) => studentId);
  assert.equal(new Set(speakers).size, 9);
  for (const id of new Set(speakers)) {
    assert.ok(speakers.filter((speaker) => speaker === id).length <= speakers.length / 4, `${id} nói quá nhiều`);
  }
});

test('chín em lớp 8A3 đều có trình độ tiếng Anh kèm câu ví dụ', () => {
  const { students } = scenarios['lop-8a3'];
  assert.equal(students.length, 9);
  for (const { id, english } of students) assert.match(english ?? '', /ví dụ "[^"]+"$/, id);
});
