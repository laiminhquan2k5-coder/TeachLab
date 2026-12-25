// Nút nói: giữ, bấm, nối câu, chép lời và gửi, chạy trên một trang giả với trình duyệt giả.
import assert from 'node:assert/strict';
import { mock, test } from 'node:test';
import { CONFIG } from '../public/engine/config.js';
import { nextRandom, pick } from '../public/engine/random.js';

const { tapMs, tailMs, maxSeconds } = CONFIG.talk;
const OPENING_MS = 50;
const ENDING_MS = 100;
const LAST_RESULT_MS = 1200;
const STEP_MS = 10;

let now = 0;
let browser;

const nextTurn = () => new Promise(setImmediate);
async function wait(milliseconds) {
  for (let passed = 0; passed < milliseconds; passed += STEP_MS) {
    now += STEP_MS;
    mock.timers.tick(STEP_MS);
    do await nextTurn(); while (browser.uploadsBeingRead > 0);
  }
}

// Một phiên nghe tính từ lúc bắt đầu tới lúc kết thúc thật.
function openSession(session) {
  session.said = [];
  browser.sessions.push(session);
  browser.live.add(session);
  browser.mostAtOnce = Math.max(browser.mostAtOnce, browser.live.size);
}

class Recognition extends EventTarget {
  start() {
    openSession(this);
    setTimeout(() => (browser.failure ? this.fail(browser.failure) : this.dispatchEvent(new Event('audiostart'))), OPENING_MS);
  }
  hear(words) {
    this.said.push(words);
    this.dispatchEvent(Object.assign(new Event('result'), { results: this.said.map((transcript) => [{ transcript }]) }));
  }
  fail(error) { this.dispatchEvent(Object.assign(new Event('error'), { error })); this.end(); }
  end() { if (browser.live.delete(this)) this.dispatchEvent(new Event('end')); }
  stop() { if (!browser.neverEnds) setTimeout(() => this.end(), ENDING_MS); }
  abort() { this.end(); }
}

class Recorder extends EventTarget {
  state = 'inactive';
  mimeType = 'audio/webm';
  start() { this.state = 'recording'; openSession(this); }
  hear(words) { this.said.push(words); }
  stop() {
    this.state = 'inactive';
    browser.live.delete(this);
    this.dispatchEvent(Object.assign(new Event('dataavailable'), { data: this.said.join(' ') }));
    this.dispatchEvent(new Event('stop'));
  }
}

const later = (milliseconds, value) => new Promise((resolve) => { setTimeout(resolve, milliseconds, value); });
const stream = { getTracks: () => [{ stop() {} }] };
const media = { getUserMedia: () => later(OPENING_MS, stream) };
Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { mediaDevices: media, permissions: { query: async () => new EventTarget() } } });
Object.assign(globalThis, { window: { SpeechRecognition: Recognition }, MediaRecorder: Recorder, matchMedia: () => ({ matches: true }) });
const { createMic } = await import('../public/phong/mic.js');

// transcribe nhận lời đã ghi, trả về chữ chép được, dùng thay máy chủ.
async function openMic(t, { transcribe, isConnected = true } = {}) {
  mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  mock.method(performance, 'now', () => now);
  mock.method(console, 'warn', () => {});
  mock.method(globalThis, 'fetch', async (path, { body }) => {
    browser.uploadsBeingRead += 1;
    const words = await body.text();
    browser.uploadsBeingRead -= 1;
    return Response.json({ text: await transcribe(words) });
  });
  t.after(() => mock.reset());

  browser = { sessions: [], live: new Set(), mostAtOnce: 0, uploadsBeingRead: 0, neverEnds: false, failure: undefined };
  const page = new EventTarget();
  const button = Object.assign(new EventTarget(), { dataset: {}, style: { setProperty() {} } });
  const label = {};
  globalThis.document = { getElementById: (id) => ({ 'talk-button': button, 'talk-label': label })[id] };
  globalThis.addEventListener = page.addEventListener.bind(page);

  const sent = [];
  const problems = [];
  const mic = createMic({
    hasAi: () => Boolean(transcribe), isRoomOpen: () => true, onTalkStart() {}, onWords() {},
    onHeard: (guesses) => sent.push(guesses[0] ?? ''), onProblem: (problem) => problems.push(problem),
  });
  mic.open({ situationId: 'GD-07', language: 'vi' });
  if (isConnected) await wait(100);

  const key = (type, repeat = false) => page.dispatchEvent(Object.assign(new Event(type), { code: 'Space', repeat }));
  return {
    sent, problems, label,
    state: () => button.dataset.state,
    press: () => button.dispatchEvent(new Event('pointerdown')),
    release: () => page.dispatchEvent(new Event('pointerup')),
    keyDown: (repeat) => key('keydown', repeat),
    keyUp: () => key('keyup'),
    say(words) { assert.equal(browser.live.size, 1, `không có đúng một phiên để nghe "${words}"`); [...browser.live][0].hear(words); },
    setHoldOnly: mic.setHoldOnly,
    async tap() { this.press(); await wait(100); this.release(); },
  };
}

