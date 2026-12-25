// Trang nhận xét sau buổi luyện, mục 17. Mỗi buổi có một cấp độ và một phản hồi, xếp theo luật trong ranks.js.
import { rules } from '../content/rules.js';
import { portrait } from '../dolls.js';
import { element } from '../dom.js';
import { callName, peopleOf } from '../engine/classroom.js';
import { goalStatus, endReasons, stepNames } from '../engine/goals.js';
import { indicatorsFor } from '../engine/indicators.js';
import { feedbackFor, rankOf, ranks } from '../engine/ranks.js';
import { levelOf, situations } from '../engine/situations.js';
import { speakTo } from '../engine/templates.js';
import { formatClock } from './hud.js';
import { uniformOf, verdictPicture } from './pictures.js';

const MAX_MOMENTS = 8;

// Gom các câu đáng chú ý của giáo viên cùng phản ứng ngay sau đó.
export function findMoments({ situation, state, log, nameOf }) {
  const spoken = log.filter(({ kind, line }) => kind === 'spoken' && line);
  const notable = state.utterances.map((entry, index) => {
    const until = state.utterances[index + 1]?.t ?? Infinity;
    const reactions = spoken.filter(({ t }) => t >= entry.t && t < until).slice(0, 2).map(({ studentId, line }) => `${nameOf(studentId)}: ${line}`).join(' / ');
    return { t: entry.t, text: entry.text, isPrivate: !entry.listeners.isPublic, indicators: indicatorsFor(entry, levelOf(situation)), reactions };
  }).filter(({ indicators }) => indicators.length > 0);
  // Buổi dài thì giữ đủ lời chưa phù hợp trước, rồi mới tới lời tốt.
  const needsWork = ({ indicators }) => indicators.some(({ isFit }) => !isFit);
  return [...notable.filter(needsWork), ...notable.filter((moment) => !needsWork(moment))].slice(0, MAX_MOMENTS).sort((a, b) => a.t - b.t);
}

export function makeRecord({ situation, state, ending, log, nameOf }, moments, id) {
  const record = {
    id, situationId: situation.id, title: speakTo(situation.title, state.address), startedAt: log[0].startedAt, isResolved: ending.isResolved, reason: ending.reason,
    turns: state.turns, seconds: state.t, mode: state.mode, address: state.address, language: state.language,
    goals: goalStatus(state).map(({ label, isMet }) => ({ label, isMet })),
    review: { moments, steps: Object.keys(stepNames).filter((step) => situation.guidance[step]).map((step) => ({ name: stepNames[step], at: state.steps[step] ?? null })), referenceLength: situation.referenceLength, reference: situation.reference, traps: situation.traps, causes: causesFound({ situation, state, nameOf }) },
  };
  return { ...record, rank: rankOf(record) };
}

const causesFound = ({ situation, state, nameOf }) => situation.causes.map(({ id, owner, about }) => {
  const { stage, isAddressed } = state.students[owner].causes[id];
  return { who: nameOf(owner), about, isFound: stage === 3, isAddressed };
});

function drawing(svg, className = '') {
  return element('span', { className, innerHTML: svg });
}

function renderRank(record) {
  const mine = rankOf(record);
  return element('section', { className: 'card' }, element('h2', {}, `Cấp độ của bạn: cấp ${mine}, ${ranks[mine - 1].name.toLowerCase()}`),
    element('ol', { className: 'ranks' }, ...ranks.map(({ rank, name, rule }) =>
      element('li', { className: rank === mine ? 'is-mine' : rank < mine ? 'is-passed' : '' }, element('b', {}, name), element('span', {}, rule)))),
    element('p', { className: 'next' }, element('b', {}, 'Phản hồi cho bạn: '), feedbackFor(record)));
}

const adviserTopics = ['Câu nào của bạn làm học sinh đổi thái độ nhiều nhất?', 'Nếu làm lại, bạn sẽ đổi bước nào trước?', 'Điều gì bạn còn băn khoăn?'];

