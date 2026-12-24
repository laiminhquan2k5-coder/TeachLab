import { callApi, streamReplies } from './api.js';
import { createClassroom } from './classroom3d.js';
import { frameworks, rules } from './content/rules.js';
import { scenarios } from './content/scenarios.js';
import { element } from './dom.js';
import { offlineReply } from './offline.js';
import { renderReview, selfRatingLabels, verdictLabels } from './review.js';
import { addReply, applicableFrameworks, createSession, formatClock, rewindTo, startTurn } from './session.js';
import { canListen, canSpeak, connectMicrophone, listen, loadClips, mouthLevel, record, speak, stopSpeaking } from './voice.js';

const CHALLENGE_SECONDS = 300;
const byId = (id) => document.getElementById(id);
const hasMouse = matchMedia('(pointer: fine)').matches;

const talkStates = {
  connecting: ['Đang nối micro', 'Bấm Cho phép nếu trình duyệt hỏi'],
  ready: [hasMouse ? 'Giữ phím Space để nói' : 'Giữ nút này để nói', 'Thả ra khi nói xong'],
  opening: ['Chờ một chút', 'Micro đang mở'],
  listening: ['Đang nghe bạn nói', 'Thả ra khi nói xong'],
  thinking: ['Các em đang nghĩ', ''],
  paused: ['Đang tạm dừng', 'Bấm Dạy tiếp để nói'],
  blocked: ['Micro đang bị chặn', 'Bấm để thử lại, hoặc mở web bằng Chrome hay Edge'],
  unsupported: ['Trình duyệt này không nghe được', 'Mở bằng Chrome hoặc Edge, hoặc gõ chữ'],
};

let scenario = scenarios['lop-8a3'];
let session;
let hasAi = false;
let elapsedSeconds = 0;
let isPaused = true;
let isBusy = false;
let hintLevel = 0;
let pendingFeedback = [];
let selfRating;
let micState = 'connecting';
let canBrowserTranscribe = canListen;
let talk;
let replyRound = 0;
let speechQueue = Promise.resolve();

const studentCards = new Map();
const classroom = await openClassroom();

async function openClassroom() {
  try {
    return await createClassroom(byId('classroom'), { mouthLevel });
  } catch (error) {
    console.warn('Không bật được đồ hoạ 3D, chỉ hiện lời thoại', error);
    const places = new Map();
    return {
      onFrame: (listener) => setInterval(listener, 200),
      seat: ({ students }) => students.forEach(({ id }, index) => places.set(id, (index + 0.5) / students.length)),
      show: () => {},
      screenPosition(id) {
        const { clientWidth, clientHeight } = byId('students');
        const x = places.get(id) * clientWidth;
        return { head: { x, y: clientHeight * 0.5 }, desk: { x, y: clientHeight * 0.6 }, isPresent: true };
      },
    };
  }
}

function goTo(screen) {
  document.body.dataset.screen = screen;
  for (const section of document.querySelectorAll('[data-for]')) section.hidden = section.dataset.for !== screen;
  document.querySelector(`[data-for="${screen}"] h1`).focus();
}

/* Chọn lớp và chuẩn bị */

function renderClasses() {
  byId('classes').replaceChildren(...Object.values(scenarios).map((item) =>
    element('button', { type: 'button', className: 'class-button', onclick: () => openPreparation(item) },
      element('b', {}, item.title), element('span', {}, item.summary))));
}

function showAiStatus(value) {
  hasAi = value;
  byId('ai-status').textContent = hasAi
    ? 'AI đang bật, các em hiểu mọi câu bạn nói.'
    : 'Chưa bật AI. Các em chỉ nhận ra tên mình và những câu thường gặp như chào, mời, khen, nhắc nội quy.';
  byId('key-setup').hidden = hasAi;
}

async function turnOnAi(event) {
  event.preventDefault();
  const button = event.submitter;
  button.disabled = true;
  byId('key-error').textContent = '';
  try {
    await callApi('/api/key', Object.fromEntries(new FormData(event.target)));
    showAiStatus(true);
  } catch (error) {
    byId('key-error').textContent = error.message;
  }
  button.disabled = false;
}

function openPreparation(chosen) {
  scenario = chosen;
  seatStudents();
  byId('prepare-title').textContent = scenario.title;
  byId('prepare-notes').replaceChildren(...[
    scenario.isDraft && element('p', { className: 'draft' }, 'Bản nháp, chờ chuyên gia thẩm định'),
    scenario.warning && element('p', { className: 'warning' }, scenario.warning),
    element('p', {}, scenario.context),
    element('p', {}, element('b', {}, 'Việc của bạn: '), scenario.mission),
  ].filter(Boolean));
  byId('prepare-rules').replaceChildren(
    element('summary', {}, 'Nội quy lớp và căn cứ nhận xét'),
    element('ul', {}, ...scenario.houseRules.map((rule) => element('li', {}, rule))),
    ...applicableFrameworks(scenario).flatMap((id) => [
      element('h3', {}, frameworks[id]),
      ...scenario.ruleIds.filter((ruleId) => rules[ruleId].framework === id).map((ruleId) =>
        element('p', {}, element('b', {}, `${rules[ruleId].article}. `), rules[ruleId].text)),
    ]));
  goTo('prepare');
  document.querySelector('[data-for="prepare"]').scrollTop = 0;
}

