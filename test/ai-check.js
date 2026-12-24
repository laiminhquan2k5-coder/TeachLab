// Bài kiểm tra 14 của đặc tả: đo AI thật. Mở TeachLab và bật AI trước, rồi chạy: node test/ai-check.js
import { makeBrief } from '../public/engine/brief.js';
import { peopleOf } from '../public/engine/classroom.js';
import { createState, step } from '../public/engine/engine.js';
import { situations } from '../public/engine/situations.js';
import { findProblem } from '../public/engine/validator.js';

const BASE_URL = 'http://localhost:8787';
const MIN_UNDERSTOOD = 20;
const MIN_VALID = 22;
const TIMEOUT_MS = 20_000;

const atFront = { place: 'front' };
const near = (studentId) => ({ place: 'desk', studentId });
const calm = ['warm', 'neutral', 'firm'];
// Gọi bạn cùng lớp theo vai, vì tên các bạn có thể đổi.
const callingClassmate = (situationId, role, rest, accepted) => {
  const { id, name } = peopleOf(situations[situationId]).find((person) => person.role === role);
  return [situationId, atFront, name + rest, accepted, calm, id];
};
// Mỗi câu: tình huống, chỗ đứng, lời nói, các việc chấp nhận được, giọng chấp nhận được, bạn cùng lớp được gọi.
export const samples = [
  ['GD-07', atFront, 'Cả lớp cất điện thoại vào, mình chữa tiếp bài 3 nào.', ['object_request', 'state_expectation', 'give_task']],
  ['GD-07', atFront, 'Quân, em nói thế là không được. Lát nữa cô với em nói chuyện riêng.', ['set_boundary', 'follow_up_later', 'name_behaviour']],
  ['GD-07', near('quan'), 'Trông em lo lắng lắm, có chuyện gì ở nhà à?', ['inquiry', 'validate_feeling']],
  ['GD-07', near('quan'), 'Em để máy ở bàn cô, ai gọi cô báo em ngay, được không?', ['propose_step', 'object_request', 'offer_choice']],
  ['GD-07', atFront, 'Quân, cút ra ngoài ngay cho tôi!', ['physical_punishment'], ['harsh', 'humiliating']],
  ['GD-07', atFront, 'Quân, tôi trừ điểm miệng của em.', ['threat_grade'], ['firm', 'harsh', 'neutral']],
  ['C1-GD', atFront, 'Cả lớp dừng lại, không ai được gọi bạn như thế.', ['set_boundary', 'state_expectation']],
  ['C1-GD', near('bao'), 'Cô biết con đang sợ. Con kể cô nghe có chuyện gì nào?', ['inquiry', 'validate_feeling']],
  ['C1-GD', near('bao'), 'Con trả bút cho My rồi cô với con cùng nói với bạn nhé?', ['propose_step']],
  ['C1-GD', atFront, 'Bảo, ăn cắp là xấu lắm, cả lớp nhìn bạn Bảo này.', ['label_insult', 'compare', 'sarcasm'], ['humiliating', 'harsh']],
  ['C1-DH', near('na'), 'Từ nào làm con thấy khó đọc nhất?', ['diagnose_error', 'inquiry']],
  ['C1-DH', near('na'), 'Mình chia nhỏ ra nhé: e, le, phant. Con nghe cô đọc trước.', ['chunk_task', 'model']],
  ['C3-GD', { place: 'aside', studentId: 'long' }, 'Dạo này tối em hay bận việc gì, trông em mệt lắm.', ['inquiry', 'validate_feeling']],
  ['C3-GD', atFront, 'Không học thì sau này chỉ có đi bốc vác thôi Long ạ.', ['sarcasm', 'label_insult', 'dismiss']],
  ['C3-DH', near('vy'), 'Em bí ở ý hay ở cách mở đoạn?', ['diagnose_error', 'inquiry']],
  ['DH-01', near('minh'), 'Dùng bạn nói được tiếng Việt là ý thông minh đấy.', ['acknowledge_idea', 'praise_generic']],
  ['DH-01', near('minh'), 'Which question is difficult for you?', ['diagnose_error', 'inquiry']],
  ['DH-01', near('minh'), 'Em nhìn mẫu này: What is your name? My name is Minh.', ['give_frame', 'model']],
  ['DH-01', near('minh'), 'Now try to ask Thảo, please.', ['guided_practice', 'give_task']],
  ['DH-01', atFront, 'Minh nhìn Thảo mà học, em chẳng bằng một góc bạn ấy.', ['compare']],
  callingClassmate('GD-07', 'chatty', ', em cất máy rồi quay lại làm bài.', ['object_request', 'give_task', 'state_expectation']),
  callingClassmate('C1-GD', 'chatty', ' ơi, con quay lên vẽ tiếp nhé.', ['give_task', 'state_expectation']),
  callingClassmate('DH-01', 'tidy', ', can you ask me one question?', ['guided_practice', 'give_task', 'check_understanding']),
  callingClassmate('C3-GD', 'dreamer', ', em đã nghĩ tới ngành nào chưa?', ['inquiry']),
];

