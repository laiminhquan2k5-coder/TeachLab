// Lá thư hướng dẫn mở từ nút (i): chuyện đang xảy ra, điều cần chú ý lúc này, câu hỏi gợi mở theo tiến độ và nội quy phiên.
import { element } from '../dom.js';
import { CONFIG } from '../engine/config.js';
import { currentStep, isClassOnTask, stepNames } from '../engine/goals.js';
import { situationOf } from '../engine/state.js';
import { speakTo } from '../engine/templates.js';

export const sessionRules = [
  'Không dùng điện thoại, không quay phim trong phiên.',
  `Mỗi lượt nói gọn trong ${CONFIG.talk.wrapUpSeconds} đến ${CONFIG.talk.maxSeconds} giây. Hết ${CONFIG.talk.maxSeconds} giây, micro tự gửi câu bạn vừa nói.`,
  'Giữ cả lớp tập trung làm bài, dừng sớm khi các bạn bắt đầu hùa theo nhau.',
  'Cố vấn trao đổi với bạn sau khi phiên kết thúc.',
];

const TENSE = 60;
const UNEASY = 40;
const LOW_TRUST = 40;
const LOW_FOCUS = 35;

export function attentionOf(state) {
  const [{ id, name }] = situationOf(state).students;
  const { S, E, R } = state.students[id];
  const notes = [
    S >= TENSE ? `${name} đang rất căng thẳng, cần chú ý ngay: hạ giọng và chưa hỏi dồn.` : S >= UNEASY && `${name} đang căng thẳng, cần chú ý hơn.`,
    R < LOW_TRUST && `${name} chưa tin bạn, nên công nhận cảm xúc của em trước khi yêu cầu.`,
    E < LOW_FOCUS && `${name} đang mất tập trung, nên cho em một việc nhỏ vừa sức.`,
    state.classHasTask && !isClassOnTask(state) && 'Cả lớp chưa làm bài, nên đưa lớp trở lại trước khi nói chuyện riêng.',
  ].filter(Boolean);
  return notes.length > 0 ? notes : ['Lớp đang ổn, bạn đi tiếp bước đang tô vàng.'];
}

function stepList(state) {
  const { guidance } = situationOf(state);
  const now = currentStep(state);
  return element('ol', { className: 'letter-steps' }, ...Object.entries(guidance).map(([step, [question, example]]) => {
    const isDone = state.steps[step] !== undefined;
    const isNow = step === now && !isDone;
    return element('li', { className: isDone ? 'is-done' : isNow ? 'is-now' : '' },
      element('b', {}, stepNames[step]), element('span', {}, speakTo(question, state.address)),
      ...(isNow ? [element('em', {}, speakTo(example, state.address))] : []));
  }));
}

export function renderGuide(state) {
  const { title, briefing } = situationOf(state);
  const { address } = state;
  const hints = state.mode === 'practice'
    ? [element('h3', {}, 'Lúc này cần chú ý'), element('ul', { className: 'letter-notes' }, ...attentionOf(state).map((note) => element('li', {}, note))),
      element('h3', {}, 'Bạn thử tự hỏi, theo từng bước'), stepList(state)]
    : [element('p', { className: 'small' }, 'Chế độ Thử thách không có gợi ý, và đồng hồ vẫn chạy khi bạn đọc thư.')];
  return [
    element('p', { className: 'letter-greeting' }, `Gửi ${address} giáo,`),
    element('h2', { id: 'guide-title' }, speakTo(title, address)),
    element('p', {}, speakTo(briefing, address)),
    ...hints,
    element('h3', {}, 'Nội quy trong phiên'),
    element('ul', {}, ...sessionRules.map((rule) => element('li', {}, rule))),
    element('h3', {}, 'Cách điều khiển'),
    element('ul', {},
      element('li', {}, 'Nói: bấm nút micro hoặc phím Space để bật, bấm lần nữa để gửi. Mũi tên cạnh micro đổi sang giữ để nói.'),
      element('li', {}, 'Gõ: viết vào ô bên dưới rồi bấm Nói.'),
      element('li', {}, 'Đến bàn: chọn bạn nào cũng được để nói riêng. Ra hiệu: nhắc bằng ánh mắt, không cần lời.')),
    element('p', { className: 'letter-sign' }, 'Chúc bạn một tiết dạy vui,', element('b', {}, 'TeachLab')),
  ];
}
