import { logOut, readUser } from '../account.js';
import { callApi } from '../api.js';
import { mountDefs } from '../dolls.js';
import { element } from '../dom.js';
import { goalStatus } from '../engine/goals.js';
import { createState } from '../engine/engine.js';
import { ranks } from '../engine/ranks.js';
import { schoolLevels, situations } from '../engine/situations.js';
import { speakTo } from '../engine/templates.js';
import { renderGuide, sessionRules } from './guide.js';
import { formatClock, createHud } from './hud.js';
import { createMic } from './mic.js';
import { levelPicture, openingLine, situationPicture } from './pictures.js';
import { findMoments, makeRecord, renderReview } from './review.js';
import { createRoom } from './room.js';
import { createScene } from './scene.js';

const byId = (id) => document.getElementById(id);
const REVIEW_TIMEOUT_MS = 30_000;
let hasAi = false;
let hasVoiceMaker = false;
let user;
let chosen;
let options;
let finished;

mountDefs();

const isRoomOpen = () => document.body.dataset.screen === 'room';

// Trang chọn tình huống nằm ở mục đầu của lịch sử trình duyệt, mọi màn hình khác dùng chung một mục sau nó.
function goTo(screen) {
  if (screen === 'pick' && history.state) { history.back(); return; }
  if (screen !== 'pick' && !history.state) history.pushState({ isInside: true }, '');
  show(screen);
}

function show(screen) {
  byId('ask').close();
  byId('guide').close();
  document.body.dataset.screen = screen;
  for (const section of document.querySelectorAll('[data-for]')) section.hidden = section.dataset.for !== screen;
  scrollTo(0, 0);
  document.querySelector(`[data-for="${screen}"] h1`)?.focus();
}

addEventListener('popstate', ({ state }) => {
  if (isRoomOpen()) { if (!state) { history.forward(); askToLeave(); } }
  else if (state) history.back();
  else show('pick');
});
addEventListener('beforeunload', (event) => { if (isRoomOpen()) event.preventDefault(); });

function ask({ title, text, yes, no }) {
  const dialog = byId('ask');
  for (const [part, words] of Object.entries({ title, text, yes, no })) byId(`ask-${part}`).textContent = words;
  dialog.returnValue = '';
  dialog.showModal();
  return new Promise((resolve) => { dialog.addEventListener('close', () => resolve(dialog.returnValue === 'yes'), { once: true }); });
}

async function askToLeave() {
  if (byId('ask').open) return;
  const isLeaving = await ask({ title: 'Dừng buổi luyện?', text: 'Buổi luyện dừng ở đây, bạn sang trang nhận xét.', yes: 'Dừng và xem nhận xét', no: 'Ở lại lớp' });
  if (isLeaving) room.stop();
}

/* Chọn tình huống */

const groups = { DH: 'Tình huống công tác giảng dạy', GD: 'Tình huống công tác chủ nhiệm' };

const FIRST_LEVEL = 2;

function renderLevels() {
  byId('levels').replaceChildren(...schoolLevels.map(({ id, name, about }) => {
    const button = element('button', { type: 'button', className: 'level', value: id, onclick: () => chooseLevel(id) },
      element('span', { className: 'level-picture', innerHTML: levelPicture(id) }),
      element('span', { className: 'level-name' }, element('b', {}, name), element('span', {}, about)));
    button.dataset.level = id;
    return button;
  }));
}

function chooseLevel(level) {
  for (const button of byId('levels').children) button.setAttribute('aria-pressed', button.value === String(level));
  const { situationIds } = schoolLevels.find(({ id }) => id === level);
  byId('groups').replaceChildren(...situationIds.map((id) => {
    const { group } = situations[id];
    return element('section', { className: `group ${group}` }, element('h2', {}, groups[group]), situationCard(situations[id]));
  }));
}

const classLine = ({ grade, subject }) => `Lớp ${grade}. ${subject}`;
const minutesOf = ({ timeLimit }) => `${Math.round(timeLimit / 60)} phút`;