test('giữ nút hoặc giữ Space rồi thả ra thì gửi đúng một lần, đang giữ thì chưa gửi', async (t) => {
  const mic = await openMic(t);
  for (const [press, release] of [[mic.press, mic.release], [mic.keyDown, mic.keyUp]]) {
    mic.sent.length = 0;
    press();
    await wait(200);
    assert.equal(mic.state(), 'listening');
    mic.say('Cả lớp trật tự');
    await wait(3000);
    assert.deepEqual(mic.sent, []);
    // Bàn phím tự lặp phím đang giữ, không được tính là vừa mới nhấn.
    mic.keyDown(true);
    release();
    await wait(1000);
    assert.deepEqual(mic.sent, ['Cả lớp trật tự']);
    assert.equal(mic.state(), 'ready');
  }
  assert.equal(browser.sessions.length, 2);
});

test('bấm ngắn thì micro ở lại, bấm lần nữa mới gửi, giữ vừa đủ lâu thì thả là gửi', async (t) => {
  const mic = await openMic(t);
  await mic.tap();
  await wait(5000);
  assert.equal(mic.state(), 'listening');
  assert.match(mic.label.textContent, /bấm để gửi/);
  mic.say('Minh, em đọc đi');
  assert.deepEqual(mic.sent, []);
  await mic.tap();
  await wait(1000);
  assert.deepEqual(mic.sent, ['Minh, em đọc đi']);
  assert.equal(mic.state(), 'ready');

  mic.press();
  await wait(tapMs - STEP_MS);
  mic.release();
  await wait(1000);
  assert.equal(mic.state(), 'listening');
  await mic.tap();
  await wait(1000);
  mic.press();
  await wait(tapMs);
  mic.release();
  await wait(1000);
  assert.equal(mic.state(), 'ready');
});

test('chế độ chỉ giữ để nói: bấm ngắn không để micro ở lại, giữ rồi thả thì gửi, đổi lại thì bấm để bật như cũ', async (t) => {
  const mic = await openMic(t);
  assert.match(mic.label.textContent, /^Bấm/);
  mic.setHoldOnly(true);
  assert.match(mic.label.textContent, /^Giữ/);
  await mic.tap();
  await wait(1500);
  assert.equal(mic.state(), 'ready');
  mic.sent.length = 0;
  mic.press();
  await wait(1000);
  mic.say('Cả lớp trật tự');
  mic.release();
  await wait(1000);
  assert.deepEqual(mic.sent, ['Cả lớp trật tự']);
  mic.setHoldOnly(false);
  await mic.tap();
  await wait(1000);
  assert.equal(mic.state(), 'listening');
});

test('thả ra rồi nhấn lại ngay thì nối thành một câu, nhấn lại muộn hơn thì là câu mới', async (t) => {
  const mic = await openMic(t);
  const sayInTwoHolds = async (gapMs) => {
    mic.press();
    await wait(1000);
    mic.say('Minh ơi');
    mic.release();
    await wait(gapMs);
    mic.press();
    await wait(1000);
    mic.say('em đọc đi');
    mic.release();
    await wait(1000);
    return mic.sent.splice(0);
  };
  assert.deepEqual(await sayInTwoHolds(tailMs - STEP_MS), ['Minh ơi em đọc đi']);
  assert.equal(browser.sessions.length, 1);
  assert.deepEqual(await sayInTwoHolds(tailMs + STEP_MS), ['Minh ơi', 'em đọc đi']);
  assert.equal(browser.sessions.length, 3);
});

