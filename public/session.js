import { frameworks, rules } from './content/rules.js';

const momentaryPoses = ['stand', 'raise_hand', 'call_out', 'laugh'];

const clampPercent = (value) => Math.min(100, Math.max(0, value));

export function createSession(scenario, { mode, address }) {
  const students = Object.fromEntries(scenario.students.map(({ id, start }) => [id, { ...start }]));
  return { scenario, mode, address, students, turns: [], earlierTries: [] };
}

export function startTurn(session, { atSeconds, action }) {
  const { scenario, students } = session;
  const turn = { atSeconds, action, replies: [], assessment: null, studentsBefore: students };
  session.turns.push(turn);
  session.students = Object.fromEntries(scenario.students.map(({ id, start }) => [id, settleDown(students[id], start)]));
  return turn;
}

// Em nào trả lời xong thì ngồi xuống ở lượt sau, trừ em đang đứng sẵn từ đầu bài.
function settleDown(state, start) {
  const isDone = momentaryPoses.includes(state.pose) && start.pose !== 'approach';
  return isDone ? { ...state, pose: 'attentive' } : state;
}

export function addReply(session, reply) {
  const { studentId, pose, mood, focusChange, cooperationChange } = reply;
  const { focus, cooperation } = session.students[studentId];
  session.turns.at(-1).replies.push(reply);
  session.students = {
    ...session.students,
    [studentId]: {
      pose,
      mood,
      focus: clampPercent(focus + focusChange),
      cooperation: clampPercent(cooperation + cooperationChange),
    },
  };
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
