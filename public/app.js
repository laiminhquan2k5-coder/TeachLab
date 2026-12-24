import { callApi, makeVoice, streamReplies } from './api.js';
import { createClassroom } from './classroom3d.js';
import { frameworks, rules } from './content/rules.js';
import { activities, groups } from './content/activities.js';
import { openLesson } from './content/scenarios.js';
import { element } from './dom.js';
import { clearHistory, readHistory, saveToHistory } from './history.js';
import { offlineReply } from './offline.js';
import { countVerdicts, describeVerdicts, renderReview, selfRatingLabels, verdictLabels } from './review.js';
import { addReply, applicableFrameworks, createSession, formatClock, rewindTo, startTurn } from './session.js';
import { canListen, canSpeak, connectMicrophone, findClip, listen, loadClips, mouthLevel, record, speak, stopSpeaking } from './voice.js';

const CHALLENGE_SECONDS = 300;
const CLEARLY_SPOKEN_MS = 1200;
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

let scenario = openLesson({ scenarioId: 'lop-8a3', activityId: 'kien-thuc-moi' });
let session;
let hasAi = false;
let hasVoiceMaker = false;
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

function renderLessons() {
  const activityButton = ({ id, title, needsAi }, index, { isSequence }) =>
    lessonButton(`${isSequence ? `${index + 1}. ` : ''}${title}`, { scenarioId: 'lop-8a3', activityId: id }, needsAi);
  byId('lessons').replaceChildren(
    ...groups.map((group) => element('section', { className: `group ${group.id}` },
      element('h2', {}, group.title), element('p', { className: 'small' }, group.note),
      ...activities.filter((activity) => activity.group === group.id).map((activity, index) => activityButton(activity, index, group)))),
    element('section', { className: 'group urgent' },
      element('h2', {}, 'Tình huống khẩn cấp'),
      lessonButton('Học sinh tấn công giáo viên', { scenarioId: 'lop-12a5' }, false)),
    element('section', { className: 'group custom' },
      element('h2', {}, 'Tự đặt tình huống'),
      element('form', { onsubmit: openCustomLesson },
        element('textarea', {
          name: 'customContext', rows: 3, maxLength: 400, required: true, disabled: !hasAi, ariaLabel: 'Tình huống bạn muốn luyện',
          placeholder: hasAi ? 'Ví dụ: Giờ kiểm tra, Minh chép bài của Lan và bị cả lớp nhìn thấy.' : 'Bật AI để tự đặt tình huống',
        }),
        element('button', { type: 'submit', disabled: !hasAi }, 'Luyện tình huống này'))));
}

function lessonButton(title, lesson, needsAi) {
  const isLocked = needsAi && !hasAi;
  return element('button', { type: 'button', className: 'lesson-button', disabled: isLocked, onclick: () => openPreparation(openLesson(lesson)) },
    element('b', {}, title), isLocked && element('span', {}, 'Cần bật AI'));
}

function openCustomLesson(event) {
  event.preventDefault();
  const customContext = new FormData(event.target).get('customContext').trim();
  if (customContext) openPreparation(openLesson({ scenarioId: 'lop-8a3', customContext }));
}

function renderHistory() {
  const sessions = readHistory();
  byId('history').hidden = sessions.length === 0;
  byId('history-list').replaceChildren(...sessions.map(({ startedAt, title, customContext = '', counts }) =>
    element('li', {}, element('b', {}, title), ` ${formatDate(startedAt)}. ${customContext} ${describeVerdicts(counts)}`)));
}

const formatDate = (time) => new Date(time).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' });

function showAiStatus(value) {
  hasAi = value;
  byId('ai-status').textContent = hasAi
    ? 'AI đang bật, các em hiểu mọi câu bạn nói.'
    : 'Chưa bật AI. Các em chỉ nhận ra tên mình và những câu thường gặp như chào, mời, khen, nhắc nội quy.';
  byId('key-summary').textContent = hasAi ? 'Đổi khoá AI' : 'Bật AI trên máy này';
  byId('key-setup').open = false;
  renderLessons();
}

const voiceMessages = {
  missing: 'Chưa tải bộ giọng. Câu do AI nghĩ ra sẽ dùng giọng của trình duyệt, máy không có giọng Việt thì chỉ hiện chữ.',
  downloading: 'Đang tải bộ giọng. Bạn cứ luyện trong lúc chờ.',
  opening: 'Đang mở bộ giọng.',
  ready: 'Bộ giọng đã sẵn sàng, mỗi em nói một giọng riêng.',
  failed: 'Chưa tải xong bộ giọng. Kiểm tra mạng rồi bấm tải tiếp.',
};

function showVoiceStatus({ state, percent }) {
  hasVoiceMaker = state === 'ready';
  byId('voice-status').textContent = voiceMessages[state];
  byId('voice-button').hidden = !['missing', 'failed'].includes(state);
  byId('voice-progress').hidden = state !== 'downloading';
  byId('voice-progress').value = percent;
  if (['downloading', 'opening'].includes(state)) setTimeout(refreshVoiceStatus, 1000);
}

const refreshVoiceStatus = async () => showVoiceStatus((await callApi('/api/status', {})).voice);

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

const lessonTitle = () => scenario.activityTitle ?? scenario.title;

