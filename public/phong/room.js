// Điều khiển một buổi luyện: đồng hồ, micro, gọi AI, và chuyển kết quả của bộ máy lên màn hình.
import { callApi, makeVoice } from '../api.js';
import { makeBrief } from '../engine/brief.js';
import { whoIsCalled } from '../engine/calling.js';
import { personOf } from '../engine/classroom.js';
import { CONFIG } from '../engine/config.js';
import { createState, step } from '../engine/engine.js';
import { readByKeywords } from '../engine/keywords.js';
import { levelOf, situations } from '../engine/situations.js';
import { speakTo, templateAct } from '../engine/templates.js';
import { canSpeak, isSpeaking, speak, stopSpeaking } from '../voice.js';

const GESTURE_SECONDS = 4;
const MAX_GESTURE_LAG_MS = 900;
const BEFORE_SECOND_GESTURE_MS = 1600;
const SHORTEST_GESTURE_MS = 1200;
const tenseBehaviours = ['DEFENSIVE', 'CRISIS'];
const LAST_WORDS_MS = 14_000;
const quietBeats = ['behaviour', 'spontaneous', 'relapse', 'attempt'];
const quietTriggers = ['look', 'approach'];
const delays = { comply: 400, partial: 700, deflect: 700, ignore: 1200, pushback: 300, freeze: 1300, blowup: 200, shutdown: 1500, hesitate: 1000, agree: 500, reveal: 900 };
const pause = (milliseconds) => new Promise((resolve) => { setTimeout(resolve, milliseconds); });
// Thẻ bị ẩn thì lớp đứng lại chờ, để không tốn lượt AI khi không ai xem.
const whenVisible = () => new Promise((resolve) => {
  if (document.hidden) document.addEventListener('visibilitychange', resolve, { once: true });
  else resolve();
});

