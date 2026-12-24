import { frameworks, rules } from './content/rules.js';
import { isCallingBack } from './offline.js';

const momentaryPoses = ['raise_hand', 'call_out', 'laugh', 'clap', 'nod', 'shake_head'];
const posesAwayFromBoard = ['leave', 'approach', 'step_back', 'turn_aside'];
const heavyMoods = ['hurt', 'angry', 'scared'];
const lightMoods = ['neutral', 'happy'];
// Lời nhắc AI quy ước từ 10 trở lên là em được đối xử đúng điều đang cần.
const COMFORTING_CHANGE = 10;

const poseLabels = {
  raise_hand: 'giơ tay', call_out: 'nói chen', turn_aside: 'quay ngang', head_down: 'cúi mặt', laugh: 'cười', stand: 'đứng lên',
  approach: 'bước tới', step_back: 'lùi lại', film: 'quay phim', scared: 'co người', leave: 'ra ngoài', write: 'viết bài',
  think: 'suy nghĩ', clap: 'vỗ tay', nod: 'gật đầu', shake_head: 'lắc đầu', sleep: 'gục xuống', go_board: 'lên bảng',
};

const clampPercent = (value) => Math.min(100, Math.max(0, value));

export function createSession(scenario, { mode, address }) {
  const students = Object.fromEntries(scenario.students.map(({ id, start }) => [id, { ...start }]));
  return { scenario, mode, address, students, turns: [], earlierTries: [] };
}

export function startTurn(session, { atSeconds, action }) {
  const { scenario, students } = session;
  const turn = { atSeconds, action, replies: [], assessment: null, studentsBefore: students };
  session.turns.push(turn);
  const standingCount = Object.values(students).filter(({ pose }) => pose === 'stand').length;
  const isClassStanding = standingCount > scenario.students.length / 2;
  const finishedPoses = isClassStanding ? momentaryPoses : [...momentaryPoses, 'stand'];
  session.students = Object.fromEntries(scenario.students.map(({ id, start }) => {
    // Em đứng sẵn từ đầu bài như Đức thì làm gì xong cũng vẫn đứng.
    const restingPose = start.pose === 'approach' ? 'stand' : 'attentive';
    return [id, finishedPoses.includes(students[id].pose) ? { ...students[id], pose: restingPose } : students[id]];
  }));
  return turn;
}

export function addReply(session, reply) {
  const { studentId, focusChange, cooperationChange } = reply;
  const { focus, cooperation } = session.students[studentId];
  session.turns.at(-1).replies.push(reply);
  session.students = {
    ...session.students,
    [studentId]: {
      pose: nextPose(session, reply),
      mood: nextMood(session, reply),
      focus: clampPercent(focus + focusChange),
      cooperation: clampPercent(cooperation + cooperationChange),
    },
  };
}

// AI hay ghi attentive cho cả lớp. Chưa được gọi về thì em đang đứng, đang ở bảng hay ngoài hành lang vẫn ở đó.
function nextPose({ students, turns, address }, { studentId, line, pose }) {
  const current = students[studentId].pose;
  const isStaying = {
    stand: pose === 'attentive',
    go_board: !posesAwayFromBoard.includes(pose),
    leave: !line,
  }[current];
  return isStaying && !isCallingBack(turns.at(-1).action, address) ? current : pose;
}

// Vừa bị mắng ở lượt trước thì chưa vui lại ngay, trừ khi được dỗ dành đúng cách.
function nextMood({ students, turns }, { studentId, mood, cooperationChange }) {
  const current = students[studentId].mood;
  const lastReply = turns.at(-2)?.replies.find((reply) => reply.studentId === studentId);
  const isStillHurt = lastReply?.cooperationChange < 0 && heavyMoods.includes(current);
  return isStillHurt && lightMoods.includes(mood) && cooperationChange < COMFORTING_CHANGE ? current : mood;
}

// Lời nói đã có bong bóng, nên nhãn chỉ dành cho em vừa hành động mà không nói.
export function silentAction({ students }, { studentId, line, pose }) {
  return !line && students[studentId].pose === pose ? poseLabels[pose] : undefined;
}

export function describeSilentActions(session) {
  const { scenario, turns } = session;
  const labelOf = (reply) => silentAction(session, reply);
  const nameOf = ({ studentId }) => scenario.students.find(({ id }) => id === studentId).name;
  const groups = Object.groupBy(turns.at(-1).replies.filter(labelOf), labelOf);
  return Object.entries(groups).map(([label, replies]) =>
    `${replies.length === scenario.students.length ? 'Cả lớp' : replies.map(nameOf).join(', ')} ${label}.`).join(' ');
}

export function rewindTo(session, turnIndex) {
  const undone = session.turns.splice(turnIndex);
  session.students = undone[0].studentsBefore;
  session.earlierTries.push({ turnIndex, turn: undone[0] });
  return undone[0].atSeconds;
}

export function classCooperationChange({ replies }) {
  return replies.reduce((sum, { cooperationChange }) => sum + cooperationChange, 0);
}

export function applicableFrameworks(scenario) {
  return [...new Set(scenario.ruleIds.map((id) => rules[id].framework))];
}

export function frameworkResults(session) {
  const applicable = applicableFrameworks(session.scenario);
  return Object.entries(frameworks).map(([id, title]) => {
    const verdicts = session.turns
      .filter(({ assessment }) => assessment && rules[assessment.ruleId].framework === id)
      .map(({ assessment }) => assessment.verdict);
    return { id, title, status: applicable.includes(id) ? overallStatus(verdicts) : 'not-applicable' };
  });
}

function overallStatus(verdicts) {
  if (verdicts.length === 0) return 'no-evidence';
  if (verdicts.includes('unfit')) return 'unfit';
  if (verdicts.includes('watch')) return 'watch';
  return 'fit';
}

export function formatClock(seconds) {
  const twoDigits = (value) => String(value).padStart(2, '0');
  return `${twoDigits(Math.floor(seconds / 60))}:${twoDigits(Math.floor(seconds % 60))}`;
}
