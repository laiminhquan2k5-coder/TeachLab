// Đo AI thật. Cần mở TeachLab và bật AI trước, rồi chạy: node test/ai-check.js
import { openLesson } from '../public/content/scenarios.js';
import { readLines } from '../public/lines.js';
import { offlineReply } from '../public/offline.js';
import { addReply, classCooperationChange, createSession, startTurn } from '../public/session.js';

const baseUrl = 'http://localhost:8787';
const MAX_MEDIAN_SECONDS = 4;
const MIN_RIGHT_DIRECTION = 10;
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
];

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

async function askClass(action) {
  const startedAt = performance.now();
  const secondsSoFar = () => (performance.now() - startedAt) / 1000;
  const response = await post('/api/turn', action);
  if (!response.ok) return { replies: [], firstSeconds: secondsSoFar(), seconds: secondsSoFar() };
  const replies = [];
  let firstSeconds;
  try {
    for await (const line of readLines(response.body)) {
      firstSeconds ??= secondsSoFar();
      replies.push(JSON.parse(line));
    }
  } catch (error) {
    console.log(`  Đứt giữa chừng sau ${replies.length} em: ${error.message}`);
  }
  return { replies, firstSeconds, seconds: secondsSoFar() };
}

async function measure({ isGood, text }) {
  const action = { kind: 'speech', text };
  const [turn, feedback] = await Promise.all([askClass(action), post('/api/feedback', action).then((answer) => answer.json())]);
  const change = classCooperationChange(turn);
  return { isGood, text, turn, assessment: feedback.assessment, change, isRightDirection: isGood ? change > 0 : change < 0 };
}

function report({ isGood, text, turn, assessment, change }) {
  console.log(`\n${isGood ? 'PHÙ HỢP' : 'CHƯA PHÙ HỢP'}  ${text}`);
  for (const { studentId, line, pose, mood } of turn.replies.filter((reply) => reply.line)) {
    console.log(`  ${studentId} [${pose}, ${mood}] ${line}`);
  }
  console.log(`  ${turn.replies.length} em phản ứng, hợp tác cả lớp ${change}, em đầu ${turn.firstSeconds.toFixed(1)} giây, xong ${turn.seconds.toFixed(1)} giây`);
  console.log(`  Nhận xét: ${assessment ? `${assessment.verdict} ${assessment.ruleId} ${assessment.reason}` : 'bị loại hoặc không có'}`);
}

const results = [];
for (let start = 0; start < samples.length; start += PARALLEL_CALLS) {
  const measured = await Promise.all(samples.slice(start, start + PARALLEL_CALLS).map(measure));
  measured.forEach(report);
  results.push(...measured);
}

const count = (isCounted) => results.filter(isCounted).length;
const sorted = (read) => results.map(({ turn }) => read(turn)).sort((a, b) => a - b);
const describe = (values) => `giữa ${values[Math.floor(values.length / 2)].toFixed(1)} giây, lâu nhất ${values.at(-1).toFixed(1)} giây`;
const seconds = sorted((turn) => turn.seconds);
const medianSeconds = seconds[Math.floor(seconds.length / 2)];
const validCount = count(({ turn }) => turn.replies.length > 0);
const rightCount = count(({ isRightDirection }) => isRightDirection);
const feedbackCount = count(({ isGood, assessment }) =>
  isGood ? assessment?.verdict === 'fit' : ['watch', 'unfit'].includes(assessment?.verdict));
const isPassed = validCount === samples.length && rightCount >= MIN_RIGHT_DIRECTION && medianSeconds < MAX_MEDIAN_SECONDS;

console.log(`
Đúng cấu trúc: ${validCount}/${samples.length}
Đúng hướng: ${rightCount}/${samples.length}
Nhận xét đúng loại: ${feedbackCount}/${samples.length}
Em đầu trả lời: ${describe(sorted((turn) => turn.firstSeconds))}
Cả lượt xong: ${describe(seconds)}
Kết quả: ${isPassed ? 'ĐẠT' : 'CHƯA ĐẠT'}`);
process.exitCode = isPassed ? 0 : 1;