test('nhấn lúc đang chép lời thì chép xong nghe tiếp ngay nếu vẫn giữ, đã thả thì thôi', async (t) => {
  const mic = await openMic(t);
  browser.neverEnds = true;
  const speakThenPressAgain = async (words) => {
    mic.press();
    await wait(1000);
    mic.say(words);
    mic.release();
    await wait(tailMs + 100);
    assert.equal(mic.state(), 'transcribing');
    mic.press();
    await wait(500);
    assert.equal(mic.state(), 'transcribing');
  };
  await speakThenPressAgain('Câu một');
  await wait(LAST_RESULT_MS);
  assert.deepEqual(mic.sent, ['Câu một']);
  assert.equal(mic.state(), 'listening');
  mic.say('Câu hai');
  mic.release();
  await wait(2000);
  assert.deepEqual(mic.sent, ['Câu một', 'Câu hai']);

  await speakThenPressAgain('Câu ba');
  mic.release();
  await wait(LAST_RESULT_MS);
  assert.equal(mic.state(), 'ready');
  assert.deepEqual(mic.sent, ['Câu một', 'Câu hai', 'Câu ba']);
  assert.equal(browser.mostAtOnce, 1);
});

test('trình duyệt không bao giờ báo kết thúc thì sau khoảng 1,2 giây vẫn gửi câu và nút dùng lại được', async (t) => {
  const mic = await openMic(t);
  browser.neverEnds = true;
  for (const words of ['Câu một', 'Câu hai']) {
    mic.sent.length = 0;
    mic.press();
    await wait(1000);
    mic.say(words);
    mic.release();
    await wait(tailMs + LAST_RESULT_MS - 100);
    assert.deepEqual([mic.state(), mic.sent], ['transcribing', []]);
    await wait(200);
    assert.deepEqual([mic.state(), mic.sent], ['ready', [words]]);
  }
});

test('hết giờ nói thì tự gửi một lần rồi nghỉ, kể cả khi vẫn đang giữ nút', async (t) => {
  const mic = await openMic(t);
  for (const begin of [async () => mic.press(), () => mic.tap()]) {
    mic.sent.length = 0;
    const opened = browser.sessions.length;
    await begin();
    await wait(1000);
    mic.say('Một câu rất dài');
    await wait((maxSeconds - 2) * 1000);
    assert.deepEqual([mic.state(), mic.sent], ['listening', []]);
    await wait(5000);
    assert.deepEqual([mic.state(), mic.sent], ['ready', ['Một câu rất dài']]);
    assert.equal(browser.sessions.length, opened + 1);
    mic.release();
  }
});

test('vừa hết giờ đã nhấn lại thì câu cũ vẫn gửi đi, rồi nghe câu mới với đủ thời gian', async (t) => {
  const mic = await openMic(t);
  mic.press();
  await wait(1000);
  mic.say('Câu dài');
  await wait((maxSeconds - 1) * 1000 + 2 * OPENING_MS);
  assert.match(mic.label.textContent, /còn 0 giây/);
  mic.release();
  mic.press();
  await wait(3000);
  assert.deepEqual([mic.state(), mic.sent], ['listening', ['Câu dài']]);
  assert.match(mic.label.textContent, /Đang nghe/);
  mic.say('Câu mới');
  mic.release();
  await wait(1000);
  assert.deepEqual(mic.sent, ['Câu dài', 'Câu mới']);
});

test('trình duyệt tự ngắt giữa chừng thì nghe tiếp ngay, không mất câu nào', async (t) => {
  const mic = await openMic(t);
  mic.press();
  await wait(1000);
  mic.say('Câu một');
  browser.sessions[0].end();
  await wait(1000);
  mic.say('câu hai');
  mic.release();
  await wait(1000);
  assert.deepEqual(mic.sent, ['Câu một', 'câu hai']);
  assert.equal(browser.mostAtOnce, 1);
});