function situationCard(situation) {
  const { id, title, hook } = situation;
  return element('button', { type: 'button', className: 'situation', onclick: () => openBrief(id) },
    element('span', { className: 'picture', innerHTML: situationPicture(situation) }),
    element('span', { className: 'about' }, element('b', {}, speakTo(title, 'cô')), element('span', {}, speakTo(hook, 'cô')),
      element('small', {}, `${classLine(situation)}, ${minutesOf(situation)}`)));
}

/* Giới thiệu trước khi vào lớp */

const firstChoices = { language: 'vi', address: 'cô', mode: 'practice' };

function openBrief(id, choices = firstChoices) {
  chosen = situations[id];
  for (const [name, value] of Object.entries(choices)) byId('enter-form').elements[name].value = value;
  byId('brief-class').textContent = `${classLine(chosen)}, ${minutesOf(chosen)}`;
  byId('brief-picture').innerHTML = situationPicture(chosen, { isWide: true });
  showSpokenParts();
  byId('brief-task').textContent = chosen.task;
  byId('brief-goals').replaceChildren(...goalStatus(createState(id)).map(({ label }) => element('li', {}, label)));
  goTo('brief');
}

// Phần có lời học sinh gọi giáo viên, đổi theo cách gọi đang chọn.
function showSpokenParts() {
  const address = byId('enter-form').address.value;
  byId('brief-title').textContent = speakTo(chosen.title, address);
  byId('brief-text').textContent = speakTo(chosen.briefing, address);
  byId('brief-line').textContent = openingLine(chosen, address);
}

/* Trong phòng */

const scene = createScene(byId('scene'), {
  onPersonChosen: (id) => hud.chooseTarget(id),
});
const hud = createHud({ scene });
const room = createRoom({
  scene, hud, onEnd: showEnd,
  services: {
    hasAi: () => hasAi, hasVoiceMaker: () => hasVoiceMaker,
    // Lớp học vẫn diễn ra bình thường, nên chỉ ghi lại cho người bảo trì, không báo trong lớp.
    reportAiProblem: (error) => console.warn('AI chưa trả lời được', error),
  },
});
const mic = createMic({
  hasAi: () => hasAi, isRoomOpen: () => isRoomOpen() && !byId('ask').open && !byId('guide').open,
  onTalkStart() { room.interrupt(); room.setListening(true); hud.showLiveWords(''); },
  onWords: hud.showLiveWords,
  onHeard(guesses, audio) {
    room.setListening(mic.isTalking());
    if (guesses[0]) room.teacherSays(guesses[0], audio, guesses);
    else hud.showLiveWords('Chưa nghe thấy gì. Bạn nói lâu hơn một chút và gần micro hơn nhé.');
  },
  onProblem: hud.showLiveWords,
});

// Cách nói bạn chọn được nhớ trên máy này cho các buổi sau.
const TALK_MODE_KEY = 'teachlab-talk-mode';

function chooseTalkMode() {
  const { value } = byId('talk-modes').elements.talkMode;
  localStorage.setItem(TALK_MODE_KEY, value);
  mic.setHoldOnly(value === 'hold');
}

// Luyện tập thì lớp dừng lại chờ bạn đọc thư, Thử thách thì đồng hồ vẫn chạy.
function openGuide() {
  mic.close();
  room.setPaused(room.state.mode === 'practice');
  byId('guide-content').replaceChildren(...renderGuide(room.state));
  byId('guide').showModal();
  byId('guide-content').scrollTop = 0;
  byId('guide-content').focus();
}

function enterRoom() {
  goTo('room');
  room.start(chosen.id, options);
  room.log[0].startedAt = Date.now();
  mic.open({ situationId: chosen.id, language: options.language });
}

/* Kết thúc và nhận xét */

// Buổi đã lưu không kèm nhật ký, nên chỉ tải được nhật ký ngay sau buổi vừa luyện.
function openReview(record, log) {
  finished = { record, log };
  byId('log-button').hidden = !log;
  byId('end').replaceChildren(...renderReview(record));
  goTo('end');
}

