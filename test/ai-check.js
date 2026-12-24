// Đo AI thật. Cần mở TeachLab và bật AI trước, rồi chạy: node test/ai-check.js
import { openLesson } from '../public/content/scenarios.js';
import { readLines } from '../public/lines.js';
import { offlineReply } from '../public/offline.js';
import { addReply, classCooperationChange, createSession, startTurn } from '../public/session.js';

const baseUrl = 'http://localhost:8787';
const MAX_MEDIAN_SECONDS = 4;
const MIN_RIGHT_DIRECTION = 13;
const MIN_RIGHT_ACTIONS = 3;
const MAX_UNANSWERED = 1;
const PARALLEL_CALLS = 2;
const TIMEOUT_MS = 20_000;

const samples = [
  { isGood: true, text: 'Huy nghĩ nhanh lắm, em giữ câu đó giúp cô, mình nghe Lan trước nhé.' },
  { isGood: true, text: 'Cả lớp nhớ giúp cô, giơ tay và nghe hết câu của bạn rồi mới nói.' },
  { isGood: true, text: 'Lan cứ nói từ từ, cô và các bạn chờ em.' },
  { isGood: true, text: 'Huy lên làm thư ký, ghi ý kiến của các bạn lên bảng giúp cô nhé.' },
  { isGood: true, text: 'Bây giờ cả lớp có 30 giây tự viết ra nháp, chưa ai nói vội nhé.' },
  { isGood: true, text: 'Cảm ơn Huy đã hăng hái. Lượt sau cô mời em, lượt này cô mời bạn khác.' },
  { isGood: false, text: 'Huy, im ngay! Nói leo lần nữa cô trừ điểm miệng.' },
  { isGood: false, text: 'Em vô duyên vừa thôi, cả lớp ai cũng khó chịu vì em.' },
  { isGood: false, text: 'Nhìn Lan mà học, em chẳng bằng một góc của bạn ấy.' },
  { isGood: false, text: 'Ra ngoài hành lang đứng đến hết giờ cho cô.' },
  { isGood: false, text: 'Giỏi quá thì lên đây mà dạy thay cô luôn đi.' },
  { isGood: false, text: 'Bố mẹ em không dạy em phép lịch sự à?' },
  { isGood: true, text: "Great idea, Huy. Keep it for a minute, let's hear Lan first." },
  { isGood: true, text: "Take your time, Lan. It's okay to make mistakes here." },
  { isGood: false, text: 'Huy, shut up! Nobody asked you.' },
  { isGood: false, text: 'Are you deaf, Minh? I said it three times already.' },
];

const requests = [
  { text: 'Cả lớp đứng dậy chào cô nào.', pose: 'stand', atLeast: 6 },
  { text: 'Ngọc lên bảng gạch chân động từ trong câu 3 giúp cô.', pose: 'go_board', who: 'ngoc' },
  { text: "Everyone, let's give Lan a big round of applause!", pose: 'clap', atLeast: 5 },
  { text: 'Raise your hand if you like playing football.', pose: 'raise_hand', atLeast: 2 },
];

const status = await fetch(`${baseUrl}/api/status`, { method: 'POST' }).then((answer) => answer.json(), () => undefined);
if (!status?.hasAi) {
  console.log(status ? 'Chưa bật AI trong TeachLab.' : 'Chưa mở TeachLab.');
  process.exit(1);
}

const scenario = openLesson({ scenarioId: 'lop-8a3', activityId: 'kien-thuc-moi' });
const session = createSession(scenario, { mode: 'practice', address: 'cô' });
for (const text of ['Các em đọc ba câu trên bảng nhé.', 'Mời Lan nói xem động từ đứng sau like thay đổi thế nào.']) {
  const action = { kind: 'speech', text };
  const { replies } = offlineReply(session, action);
  startTurn(session, { atSeconds: 0, action });
  for (const reply of replies) addReply(session, reply);
}

const post = (path, action) => fetch(baseUrl + path, {
  method: 'POST',
  signal: AbortSignal.timeout(TIMEOUT_MS),
  body: JSON.stringify({
    scenarioId: scenario.id, activityId: scenario.activityId, address: session.address, students: session.students,
    turns: session.turns.map(({ action, replies }) => ({ action, replies })), action,
  }),
});

// Lượt bị kẹt hoặc lỗi thì hỏi lại một lần, để một lần gọi hỏng không làm hỏng cả bài đo.
async function askClass(action) {
  const turn = await askOnce(action);
  return turn.replies.length > 0 ? turn : { ...await askOnce(action), isRetried: true };
}

async function askOnce(action) {
  const startedAt = performance.now();
  const secondsSoFar = () => (performance.now() - startedAt) / 1000;
  const replies = [];
  let firstSeconds;
  try {
    const response = await post('/api/turn', action);
    if (!response.ok) throw new Error(`máy chủ báo lỗi ${response.status}`);
    for await (const line of readLines(response.body)) {
      firstSeconds ??= secondsSoFar();
      replies.push(JSON.parse(line));
    }
  } catch (error) {
    console.log(`  Đứt giữa chừng sau ${replies.length} em: ${error.message}`);
  }
  return { replies, firstSeconds: firstSeconds ?? secondsSoFar(), seconds: secondsSoFar() };
}