test('bấm loạn kiểu gì cũng chỉ một phiên nghe, và lời nói ra tới đủ, đúng thứ tự', async (t) => {
  const mic = await openMic(t);
  for (let seed = 1; seed <= 12; seed += 1) {
    const dice = { seed };
    const said = [];
    mic.sent.length = 0;
    for (let turn = 0; turn < 40; turn += 1) {
      (turn % 2 === 0 ? mic.press : mic.release)();
      await wait(pick(dice, [20, 120, 300, 390, 410, 600, 1500]));
      browser.neverEnds = nextRandom(dice) < 0.3;
      if (mic.state() !== 'listening') continue;
      said.push(`chữ${said.length}`);
      mic.say(said.at(-1));
      if (nextRandom(dice) < 0.1) [...browser.live][0].end();
    }
    if (mic.state() === 'listening') await mic.tap();
    await wait(3000);
    if (mic.state() === 'listening') await mic.tap();
    await wait(3000);
    assert.equal(mic.state(), 'ready', `hạt giống ${seed}`);
    assert.ok(said.length > 5, `hạt giống ${seed} nói quá ít`);
    assert.equal(mic.sent.filter(Boolean).join(' '), said.join(' '), `hạt giống ${seed}`);
  }
  assert.equal(browser.mostAtOnce, 1);
  // Đối chứng: trình duyệt giả đếm được khi có hai phiên cùng mở.
  new Recognition().start();
  new Recognition().start();
  assert.equal(browser.mostAtOnce, 2);
});

test('có AI thì câu nói sau tới sau, dù câu trước chép lâu hơn nhiều', async (t) => {
  const mic = await openMic(t, { transcribe: (words) => later(words === 'Câu một' ? 4000 : 50, words) });
  for (const words of ['Câu một', 'Câu hai', 'Câu ba']) {
    mic.press();
    await wait(600);
    assert.equal(mic.state(), 'listening', 'câu trước đang chép thì vẫn phải nói tiếp được');
    mic.say(words);
    mic.release();
    await wait(600);
  }
  assert.deepEqual(mic.sent, []);
  await wait(4000);
  assert.deepEqual(mic.sent, ['Câu một', 'Câu hai', 'Câu ba']);
  assert.equal(browser.mostAtOnce, 1);
});

test('có AI mà câu trước chép hỏng thì câu sau vẫn tới', async (t) => {
  const mic = await openMic(t, { transcribe: async (words) => { await later(2000); if (words === 'Câu một') throw new Error('nghỉ'); return words; } });
  for (const words of ['Câu một', 'Câu hai']) {
    mic.press();
    await wait(600);
    mic.say(words);
    mic.release();
    await wait(600);
  }
  await wait(6000);
  assert.equal(mic.problems.length, 1);
  assert.deepEqual(mic.sent.filter(Boolean), ['Câu hai']);
});

test('có AI mà câu trước chép hỏng đúng lúc micro đang mở cho câu sau thì vẫn chỉ một phiên nghe', async (t) => {
  let isFailed = false;
  const mic = await openMic(t, { transcribe: async (words) => { if (isFailed) return words; await later(1000); isFailed = true; throw new Error('nghỉ'); } });
  mic.press();
  await wait(600);
  mic.say('Câu một');
  mic.release();
  await wait(tailMs + 1000 - OPENING_MS / 2);
  assert.equal(isFailed, false);
  mic.press();
  await wait(1000);
  assert.equal(isFailed, true);
  assert.equal(browser.mostAtOnce, 1);
  mic.release();
  await wait(3000);
  assert.equal(browser.live.size, 0, 'thả nút rồi mà micro còn mở');
});

test('trình duyệt báo lỗi giữa câu thì nói lại được', async (t) => {
  const mic = await openMic(t);
  mic.press();
  await wait(1000);
  browser.sessions[0].fail('network');
  await wait(100);
  assert.equal(mic.problems.length, 1);
  mic.release();
  await wait(3000);
  assert.equal(mic.state(), 'ready');
  mic.press();
  await wait(1000);
  mic.say('Cô nói lại nhé');
  mic.release();
  await wait(1000);
  assert.deepEqual(mic.sent.filter(Boolean), ['Cô nói lại nhé']);
});

test('bấm một cái mà trình duyệt cứ báo lỗi thì dừng, không tự mở lại mãi', async (t) => {
  const mic = await openMic(t);
  browser.failure = 'network';
  await mic.tap();
  await wait(5000);
  assert.ok(browser.sessions.length <= 3, `đã tự mở ${browser.sessions.length} lần trong 5 giây`);
});

test('bấm lúc đang nối micro thì lần nhấn sau vẫn nói được ngay', async (t) => {
  const mic = await openMic(t, { isConnected: false });
  assert.equal(mic.state(), 'connecting');
  mic.press();
  mic.release();
  await wait(1000);
  // Nối xong tự nghe luôn hay chờ nhấn đều được, miễn là không nuốt mất lần nhấn sau.
  if (mic.state() !== 'listening') mic.press();
  await wait(1000);
  assert.equal(mic.state(), 'listening');
});
