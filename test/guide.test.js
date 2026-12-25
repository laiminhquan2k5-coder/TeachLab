// Lá thư hướng dẫn và gợi ý trong phiên: hỏi trước, chỉ đưa câu mẫu ở bước đang làm, và Thử thách thì không lộ gì.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CONFIG } from '../public/engine/config.js';
import { currentStep, hintFor, stepNames } from '../public/engine/goals.js';
import { situations } from '../public/engine/situations.js';
import { createState } from '../public/engine/state.js';
import { speakTo } from '../public/engine/templates.js';
import { attentionOf, renderGuide } from '../public/phong/guide.js';

class FakeNode {
  children = [];
  append(...children) { this.children.push(...children); }
}
globalThis.document = { createElement: (tag) => Object.assign(new FakeNode(), { tag }) };

const textOf = (node) => (node instanceof FakeNode ? node.children.map(textOf).join(' ') : String(node));
const findAll = (nodes, matches) => nodes.filter((node) => node instanceof FakeNode).flatMap((node) => [...(matches(node) ? [node] : []), ...findAll(node.children, matches)]);
const letterOf = (state) => {
  const nodes = renderGuide(state);
  const steps = findAll(nodes, ({ tag }) => tag === 'ol').flatMap(({ children }) => children)
    .map(({ className, children: [name, question, example] }) => ({ name: textOf(name), question: textOf(question), example: example && textOf(example), className }));
  return { text: nodes.map(textOf).join('\n'), steps };
};

const ids = Object.keys(situations);
const placeholder = /\{c[ôo]\}/iu;
const calm = { S: 20, E: 60, R: 60 };
const classroom = (feelings, more = {}) => {
  const state = createState('DH-01');
  Object.assign(state.students.minh, calm, feelings);
  return Object.assign(state, more);
};

test('điều cần chú ý đổi theo mức căng thẳng, tin tưởng, tập trung và việc cả lớp đang làm', () => {
  const [veryTense, tense, distrust, unfocused, classOff, fine] = [/rất căng thẳng, cần chú ý ngay/, /đang căng thẳng, cần chú ý hơn/, /chưa tin bạn/, /mất tập trung/, /Cả lớp chưa làm bài/, /Lớp đang ổn/];
  const cases = [
    [{}, {}, [fine]],
    [{ S: 100 }, {}, [veryTense]], [{ S: 60 }, {}, [veryTense]], [{ S: 59 }, {}, [tense]], [{ S: 40 }, {}, [tense]], [{ S: 39 }, {}, [fine]],
    [{ R: 39 }, {}, [distrust]], [{ R: 40 }, {}, [fine]],
    [{ E: 34 }, {}, [unfocused]], [{ E: 35 }, {}, [fine]],
    [{}, { C: 1 }, [classOff]], [{}, { C: 1, classHasTask: false }, [fine]],
    [{ S: 80, R: 10, E: 5 }, { C: 2 }, [veryTense, distrust, unfocused, classOff]],
  ];
  for (const [feelings, more, expected] of cases) {
    const notes = attentionOf(classroom(feelings, more));
    const label = JSON.stringify([feelings, more, notes]);
    assert.equal(notes.length, expected.length, label);
    expected.forEach((pattern, index) => assert.match(notes[index], pattern, label));
  }
  assert.match(attentionOf(classroom({ S: 80 }))[0], /^Nhật Minh /);
});

test('luyện tập thì thư hỏi đủ từng bước, đánh dấu bước đã qua, và chỉ bước hiện tại có câu mẫu', () => {
  for (const id of ids) {
    const { guidance } = situations[id];
    const names = Object.keys(guidance);
    const state = createState(id);
    for (const [passed, now] of names.entries()) {
      const { steps } = letterOf(state);
      assert.deepEqual(steps.map(({ name, question }) => [name, question]), names.map((name) => [stepNames[name], speakTo(guidance[name][0], 'cô')]), id);
      assert.deepEqual(steps.map(({ className }) => className), names.map((name, index) => (index < passed ? 'is-done' : index === passed ? 'is-now' : '')), `${id} ${now}`);
      assert.deepEqual(steps.map(({ example }) => example), names.map((name) => (name === now ? speakTo(guidance[name][1], 'cô') : undefined)), `${id} ${now}`);
      state.steps[now] = passed;
    }
    assert.ok(letterOf(state).steps.every(({ className, example }) => className === 'is-done' && !example), `${id}: qua hết các bước`);
  }
});

