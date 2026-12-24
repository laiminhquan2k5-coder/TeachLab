import { openLesson, scenarios } from '../public/content/scenarios.js';
import { readLines, splitLines } from '../public/lines.js';
import { KeyProblem } from './cloudflare.js';
import { feedbackMessages, feedbackSchema, turnMessages } from './prompts.js';
import { InvalidAnswer, checkAssessment, parseReplyLine } from './validate.js';

const CHAT_MODEL = '@cf/google/gemma-4-26b-a4b-it';
const SPEECH_MODEL = '@cf/openai/whisper-large-v3-turbo';
const MAX_ACTION_LENGTH = 500;
const MAX_AUDIO_BYTES = 2_000_000;
const REMEMBERED_TURNS = 12;
const PATIENCE_MS = 3000;
const FEEDBACK_PATIENCE_MS = 5000;
const withoutThinking = { chat_template_kwargs: { enable_thinking: false } };

class BadRequest extends Error {}

const routes = {
  '/api/status': async (request, { AI, voice }) => ({ hasAi: Boolean(AI), voice: voice.status() }),
  '/api/voice-download': async (request, { voice }) => {
    voice.startDownload();
    return voice.status();
  },
  '/api/voice': async (request, { voice }) => {
    const { scenarioId, studentId, text } = await request.json();
    const student = scenarios[scenarioId]?.students.find(({ id }) => id === studentId);
    if (!student || typeof text !== 'string' || text.length > MAX_ACTION_LENGTH) throw new BadRequest('Câu cần đọc không hợp lệ');
    if (voice.status().state !== 'ready') throw new BadRequest('Máy này chưa có bộ giọng');
    return new Response(await voice.say(text, student.voice), { headers: { 'content-type': 'audio/wav' } });
  },
  '/api/key': async (request, { turnOnAi }) => {
    const { accountId, token } = await request.json();
    await turnOnAi({ accountId: String(accountId).trim(), token: String(token).trim() });
    return { hasAi: true };
  },
  '/api/turn': async (request, { AI }) => {
    const { scenario, body } = await readTurnRequest(request);
    const { first, rest } = await fastestAnswer(() => firstReply(askForReplies(AI, turnMessages(scenario, body), scenario)), PATIENCE_MS);
    return new Response(jsonLines(first, rest), { headers: { 'content-type': 'application/x-ndjson' } });
  },
  '/api/feedback': async (request, { AI }) => {
    const { scenario, body } = await readTurnRequest(request);
    const askForFeedback = () => askModel(AI, feedbackMessages(scenario, body), feedbackSchema(scenario));
    const answer = await fastestAnswer(askForFeedback, FEEDBACK_PATIENCE_MS);
    return { assessment: checkAssessment(answer, scenario, body.action) };
  },
  '/api/transcribe': async (request, { AI }) => {
    const audio = await request.arrayBuffer();
    if (audio.byteLength === 0 || audio.byteLength > MAX_AUDIO_BYTES) throw new BadRequest('Đoạn ghi âm rỗng hoặc quá dài');
    const { text } = await AI.run(SPEECH_MODEL, {
      audio: Buffer.from(audio).toString('base64'),
      language: 'vi',
      vad_filter: true,
      initial_prompt: 'Lời giáo viên nói trong lớp học ở Việt Nam.',
    });
    return { text: text.trim() };
  },
};
const needsAi = ['/api/turn', '/api/feedback', '/api/transcribe'];

export async function handleApi(request, services) {
  const { pathname } = new URL(request.url);
  const route = routes[pathname];
  if (!route || request.method !== 'POST') return Response.json({ error: 'Không có đường dẫn này' }, { status: 404 });
  if (!services.AI && needsAi.includes(pathname)) return Response.json({ error: 'Chưa bật AI' }, { status: 503 });
  try {
    const answer = await route(request, services);
    return answer instanceof Response ? answer : Response.json(answer);
  } catch (error) {
    if (error instanceof BadRequest || error instanceof KeyProblem) return Response.json({ error: error.message }, { status: 400 });
    console.error(error);
    return Response.json({ error: 'AI chưa trả lời được' }, { status: 502 });
  }
}

