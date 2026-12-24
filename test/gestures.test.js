// Động tác của chín em: vẽ được hết, hai nhịp khác nhau, và các bạn xung quanh phản ứng đúng với lời giáo viên.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mock, test } from 'node:test';
import { deskmateOf, peopleOf } from '../public/engine/classroom.js';
import { createState, step } from '../public/engine/engine.js';
import { situations } from '../public/engine/situations.js';
import { gestureNames, templateAct } from '../public/engine/templates.js';
import { boardFontSize, deskLayoutOf, gestureLooks, marks, motionNames, motionStyle, tablesFor, taskLooks } from '../public/phong/scene.js';
import { doll, faces, poses } from '../public/dolls.js';
import { tasks } from '../public/engine/tasks.js';
import { handleApi } from '../src/api.js';
import { makeBrief } from '../public/engine/brief.js';

const reading = (moves, more = {}) => ({ addressee: { type: 'class', confidence: 0.9 }, tone: 'neutral', moves, addresses_cause: [], exposing: false, repeats_previous: false, red_flags: [], ...more });
const reactionsTo = (text, moves, more, seed = 1, state = createState('DH-01', { seed })) =>
  step(state, { type: 'utterance', text, reading: reading(moves, more) }).effects.filter(({ kind }) => kind === 'gesture');
const seeds = Array.from({ length: 20 }, (_, index) => index + 1);

const pupil = { skin: '#e9b48a', hair: '#2a1b14', long: true, lash: true, glasses: true };
const styles = motionStyle + readFileSync(new URL('../public/phong.css', import.meta.url), 'utf8');
const motionsOf = (look) => Object.keys(look).filter((name) => motionNames[name]);

test('cử chỉ và việc nào cũng có hình thật, không rơi về dáng ngồi yên', () => {
  assert.ok(gestureNames.length >= 40, String(gestureNames.length));
  const looks = { ...Object.fromEntries(gestureNames.map((name) => [name, gestureLooks[name]])), ...Object.fromEntries(Object.values(tasks).map(({ pose }) => [`việc ${pose}`, taskLooks[pose]])) };
  for (const [name, look] of Object.entries(looks)) {
    assert.ok(look, `${name} chưa có hình`);
    const { pose, mood = 'calm', mild = 'calm', mark, isFlushed, ...rest } = look;
    assert.ok(!pose || poses[pose], `${name}: không có dáng tay ${pose}`);
    assert.ok(faces[mood] && faces[mild], `${name}: không có nét mặt ${mood} ${mild}`);
    assert.ok(!mark || marks[mark], `${name}: không có dấu ${mark}`);
    for (const motion of Object.keys(rest).filter((key) => key.startsWith('is'))) assert.ok(motionNames[motion], `${name}: không có chuyển động ${motion}`);
    for (const side of [1, -1]) assert.doesNotMatch(doll({ ...pupil, ...look, side }), /undefined|NaN/, name);
  }
});

test('không có hai cử chỉ trông như nhau, kể cả khi bật giảm chuyển động', () => {
  const seen = {};
  for (const name of gestureNames) {
    const { pose, mood, mild, mark } = gestureLooks[name];
    const still = motionsOf(gestureLooks[name]).filter((motion) => new RegExp(`\\.person[^{}]*\\.${motionNames[motion]}[^{}]*\\{ transform:`).test(styles));
    assert.deepEqual(still, motionsOf(gestureLooks[name]), `${name} chỉ nhận ra được khi đang chuyển động`);
    const picture = JSON.stringify([pose, mood ?? mild, mark, still]);
    assert.equal(seen[picture], undefined, `${name} giống ${seen[picture]}`);
    seen[picture] = name;
  }
});