/* Học sinh trên màn hình */

function seatStudents() {
  classroom.seat(scenario);
  studentCards.clear();
  const cards = scenario.students.map(({ id, name, seat: [, row] }) => {
    const bubble = element('p', { className: 'bubble' });
    const bars = { focus: element('i', { className: 'focus' }), cooperation: element('i', { className: 'cooperation' }) };
    const plate = element('div', { className: `nameplate ${row === 0 ? '' : 'is-behind'}` },
      element('b', {}, name), bars.focus, bars.cooperation);
    studentCards.set(id, { bubble, plate, bars, isInFront: row === 0 });
    return [bubble, plate];
  });
  byId('students').replaceChildren(...cards.flat());
  showStudents(createSession(scenario, {}).students);
}

function showStudents(states) {
  classroom.show(states);
  for (const [id, state] of Object.entries(states)) {
    const { bars } = studentCards.get(id);
    for (const [name, bar] of Object.entries(bars)) bar.style.setProperty('--value', state[name]);
  }
}

function placeStudentCards() {
  const { clientWidth } = byId('students');
  for (const [id, { bubble, plate, isInFront }] of studentCards) {
    const { head, desk, isPresent } = classroom.screenPosition(id);
    const bubbleY = isInFront ? head.y : head.y - plate.offsetHeight - 4;
    placeWithin(clientWidth, bubble, head.x, Math.max(bubble.offsetHeight + 6, bubbleY));
    if (isInFront) placeWithin(clientWidth, plate, desk.x, desk.y);
    else placeWithin(clientWidth, plate, head.x, head.y - plate.offsetHeight + 6);
    bubble.hidden = !isPresent || !bubble.textContent;
    plate.hidden = !isPresent;
  }
}

function placeWithin(width, card, x, y) {
  const halfWidth = card.offsetWidth / 2;
  card.style.left = `${Math.min(width - halfWidth - 6, Math.max(halfWidth + 6, x))}px`;
  card.style.top = `${y}px`;
}

// Các em nói lần lượt. Bạn nói chen vào thì những câu còn đợi bị bỏ.
function queueLine({ studentId, line }) {
  if (!line) return;
  if (!canSpeak(studentId, line)) showBadge('Máy này chưa có giọng tiếng Việt. Mở bằng Microsoft Edge để nghe các em nói.');
  const round = replyRound;
  speechQueue = speechQueue.then(() => (round === replyRound ? sayLine(studentId, line) : undefined));
}

async function sayLine(studentId, line) {
  const { bubble, plate } = studentCards.get(studentId);
  bubble.textContent = line;
  byId('students').append(bubble);
  plate.classList.add('is-speaking');
  await speak(scenario.students.find(({ id }) => id === studentId), line);
  plate.classList.remove('is-speaking');
}

function silenceStudents() {
  replyRound += 1;
  stopSpeaking();
  for (const { bubble } of studentCards.values()) bubble.textContent = '';
}

/* Trong lớp */

function startLesson(options) {
  session = createSession(scenario, options);
  elapsedSeconds = 0;
  pendingFeedback = [];
  seatStudents();
  resumeLesson('Bạn nói gì đó để bắt đầu.');
  showNote('', element('strong', {}, 'Bắt đầu thế nào?'),
    element('ol', {}, ...['Giữ phím Space.', 'Nói như đang đứng lớp.', 'Thả ra và nghe các em trả lời.'].map((step) => element('li', {}, step))),
    element('p', {}, element('b', {}, 'Thử câu này: '), `“${scenario.firstLine}”`));
}

function resumeLesson(message) {
  document.body.dataset.mode = session.mode;
  hintLevel = 0;
  byId('class-title').textContent = scenario.title;
  byId('class-board').replaceChildren(element('p', {}, scenario.mission), ...scenario.board.map((line) => element('div', {}, line)));
  byId('teacher-line').textContent = message;
  byId('actions').replaceChildren(element('p', {}, 'Bấm nhanh:'), ...scenario.actions.map(({ label, text }) =>
    element('button', { type: 'button', onclick: () => takeAction({ kind: 'gesture', text }) }, label)));
  for (const id of ['hint-button', 'redo-button', 'pause-button']) byId(id).hidden = session.mode === 'challenge';
  hideNote();
  silenceStudents();
  showStudents(session.students);
  showBadge(hasAi ? '' : 'Chưa bật AI');
  goTo('class');
  isPaused = false;
  setBusy(false);
  if (micState !== 'ready') connectMic();
}