export function renderReview(record) {
  const { situationId, title, isResolved, reason, turns, seconds, goals, startedAt, review } = record;
  const { moments, steps, referenceLength, reference, traps, causes } = review;
  return [
    element('section', { className: `verdict ${isResolved ? 'is-resolved' : ''}` },
      element('div', { className: 'verdict-text' },
        element('h1', { tabIndex: -1 }, isResolved ? 'Đã giải quyết' : 'Chưa giải quyết'),
        element('p', {}, endReasons[reason]),
        element('p', { className: 'small' }, `Bạn nói ${turns} lượt trong ${formatClock(seconds)}. Cách xử lý tham khảo cần khoảng ${referenceLength} lượt.`),
        element('p', { className: 'small' }, `Tình huống ${title}, luyện lúc ${new Date(startedAt).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' })}`)),
      drawing(verdictPicture(situations[situationId], isResolved))),
    renderRank(record),
    element('section', { className: 'card' }, element('h2', {}, 'Bạn đã đi qua các bước thế nào'),
      element('ol', { className: 'journey' }, ...steps.map(({ name, at }) =>
        element('li', { className: at === null ? '' : 'is-done' }, name, element('time', {}, at === null ? 'chưa có' : formatClock(at)))))),
    element('div', { className: 'review-grid' },
      element('section', { className: 'card' }, element('h2', {}, 'Mục tiêu của tiết học'),
        element('ul', { className: 'goals is-final' }, ...goals.map(({ label, isMet }) => element('li', { className: isMet ? 'is-met' : 'is-missed' }, label)))),
      element('section', { className: 'card' }, element('h2', {}, 'Điều nằm sau hành vi'),
        element('ul', { className: 'causes' }, ...causes.map(({ who, about, isFound, isAddressed }) =>
          element('li', { className: isFound ? 'is-found' : '' }, element('b', {}, `${who}: `), about, element('span', {}, causeNote(isFound, isAddressed))))))),
    element('section', {}, element('h2', {}, 'Từng khoảnh khắc đáng chú ý'),
      moments.length === 0 ? element('p', {}, 'Chưa có lời nào đủ rõ để nhận xét.') : element('ol', { className: 'moments' }, ...moments.map((moment) => renderMoment(moment, situations[situationId])))),
    element('div', { className: 'review-grid' },
      element('section', { className: 'card' }, element('h2', {}, 'Một hướng xử lý tham khảo'), element('ol', {}, ...reference.map((text) => element('li', {}, text)))),
      element('section', { className: 'card' }, element('h2', {}, 'Điều nên tránh'), element('ul', {}, ...traps.map((text) => element('li', {}, text))))),
    element('section', { className: 'card' }, element('h2', {}, 'Trao đổi với cố vấn'),
      element('p', {}, 'Phiên đã kết thúc, giờ là lúc trao đổi với cố vấn. Bạn in trang này mang theo và chuẩn bị ba câu:'),
      element('ul', {}, ...adviserTopics.map((text) => element('li', {}, text)))),
  ];
}

function causeNote(isFound, isAddressed) {
  if (isFound) return isAddressed ? 'Bạn đã tìm ra và xử lý.' : 'Bạn đã tìm ra, nhưng chưa xử lý.';
  return isAddressed ? 'Bạn đã chạm tới, dù em chưa nói ra.' : 'Chưa được tìm ra.';
}

// Buổi luyện cũ ghi tên một chữ, và có thể nhắc bạn không còn trong lớp, khi đó hiện chữ cái đầu của tên.
function faceOf(situation, name) {
  const person = peopleOf(situation).find((one) => callName(one.name) === callName(name));
  return drawing(person ? portrait({ ...uniformOf(situation.grade), ...person.doll }) : name[0], 'face');
}

// Lời của bạn bên phải, lời học sinh bên trái, nhận xét ở cột cạnh.
function renderMoment({ t, text, isPrivate, indicators, reactions, impact, next }, situation) {
  const replies = reactions ? reactions.split(' / ').map((reply) => reply.split(/: (.*)/s)) : [];
  return element('li', { className: 'card moment' }, element('div', { className: 'talked' },
    element('p', { className: 'said' }, text, element('small', {}, `${formatClock(t)}, ${isPrivate ? 'nói riêng' : 'trước lớp'}`)),
    ...replies.map(([name, line]) => element('div', { className: 'reply' }, faceOf(situation, name), element('p', {}, element('b', {}, name), line)))),
  element('div', { className: 'notes' }, ...indicators.map(({ name, isFit, ruleId }) => element('details', { className: isFit ? 'is-fit' : 'is-unfit', open: true },
      element('summary', {}, element('span', { className: 'label' }, isFit ? 'Phù hợp' : 'Chưa phù hợp'), name),
      element('p', {}, element('b', {}, `${rules[ruleId].article}. `), rules[ruleId].text))),
    impact && element('p', { className: 'impact' }, impact),
    next && element('p', { className: 'next' }, element('b', {}, 'Bước nên thử: '), next)));
}