export function createRoom({ scene, hud, services, onEnd }) {
  let situation;
  let state;
  let log;
  let timer;
  let round = 0;
  let queue = Promise.resolve();
  // Các câu giáo viên nói được nghe lần lượt, câu nói lúc máy đang nghĩ thì chờ chứ không mất.
  let turn = Promise.resolve();
  let unheard = 0;
  let performing = 0;
  let isListening = false;
  let isThinking = false;
  // Mỗi câu giáo viên nói chỉ cho một lời tự phát dùng AI, sau đó các em nói câu soạn sẵn.
  let canBeatUseAi = false;
  let speakerId;
  let heldId;
  let hasWarnedNoVoice = false;
  let hideDots;
  let dice;

  const nameOf = (id) => personOf(situation, id).name;
  const record = (kind, content) => log.push({ t: state.t, kind, ...content });

  function dispatch(event) {
    if (state.ended) return;
    const { state: next, effects } = step(state, event);
    const hasArrived = state.walk && !next.walk;
    state = next;
    if (event.type !== 'tick') record('event', { event });
    if (hasArrived) scene.arrive(state);
    scene.render(state);
    hud.update(state);
    for (const effect of effects) handle(effect);
  }

  function handle(effect) {
    record(effect.kind, { effect });
    if (effect.kind === 'act') {
      // Đang có em nói thì bỏ qua nhịp tự phát, trừ việc bắt buộc phải xảy ra.
      if (effect.trigger === 'beat' && (performing > 0 || isThinking) && !effect.must) return;
      const current = round;
      performing += 1;
      queue = queue.then(() => perform(effect, () => current === round)).finally(() => { performing -= 1; });
    }
    if (effect.kind === 'classResponds' && effect.objects.length > 0) hud.notify('Cả lớp làm theo lời bạn.');
    if (effect.kind === 'hint') hud.showHint(effect);
    // Lệch nhau một chút để cả lớp không động đậy cùng một nhịp.
    if (effect.kind === 'gesture') setTimeout(() => { if (effect.studentId !== heldId) showGesture(effect.studentId, effect.gesture); }, Math.random() * MAX_GESTURE_LAG_MS);
    if (effect.kind === 'end') close(effect);
  }

  /* Học sinh nói và làm */

  async function perform(effect, isCurrent) {
    await whenVisible();
    const { studentId } = effect;
    const brief = makeBrief(state, effect);
    const isGreeting = effect.reaction === 'greet';
    const isQuiet = effect.isSilent || (quietTriggers.includes(effect.trigger) && !isGreeting) || quietBeats.includes(effect.beat);
    const act = await findAct(brief, effect, isQuiet);
    if (!isCurrent() && !effect.must) return;
    if (effect.trigger === 'utterance') await pause(delays[effect.reaction] ?? 600);
    const line = isCurrent() ? act.speech : null;
    showGesture(studentId, act.gesture, { isHeld: Boolean(line) });
    if (effect.attempt) scene.writeOnNotebook(effect.attempt.items, state);
    dispatch({ type: 'acted', studentId, action: act.action, gesture: act.gesture, line, partnerLine: act.partner?.speech });
    record('spoken', { studentId, line, action: act.action, gesture: act.gesture, isTemplate: Boolean(act.isTemplate) });
    if (line) await Promise.all([say(studentId, line, act.voiceStyle, isCurrent), pause(SHORTEST_GESTURE_MS)]);
    else if (act.gestureAfter) await pause(BEFORE_SECOND_GESTURE_MS);
    if (isCurrent() && (line || act.gestureAfter)) showGesture(studentId, act.gestureAfter);
    if (act.partner && isCurrent()) await say(personOf(situation, studentId).partner.id, act.partner.speech, act.partner.voiceStyle, isCurrent);
  }

  async function findAct(brief, { attempt, trigger, reaction }, isQuiet) {
    const { style, role } = personOf(situation, brief.studentId);
    const template = () => templateAct(brief, dice, { address: state.address, style, self: situation.self, role, level: levelOf(situation) });
    if (isQuiet && !attempt) return { ...template(), speech: null, partner: null };
    // Lời chào đã soạn sẵn theo tính cách từng bạn.
    if (attempt || reaction === 'greet' || !services.hasAi() || (trigger === 'beat' && !canBeatUseAi)) return template();
    if (trigger === 'beat') canBeatUseAi = false;
    try {
      const { act, rejected } = await callApi('/api/act', { situationId: situation.id, address: state.address, brief }, { timeoutMs: CONFIG.latency.actorTimeout });
      if (rejected) record('rejected', { reason: rejected });
      return act ?? template();
    } catch (error) {
      services.reportAiProblem(error);
      return template();
    }
  }

  const gestureTimers = {};
  // Cử chỉ lúc nói giữ tới hết câu hoặc tới khi bị ngắt lời, các cử chỉ khác tự hết sau vài giây.
  function showGesture(id, gesture, { isHeld = false } = {}) {
    if (state.ended) return;
    clearTimeout(gestureTimers[id]);
    if (isHeld) heldId = id;
    else if (heldId === id) heldId = undefined;
    scene.setGesture(id, gesture, state);
    if (!isHeld && gesture) gestureTimers[id] = setTimeout(() => showGesture(id, undefined), GESTURE_SECONDS * 1000);
  }

  // Trong lúc chờ AI, em được nói tới đã có phản ứng: ngả người lắng nghe, đang căng thì quay đi.
  function showListening(text, target) {
    const id = personOf(situation, target)?.id ?? whoIsCalled(situation, text).ids[0] ?? state.teacher.studentId ?? situation.students[0].id;
    showGesture(id, tenseBehaviours.includes(state.students[id]?.behaviour) ? 'look_away' : 'lean_in');
    stopWaiting();
    hideDots = hud.showCaption(id, nameOf(id), '...');
  }

  function stopWaiting() {
    hideDots?.();
    hideDots = undefined;
  }

  async function say(id, line, voiceStyle, isCurrent) {
    const person = personOf(situation, id);
    const sound = services.hasVoiceMaker()
      ? await makeVoice({ situationId: situation.id, speakerId: id, text: line, voiceStyle }).catch((error) => { console.warn(error); })
      : undefined;
    if (!isCurrent()) return;
    if (!sound && !canSpeak() && !hasWarnedNoVoice) {
      hasWarnedNoVoice = true;
      hud.notify('Máy này chưa có giọng. Tải bộ giọng ở trang chọn tình huống.');
    }
    stopWaiting();
    hud.addLine({ who: person.name, text: line, t: state.t });
    const hide = hud.showCaption(id, person.name, line);
    scene.setSpeaking(id, true);
    speakerId = id;
    await speak({ ...person, isBoy: person.gender === 'nam' }, line, { url: sound, voiceStyle });
    scene.setSpeaking(id, false);
    hide();
  }

  /* Giáo viên nói và di chuyển */

  // Bạn nói chen vào thì người đang nói dừng lại. Chỉ học sinh chính nhớ là mình bị ngắt lời.
  function interrupt() {
    round += 1;
    queue = Promise.resolve();
    stopWaiting();
    if (heldId) showGesture(heldId, undefined);
    if (!isSpeaking()) return;
    stopSpeaking();
    const [{ id }] = situation.students;
    if (speakerId === id) dispatch({ type: 'interrupted', studentId: id });
  }

  // guesses là các cách micro nghe ra câu này, chỉ có khi nói bằng micro.
  function teacherSays(text, audio, guesses) {
    if (!state || state.ended) return;
    const target = hud.takeTarget();
    const lesson = log;
    const isEarly = unheard > 0;
    if (!isEarly) interrupt();
    unheard += 1;
    hud.showTeacherLine(text);
    const line = hud.addLine({ who: 'Bạn', text, t: state.t, isTeacher: true });
    turn = turn.finally(async () => {
      if (isEarly) await queue;
      if (log === lesson && !state.ended) await hear({ text, audio, guesses, target, line });
      if (log === lesson) unheard -= 1;
    });
  }

  async function hear({ text, audio, guesses, target, line }) {
    const lesson = log;
    isThinking = true;
    hud.setThinking(true);
    showListening(text, target);
    // Vừa bấm đến bàn đã nói thì tính là nói khi đã tới nơi.
    while (state.walk) await pause(100);
    const { reading, heard } = await understand(text, audio, guesses);
    if (log !== lesson) return;
    if (heard !== text) {
      hud.showTeacherLine(heard);
      hud.rewriteLine(line, heard);
    }
    isThinking = false;
    hud.setThinking(false);
    canBeatUseAi = true;
    dispatch({ type: 'utterance', text: heard, reading, audio, target });
    const dots = hideDots;
    queue.finally(() => { if (hideDots === dots) stopWaiting(); });
  }

  async function understand(text, audio, guesses) {
    const byKeywords = () => ({ reading: readByKeywords({ situationId: situation.id, text, teacher: state.teacher }), heard: text });
    if (!services.hasAi()) return byKeywords();
    await whenVisible();
    try {
      return await callApi('/api/classify', {
        situationId: situation.id, address: state.address, text, audio, guesses, teacher: state.teacher, objects: state.objects,
        recent: { teacher: state.utterances.slice(-3).map((past) => past.text), students: log.flatMap(({ event }) => event?.line ?? []).slice(-4) },
      }, { timeoutMs: CONFIG.latency.classifierTimeout });
    } catch (error) {
      services.reportAiProblem(error);
      return byKeywords();
    }
  }

  // Ra cửa nói riêng chỉ dành cho em chính, còn bàn của bạn nào cũng đến được.
  function walkTo(to, chosenId) {
    if (state.walk || state.ended) return;
    interrupt();
    const mainId = situation.students[0].id;
    const studentId = { desk: chosenId ?? mainId, aside: mainId }[to];
    scene.startWalking(to, studentId);
    dispatch({ type: 'walk', to, studentId });
  }

  /* Bắt đầu và kết thúc */

  async function playOpening() {
    const current = round;
    for (const { who, line, voiceStyle } of situation.opening) {
      const text = speakTo(line, state.address);
      showGesture(who, state.students[who].behaviour === 'ON_TASK' ? 'speak_up' : undefined, { isHeld: true });
      await say(who, text, voiceStyle, () => current === round);
      if (current !== round) return;
      showGesture(who, undefined);
      dispatch({ type: 'acted', studentId: who, action: 'none', line: text });
    }
  }

  function start(situationId, options) {
    situation = situations[situationId];
    state = createState(situationId, { ...options, seed: Date.now() % 2147483647 });
    dice = { seed: state.seed + 1 };
    log = [];
    round += 1;
    queue = Promise.resolve();
    turn = Promise.resolve();
    unheard = 0;
    performing = 0;
    isThinking = false;
    canBeatUseAi = false;
    heldId = undefined;
    for (const timer of Object.values(gestureTimers)) clearTimeout(timer);
    record('start', { situationId, options, seed: state.seed });
    scene.open(situation, state);
    hud.open(situation, state);
    clearInterval(timer);
    timer = setInterval(() => { if (!document.hidden) dispatch({ type: 'tick', isTeacherTalking: isListening || isThinking }); }, 1000);
    playOpening();
  }

  // Chờ em nói nốt câu cuối rồi mới sang trang nhận xét, trừ khi bạn tự bấm dừng.
  function close(ending) {
    clearInterval(timer);
    if (ending.reason === 'stopped') finish(ending);
    else Promise.race([queue, pause(LAST_WORDS_MS)]).then(() => finish(ending));
  }

  function finish(ending) {
    round += 1;
    stopSpeaking();
    onEnd({ situation, state, ending, log, nameOf });
  }

  return {
    start, teacherSays, walkTo, interrupt,
    look: (studentId = situation.students[0].id) => { interrupt(); dispatch({ type: 'look', studentId }); },
    stop: () => dispatch({ type: 'stop' }),
    setListening(value) { isListening = value; },
    get state() { return state; },
    get log() { return log; },
  };
}