function setBusy(value) {
  isBusy = value;
  updateControls();
}

function setPaused(value) {
  isPaused = value;
  byId('pause-button').textContent = value ? 'Dạy tiếp' : 'Tạm dừng';
  updateControls();
}

function updateControls() {
  const isLocked = isBusy || isPaused;
  byId('speech-input').disabled = isLocked;
  for (const button of document.querySelectorAll('#speech-form button, #actions button')) button.disabled = isLocked;
  byId('redo-button').disabled = isLocked || session.turns.length === 0;
  byId('hint-button').disabled = isLocked;
  byId('finish-button').disabled = isBusy;
  showTalkState();
}

function showTalkState() {
  const state = isPaused ? 'paused' : isBusy ? 'thinking' : micState;
  const [label, help] = talkStates[state];
  byId('talk-button').dataset.state = state;
  byId('talk-label').textContent = label;
  byId('talk-help').textContent = help;
}

async function takeAction(action) {
  if (isBusy || isPaused) return;
  setBusy(true);
  hideNote();
  silenceStudents();
  byId('teacher-line').textContent = action.kind === 'speech' ? `“${action.text}”` : `Bạn ${action.text[0].toLowerCase()}${action.text.slice(1)}`;
  const prepared = offlineReply(session, action);
  const request = {
    scenarioId: scenario.id,
    address: session.address,
    students: session.students,
    turns: session.turns.map(({ action, replies }) => ({ action, replies })),
    action,
  };
  const turn = startTurn(session, { atSeconds: elapsedSeconds, action });
  pendingFeedback.push(assess(request, prepared).then((assessment) => {
    turn.assessment = assessment;
    if (session.mode === 'practice' && session.turns.at(-1) === turn && assessment) showReminder(assessment);
  }));
  for await (const reply of hasAi ? repliesFromAi(request, prepared) : prepared.replies) {
    addReply(session, reply);
    showStudents(session.students);
    queueLine(reply);
  }
  setBusy(false);
}

async function* repliesFromAi(request, prepared) {
  let hasAnswer = false;
  try {
    for await (const reply of streamReplies(request)) {
      if (!hasAnswer) showBadge('');
      hasAnswer = true;
      yield reply;
    }
  } catch (error) {
    console.warn(error);
    if (hasAnswer) return;
    showBadge('AI chưa trả lời được, lượt này các em dùng câu có sẵn');
    yield* prepared.replies;
  }
}

async function assess(request, prepared) {
  if (!hasAi) return prepared.assessment;
  try {
    return (await callApi('/api/feedback', request)).assessment;
  } catch (error) {
    console.warn(error);
    return prepared.assessment;
  }
}

function showBadge(message) {
  byId('badge').textContent = message;
  byId('badge').hidden = !message;
}

function showNote(className, ...content) {
  byId('note').className = `note ${className}`;
  byId('note').replaceChildren(...content);
  byId('note').hidden = false;
}

const hideNote = () => { byId('note').hidden = true; };

function showReminder({ verdict, reason, better, ruleId }) {
  showNote(`is-${verdict}`, ...[
    element('strong', {}, verdictLabels[verdict]),
    element('p', {}, reason),
    better && element('p', {}, verdict !== 'fit' && element('b', {}, 'Thử cách khác: '), better),
    element('p', { className: 'small' }, rules[ruleId].article),
    verdict !== 'fit' && element('button', { type: 'button', onclick: redoLastTurn }, 'Nói lại'),
  ].filter(Boolean));
}

function showHint() {
  hintLevel = Math.min(hintLevel + 1, scenario.hints.length);
  showNote('', element('strong', {}, `Gợi ý ${hintLevel} trên ${scenario.hints.length}`), element('p', {}, scenario.hints[hintLevel - 1]));
}

function redoLastTurn() {
  if (isBusy || isPaused) return;
  elapsedSeconds = rewindTo(session, session.turns.length - 1);
  hideNote();
  silenceStudents();
  showStudents(session.students);
  byId('teacher-line').textContent = 'Đã quay lại trước câu vừa rồi. Bạn thử cách khác nhé.';
  updateControls();
}

function tick() {
  if (isPaused) return;
  elapsedSeconds += 0.25;
  const isChallenge = session.mode === 'challenge';
  byId('clock').textContent = formatClock(isChallenge ? Math.max(0, CHALLENGE_SECONDS - elapsedSeconds) : elapsedSeconds);
  if (isChallenge && elapsedSeconds >= CHALLENGE_SECONDS && !isBusy) finishLesson();
}

