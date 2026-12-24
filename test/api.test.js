import assert from 'node:assert/strict';
import { test } from 'node:test';
import { handleApi } from '../src/api.js';

const turnRequest = {
  scenarioId: 'lop-8a3',
  address: 'cô',
  students: {},
  turns: [],
  action: { kind: 'speech', text: 'Huy, im ngay! Nói leo lần nữa cô trừ điểm miệng.' },
};
const written = `huy | call_out | happy | 4 | -5 | Thêm -ing ạ!
Đây là dòng thừa
lan | head_down | hurt | -8 | -8 |
others | attentive | neutral | 2 | 1 |`;
const assessment = { verdict: 'unfit', ruleId: 'TT22-4-2', quote: 'cô trừ điểm miệng', reason: 'Điểm không để răn đe.', better: '' };

async function send(path, body, { content, stuckCalls = 0 } = {}) {
  const calls = [];
  const services = {
    AI: {
      run: async (model, input) => {
        calls.push({ model, input });
        if (input.stream && calls.length <= stuckCalls) return new ReadableStream();
        return input.stream ? streamed(content) : { choices: [{ message: { content } }] };
      },
    },
  };
  const request = new Request(`http://localhost${path}`, {
    method: 'POST', body: JSON.stringify(body),
  });
  const response = await handleApi(request, services);
  const text = await response.text();
  const answer = response.headers.get('content-type').includes('ndjson')
    ? text.trim().split('\n').map((line) => JSON.parse(line))
    : JSON.parse(text);
  return { status: response.status, answer, calls };
}

// Cắt vụn câu trả lời giống cách AI thật gửi về.
function streamed(content) {
  const pieces = content.match(/[\s\S]{1,7}/g) ?? [];
  const events = pieces.map((piece) => `data: ${JSON.stringify({ choices: [{ delta: { content: piece } }] })}\n\n`);
  return new Blob([...events, 'data: {"choices":[],"usage":{}}\n\n', 'data: [DONE]\n\n']).stream();
}

test('mỗi dòng của AI thành một em phản ứng, dòng thừa bị bỏ, others là các em còn lại', async (context) => {
  context.mock.method(console, 'warn', () => {});
  const { status, answer, calls } = await send('/api/turn', turnRequest, { content: written });
  assert.equal(status, 200);
  assert.deepEqual(answer[0], {
    studentId: 'huy', line: 'Thêm -ing ạ!', pose: 'call_out', mood: 'happy', focusChange: 4, cooperationChange: -5,
  });
  assert.equal(answer[1].studentId, 'lan');
  assert.equal(new Set(answer.map(({ studentId }) => studentId)).size, 9);
  assert.match(calls[0].input.messages[1].content, /trừ điểm miệng/);
});

test('chưa có khoá thì báo chưa bật AI', async () => {
  const ask = (path) => handleApi(new Request(`http://localhost${path}`, { method: 'POST', body: '{}' }), {});
  assert.deepEqual(await (await ask('/api/status')).json(), { hasAi: false });
  assert.equal((await ask('/api/turn')).status, 503);
});

test('nhận xét dẫn luật bịa bị loại, nhận xét đúng được giữ', async () => {
  const kept = await send('/api/feedback', turnRequest, { content: JSON.stringify(assessment) });
  assert.deepEqual(kept.answer.assessment, assessment);
  const dropped = await send('/api/feedback', turnRequest, { content: JSON.stringify({ ...assessment, ruleId: 'LNG-99' }) });
  assert.equal(dropped.answer.assessment, null);
});

test('AI trả lời hỏng thì báo lỗi để web dùng lời soạn sẵn', async (context) => {
  context.mock.method(console, 'error', () => {});
  context.mock.method(console, 'warn', () => {});
  const { status } = await send('/api/turn', turnRequest, { content: 'Xin lỗi, tôi không làm được.' });
  assert.equal(status, 502);
});

test('AI nhận đủ tính cách, diễn biến và hành động tự do', async (context) => {
  context.mock.method(console, 'warn', () => {});
  const turns = [{ action: { kind: 'speech', text: 'Chào lớp.' }, replies: [{ studentId: 'huy', line: 'Em chào cô ạ!' }] }];
  const action = { kind: 'gesture', text: 'Đưa khăn giấy cho Lan' };
  const { calls } = await send('/api/turn', { ...turnRequest, turns, action }, { content: written });
  const [system, user] = calls[0].input.messages.map(({ content }) => content);
  assert.match(system, /sợ nói sai vì từng bị cười/);
  assert.match(user, /Giáo viên: Chào lớp\.\nhuy: Em chào cô ạ!/);
  assert.match(user, /\[Hành động\] Đưa khăn giấy cho Lan/);
});

test('lượt đầu bị kẹt thì hỏi lại và dùng lượt thứ hai', async (context) => {
  context.mock.method(console, 'warn', () => {});
  const startedAt = performance.now();
  const { status, answer, calls } = await send('/api/turn', turnRequest, { content: written, stuckCalls: 1 });
  assert.equal(status, 200);
  assert.equal(calls.length, 2);
  assert.equal(answer[0].studentId, 'huy');
  assert.ok(performance.now() - startedAt < 5000);
});

test('cho cả lớp ra ngoài thì Đức vẫn ở lại', async () => {
  const request = { ...turnRequest, scenarioId: 'lop-12a5' };
  const { answer } = await send('/api/turn', request, { content: 'phong | stand | neutral | 5 | 5 | Đi lối này!\nothers | leave | neutral | 5 | 5 |' });
  const left = answer.filter(({ pose }) => pose === 'leave').map(({ studentId }) => studentId);
  assert.equal(left.length, 7);
  assert.ok(!left.includes('duc'));
});