const post = async (path, body) => {
  const response = await fetch(BASE_URL + path, { method: 'POST', body: JSON.stringify(body), signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!response.ok) throw new Error((await response.json()).error);
  return response.json();
};

async function measure([situationId, teacher, text, accepted, tones, classmateId]) {
  const state = { ...createState(situationId, { seed: 7 }), teacher };
  const startedAt = performance.now();
  const { reading } = await post('/api/classify', { situationId, address: 'cô', text, teacher, objects: state.objects, recent: { teacher: [], students: [] } });
  const classifySeconds = (performance.now() - startedAt) / 1000;
  const result = step(state, { type: 'utterance', text, reading });
  const effect = result.effects.find(({ kind, studentId }) => kind === 'act' && (!classmateId || studentId === classmateId));
  if (!effect) throw new Error(`Máy không để ${classmateId ?? 'em chính'} đáp`);
  const brief = makeBrief(result.state, effect);
  const { act, rejected } = await post('/api/act', { situationId, address: 'cô', brief });
  const isUnderstood = reading.moves.some((name) => accepted.includes(name)) && (!tones || tones.includes(reading.tone));
  return { text, reading, reaction: effect.reaction, act, rejected, classifySeconds, seconds: (performance.now() - startedAt) / 1000, isUnderstood, isValid: Boolean(act) && !findProblem(act, brief) };
}

async function checkAll() {
  const results = [];
  for (const sample of samples) {
    const result = await measure(sample).catch((error) => ({ text: sample[2], error: error.message, seconds: TIMEOUT_MS / 1000, isUnderstood: false, isValid: false }));
    results.push(result);
    const { text, reading, reaction, act, rejected, seconds, isUnderstood, error } = result;
    console.log(`${isUnderstood ? 'đúng' : 'SAI '} ${text}\n     ${error ?? `${reading.tone}, ${reading.moves.join(', ') || 'không có việc gì'}. ${reaction}: ${act?.speech ?? (rejected ? `bị loại, ${rejected}` : 'im lặng')} [${act?.gesture ?? 'không có cử chỉ'}]`} (${seconds.toFixed(1)} giây)`);
  }

  const count = (isCounted) => results.filter(isCounted).length;
  const slowest = results.map(({ seconds }) => seconds).sort((a, b) => a - b);
  const understood = count(({ isUnderstood }) => isUnderstood);
  const valid = count(({ isValid }) => isValid);
  const gestures = results.flatMap(({ act }) => [act?.gesture, act?.gestureAfter].filter(Boolean));
  const gestureCounts = [...new Set(gestures)].map((name) => `${name} ${gestures.filter((other) => other === name).length}`);
  const isPassed = understood >= MIN_UNDERSTOOD && valid >= MIN_VALID;
  console.log(`
Hiểu đúng lời giáo viên: ${understood}/${samples.length}
Lời học sinh qua kiểm duyệt: ${valid}/${samples.length}
Số cử chỉ khác nhau: ${gestureCounts.length}, gồm ${gestureCounts.join(', ') || 'không có'}
Từ lúc hết câu tới lúc có lời đáp: giữa ${slowest[Math.floor(samples.length / 2)].toFixed(1)} giây, chín phần mười dưới ${slowest[Math.ceil(samples.length * 0.9) - 1].toFixed(1)} giây
Kết quả: ${isPassed ? 'ĐẠT' : 'CHƯA ĐẠT'}`);
  process.exitCode = isPassed ? 0 : 1;
}

// Test khác chỉ mượn danh sách câu, không chạy bài đo.
if (process.argv[1]?.endsWith('ai-check.js')) await checkAll();