function finishLesson() {
  isPaused = true;
  silenceStudents();
  hideNote();
  goTo(session.turns.length > 0 ? 'reflect' : 'pick');
}

/* Micro */

function setMicState(state) {
  micState = state;
  showTalkState();
}

async function connectMic() {
  setMicState('connecting');
  try {
    await connectMicrophone();
    setMicState(canBrowserTranscribe || hasAi ? 'ready' : 'unsupported');
  } catch (error) {
    console.warn('Không mở được micro', error);
    setMicState('blocked');
  }
}

async function startTalking() {
  if (talk || isBusy || isPaused || micState !== 'ready') return;
  silenceStudents();
  hideNote();
  byId('teacher-line').textContent = '';
  setMicState('opening');
  const onReady = () => setMicState('listening');
  const onWords = (words) => { byId('teacher-line').textContent = words; };
  talk = canBrowserTranscribe ? listen({ onReady, onWords }) : record({ onReady });
  const current = talk;
  try {
    const heard = await current.heard;
    const text = canBrowserTranscribe ? heard : (await callApi('/api/transcribe', heard)).text;
    talk = undefined;
    setMicState('ready');
    if (text) takeAction({ kind: 'speech', text: text.normalize('NFC') });
    else byId('teacher-line').textContent = 'Chưa nghe thấy gì. Bạn giữ Space lâu hơn một chút nhé.';
  } catch (error) {
    talk = undefined;
    explainSpeechProblem(error);
  }
}

function explainSpeechProblem(error) {
  console.warn('Không chép được lời nói', error);
  if (error.message === 'not-allowed') {
    setMicState('blocked');
    return;
  }
  canBrowserTranscribe = false;
  setMicState(hasAi ? 'ready' : 'unsupported');
  byId('teacher-line').textContent = hasAi
    ? 'Chưa nghe được câu vừa rồi. Bạn nói lại nhé.'
    : 'Khung này chưa chép được giọng nói. Mở web bằng Chrome hoặc Edge để nói, hoặc gõ chữ ở dưới.';
}

const stopTalking = () => talk?.stop();

function isSpaceForTalking({ code, target }) {
  const isTyping = target === byId('speech-input') && target.value !== '';
  return code === 'Space' && document.body.dataset.screen === 'class' && !isTyping;
}

/* Phản tư và nhận xét */

function renderSelfRatings() {
  byId('self-ratings').replaceChildren(...Object.entries(selfRatingLabels).map(([rating, label]) =>
    element('button', { type: 'button', onclick: () => { selfRating = rating; openReview(); } }, label)));
}

async function openReview() {
  await Promise.all(pendingFeedback);
  byId('review-body').replaceChildren(...renderReview(session, selfRating, practiseFrom));
  goTo('review');
  document.querySelector('[data-for="review"]').scrollTop = 0;
}

function practiseFrom(turnIndex) {
  elapsedSeconds = rewindTo(session, turnIndex);
  session.mode = 'practice';
  resumeLesson(`Đã tua về ${formatClock(elapsedSeconds)}. Lần này bạn làm khác đi thế nào?`);
}

byId('key-form').addEventListener('submit', turnOnAi);
byId('back-to-pick').addEventListener('click', () => goTo('pick'));
byId('enter-form').addEventListener('submit', (event) => {
  event.preventDefault();
  startLesson(Object.fromEntries(new FormData(event.target)));
});
byId('hint-button').addEventListener('click', showHint);
byId('redo-button').addEventListener('click', redoLastTurn);
byId('pause-button').addEventListener('click', () => setPaused(!isPaused));
byId('finish-button').addEventListener('click', finishLesson);
byId('restart-button').addEventListener('click', () => startLesson({ mode: session.mode, address: session.address }));
byId('another-button').addEventListener('click', () => goTo('pick'));
byId('speech-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const text = byId('speech-input').value.trim().normalize('NFC');
  if (!text) return;
  byId('speech-input').value = '';
  takeAction({ kind: event.submitter?.value ?? 'speech', text });
});
byId('talk-button').addEventListener('pointerdown', () => (micState === 'blocked' ? connectMic() : startTalking()));
addEventListener('pointerup', stopTalking);
addEventListener('blur', stopTalking);
addEventListener('keydown', (event) => {
  if (!isSpaceForTalking(event)) return;
  event.preventDefault();
  if (!event.repeat) startTalking();
});
addEventListener('keyup', (event) => {
  if (!isSpaceForTalking(event)) return;
  event.preventDefault();
  stopTalking();
});

renderClasses();
renderSelfRatings();
seatStudents();
classroom.onFrame(placeStudentCards);
setInterval(tick, 250);
byId('loading').remove();
const [{ hasAi: isAiOn }] = await Promise.all([callApi('/api/status', {}), loadClips()]);
showAiStatus(isAiOn);
