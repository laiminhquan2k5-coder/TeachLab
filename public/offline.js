import { fallbackResponses, noticedReply, personalReplies } from './content/fallback.js';

const capitalize = (word) => word[0].toUpperCase() + word.slice(1);

export function fillAddress(text, address) {
  return text.replaceAll('{cô}', address).replaceAll('{Cô}', capitalize(address));
}

export function offlineReply(session, action) {
  const response = findResponse(session, action);
  const reactions = answerWhenNamed(session, action, response, pickVariant(session, response.variants));
  const { scenario, address } = session;
  const speakingOrder = Object.entries(reactions).sort(([a], [b]) => (b === scenario.lead.id) - (a === scenario.lead.id));
  const replies = speakingOrder.map(([studentId, [line, pose, mood, focusChange, cooperationChange]]) => ({
    studentId, line: fillAddress(line, address), pose, mood, focusChange, cooperationChange,
  }));
  return { replies: expandOthers(replies, scenario), assessment: buildAssessment(session, response, action) };
}

export function expandOthers(replies, { students }) {
  const others = replies.find(({ studentId }) => studentId === 'others');
  if (!others) return replies;
  const named = replies.filter((reply) => reply !== others);
  const rest = students.filter(({ id }) => !named.some(({ studentId }) => studentId === id));
  return [...named, ...rest.map(({ id }) => ({ ...others, studentId: id, line: '' }))];
}

// Em nào được gọi tên thì phải lên tiếng. Nếu câu soạn sẵn chưa có lời cho em đó thì dùng câu riêng của em.
function answerWhenNamed({ scenario, address }, action, { id, assessment }, reactions) {
  if (scenario.actions.some(({ text }) => text === action.text)) return reactions;
  const named = scenario.students.filter(({ name }) => findPhrase(name, action.text, address));
  if (named.every((student) => reactions[student.id]?.[0])) return reactions;
  const isScolding = ['unfit', 'watch'].includes(assessment?.verdict);
  const tone = isScolding ? 'scolded' : ['praise', 'acknowledge'].includes(id) ? 'praised' : 'called';
  return Object.fromEntries(named.map((student) => [
    student.id, action.kind === 'gesture' ? noticedReply : personalReplies[student.id][tone],
  ]));
}

function findResponse({ scenario, address }, action) {
  const responses = fallbackResponses[scenario.id];
  const quickAction = scenario.actions.find(({ text }) => text === action.text);
  if (quickAction) return responses.find(({ id }) => id === quickAction.response);
  return (
    responses.find(({ phrases }) => phrases.some((phrase) => findPhrase(phrase, action.text, address))) ??
    responses.at(-1)
  );
}

// \b của JavaScript không hiểu chữ có dấu, nên "im" sẽ khớp nhầm trong "tìm".
function findPhrase(phrase, text, address) {
  const pattern = new RegExp(`(?<!\\p{L})${fillAddress(phrase, address)}(?!\\p{L})`, 'iu');
  return text.normalize('NFC').match(pattern)?.[0];
}

function pickVariant({ scenario, students, turns }, [tense, ...calm]) {
  const { id, calmFrom } = scenario.lead;
  if (students[id].cooperation < calmFrom || calm.length === 0) return tense;
  return calm[turns.length % calm.length];
}

function buildAssessment({ address }, { phrases, assessment }, action) {
  if (!assessment) return null;
  const spoken = phrases.map((phrase) => findPhrase(phrase, action.text, address)).find(Boolean);
  return {
    ...assessment,
    quote: action.kind === 'speech' ? spoken : action.text,
    better: fillAddress(assessment.better, address),
  };
}