test('buồn, ngại, cáu, vui nhìn khác nhau, mi mắt không làm mặt buồn thành mặt giận', () => {
  const slope = (mood) => faces[mood].brow[2];
  for (const mood of ['sad', 'weepy', 'worried', 'afraid', 'shy']) assert.ok(slope(mood) >= 5, `${mood}: đuôi mày phải thấp hơn đầu mày`);
  assert.ok(slope('angry') <= -10);
  assert.ok(slope('sulky') >= 0);
  const curve = (mood) => Number(faces[mood].mouth.match(/^M\S+ \S+ q\S+ (-?\d+)/)[1]);
  assert.ok(curve('happy') > 8 && curve('sad') < -8 && curve('angry') < -8);
  assert.equal(new Set(Object.values(faces).map((look) => JSON.stringify(look))).size, Object.keys(faces).length);
  for (const mood of ['sad', 'weepy', 'shy', 'sulky']) {
    const drawing = doll({ ...pupil, mood });
    const lashes = [...drawing.matchAll(/l-?\d+ (-?\d+)(?= M|")/g)].map(([, down]) => Number(down));
    assert.ok(lashes.length >= 4 && lashes.every((down) => down > 0), `${mood}: mi phải rủ xuống`);
  }
});

async function openRoom(speech) {
  const page = Object.assign(new EventTarget(), { hidden: false });
  Object.assign(globalThis, { window: globalThis.window ?? {}, speechSynthesis: { getVoices: () => [] }, document: page });
  const { createRoom } = await import('../public/phong/room.js');
  const act = { speech, action: 'gesture', gesture: 'cross_arms', gestureAfter: 'look_away', voiceStyle: 'normal', partner: null };
  const seen = { gestures: [], walks: [], calls: [], isSpeaking: false };
  mock.method(globalThis, 'fetch', async (path) => { seen.calls.push(path); return path === '/api/act' ? Response.json({ act }) : Response.json({ error: 'nghỉ' }, { status: 500 }); });
  const quiet = (known) => new Proxy(known, { get: (target, name) => target[name] ?? (() => {}) });
  const scene = quiet({ startWalking(...walk) { seen.walks.push(walk); }, setGesture(id, gesture) { if (id === 'minh') seen.gestures.push(gesture); }, setSpeaking(id, isOn) { if (id === 'minh') seen.isSpeaking = isOn; } });
  const room = createRoom({ scene, hud: quiet({ takeTarget: () => 'auto', showCaption: () => () => {} }), services: { hasAi: () => true, hasVoiceMaker: () => false, reportAiProblem() {} }, onEnd() {} });
  const wait = async (milliseconds) => { for (let passed = 0; passed < milliseconds; passed += 100) { mock.timers.tick(100); await new Promise(setImmediate); } };
  const waitUntil = async (isDone) => { for (let tries = 0; !isDone() && tries < 200; tries += 1) await wait(100); assert.ok(isDone()); };
  room.start('DH-01', { address: 'cô' });
  await wait(12_000);
  const setHidden = (hidden) => { page.hidden = hidden; page.dispatchEvent(new Event('visibilitychange')); };
  return { room, seen, wait, waitUntil, setHidden };
}

test('cử chỉ giữ tới hết câu nói rồi mới chuyển, có câu mới thì thả ngay', async (t) => {
  mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  t.after(() => mock.reset());
  const { room, seen, wait, waitUntil } = await openRoom('Em nói một câu thật dài để kể hết chuyện vừa xảy ra trong giờ ra chơi, cả lớp đều biết mà cô, em không bịa đâu ạ.');
  t.after(() => room.stop());
  room.teacherSays('Minh, em nói cô nghe nào.');
  await waitUntil(() => seen.isSpeaking);
  await wait(5000);
  assert.ok(seen.isSpeaking);
  assert.equal(seen.gestures.at(-1), 'cross_arms');
  await waitUntil(() => !seen.isSpeaking);
  await wait(200);
  assert.equal(seen.gestures.at(-1), 'look_away');

  room.teacherSays('Minh, em kể tiếp đi.');
  await waitUntil(() => seen.isSpeaking);
  assert.equal(seen.gestures.at(-1), 'cross_arms');
  room.teacherSays('Khoan, Minh dừng một chút.');
  assert.notEqual(seen.gestures.at(-1), 'cross_arms');
  assert.equal(seen.isSpeaking, true);
  await wait(100);
  assert.equal(seen.isSpeaking, false);
});

test('nói trước lớp thì vài bạn phản ứng ngay, hợp với điều vừa nghe', () => {
  const cheerful = ['laugh', 'clap', 'thumbs_up'];
  for (const seed of seeds) {
    const scolded = reactionsTo('Các em hư quá!', ['label_insult'], { tone: 'harsh' }, seed);
    assert.equal(scolded.length, 4);
    assert.equal(new Set(scolded.map(({ studentId }) => studentId)).size, 4);
    assert.ok(scolded.every(({ gesture }) => !cheerful.includes(gesture)));
    assert.ok(reactionsTo('Ý này hay lắm!', ['acknowledge_idea'], { tone: 'warm' }, seed).every(({ gesture }) => [...cheerful, 'nod', 'lean_in'].includes(gesture)));
    assert.ok(reactionsTo('Ai biết câu này nào?', ['inquiry'], {}, seed).some(({ gesture }) => ['raise', 'think', 'call_out'].includes(gesture)));
  }
});

test('nói riêng tại bàn thì các bạn khác không phản ứng, bạn đang được gọi cũng không tính là người xem', () => {
  const walked = step(createState('DH-01'), { type: 'walk', to: 'desk', studentId: 'minh' }).state;
  const atDesk = [1, 2, 3].reduce((state) => step(state, { type: 'tick' }).state, walked);
  assert.deepEqual(reactionsTo('Em vướng chỗ nào?', ['diagnose_error'], { addressee: { type: 'unclear', confidence: 0.3 } }, 1, atDesk), []);
  const quick = peopleOf(situations['DH-01']).find(({ role }) => role === 'quick');
  for (const seed of seeds) assert.ok(reactionsTo(`${quick.name}, em trả lời đi.`, ['inquiry'], { addressee: { type: 'student', ids: [quick.id], confidence: 0.9, by: 'name' } }, seed).every(({ studentId }) => studentId !== quick.id));
});

test('mỗi lượt đáp có hai nhịp khác nhau, kể cả khi AI đóng vai', async () => {
  const result = step(createState('GD-07'), { type: 'utterance', text: 'Quân!', reading: reading(['name_behaviour'], { addressee: { type: 'student', ids: ['quan'], confidence: 1 } }) });
  const brief = makeBrief(result.state, result.effects.find(({ kind }) => kind === 'act'));
  for (const seed of seeds) { const { gesture, gestureAfter } = templateAct(brief, { seed }); assert.ok(gestureNames.includes(gestureAfter) && gestureAfter !== gesture); }
  const play = async (after) => {
    const answer = { speech: 'Em có làm gì đâu.', action: 'gesture', gesture: 'cross_arms', gesture_after: after, voice_style: 'sulky', partner_speech: '' };
    const AI = { run: async () => ({ choices: [{ message: { content: JSON.stringify(answer) } }] }) };
    return (await (await handleApi(new Request('http://localhost/api/act', { method: 'POST', body: JSON.stringify({ situationId: 'GD-07', address: 'cô', brief }) }), { AI })).json()).act;
  };
  assert.deepEqual([(await play('look_away')).gestureAfter, (await play('cross_arms')).gestureAfter, (await play('laugh')).gestureAfter], ['look_away', undefined, undefined]);
});

test('đến bàn bạn nào cũng thấy đủ chín em, bạn cùng bàn ngồi đúng bên, không ai đứng chồng lên ai', () => {
  const people = peopleOf(situations['DH-01']);
  for (const [seat, { id }] of people.entries()) {
    const { near, middle, back } = deskLayoutOf(seat);
    const far = [...middle, ...back].flatMap(({ x, scale, seats }) => seats.map((other, i) => ({ seat: other, x: x + (seats.length === 1 ? 0 : (i ? 90 : -90)) * scale, scale })));
    assert.deepEqual([...near, ...far].map((spot) => spot.seat).sort(), [0, 1, 2, 3, 4, 5, 6, 7, 8], id);
    const mate = deskmateOf(situations['DH-01'], id);
    assert.deepEqual(near.map((spot) => people[spot.seat].id).sort(), [id, mate?.id].filter(Boolean).sort());
    const visited = near.find((spot) => spot.seat === seat);
    for (const other of near.filter((spot) => spot !== visited)) {
      assert.equal(Math.sign(other.x - visited.x), other.seat > seat ? 1 : -1, id);
      assert.ok(visited.scale > other.scale);
    }
    for (const one of near) for (const other of far) assert.ok(Math.abs(one.x - other.x) > 62 * (one.scale + other.scale), `${id}: ghế ${one.seat} che ghế ${other.seat}`);
  }
});

test('đến bàn hay ra hiệu cho bất kỳ bạn nào, đi thẳng từ bàn này sang bàn khác', async (t) => {
  mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  t.after(() => mock.reset());
  const { room, seen, waitUntil } = await openRoom('Dạ.');
  t.after(() => room.stop());
  const people = peopleOf(situations['DH-01']).map(({ id }) => id);
  for (const id of [people[4], people[7], people[1], undefined]) {
    room.walkTo('desk', id);
    const there = id ?? people[0];
    await waitUntil(() => !room.state.walk);
    assert.deepEqual(room.state.teacher, { place: 'desk', studentId: there });
    assert.deepEqual(seen.walks.at(-1), ['desk', there]);
  }
  room.walkTo('front');
  await waitUntil(() => !room.state.walk);
  assert.equal(room.state.teacher.place, 'front');
  assert.deepEqual(seen.walks.at(-1), ['front', undefined]);
  room.look(people[5]);
  assert.equal(room.log.filter(({ kind, event }) => kind === 'event' && event.type === 'look').at(-1).event.studentId, people[5]);
});

test('thẻ bị ẩn thì lớp đứng yên, không gọi AI, mở lại thì chạy tiếp từ giây đang dừng', async (t) => {
  mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  t.after(() => mock.reset());
  const { room, seen, wait, waitUntil, setHidden } = await openRoom('Dạ, em đây ạ.');
  t.after(() => room.stop());
  const stoppedAt = room.state.t;
  const calls = seen.calls.length;
  setHidden(true);
  room.teacherSays('Minh, em nói cô nghe nào.');
  await wait(30_000);
  assert.equal(room.state.t, stoppedAt);
  assert.equal(seen.calls.length, calls);
  setHidden(false);
  await waitUntil(() => seen.calls.includes('/api/act'));
  await wait(3000);
  assert.ok(room.state.t > stoppedAt && room.state.t < stoppedAt + 25, String(room.state.t - stoppedAt));
});

test('giáo viên im lặng thì chỉ lời tự phát đầu tiên dùng AI, giáo viên nói tiếp thì được dùng lại', async (t) => {
  mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  t.after(() => mock.reset());
  const { room, seen, wait, waitUntil } = await openRoom('Dạ, em đây ạ.');
  t.after(() => room.stop());
  const beatsSpoken = (log) => log.filter(({ kind, line }, index) => kind === 'spoken' && line && log.slice(0, index).findLast((past) => past.kind === 'act')?.effect.trigger === 'beat').length;
  await wait(60_000);
  assert.ok(beatsSpoken(room.log) > 0);
  assert.equal(seen.calls.length, 0);
  for (const line of ['Minh, em nói cô nghe nào.', 'Minh, em thử lại một câu nhé.']) {
    const start = room.log.length;
    seen.calls.length = 0;
    room.teacherSays(line);
    await wait(120_000);
    const since = room.log.slice(start);
    const replies = since.filter(({ kind, effect }) => kind === 'act' && effect.trigger === 'utterance' && !effect.isSilent && !effect.attempt).length;
    assert.ok(beatsSpoken(since) > 1, `mới có ${beatsSpoken(since)} lời tự phát`);
    assert.equal(seen.calls.filter((path) => path === '/api/act').length, replies + 1);
  }
});

test('đến bàn bạn cùng lớp thì bạn ấy chào thành tiếng bằng câu của mình, em chính vẫn im', async (t) => {
  mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  t.after(() => mock.reset());
  const { room, seen, waitUntil, wait } = await openRoom('Dạ, em đây ạ.');
  t.after(() => room.stop());
  const friend = peopleOf(situations['DH-01']).find(({ role }) => role === 'tidy');
  const actOf = (id) => room.log.filter(({ kind, studentId }) => kind === 'spoken' && studentId === id).at(-1);
  room.walkTo('desk', friend.id);
  await waitUntil(() => actOf(friend.id));
  assert.ok(friend.lines.greet.map((line) => line.replaceAll('{cô}', 'cô')).includes(actOf(friend.id).line), actOf(friend.id).line);
  assert.equal(seen.calls.length, 0);
  const before = room.log.length;
  room.walkTo('desk');
  await waitUntil(() => !room.state.walk);
  await wait(500);
  assert.equal(room.log.slice(before).find(({ kind, studentId }) => kind === 'spoken' && studentId === 'minh').line, null);
});

test('màn dọc cũng đủ chín em và chín bảng tên, không ai ra ngoài mép hay che mặt nhau', () => {
  const seatsOf = (tables) => tables.flatMap(({ x, y, scale, seats }) => seats.map((seat, i) => ({ seat, x: x + (seats.length === 1 ? 0 : (i ? 90 : -90)) * scale, y, scale })));
  const everyone = [0, 1, 2, 3, 4, 5, 6, 7, 8];
  const tallest = 1.05;
  const { back, middle, front } = tablesFor(true);
  const inClass = seatsOf([...back, ...middle, ...front]);
  const layouts = [inClass, ...everyone.map((seat) => { const layout = deskLayoutOf(seat, true); return [...layout.near, ...seatsOf([...layout.middle, ...layout.back])]; })];
  for (const spots of layouts) {
    assert.deepEqual(spots.map(({ seat }) => seat).sort(), everyone);
    for (const { x, scale } of spots) assert.ok(x - 62 * tallest * scale >= 0 && x + 62 * tallest * scale <= 780, String(x));
    for (const one of spots) for (const other of spots.filter((spot) => spot.seat > one.seat)) {
      const [upper, lower] = one.y < other.y ? [one, other] : [other, one];
      const isBeside = Math.abs(one.x - other.x) >= 62 * (one.scale + other.scale);
      const chin = upper.y + (96 - 155 * tallest) * upper.scale;
      const hairTop = lower.y + (96 - 278 * tallest) * lower.scale;
      assert.ok(isBeside || chin <= hairTop, `ghế ${lower.seat} che mặt ghế ${upper.seat}`);
    }
  }
});

test('tên lớp và tên môn luôn vừa bảng', () => {
  for (const { grade, subject } of Object.values(situations)) {
    const title = `Lớp ${grade}, ${subject.split(',')[0]}`;
    assert.ok(boardFontSize(title) * title.length * 0.5 <= 345 && boardFontSize(title) >= 20, title);
  }
});

test('vừa bấm đến bàn đã nói thì câu đó tính là nói riêng tại bàn', async (t) => {
  mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  t.after(() => mock.reset());
  const { room, waitUntil } = await openRoom('Dạ.');
  t.after(() => room.stop());
  room.walkTo('desk', 'minh');
  room.teacherSays('Em muốn hỏi bạn câu nào mà chưa biết nói bằng tiếng Anh?');
  await waitUntil(() => room.state.utterances.length === 1);
  assert.deepEqual(room.state.teacher, { place: 'desk', studentId: 'minh' });
  assert.equal(room.state.utterances[0].listeners.isPublic, false);
});

test('câu nói lúc máy còn đang nghĩ câu trước không bị mất, em đáp câu trước rồi tới câu sau', async (t) => {
  mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  t.after(() => mock.reset());
  const { room, waitUntil } = await openRoom('Dạ, em nghe rồi ạ.');
  t.after(() => room.stop());
  const lines = ['Minh, em kể cô nghe nào.', 'Minh, bài này khó chỗ nào?', 'Minh, cô ngồi đây với em.'];
  for (const line of lines) room.teacherSays(line);
  await waitUntil(() => room.state.utterances.length === lines.length);
  assert.deepEqual(room.state.utterances.map(({ text }) => text), lines);
  const [first, second] = room.log.flatMap(({ kind, event }, index) => (kind === 'event' && event.type === 'utterance' ? [index] : []));
  assert.ok(room.log.slice(first, second).some(({ kind, line }) => kind === 'spoken' && line), 'em chưa đáp câu đầu');
});

test('AI nghe lại được chữ đúng thì cả lớp phản ứng theo câu đã sửa', async (t) => {
  mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  t.after(() => mock.reset());
  const { room, waitUntil } = await openRoom('Dạ.');
  t.after(() => room.stop());
  mock.method(globalThis, 'fetch', async () => Response.json({ reading: reading(['inquiry']), heard: 'Minh, em kể cô nghe nào.' }));
  room.teacherSays('Mình em kể câu nghe nào', undefined, ['Mình em kể câu nghe nào']);
  await waitUntil(() => room.state.utterances.length === 1);
  assert.equal(room.state.utterances[0].text, 'Minh, em kể cô nghe nào.');
});