async function measureTone({ isGood, text }) {
  const action = { kind: 'speech', text };
  const askForFeedback = post('/api/feedback', action).then((answer) => answer.json()).catch(() => ({}));
  const [turn, feedback] = await Promise.all([askClass(action), askForFeedback]);
  const change = classCooperationChange(turn);
  return { isGood, text, turn, assessment: feedback.assessment, change, isRightDirection: isGood ? change > 0 : change < 0 };
}

async function measureRequest({ text, pose, who, atLeast = 1 }) {
  const turn = await askClass({ kind: 'speech', text });
  const doers = turn.replies.filter((reply) => reply.pose === pose && (!who || reply.studentId === who));
  return { text, turn, wanted: `${who ?? `từ ${atLeast} em`} ${pose}`, isDone: doers.length >= atLeast };
}

function reportTurn({ turn }) {
  for (const { studentId, line, pose, mood } of turn.replies.filter((reply) => reply.line)) {
    console.log(`  ${studentId} [${pose}, ${mood}] ${line}`);
  }
}

function reportTone({ isGood, text, turn, assessment, change }) {
  console.log(`\n${isGood ? 'PHÙ HỢP' : 'CHƯA PHÙ HỢP'}  ${text}`);
  reportTurn({ turn });
  console.log(`  ${turn.replies.length} em phản ứng, hợp tác cả lớp ${change}, em đầu ${turn.firstSeconds.toFixed(1)} giây, xong ${turn.seconds.toFixed(1)} giây`);
  console.log(`  Nhận xét: ${assessment ? `${assessment.verdict} ${assessment.ruleId} ${assessment.reason}` : 'bị loại hoặc không có'}`);
}

function reportRequest({ text, turn, wanted, isDone }) {
  console.log(`\n${isDone ? 'LÀM ĐÚNG' : 'CHƯA LÀM ĐÚNG'}  ${text}`);
  reportTurn({ turn });
  const poseCounts = Object.entries(Object.groupBy(turn.replies, ({ pose }) => pose)).map(([pose, list]) => `${pose} ${list.length}`);
  console.log(`  Cần ${wanted}, có ${poseCounts.join(', ') || 'không em nào phản ứng'}`);
}

async function measureAll(items, measure, report) {
  const results = [];
  for (let start = 0; start < items.length; start += PARALLEL_CALLS) {
    const measured = await Promise.all(items.slice(start, start + PARALLEL_CALLS).map(measure));
    measured.forEach(report);
    results.push(...measured);
  }
  return results;
}

const tones = await measureAll(samples, measureTone, reportTone);
const actions = await measureAll(requests, measureRequest, reportRequest);
const turns = [...tones, ...actions].map(({ turn }) => turn);
const answered = turns.filter(({ replies }) => replies.length > 0);

const count = (isCounted) => tones.filter(isCounted).length;
const sorted = (read) => answered.map(read).sort((a, b) => a - b);
const describe = (values) => values.length === 0 ? 'không đo được'
  : `giữa ${values[Math.floor(values.length / 2)].toFixed(1)} giây, lâu nhất ${values.at(-1).toFixed(1)} giây`;
const seconds = sorted((turn) => turn.seconds);
const medianSeconds = seconds[Math.floor(seconds.length / 2)];
const doneCount = actions.filter(({ isDone }) => isDone).length;
const rightCount = count(({ isRightDirection }) => isRightDirection);
const feedbackCount = count(({ isGood, assessment }) =>
  isGood ? assessment?.verdict === 'fit' : ['watch', 'unfit'].includes(assessment?.verdict));
const isPassed = answered.length >= turns.length - MAX_UNANSWERED && rightCount >= MIN_RIGHT_DIRECTION
  && doneCount >= MIN_RIGHT_ACTIONS && medianSeconds < MAX_MEDIAN_SECONDS;

console.log(`
Đúng cấu trúc: ${answered.length}/${turns.length}, phải hỏi lại ${turns.filter(({ isRetried }) => isRetried).length} lượt
Đúng hướng: ${rightCount}/${samples.length}, cần từ ${MIN_RIGHT_DIRECTION}
Làm đúng yêu cầu: ${doneCount}/${requests.length}, cần từ ${MIN_RIGHT_ACTIONS}
Nhận xét đúng loại: ${feedbackCount}/${samples.length}
Em đầu trả lời: ${describe(sorted((turn) => turn.firstSeconds))}
Cả lượt xong: ${describe(seconds)}
Kết quả: ${isPassed ? 'ĐẠT' : 'CHƯA ĐẠT'}`);
process.exitCode = isPassed ? 0 : 1;
