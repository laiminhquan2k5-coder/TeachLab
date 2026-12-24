// Mọi thứ hiện quanh lớp học: thời gian, ba bước, mục tiêu, chỉ số, gợi ý, phụ đề, lời thoại.
import { portrait } from '../dolls.js';
import { element } from '../dom.js';
import { peopleOf } from '../engine/classroom.js';
import { currentStep, goalStatus, stepNames } from '../engine/goals.js';
import { locationNames } from '../engine/objects.js';
import { isTeacherAt } from '../engine/state.js';
import { speakTo } from '../engine/templates.js';
import { describeStudent, lookOf } from './scene.js';

const byId = (id) => document.getElementById(id);
const TEACHER_LINE_SECONDS = 3;
const stepQuestions = { identify: 'Ai liên quan, chuyện gì đang xảy ra?', analyse: 'Vì sao em làm vậy, em cần gì?' };
const meterNames = { S: 'Căng thẳng', E: 'Tập trung', R: 'Tin tưởng', U: 'Nắm bài' };
const levelName = (value) => (value < 35 ? 'thấp' : value < 60 ? 'vừa' : 'cao');
// Chỗ ngồi nhìn từ bục giảng: ba bàn đơn phía sau, ba bàn đôi phía trước.
const seating = [[[6], [7], [8]], [[2, 3], [0, 1], [4, 5]]];
const meterTones = { S: 'red', E: 'blue', R: 'green', U: 'gold', intent: 'red' };

export const formatClock = (seconds) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