test('làm trước một bước ở sau thì bước đó được đánh dấu, bước hiện tại vẫn là bước còn thiếu đầu tiên', () => {
  const state = createState('GD-07');
  Object.assign(state.steps, { identify: 0, b: 4 });
  assert.deepEqual(letterOf(state).steps.map(({ className }) => className), ['is-done', 'is-now', '', 'is-done', '', '', '']);
});

test('thử thách thì thư không lộ câu hỏi, câu mẫu hay tình trạng của học sinh', () => {
  for (const id of ids) {
    const secrets = (state) => [...Object.values(situations[id].guidance).flat().map((line) => speakTo(line, 'cô')), ...attentionOf(state)];
    const leaked = (mode) => { const state = createState(id, { mode }); const { text } = letterOf(state); return secrets(state).filter((line) => text.includes(line)); };
    assert.deepEqual(leaked('challenge'), [], id);
    assert.match(letterOf(createState(id, { mode: 'challenge' })).text, /không có gợi ý/);
    // Đối chứng: cùng phép tìm đó thấy đủ câu hỏi trong thư luyện tập.
    assert.ok(leaked('practice').length > Object.keys(situations[id].guidance).length, id);
  }
});

test('cả tám tình huống đều dựng được thư, xưng hô đúng cách đã chọn', () => {
  assert.equal(ids.length, 8);
  assert.ok(ids.every((id) => placeholder.test(JSON.stringify(situations[id].guidance))), 'đối chứng: bản gốc có chỗ trống xưng hô');
  for (const id of ids) {
    for (const mode of ['practice', 'challenge']) {
      for (const address of ['cô', 'thầy']) {
        const { text } = letterOf(createState(id, { mode, address }));
        const label = `${id} ${mode} ${address}`;
        assert.doesNotMatch(text, placeholder, label);
        assert.doesNotMatch(text, /undefined|null|NaN|\[object/, label);
        assert.match(text, new RegExp(`^Gửi ${address} giáo,`), label);
        assert.ok(text.includes(speakTo(situations[id].title, address)) && text.includes(speakTo(situations[id].briefing, address)), label);
      }
      assert.doesNotMatch(letterOf(createState(id, { mode, address: 'thầy' })).text, /(?<!\p{L})cô(?!\p{L})/iu, `${id} ${mode}`);
    }
  }
});

test('gợi ý lần đầu ở một bước là câu hỏi, vẫn vướng ở bước đó thì là câu mẫu, sang bước mới lại hỏi', () => {
  for (const id of ids) {
    const { guidance } = situations[id];
    for (const address of ['cô', 'thầy']) {
      const state = createState(id, { address });
      for (const now of Object.keys(guidance)) {
        const ask = () => { state.t += CONFIG.hints.minGap; const [{ step, text }] = hintFor(state, 'stuck'); assert.equal(step, now); return text; };
        const [first, second, third] = [ask(), ask(), ask()];
        assert.equal(first, speakTo(guidance[now][0], address));
        assert.match(first, /\?$/, id);
        assert.equal(second, speakTo(guidance[now][1], address));
        assert.match(second, /^Thử (?:nói|im lặng)/, id);
        assert.equal(third, second);
        assert.doesNotMatch(first + second, placeholder);
        state.steps[now] = state.t;
      }
    }
  }
});

test('lời nhắc vì doạ nạt hay lặp lại không tính là đã hỏi ở bước đó', () => {
  const state = createState('GD-07');
  const [warning] = hintFor(state, 'redFlag');
  assert.match(warning.text, /hạ nhiệt/);
  state.t += CONFIG.hints.minGap;
  assert.equal(hintFor(state, 'stuck')[0].text, situations['GD-07'].guidance[currentStep(state)][0]);
});

test('gợi ý không dồn dập, và Thử thách thì không có gợi ý nào', () => {
  const state = createState('GD-07');
  assert.equal(hintFor(state, 'stuck').length, 1);
  state.t += CONFIG.hints.minGap - 1;
  assert.deepEqual(hintFor(state, 'stuck'), []);
  state.t += 1;
  assert.equal(hintFor(state, 'stuck').length, 1);
  assert.deepEqual(hintFor(createState('GD-07', { mode: 'challenge' }), 'stuck'), []);
});
