import { situations, laterSituations } from '../public/engine/situations.js';
import { personOf } from '../public/engine/classroom.js';
import { AccountProblem } from './accounts.js';
import { actStudent } from './act.js';
import { classify } from './classify.js';
import { KeyProblem } from './cloudflare.js';
import { fastestAnswer } from './patience.js';
import { hearInTime } from './hearing.js';
import { reviewMoments } from './review.js';
import { transcribe } from './transcribe.js';

const MAX_TEXT_LENGTH = 500;
const MAX_AUDIO_BYTES = 2_000_000;
const MAX_BODY_LENGTH = 500_000;
const CLASSIFY_PATIENCE_MS = 2500;
const REVIEW_PATIENCE_MS = 9000;

const COOKIE = 'teachlab';
const COOKIE_SECONDS = 30 * 86_400;

class BadRequest extends Error {}

const cookie = (token, seconds) => `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${seconds}`;
const withCookie = (body, token, seconds = COOKIE_SECONDS) => Response.json(body, { headers: { 'set-cookie': cookie(token, seconds) } });
const readToken = (request) => request.headers.get('cookie')?.match(new RegExp(`(?:^|; )${COOKIE}=([\\w-]+)`))?.[1];

async function mustLogIn({ accounts, token }) {
  const user = await accounts.whoIs(token);
  if (!user) throw new AccountProblem('Bạn cần đăng nhập.', 401);
  return user;
}

const accountRoutes = {
  '/api/account/me': async (body, { accounts, token }) => ({ user: await accounts.whoIs(token) ?? null }),
  '/api/account/register': async (body, { accounts }) => ({ user: await accounts.register(body) }),
  '/api/account/login': async (body, { accounts }) => {
    const { user, token } = await accounts.login(body);
    return withCookie({ user }, token);
  },
  '/api/account/logout': async (body, { accounts, token }) => {
    await accounts.logout(token);
    return withCookie({ user: null }, '', 0);
  },
  '/api/account/remove': async (body, services) => {
    await services.accounts.remove(await mustLogIn(services));
    return withCookie({ user: null }, '', 0);
  },
  '/api/sessions/save': async (body, services) => {
    await services.accounts.saveSession(await mustLogIn(services), body);
    return { isSaved: true };
  },
  '/api/sessions/list': async (body, services) => ({ sessions: await services.accounts.listSessions(await mustLogIn(services)) }),
  '/api/sessions/read': async ({ id }, services) => ({ session: await services.accounts.readSession(await mustLogIn(services), id) }),
};

const routes = {
  ...accountRoutes,
  '/api/status': async (body, { AI, voice }) => ({ hasAi: Boolean(AI), voice: voice.status() }),
  '/api/key': async ({ accountId, token }, { turnOnAi }) => {
    await turnOnAi({ accountId: String(accountId).trim(), token: String(token).trim() });
    return { hasAi: true };
  },
  '/api/voice-download': async (body, { voice }) => {
    voice.startDownload();
    return voice.status();
  },
  '/api/voice': async ({ situationId, speakerId, text, voiceStyle = 'normal' }, { voice }) => {
    const speaker = situations[situationId] && personOf(situations[situationId], speakerId);
    if (!speaker || !isShortText(text)) throw new BadRequest('Câu cần đọc không hợp lệ');
    if (voice.status().state !== 'ready') throw new BadRequest('Máy này chưa có bộ giọng');
    return new Response(await voice.say(text, styled(speaker.voice, voiceStyle)), { headers: { 'content-type': 'audio/wav' } });
  },
  '/api/classify': async (body, { AI }) => {
    checkSituation(body);
    if (![body.text, ...(body.guesses ?? [])].every(isShortText)) throw new BadRequest('Lời nói quá dài hoặc trống');
    const [reading, heard] = await Promise.all([fastestAnswer(() => classify(AI, body), CLASSIFY_PATIENCE_MS), body.guesses ? hearInTime(AI, body) : body.text]);
    return { reading, heard };
  },
  '/api/act': async (body, { AI }) => {
    checkSituation(body);
    return actStudent(AI, body);
  },
  '/api/review': async (body, { AI }) => {
    checkSituation(body);
    return { comments: await fastestAnswer(() => reviewMoments(AI, body), REVIEW_PATIENCE_MS) };
  },
};
const needsAi = ['/api/classify', '/api/act', '/api/review', '/api/transcribe'];

export async function handleApi(request, services) {
  const { pathname, searchParams } = new URL(request.url);
  const route = routes[pathname];
  const isListening = pathname === '/api/transcribe';
  if ((!route && !isListening) || request.method !== 'POST') return Response.json({ error: 'Không có đường dẫn này' }, { status: 404 });
  if (!services.AI && needsAi.includes(pathname)) return Response.json({ error: 'Chưa bật AI' }, { status: 503 });
  try {
    if (isListening) return Response.json({ text: await listenTo(await request.arrayBuffer(), searchParams.get('situationId'), services.AI) });
    const text = await request.text();
    if (text.length > MAX_BODY_LENGTH) throw new BadRequest('Nội dung gửi lên quá dài');
    const answer = await route(text ? JSON.parse(text) : {}, { ...services, token: readToken(request) });
    return answer instanceof Response ? answer : Response.json(answer);
  } catch (error) {
    if (error instanceof AccountProblem) return Response.json({ error: error.message }, { status: error.status });
    if (error instanceof BadRequest || error instanceof KeyProblem) return Response.json({ error: error.message }, { status: 400 });
    console.error(error);
    return Response.json({ error: 'AI chưa trả lời được' }, { status: 502 });
  }
}

async function listenTo(audio, situationId, AI) {
  checkSituation({ situationId });
  if (audio.byteLength === 0 || audio.byteLength > MAX_AUDIO_BYTES) throw new BadRequest('Đoạn ghi âm rỗng hoặc quá dài');
  return transcribe(AI, audio, situationId);
}

function checkSituation({ situationId, address = 'cô' }) {
  if (!situations[situationId] || laterSituations.includes(situationId)) throw new BadRequest('Không có tình huống này');
  if (!['cô', 'thầy'].includes(address)) throw new BadRequest('Cách xưng hô không hợp lệ');
}

const isShortText = (text) => typeof text === 'string' && text.trim() !== '' && text.length <= MAX_TEXT_LENGTH;

// Kiểu giọng đổi cao độ và tốc độ quanh giọng riêng của em, mục 15.2.
const styleChanges = {
  normal: [1, 1], mutter: [0.98, 1.12], whisper: [1, 1.05], loud: [1.05, 1.05], shaky: [1.02, 0.86], sulky: [0.95, 0.98], cheerful: [1.04, 1.08],
};
function styled({ style, pitch, speed }, voiceStyle) {
  const [pitchChange, speedChange] = styleChanges[voiceStyle] ?? styleChanges.normal;
  return { style, pitch: pitch * pitchChange, speed: speed * speedChange };
}