export function createHud({ scene }) {
  let situation;
  let hintTimer;
  let teacherTimer;
  let noticeTimer;
  const captions = new Map();
  const [bar, dock] = ['.room-bar', '.dock'].map((name) => document.querySelector(name));
  let areCaptionsOn = true;

  // Gợi ý và lời bạn vừa nói dùng chung một dòng trên ô gõ, nên mỗi lúc chỉ hiện một thứ.
  const hideHint = () => { byId('hint').hidden = true; };
  const isPractice = (state) => state.mode === 'practice';

  function renderSteps(state) {
    const now = currentStep(state);
    const resolveSteps = ['a', 'b', 'c', 'd', 'e'].filter((step) => situation.guidance[step]);
    const isDone = (step) => state.steps[step] !== undefined;
    const item = (title, isPast, isNow) => element('li', { className: isPast ? 'is-done' : isNow ? 'is-now' : '' }, title);
    byId('steps').replaceChildren(
      element('ol', {}, ...Object.keys(stepQuestions).map((step) => item(stepNames[step], isDone(step), step === now)),
        item('Xử lý', resolveSteps.every(isDone), resolveSteps.includes(now))),
      ...(stepQuestions[now] ? [element('p', {}, stepQuestions[now])] : [
        element('ul', { ariaHidden: 'true' }, ...resolveSteps.map((step) => item('', isDone(step), step === now))),
        element('p', {}, element('b', {}, stepNames[now]), `, bước ${resolveSteps.indexOf(now) + 1} trên ${resolveSteps.length}`)]));
  }

  function renderMeters(state) {
    const [student] = situation.students;
    const { S, E, R, U } = state.students[student.id];
    const values = { S, E, R, ...(U === undefined ? {} : { U }), ...(state.intent === undefined ? {} : { intent: state.intent }) };
    const phone = Object.values(state.objects).find(({ kind, owner }) => kind === 'phone' && owner === student.id);
    byId('meters').replaceChildren(...[
      element('div', { className: 'who' }, element('span', { className: 'face', innerHTML: portrait(lookOf(state, student)) }), element('div', {}, element('h2', {}, student.name), element('span', {}, describeStudent(state, student)))),
      ...Object.entries(values).map(([key, value]) => {
        const bar = element('i', { className: meterTones[key] });
        bar.style.width = `${value}%`;
        return element('div', { className: 'meter' }, element('span', {}, meterNames[key] ?? 'Ý gây gổ'), element('b', {}, bar), element('small', {}, levelName(value)));
      }),
      phone && phone.location !== 'under_desk' && element('p', { className: 'object' }, `Điện thoại ${locationNames[phone.location]}`),
      phone && phone.location === 'under_desk' && element('p', { className: 'object' }, isTeacherAt(state, student.id) ? 'Điện thoại giấu dưới gầm bàn' : 'Điện thoại không thấy đâu'),
    ].filter(Boolean));
  }

  const renderGoals = (list, goals, isDetailed) => list.replaceChildren(...goals.map(({ label, isMet }) => element('li', { className: isMet && isDetailed ? 'is-met' : '' }, label)));

  function update(state) {
    const secondsLeft = Math.max(0, situation.timeLimit - state.t);
    byId('time-left').textContent = secondsLeft >= 60 ? `Còn ${Math.ceil(secondsLeft / 60)} phút` : `Còn ${Math.ceil(secondsLeft)} giây`;
    byId('time-left').style.setProperty('--left', `${(100 * secondsLeft) / situation.timeLimit}%`);
    byId('time-left').classList.toggle('is-short', secondsLeft < 60);
    const goals = goalStatus(state);
    renderGoals(byId('room-goals'), goals, isPractice(state));
    const metCount = goals.filter(({ isMet }) => isMet).length;
    byId('goal-count').textContent = `${metCount}/${goals.length}`;
    byId('goal-count').style.setProperty('--met', metCount / goals.length);
    if (isPractice(state)) { renderSteps(state); renderMeters(state); }
    renderMoves(state);
  }

  function renderMoves(state) {
    const { place, studentId } = state.teacher;
    const { name } = situation.students[0];
    const buttons = place === 'front'
      ? [['desk', 'Đến bàn'], ...(situation.allowsAside ? [['aside', `Mời ${name} ra cửa`]] : []), ['look', 'Ra hiệu']]
      : [['front', 'Về bục giảng'], ['desk', 'Sang bàn khác'], ['look', 'Ra hiệu']];
    const key = `${place}|${studentId}|${Boolean(state.walk)}`;
    if (byId('moves').dataset.key === key) return;
    byId('moves').dataset.key = key;
    byId('moves').replaceChildren(...buttons.map(([to, label]) => element('button', { type: 'button', value: to, disabled: Boolean(state.walk), popoverTargetElement: to === 'desk' ? byId('desks') : null }, label)));
    renderDesks(studentId);
  }

  function renderDesks(currentId) {
    const people = peopleOf(situation);
    const seat = (index) => element('button', { type: 'button', value: people[index].id, disabled: people[index].id === currentId }, people[index].name);
    byId('desks').replaceChildren(...seating.map((row) => element('div', {}, ...row.map((seats) => element('span', {}, ...seats.map(seat))))));
  }

  function placeCaptions() {
    // Trang được phóng theo màn hình, còn vị trí đầu các em đo bằng điểm ảnh thật.
    const zoom = byId('captions').currentCSSZoom ?? 1;
    const local = (point) => point && { x: point.x / zoom, top: point.top / zoom };
    for (const [id, caption] of captions) {
      const { clientWidth } = byId('captions');
      // Bạn không có trong góc nhìn này thì lời hiện ở mặt bàn trống, ngay trên thanh nói.
      const head = local(scene.headPosition(id)) ?? { x: clientWidth / 2, top: dock.offsetTop };
      const half = caption.offsetWidth / 2;
      caption.style.left = `${Math.min(clientWidth - half - 12, Math.max(half + 12, head.x))}px`;
      caption.style.top = `${Math.max(caption.offsetHeight + bar.offsetHeight, head.top - 12)}px`;
    }
    requestAnimationFrame(placeCaptions);
  }
  placeCaptions();

  return {
    open(nextSituation, state) {
      situation = nextSituation;
      byId('room-title').textContent = speakTo(situation.title, state.address);
      document.body.dataset.mode = state.mode;
      byId('transcript-list').replaceChildren();
      byId('captions').replaceChildren();
      captions.clear();
      hideHint();
      byId('moves').dataset.key = '';
      byId('teacher-line').textContent = '';
      byId('target').replaceChildren(
        new Option('tự động', 'auto'), new Option('cả lớp', 'class'), ...peopleOf(situation).map(({ id, name }) => new Option(name, id)));
      update(state);
    },
    update,
    chooseTarget(id) { byId('target').value = id; byId('speech-input').focus(); },
    chosenPerson: () => peopleOf(situation).find(({ id }) => id === byId('target').value)?.id,
    // Lời cho bạn khác chỉ gửi một câu, câu sau lại để máy tự đoán người nghe.
    takeTarget() {
      const { value } = byId('target');
      if (!['class', situation.students[0].id].includes(value)) byId('target').value = 'auto';
      return value;
    },

    showHint({ text }) {
      byId('hint').replaceChildren(element('b', {}, 'Gợi ý: '), text);
      byId('hint').hidden = false;
      clearTimeout(hintTimer);
      hintTimer = setTimeout(hideHint, 15_000);
    },
    showTeacherLine(text) {
      hideHint();
      byId('teacher-line').textContent = `“${text}”`;
      clearTimeout(teacherTimer);
      teacherTimer = setTimeout(() => { byId('teacher-line').textContent = ''; }, TEACHER_LINE_SECONDS * 1000 + text.length * 40);
    },
    showLiveWords(text) { hideHint(); clearTimeout(teacherTimer); byId('teacher-line').textContent = text; },
    setThinking(value) { document.body.dataset.thinking = value; },
    notify(text) {
      byId('notice').textContent = text;
      byId('notice').hidden = !text;
      clearTimeout(noticeTimer);
      noticeTimer = setTimeout(() => { byId('notice').hidden = true; }, 6000);
    },
    addLine({ who, text, t, isTeacher = false }) {
      const list = byId('transcript-list');
      const line = element('li', { className: isTeacher ? 'is-teacher' : '' }, element('time', {}, formatClock(t)), element('b', {}, who), ` ${text}`);
      list.append(line);
      list.parentElement.scrollTop = list.parentElement.scrollHeight;
      return line;
    },
    rewriteLine(line, text) { line.lastChild.textContent = ` ${text}`; },
    showCaption(id, name, line) {
      if (!areCaptionsOn) return () => {};
      captions.get(id)?.remove();
      const caption = element('p', { className: 'caption' }, element('small', {}, name), line);
      captions.set(id, caption);
      byId('captions').append(caption);
      return () => { if (captions.get(id) === caption) { caption.remove(); captions.delete(id); } };
    },
    toggleCaptions() { areCaptionsOn = !areCaptionsOn; return areCaptionsOn; },
    renderGoals,
  };
}