async function showEnd(result) {
  mic.close();
  const id = crypto.randomUUID();
  const moments = findMoments(result);
  openReview(makeRecord(result, moments, id), result.log);
  save(finished.record);
  if (!hasAi || moments.length === 0) return;
  const waiting = element('p', { className: 'waiting' }, 'Đang viết nhận xét cho từng khoảnh khắc');
  byId('end').querySelector('.moments').before(waiting);
  try {
    const { comments } = await callApi('/api/review', { situationId: result.situation.id, address: result.state.address, moments }, { timeoutMs: REVIEW_TIMEOUT_MS });
    comments.forEach((comment, index) => Object.assign(moments[index], comment ?? {}));
    if (finished.record.id === id) byId('end').replaceChildren(...renderReview(finished.record));
    save(finished.record);
  } catch (error) {
    console.warn(error);
    waiting.remove();
  }
}

async function save(record) {
  if (user) await callApi('/api/sessions/save', record).then(renderHistory, (error) => console.warn('Chưa lưu được buổi luyện', error));
}

async function renderHistory() {
  byId('history').hidden = !user;
  if (!user) return;
  const { sessions } = await callApi('/api/sessions/list');
  byId('history-list').replaceChildren(...(sessions.length === 0
    ? [element('p', { className: 'small' }, 'Chưa có buổi nào. Xong buổi đầu tiên, bạn sẽ xem lại được ở đây.')]
    : sessions.map(({ id, title, startedAt, isResolved, turns, seconds, rank }) =>
      element('button', { type: 'button', className: 'past', onclick: () => openPast(id) },
        element('b', {}, title), element('span', {}, new Date(startedAt).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' })),
        element('span', {}, `${turns} lượt, ${formatClock(seconds)}`), element('em', { className: isResolved ? 'is-resolved' : '' }, rank ? `Cấp ${rank}, ${ranks[rank - 1].name.toLowerCase()}` : isResolved ? 'Đã giải quyết' : 'Chưa giải quyết')))));
}

async function openPast(id) {
  const { session } = await callApi('/api/sessions/read', { id });
  chosen = situations[session.situationId];
  const { mode, address = firstChoices.address, language = firstChoices.language } = session;
  options = { mode, address, language };
  openReview(session);
}

function downloadLog() {
  const file = new Blob([JSON.stringify({ record: finished.record, log: finished.log }, null, 1)], { type: 'application/json' });
  element('a', { href: URL.createObjectURL(file), download: `teachlab-${finished.record.situationId}.json` }).click();
}

async function removeAccount() {
  const isSure = await ask({ title: 'Xoá tài khoản?', text: 'Tài khoản và tất cả buổi luyện đã lưu sẽ bị xoá, không lấy lại được.', yes: 'Xoá hết', no: 'Giữ lại' });
  if (!isSure) return;
  try {
    await callApi('/api/account/remove');
    location.href = 'index.html';
  } catch (error) {
    console.warn(error);
    byId('remove-error').textContent = 'Chưa xoá được tài khoản. Bạn thử lại nhé.';
  }
}

/* Cài đặt máy */

function showAiStatus(value) {
  hasAi = value;
  byId('ai-status').classList.toggle('is-on', value);
  byId('ai-status').textContent = value ? 'AI đang bật, học sinh hiểu cả tiếng Anh lẫn tiếng Việt.' : 'Chưa bật AI. Học sinh vẫn phản ứng, nhưng chỉ hiểu những cách nói thường gặp.';
  byId('key-summary').textContent = value ? 'Đổi khoá AI' : 'Bật AI trên máy này';
  byId('key-setup').open = false;
}

const voiceMessages = {
  missing: 'Chưa tải bộ giọng. Học sinh dùng giọng của trình duyệt, máy không có giọng Việt thì chỉ hiện chữ.',
  downloading: 'Đang tải bộ giọng. Bạn cứ luyện trong lúc chờ.', opening: 'Đang mở bộ giọng.', ready: 'Bộ giọng sẵn sàng, mỗi em một giọng riêng.',
  failed: 'Chưa tải xong bộ giọng. Kiểm tra mạng rồi bấm tải tiếp.',
};

function showVoiceStatus({ state, percent }) {
  hasVoiceMaker = state === 'ready';
  byId('voice-status').classList.toggle('is-on', hasVoiceMaker);
  byId('voice-status').textContent = voiceMessages[state];
  byId('voice-button').hidden = !['missing', 'failed'].includes(state);
  byId('voice-progress').hidden = state !== 'downloading';
  byId('voice-progress').value = percent;
  if (['downloading', 'opening'].includes(state)) setTimeout(async () => showVoiceStatus((await callApi('/api/status')).voice), 1000);
}

function showAccount() {
  byId('account').replaceChildren(...(user
    ? [element('span', {}, `Chào ${user.name}`), element('button', { type: 'button', className: 'btn ghost', onclick: logOut }, 'Đăng xuất')]
    : [element('a', { className: 'btn ghost', href: 'tai-khoan.html#dang-nhap' }, 'Đăng nhập'), element('a', { className: 'btn gold', href: 'tai-khoan.html#dang-ky' }, 'Đăng ký')]));
}

byId('enter-form').addEventListener('submit', (event) => {
  event.preventDefault();
  options = Object.fromEntries(new FormData(event.target));
  enterRoom();
});
byId('enter-form').addEventListener('change', showSpokenParts);
byId('back-to-pick').addEventListener('click', () => goTo('pick'));
byId('again-button').addEventListener('click', () => openBrief(chosen.id, options));
byId('another-button').addEventListener('click', () => goTo('pick'));
byId('print-button').addEventListener('click', () => print());
byId('log-button').addEventListener('click', downloadLog);
byId('stop-button').addEventListener('click', () => room.stop());
byId('talk-modes').addEventListener('change', () => { chooseTalkMode(); byId('talk-modes').hidePopover(); });
byId('guide-button').addEventListener('click', openGuide);
byId('guide-close').addEventListener('click', () => byId('guide').close());
byId('guide').addEventListener('click', ({ target }) => { if (target === byId('guide')) byId('guide').close(); });
byId('guide').addEventListener('close', () => room.setPaused(false));
byId('remove-account').addEventListener('click', removeAccount);
byId('moves').addEventListener('click', ({ target }) => { 
  if (target.value === 'look') room.look(room.state.teacher.studentId ?? hud.chosenPerson());
  else if (target.value && target.value !== 'desk') room.walkTo(target.value);
});
byId('desks').addEventListener('click', ({ target }) => {
  if (!target.value) return;
  byId('desks').hidePopover();
  hud.chooseTarget('auto');
  room.walkTo('desk', target.value);
});
byId('captions-button').addEventListener('click', ({ target }) => target.setAttribute('aria-pressed', hud.toggleCaptions()));
byId('transcript-button').addEventListener('click', ({ currentTarget }) => {
  byId('transcript').hidden = !byId('transcript').hidden;
  currentTarget.setAttribute('aria-expanded', !byId('transcript').hidden);
});
// Rời ô chọn để phím Space lại là nút nói. Trên điện thoại thì không, kẻo bàn phím bật lên.
byId('target').addEventListener('change', () => { if (matchMedia('(pointer: fine)').matches) byId('speech-input').focus(); });
byId('speech-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const text = byId('speech-input').value.trim().normalize('NFC');
  if (!text) return;
  byId('speech-input').value = '';
  room.teacherSays(text);
});
byId('key-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  byId('key-error').textContent = '';
  try {
    await callApi('/api/key', Object.fromEntries(new FormData(event.target)));
    showAiStatus(true);
  } catch (error) { byId('key-error').textContent = error.message; }
});
// Bấm ra ngoài hoặc phím Esc thì phần cài đặt thu lại.
addEventListener('pointerdown', ({ target }) => { if (!byId('machine').contains(target)) byId('machine').open = false; });
addEventListener('keydown', ({ key }) => { if (key === 'Escape') byId('machine').open = false; });
byId('voice-button').addEventListener('click', async () => showVoiceStatus(await callApi('/api/voice-download')));

// Tải lại trang giữa chừng thì về trang chọn tình huống, nên lịch sử cũng lùi về mục đầu.
if (history.state) history.back();
byId('session-rules').replaceChildren(...sessionRules.map((rule) => element('li', {}, rule)));
byId('talk-modes').elements.talkMode.value = localStorage.getItem(TALK_MODE_KEY) ?? 'toggle';
chooseTalkMode();
renderLevels();
chooseLevel(FIRST_LEVEL);
const [status, person] = await Promise.all([callApi('/api/status'), readUser()]);
user = person;
showAiStatus(status.hasAi);
showVoiceStatus(status.voice);
showAccount();
renderHistory();