async function readTurnRequest(request) {
  const body = await request.json();
  const scenario = openLesson(body);
  if (!scenario) throw new BadRequest('Không có tình huống này');
  if (!['cô', 'thầy'].includes(body.address)) throw new BadRequest('Cách xưng hô không hợp lệ');
  if (typeof body.action?.text !== 'string' || body.action.text.length > MAX_ACTION_LENGTH) {
    throw new BadRequest('Lời nói quá dài');
  }
  if (!Array.isArray(body.turns)) throw new BadRequest('Thiếu diễn biến buổi học');
  return { scenario, body: { ...body, turns: body.turns.slice(-REMEMBERED_TURNS) } };
}

const pause = (milliseconds) => new Promise((resolve) => { setTimeout(resolve, milliseconds); });

// Đo ngày 24/12/2026: khoảng một phần tư số lượt AI bị kẹt 13 đến 20 giây.
// Chờ quá lâu hoặc bị lỗi thì hỏi thêm một lượt, lượt nào trả lời trước thì dùng.
async function fastestAnswer(ask, patienceMs) {
  const original = ask();
  const needsBackup = await Promise.race([original.then(() => false, () => true), pause(patienceMs).then(() => true)]);
  return needsBackup ? Promise.any([original, ask()]) : original;
}

async function firstReply(replies) {
  const { done, value } = await replies.next();
  if (done) throw new InvalidAnswer('không em nào phản ứng');
  return { first: value, rest: replies };
}

// Trả ra từng em ngay khi AI viết xong dòng của em đó. Dòng hỏng thì bỏ qua.
async function* askForReplies(AI, messages, scenario) {
  const stream = await AI.run(CHAT_MODEL, { ...withoutThinking, messages, stream: true, max_completion_tokens: 600 });
  const waiting = new Set(scenario.students.map(({ id }) => id));
  const staysBehind = scenario.lead.staysWhenClassLeaves && scenario.lead.id;
  for await (const line of splitLines(modelText(stream))) {
    if (!line.trim()) continue;
    try {
      const reply = parseReplyLine(line, scenario);
      const isWholeClass = reply.studentId === 'others';
      for (const studentId of isWholeClass ? [...waiting] : [reply.studentId]) {
        if (isWholeClass && reply.pose === 'leave' && studentId === staysBehind) continue;
        if (waiting.delete(studentId)) yield { ...reply, studentId, line: isWholeClass ? '' : reply.line };
      }
    } catch (error) {
      if (!(error instanceof InvalidAnswer)) throw error;
      console.warn(error.message);
    }
  }
}

async function* modelText(stream) {
  for await (const event of readLines(stream)) {
    if (!event.startsWith('data: ') || event.includes('[DONE]')) continue;
    yield JSON.parse(event.slice('data: '.length)).choices?.[0]?.delta?.content ?? '';
  }
}

function jsonLines(first, rest) {
  const encoder = new TextEncoder();
  const encode = (reply) => encoder.encode(`${JSON.stringify(reply)}\n`);
  return new ReadableStream({
    start: (controller) => controller.enqueue(encode(first)),
    async pull(controller) {
      // Kẹt giữa chừng thì kết thúc lượt với những em đã trả lời.
      const next = await Promise.race([rest.next(), pause(PATIENCE_MS)]);
      if (!next || next.done) controller.close();
      else controller.enqueue(encode(next.value));
    },
  });
}

async function askModel(AI, messages, schema) {
  const result = await AI.run(CHAT_MODEL, {
    ...withoutThinking,
    messages,
    max_completion_tokens: 400,
    response_format: { type: 'json_schema', json_schema: { name: 'answer', strict: true, schema } },
  });
  const content = result.choices?.[0]?.message?.content ?? result.response;
  if (typeof content !== 'string') throw new InvalidAnswer('mô hình không trả về nội dung');
  return JSON.parse(content);
}
