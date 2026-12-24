import assert from 'node:assert/strict';
import { test } from 'node:test';
import { handleApi } from '../src/api.js';

const turnRequest = {
  scenarioId: 'lop-8a3',
  activityId: 'kien-thuc-moi',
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
        if (calls.length <= stuckCalls) return input.stream ? new ReadableStream() : new Promise(() => {});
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

const post = async (path, body, services) => {
  const response = await handleApi(new Request(`http://localhost${path}`, { method: 'POST', body: JSON.stringify(body) }), services);
  return { status: response.status, type: response.headers.get('content-type'), text: await response.text() };
};
const voiceIn = (state) => ({ status: () => ({ state, percent: 0 }), say: async (text, voice) => `${voice.style}: ${text}` });

test('dòng AI đoán giọng giáo viên không thành học sinh, cũng không bị báo lỗi', async (context) => {
  const warn = context.mock.method(console, 'warn', () => {});
  const { answer } = await send('/api/turn', turnRequest, { content: 'Giọng | mỉa mai\nhuy | head_down | hurt | -8 | -12 |' });
  assert.deepEqual(answer.map(({ studentId }) => studentId), ['huy']);
  assert.equal(warn.mock.callCount(), 0);
});

test('chưa có khoá thì báo chưa bật AI', async () => {
  const services = { voice: voiceIn('missing') };
  assert.deepEqual(JSON.parse((await post('/api/status', {}, services)).text), { hasAi: false, voice: { state: 'missing', percent: 0 } });
  assert.equal((await post('/api/turn', {}, services)).status, 503);
});

test('mỗi em nói bằng giọng riêng, chưa có bộ giọng hoặc sai tên thì từ chối', async () => {
  const line = { scenarioId: 'lop-8a3', studentId: 'lan', text: 'Dạ, em chào cô.' };
  const spoken = await post('/api/voice', line, { voice: voiceIn('ready') });
  assert.deepEqual([spoken.type, spoken.text], ['audio/wav', 'F2: Dạ, em chào cô.']);
  assert.equal((await post('/api/voice', line, { voice: voiceIn('missing') })).status, 400);
  assert.equal((await post('/api/voice', { ...line, studentId: 'nam' }, { voice: voiceIn('ready') })).status, 400);
});

test('bối cảnh của từng hoạt động và tình huống tự đặt đến được AI', async (context) => {
  context.mock.method(console, 'warn', () => {});
  const promptFor = async (lesson) =>
    (await send('/api/turn', { ...turnRequest, activityId: undefined, ...lesson }, { content: written })).calls[0]?.input.messages[0].content;
  assert.match(await promptFor({ activityId: 'ngoai-khoa' }), /Văn Miếu/);
  assert.match(await promptFor({ customContext: 'Giờ kiểm tra, Minh chép bài của Lan.' }), /Minh chép bài của Lan/);
  assert.equal(await promptFor({ activityId: 'khong-co' }), undefined);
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

test('AI được đọc bảng, nội quy, chỗ ngồi và chỉ chép lại 12 lượt cuối', async (context) => {
  context.mock.method(console, 'warn', () => {});
  const turns = Array.from({ length: 14 }, (_, index) => ({ action: { kind: 'speech', text: `Câu số ${index + 1}.` }, replies: [] }));
  turns[0].replies = [{ studentId: 'tuan', line: 'Em chào cô ạ.' }];
  const { calls } = await send('/api/turn', { ...turnRequest, turns }, { content: written });
  const [system, user] = calls[0].input.messages.map(({ content }) => content);
  assert.match(system, /Dòng 2: She enjoys cooking\./);
  assert.match(system, /Giơ tay và chờ được mời/);
  assert.match(system, /Huy ngồi cạnh Hà/);
  assert.doesNotMatch(user, /Câu số 2\./);
  assert.match(user, /Câu số 3\./);
  assert.match(user, /- tuan: .*Câu gần nhất: "Em chào cô ạ\."/);
});

test('chọn thầy thì ví dụ cũng gọi là thầy', async (context) => {
  context.mock.method(console, 'warn', () => {});
  const { calls } = await send('/api/turn', { ...turnRequest, address: 'thầy' }, { content: written });
  const { content } = calls[0].input.messages[0];
  assert.match(content, /thầy đang chờ/);
  assert.doesNotMatch(content, /(?<!\p{L})cô(?!\p{L})/iu);
});

test('câu nói thay cùng thứ tiếng với giáo viên', async () => {
  const promptFor = async (text) => {
    const { calls } = await send('/api/feedback', { ...turnRequest, action: { kind: 'speech', text } }, { content: JSON.stringify(assessment) });
    return calls[0].input.messages[0].content;
  };
  assert.match(await promptFor('Huy, be quiet! What are you doing?'), /better: .*bằng tiếng Anh/);
  assert.match(await promptFor('Huy, em trật tự đi.'), /better: .*bằng tiếng Việt, xưng "cô"/);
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

test('nhận xét bị kẹt thì cũng hỏi lại', async () => {
  const { answer, calls } = await send('/api/feedback', turnRequest, { content: JSON.stringify(assessment), stuckCalls: 1 });
  assert.equal(calls.length, 2);
  assert.deepEqual(answer.assessment, assessment);
});

test('cho cả lớp ra ngoài thì Đức vẫn ở lại', async () => {
  const request = { ...turnRequest, scenarioId: 'lop-12a5' };
  const { answer } = await send('/api/turn', request, { content: 'phong | stand | neutral | 5 | 5 | Đi lối này!\nothers | leave | neutral | 5 | 5 |' });
  const left = answer.filter(({ pose }) => pose === 'leave').map(({ studentId }) => studentId);
  assert.equal(left.length, 7);
  assert.ok(!left.includes('duc'));
});

const posesAfter = async (text, content, body = {}) => {
  const { answer } = await send('/api/turn', { ...turnRequest, action: { kind: 'speech', text }, ...body }, { content });
  return Object.fromEntries(answer.map(({ studentId, pose, line }) => [studentId, line ? `${pose}: ${line}` : pose]));
};

test('bảo cả lớp đứng mà AI quên nhắc thì các em vẫn đứng, chừa em lơ đãng nhất', async () => {
  const poses = await posesAfter('Cả lớp đứng lên nào.', 'tuan | attentive | neutral | 2 | 2 | Dạ.\nhuy | turn_aside | bored | -2 | -3 |');
  assert.equal(poses.tuan, 'stand: Dạ.');
  assert.equal(poses.huy, 'turn_aside');
  assert.equal(poses.ha, undefined);
  assert.equal(Object.values(poses).filter((pose) => pose === 'stand').length, 6);
});

test('em đang bực không bị ép làm theo, câu không bảo làm gì thì không tự thêm em nào', async () => {
  const students = { chau: { focus: 80, cooperation: 75, mood: 'angry', pose: 'attentive' } };
  const reply = 'tuan | clap | happy | 2 | 2 |';
  const clapping = await posesAfter('Cả lớp vỗ tay nào.', reply, { students });
  assert.deepEqual([clapping.chau, clapping.lan], [undefined, 'clap']);
  assert.deepEqual(await posesAfter('Hôm nay trời đẹp quá.', reply), { tuan: 'clap' });
});

test('bảo yên lặng thì nhiều nhất một em lên tiếng và không ai còn ồn', async () => {
  const poses = await posesAfter('Cả lớp trật tự nào.', 'chau | attentive | neutral | 2 | 2 | Suỵt.\nhuy | call_out | happy | 1 | 1 | Vâng ạ!\nothers | laugh | happy | 1 | 1 |');
  assert.equal(poses.chau, 'attentive: Suỵt.');
  assert.deepEqual([poses.huy, poses.minh, poses.lan], ['attentive', 'attentive', 'attentive']);
});

test('dòng others ghi chung chung thì theo việc cả lớp được bảo', async () => {
  const poses = await posesAfter('Các em chép bài vào vở.', 'ha | head_down | bored | -2 | -1 |\nothers | attentive | neutral | 2 | 1 |');
  assert.equal(poses.ha, 'head_down');
  assert.equal(Object.values(poses).filter((pose) => pose === 'write').length, 8);
});
