import { rules } from './content/rules.js';
import { element } from './dom.js';
import { fillAddress } from './offline.js';
import { classCooperationChange, formatClock, frameworkResults } from './session.js';

export const verdictLabels = { fit: 'Phù hợp', watch: 'Cần lưu ý', unfit: 'Chưa phù hợp' };
export const selfRatingLabels = { fit: 'Ổn', watch: 'Tạm được', unfit: 'Chưa ổn' };

const frameworkLabels = {
  fit: 'Đáp ứng',
  watch: 'Cần lưu ý',
  unfit: 'Chưa đáp ứng đầy đủ',
  'no-evidence': 'Chưa đủ dẫn chứng',
  'not-applicable': 'Không áp dụng cho bài này',
};

export function renderReview(session, selfRating, onPractise) {
  const { scenario, turns, address } = session;
  return [
    element('p', { className: 'summary' }, `${describeVerdicts(countVerdicts(turns))} Bạn tự chấm: ${selfRatingLabels[selfRating].toLowerCase()}.`),
    element('h2', {}, 'Từng việc bạn đã làm'),
    element('ol', { className: 'moments' }, ...turns.map((turn, index) => renderMoment(session, turn, index, onPractise))),
    element('h2', {}, scenario.sampleTitle),
    element('ol', { className: 'sample' }, ...scenario.sampleSolution.map(({ step, say }) =>
      element('li', {}, element('b', {}, step), `“${fillAddress(say, address)}”`))),
    element('h2', {}, 'Theo ba khung chuẩn mực'),
    renderFrameworks(session),
  ];
}

export const countVerdicts = (turns) => Object.fromEntries(Object.keys(verdictLabels).map((verdict) =>
  [verdict, turns.filter(({ assessment }) => assessment?.verdict === verdict).length]));

export function describeVerdicts(counts) {
  const parts = Object.entries(verdictLabels)
    .filter(([verdict]) => counts[verdict] > 0)
    .map(([verdict, label]) => `${counts[verdict]} việc ${label.toLowerCase()}`);
  return parts.length > 0 ? `Có ${parts.join(', ')}.` : 'Chưa có gì cần nhận xét.';
}

function renderFrameworks(session) {
  return element('table', { className: 'results' },
    element('tbody', {}, ...frameworkResults(session).map(({ title, status }) =>
      element('tr', {}, element('th', { scope: 'row' }, title),
        element('td', {}, element('span', { className: `status is-${status}` }, frameworkLabels[status]))))));
}

function renderMoment(session, turn, index, onPractise) {
  const { atSeconds, action, assessment } = turn;
  const clock = formatClock(atSeconds);
  const said = action.kind === 'speech' ? `“${action.text}”` : action.text;
  if (!assessment) {
    return element('li', { className: 'moment is-plain' }, element('time', {}, clock), element('p', { className: 'said' }, said));
  }
  const { verdict, reason, better, ruleId } = assessment;
  const earlier = session.earlierTries.filter(({ turnIndex }) => turnIndex === index).map((attempt) => attempt.turn);
  return element('li', { className: `moment is-${verdict}` },
    element('time', {}, clock),
    element('p', { className: 'said' }, said),
    element('p', { className: 'status' }, verdictLabels[verdict]),
    element('p', { className: 'remark' }, better ? `${reason} ${better}` : reason),
    element('details', {}, element('summary', {}, rules[ruleId].article), element('p', {}, rules[ruleId].text)),
    ...earlier.map((attempt) => renderComparison(attempt, turn)),
    element('button', { type: 'button', onclick: () => onPractise(index) }, `Tua lại ${clock} để luyện`));
}

function renderComparison(earlierTurn, turn) {
  const describe = (change) => (change < 0 ? `giảm ${-change}` : `tăng ${change}`);
  return element('p', { className: 'comparison' },
    `Lần trước bạn chọn “${earlierTurn.action.text}” và mức hợp tác của cả lớp ${describe(classCooperationChange(earlierTurn))}. Lần này ${describe(classCooperationChange(turn))}.`);
}