function openPreparation(chosen) {
  scenario = chosen;
  seatStudents();
  byId('prepare-title').textContent = lessonTitle();
  byId('prepare-class').textContent = scenario.activityTitle ? `${scenario.title}, chín học sinh` : `Lớp ${scenario.className}, chín học sinh`;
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
// Giọng của em sau được chuẩn bị ngay trong lúc em trước đang nói.
function queueLine({ studentId, line }) {
  if (!line) return;
  const student = scenario.students.find(({ id }) => id === studentId);
  const round = replyRound;
  const isCurrent = () => round === replyRound;
  const sound = prepareSound(student, line);
  speechQueue = speechQueue.then(() => (isCurrent() ? sayLine(student, line, sound, isCurrent) : undefined));
}

async function prepareSound(student, line) {
  const clip = findClip(student.id, line);
  if (clip || !hasVoiceMaker) return clip;
  return makeVoice({ scenarioId: scenario.id, studentId: student.id, text: line }).catch((error) => { console.warn(error); });
}

async function sayLine(student, line, sound, isCurrent) {
  const { bubble, plate } = studentCards.get(student.id);
  bubble.textContent = line;
  byId('students').append(bubble);
  clearBubblesUnder(bubble);
  const url = await sound;
  if (!isCurrent()) return;
  if (!url && !canSpeak()) showBadge('Câu này chưa có tiếng. Tải bộ giọng ở trang chủ, mục Cài đặt máy này.');
  plate.classList.add('is-speaking');
  await speak(student, line, url);
  plate.classList.remove('is-speaking');
}

// Lời cũ bị lời mới che mất một phần thì khó đọc hơn là không có.
function clearBubblesUnder(newest) {
  placeStudentCards();
  const cover = newest.getBoundingClientRect();
  for (const { bubble } of studentCards.values()) {
    const { left, right, top, bottom } = bubble.getBoundingClientRect();
    const isCovered = left < cover.right && right > cover.left && top < cover.bottom && bottom > cover.top;
    if (bubble !== newest && isCovered) bubble.textContent = '';
  }
}

function silenceStudents() {
  replyRound += 1;
  stopSpeaking();
  for (const { bubble } of studentCards.values()) bubble.textContent = '';
}

/* Trong lớp */

function startLesson(options) {
  session = { ...createSession(scenario, options), startedAt: Date.now() };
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
  byId('class-title').textContent = lessonTitle();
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
    activityId: scenario.activityId,
    customContext: scenario.customContext,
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
    // Câu có sẵn chỉ viết cho bài Leisure time và lớp 12A5, dùng ở bài khác sẽ lạc đề.
    if (scenario.needsAi) {
      showBadge('AI chưa trả lời được. Bạn nói lại, hoặc đổi sang bài Hình thành kiến thức mới.');
      return;
    }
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
  const startedAt = performance.now();
  talk = canBrowserTranscribe ? listen({ onReady, onWords }) : record({ onReady });
  const current = talk;
  try {
    const heard = await current.heard;
    const text = canBrowserTranscribe ? heard : (await callApi('/api/transcribe', heard)).text;
    talk = undefined;
    setMicState('ready');
    if (text) takeAction({ kind: 'speech', text: text.normalize('NFC') });
    else explainSilence(performance.now() - startedAt);
  } catch (error) {
    talk = undefined;
    explainSpeechProblem(error);
  }
}

// Có trình duyệt im lặng không báo lỗi khi không chép được tiếng Việt, nên đổi sang ghi âm.
function explainSilence(heldMs) {
  const isBrowserSilent = canBrowserTranscribe && hasAi && heldMs > CLEARLY_SPOKEN_MS;
  if (isBrowserSilent) canBrowserTranscribe = false;
  byId('teacher-line').textContent = isBrowserSilent
    ? 'Trình duyệt chưa chép được lời nói. Mình đã đổi cách nghe, bạn nói lại nhé.'
    : 'Chưa nghe thấy gì. Bạn giữ Space lâu hơn và nói gần micro hơn nhé.';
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
  byId('review-body').replaceChildren(
    element('p', { className: 'small' }, `${scenario.title}, ${lessonTitle()}. ${formatDate(session.startedAt)}`),
    element('p', {}, scenario.context),
    ...renderReview(session, selfRating, practiseFrom));
  saveToHistory({ startedAt: session.startedAt, title: lessonTitle(), customContext: scenario.customContext, counts: countVerdicts(session.turns) });
  renderHistory();
  goTo('review');
  document.querySelector('[data-for="review"]').scrollTop = 0;
}

function practiseFrom(turnIndex) {
  elapsedSeconds = rewindTo(session, turnIndex);
  session.mode = 'practice';
  resumeLesson(`Đã tua về ${formatClock(elapsedSeconds)}. Lần này bạn làm khác đi thế nào?`);
}

byId('key-form').addEventListener('submit', turnOnAi);
byId('voice-button').addEventListener('click', async () => showVoiceStatus(await callApi('/api/voice-download', {})));
byId('clear-history').addEventListener('click', () => { clearHistory(); renderHistory(); });
byId('print-button').addEventListener('click', () => print());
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

renderLessons();
renderHistory();
renderSelfRatings();
seatStudents();
classroom.onFrame(placeStudentCards);
setInterval(tick, 250);
byId('loading').remove();
const [status] = await Promise.all([callApi('/api/status', {}), loadClips()]);
showAiStatus(status.hasAi);
showVoiceStatus(status.voice);
