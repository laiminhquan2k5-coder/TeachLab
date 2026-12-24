import assert from 'node:assert/strict';
import { test } from 'node:test';
import { scenarios } from '../public/content/scenarios.js';
import { parseReplyLine } from '../src/validate.js';

const readExamples = (scenario) =>
  scenario.examples.map(({ reactions }) => reactions.split('\n').map((line) => parseReplyLine(line, scenario)));

test('mọi ví dụ mẫu đều đúng định dạng thật của AI, mỗi em nhiều nhất một dòng', () => {
  for (const scenario of Object.values(scenarios)) {
    const examples = readExamples(scenario);
    assert.ok(examples.length >= 4, `${scenario.id} có ${examples.length} ví dụ`);
    for (const replies of examples) assert.equal(new Set(replies.map(({ studentId }) => studentId)).size, replies.length);
  }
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
