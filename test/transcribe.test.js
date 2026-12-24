import assert from 'node:assert/strict';
import { test } from 'node:test';
import { transcribe } from '../src/transcribe.js';

const audio = new TextEncoder().encode('tiếng nói').buffer;
const hearing = (text) => ({ run: async () => ({ text }) });

test('Whisper tự nhận ngôn ngữ, được mồi hai thứ tiếng và tên các em trong lớp', async () => {
  const inputs = [];
  const AI = { run: async (model, input) => { inputs.push(input); return { text: ' Khôi ơi, sit down nhé. ' }; } };
  assert.equal(await transcribe(AI, audio, 'lop-8a3'), 'Khôi ơi, sit down nhé.');
  await transcribe(AI, audio, 'lop-12a5');
  const [grade8, grade12] = inputs;
  assert.equal(Buffer.from(grade8.audio, 'base64').toString(), 'tiếng nói');
  assert.equal(grade8.language, undefined);
  assert.equal(grade8.vad_filter, true);
  assert.match(grade8.initial_prompt, /open your books nhé/);
  for (const name of ['Minh', 'Huy', 'Lan', 'Châu', 'Hà', 'Khôi', 'Tuấn', 'Ngọc', 'Khánh']) assert.ok(grade8.initial_prompt.includes(name), name);
  assert.match(grade12.initial_prompt, /Đức/);
  assert.doesNotMatch(grade12.initial_prompt, /Khánh/);
});

test('bỏ lời quảng cáo Whisper bịa ra, giữ lời thật của giáo viên', async () => {
  const heard = (text) => transcribe(hearing(text), audio, 'lop-8a3');
  assert.equal(await heard('Hãy subscribe cho kênh La La School Để không bỏ lỡ những video hấp dẫn'), '');
  assert.equal(await heard('Các em mở sách ra nhé. Hãy subscribe cho kênh Ghiền Mì Gõ!'), 'Các em mở sách ra nhé.');
  assert.equal(await heard('Để không bỏ lỡ những video hấp dẫn'), '');
  assert.equal(await heard('Cảm ơn các bạn đã theo dõi và hẹn gặp lại.'), '');
  assert.equal(await heard('Do you subscribe to any YouTube channels?'), 'Do you subscribe to any YouTube channels?');
});

test('kẹt quá 3 giây thì hỏi lại', async (context) => {
  context.mock.timers.enable({ apis: ['setTimeout'] });
  let calls = 0;
  const AI = { run: () => { calls += 1; return calls === 1 ? new Promise(() => {}) : { text: 'Hello!' }; } };
  const answer = transcribe(AI, audio, 'lop-8a3');
  assert.equal(calls, 1);
  context.mock.timers.tick(3000);
  assert.equal(await answer, 'Hello!');
  assert.equal(calls, 2);
});
