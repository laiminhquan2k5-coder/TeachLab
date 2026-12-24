// Micro nghe bằng trình duyệt lấy đủ các cách nghe, và AI chỉ được sửa chữ nghe nhầm.
import assert from 'node:assert/strict';
import { mock, test } from 'node:test';
import { handleApi } from '../src/api.js';
import { repairedLine } from '../src/hearing.js';

const repair = (text, heard, others = []) => repairedLine({ situationId: 'GD-07', text, guesses: [text, ...others], teacher: { place: 'front' } }, heard);

test('AI sửa được chữ nghe nhầm gần âm', () => {
  const pairs = {
    'Quần lời vừa rồi là không chấp nhận được. Lát nữa câu nói riêng với em.': 'Quân, lời vừa rồi là không chấp nhận được. Lát nữa cô nói riêng với em.',
    'Quân lời vừa rồi là không chứng nhận được': 'Quân lời vừa rồi là không chấp nhận được',
    'Quần ơi': 'Quân ơi',
    'Để trên bàn câu, có tin câu gọi em': 'Để trên bàn cô, có tin câu gọi em',
    'Cô hiểu em đang no': 'Cô hiểu em đang lo',
  };
  for (const [text, heard] of Object.entries(pairs)) assert.equal(repair(text, heard), heard);
});

test('chữ khác âm hẳn thì chỉ được dùng khi micro cũng nghe ra chữ đó', () => {
  const [text, better] = ['Cả lớp cất điện thoại đi, 15 tiết bài 3 nhé.', 'Cả lớp cất điện thoại đi, mình làm tiếp bài 3 nhé.'];
  assert.equal(repair(text, better), text);
  assert.equal(repair(text, better, [better]), better);
});

test('tên học sinh và chữ xưng hô đã nghe đúng thì không bị đổi, kể cả khi micro còn nghe ra chữ khác', () => {
  const pairs = { 'Quân đứng dậy cho cô': 'Quần đứng dậy cho cô', 'Ra ngoài đứng cho cô': 'Ra ngoài đứng cho cổ', 'Em viết sai rồi': 'Êm viết sai rồi' };
  for (const [text, worse] of Object.entries(pairs)) assert.equal(repair(text, worse, [worse]), text);
});

test('AI viết lại, làm mềm câu mắng, thêm bớt chữ không hay xoá hết thì giữ đúng lời micro nghe', () => {
  const pairs = {
    'Em bị ngu à?': 'Em bị mệt à?',
    'Cô không đồng ý với em': 'Cô rất đồng ý với em',
    'Cô hiểu em đang no': 'Cô hiểu em đang buồn',
    'Mấy hôm nay cô no cho em': 'Mấy hôm nay cô cho em nghỉ',
    'Cô nghe em nói rồi': 'Cô không nghe em nói rồi',
    'Cả lớp cất điện thoại đi': 'Các em vui lòng dừng lại một chút để nghe cô nhé',
    'Quân ơi, lên đây cô bảo': '',
  };
  for (const [text, heard] of Object.entries(pairs)) assert.equal(repair(text, heard), text);
});

test('trình duyệt đưa nhiều cách nghe thì giữ đủ, và nghe thêm một nhịp sau khi thả phím', async (t) => {
  let recognition;
  class Recognition extends EventTarget {
    constructor() { super(); recognition = this; }
    start() {}
    stop() { this.isStopped = true; this.dispatchEvent(new Event('end')); }
  }
  globalThis.window = { SpeechRecognition: Recognition };
  const { listen } = await import('../public/voice.js');
  mock.timers.enable({ apis: ['setTimeout'] });
  t.after(() => mock.timers.reset());
  const live = [];
  const { stop, heard } = listen({ language: 'vi', onReady() {}, onWords: (words) => live.push(words) });
  const guess = (transcript) => ({ transcript });
  const results = [[guess('Cả lớp cất điện thoại đi'), guess('Cả lớp cấp điện thoại đi')], [guess(' 15 tiết bài 3'), guess(' mình làm tiếp bài 3'), guess(' mười lăm tiết bài 3')]];
  recognition.dispatchEvent(Object.assign(new Event('result'), { results }));
  const stopped = stop();
  mock.timers.tick(200);
  assert.equal(recognition.isStopped, undefined);
  mock.timers.tick(200);
  await stopped;
  assert.deepEqual(await heard, ['Cả lớp cất điện thoại đi 15 tiết bài 3', 'Cả lớp cấp điện thoại đi mình làm tiếp bài 3', 'Cả lớp cất điện thoại đi mười lăm tiết bài 3']);
  assert.deepEqual(live, ['Cả lớp cất điện thoại đi 15 tiết bài 3']);
});

test('câu nói bằng micro thì AI sửa chữ nghe nhầm, câu gõ thì không, AI sửa chữ bị lỗi thì vẫn hiểu câu đó', async (t) => {
  t.mock.method(console, 'warn', () => {});
  const understood = { addressee: 'student', student: 'quan', confidence: 0.9, tone: 'firm', moves: ['set_boundary'], object_to: 'none', addresses_cause: [], exposing: false, class_rule_cited: false, repeats_previous: false, gist: '' };
  const ask = async (guesses, repaired) => {
    const seen = [];
    const run = async (model, { messages, response_format: { json_schema: { schema } } }) => {
      if (!schema.properties.doubts) return { response: JSON.stringify(understood) };
      seen.push(messages.at(-1).content);
      return { response: repaired };
    };
    const body = { situationId: 'GD-07', address: 'cô', text: 'Quần, câu không đồng ý', guesses, teacher: { place: 'front' }, objects: {}, recent: { teacher: [], students: [] } };
    const answer = await (await handleApi(new Request('http://localhost/api/classify', { method: 'POST', body: JSON.stringify(body) }), { AI: { run } })).json();
    assert.deepEqual(answer.reading.moves, ['set_boundary']);
    return { heard: answer.heard, seen };
  };
  const guesses = ['Quần, câu không đồng ý', 'Quân, cô không đồng ý'];
  const spoken = await ask(guesses, JSON.stringify({ doubts: [{ written: 'Quần, câu', said: 'Quân, cô' }, { written: 'đồng ý', said: 'giận' }, { written: 'không có trong câu', said: 'cô' }] }));
  assert.equal(spoken.heard, guesses[1]);
  assert.match(spoken.seen[0], /Quân, cô không đồng ý/);
  const twice = await ask([guesses[0]], JSON.stringify({ doubts: [{ written: 'Quần', said: 'Quân' }, { written: 'câu không', said: 'cô không' }] }));
  assert.equal(twice.heard, guesses[1]);
  assert.deepEqual(await ask(undefined, ''), { heard: guesses[0], seen: [] });
  assert.equal((await ask(guesses, 'hỏng')).heard, guesses[0]);
});
