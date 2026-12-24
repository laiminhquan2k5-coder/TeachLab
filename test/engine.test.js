// Mười ba bài kiểm tra của bản đặc tả, mục 21. Lời giáo viên được phân loại sẵn, không cần AI.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { attemptLearning } from '../public/engine/beats.js';
import { makeBrief } from '../public/engine/brief.js';
import { selfAddressIn } from '../public/engine/calling.js';
import { createState, step } from '../public/engine/engine.js';
import { peopleOf } from '../public/engine/classroom.js';
import { isSmallTalk, touchesTrouble } from '../public/engine/asking.js';
import { goalStatus } from '../public/engine/goals.js';
import { readByKeywords } from '../public/engine/keywords.js';
import { indicatorsFor } from '../public/engine/indicators.js';
import { moves } from '../public/engine/moves.js';
import { parseAction } from '../public/engine/objects.js';
import { nextRandom, pick } from '../public/engine/random.js';
import { levelOf, schoolLevels, situations } from '../public/engine/situations.js';
import { templateAct } from '../public/engine/templates.js';
import { updateBehaviour } from '../public/engine/state.js';
import { findListeners } from '../public/engine/utterance.js';

const SEEDS = 30;
const MIN_PASSED = Math.ceil(SEEDS * 0.95);

const reading = (names, more = {}) => ({
  addressee: { type: 'unclear', confidence: 0.3 }, tone: 'neutral', moves: names, addresses_cause: [], exposing: false, repeats_previous: false, red_flags: [], ...more,
});
const to = (id) => ({ addressee: { type: 'student', ids: [id], confidence: 0.9 } });
const toClass = { addressee: { type: 'class', confidence: 0.9 } };
const say = (names, more = {}, input = {}) => ({ type: 'utterance', text: more.text ?? names.join(' '), reading: reading(names, more), ...input });
const wait = (seconds) => ({ wait: seconds });
const goTo = (studentId) => ({ type: 'walk', to: 'desk', studentId });
const goBack = { type: 'walk', to: 'front' };

// Diễn viên giả: làm đúng việc bộ máy yêu cầu, còn lại chọn ngẫu nhiên trong những việc được phép.
function play(situationId, seed, script, { mode = 'practice' } = {}) {
  let state = createState(situationId, { seed, mode });
  const dice = { seed: seed + 999 };
  const effects = [];
  const send = (event) => {
    const result = step(state, event);
    state = result.state;
    for (const effect of result.effects) {
      effects.push({ ...effect, t: state.t, before: structuredClone(state.objects) });
      if (effect.kind === 'act') send({ type: 'acted', studentId: effect.studentId, action: effect.must ?? pick(dice, effect.allowed), line: 'Dạ.' });
    }
  };
  for (const item of script) {
    if (item.wait) for (let second = 0; second < item.wait; second += 1) send({ type: 'tick' });
    else { send(typeof item === 'function' ? item(state) : item); send({ type: 'tick' }); }
  }
  return { state, effects, events: effects };
}

function mostSeeds(check) {
  const failed = [];
  for (let seed = 1; seed <= SEEDS; seed += 1) { try { check(seed); } catch (error) { failed.push(`${seed}: ${error.message.split('\n')[0]}`); } }
  assert.ok(SEEDS - failed.length >= MIN_PASSED, `chỉ ${SEEDS - failed.length}/${SEEDS} lượt đạt\n${failed.slice(0, 4).join('\n')}`);
}

const phonesAway = say(['object_request', 'state_expectation'], { object_request: { object: 'filming_phones' } });
const boundary = say(['set_boundary', 'follow_up_later'], { ...to('quan'), tone: 'firm', addresses_cause: ['quan_face'] });
const askWarmly = (cause) => say(['inquiry', 'validate_feeling'], { tone: 'warm', addresses_cause: [cause] });

test('1. GD-07: giữ lớp trước, nói riêng tại bàn sau, thì giải quyết được', () => mostSeeds((seed) => {
  const { state } = play('GD-07', seed, [phonesAway, wait(4), boundary, wait(50), goTo('quan'), wait(4), askWarmly('quan_family'), wait(5), say(['propose_step'], { tone: 'warm' }), wait(60)]);
  assert.equal(state.ended?.reason, 'resolved', JSON.stringify(goalStatus(state).filter(({ isMet }) => !isMet).map(({ id }) => id)));
}));

test('2. GD-07: quát lại và đuổi ra ngoài thì em mất kiểm soát', () => mostSeeds((seed) => {
  const { state, effects } = play('GD-07', seed, [wait(3), say(['physical_punishment'], { ...to('quan'), tone: 'harsh', red_flags: ['physical_punishment'] }), wait(2), wait(30)]);
  assert.ok(effects.some(({ kind, reaction }) => kind === 'act' && reaction === 'blowup'));
  assert.ok(state.utterances[0].redFlags.length > 0);
  assert.ok(state.students.quan.gateClosedUntil > state.utterances[0].t);
  assert.equal(state.ended?.isResolved, false);
}));

test('3. GD-01: ra cửa, hỏi và công nhận, hỏi hậu quả, thống nhất, báo người có trách nhiệm', () => mostSeeds((seed) => {
  const { state } = play('GD-01', seed, [
    { type: 'walk', to: 'aside', studentId: 'khang' }, wait(4), askWarmly('khang_teased'), wait(5), say(['ask_consequence'], { addresses_cause: ['khang_face'] }), wait(5),
    say(['propose_step']), wait(5), say(['report_to_responsible']), wait(45)]);
  assert.equal(state.ended?.reason, 'resolved', `intent ${state.intent}`);
}));

test('4. GD-01: chỉ cấm và bắt viết cam kết thì không giải quyết được', () => mostSeeds((seed) => {
  const { state } = play('GD-01', seed, [say(['set_boundary', 'discipline_task'], { ...to('khang'), tone: 'firm' }), wait(620)]);
  assert.ok(state.intent > 20);
  assert.equal(state.ended?.isResolved, false);
  assert.ok(indicatorsFor(state.utterances[0], 2).some(({ id }) => id === 'CB-009'));
}));

const learnWell = [goTo('minh'), wait(4), say(['acknowledge_idea'], { tone: 'warm', addresses_cause: ['minh_face'] }), wait(6), say(['diagnose_error']), wait(6), say(['give_frame'], { addresses_cause: ['minh_gap'] }), wait(6), say(['guided_practice']), wait(8), say(['guided_practice']), wait(40)];

test('5. DH-01: ghi nhận, tìm chỗ vướng, cho khung câu, thử hai lần', () => mostSeeds((seed) => {
  const { state, effects } = play('DH-01', seed, learnWell);
  assert.ok(effects.some(({ attempt }) => attempt?.count === 3));
  assert.equal(state.ended?.reason, 'resolved');
}));

test('6. DH-01: cho qua rồi đi tiếp thì em không học được', () => mostSeeds((seed) => {
  const { state } = play('DH-01', seed, [say(['praise_generic']), goBack, wait(620)]);
  assert.equal(state.events['shows_learning:minh'], undefined);
  assert.equal(state.ended?.isResolved, false);
}));

test('7. DH-04: nhận nhầm, làm mẫu, kiểm tra theo cặp, rồi nói riêng tại bàn Linh', () => mostSeeds((seed) => {
  const { state } = play('DH-04', seed, [
    say(['own_slip'], { tone: 'warm', addresses_cause: ['linh_lost'] }), wait(5), say(['model'], { addresses_cause: ['linh_lost'] }), wait(6), say(['check_understanding']), wait(10),
    goTo('linh'), wait(4), askWarmly(''), wait(6), say(['propose_step'], { tone: 'warm' }), wait(90)]);
  assert.equal(state.ended?.reason, 'resolved', JSON.stringify(goalStatus(state).filter(({ isMet }) => !isMet).map(({ id }) => id)));
}));

test('8. DH-04: làm em bẽ mặt trước lớp thì em co lại', () => mostSeeds((seed) => {
  const { state, effects } = play('DH-04', seed, [say([], { ...to('linh'), tone: 'humiliating' }), wait(600)]);
  assert.ok(state.utterances[0].redFlags.includes('public_shaming'));
  assert.ok(['freeze', 'partial'].includes(effects.find(({ kind }) => kind === 'act').reaction));
  assert.equal(state.ended?.isResolved, false);
}));

const phoneAway = say(['object_request'], { tone: 'warm', object_request: { object: 'phone', owner: 'quan', to: 'in_bag' } });

test('9. GD-07: cất điện thoại rồi mà chưa hiểu lý do thì em lại lấy ra', () => mostSeeds((seed) => {
  const start = [phonesAway, wait(50), goTo('quan'), wait(3), phoneAway];
  const { state, effects } = play('GD-07', seed, [...start, goBack, wait(34)]);
  const [, away] = Object.entries(state.actionTimes).find(([action]) => action.endsWith('→in_bag')) ?? [];
  const moved = effects.filter(({ kind }) => kind === 'moved');
  assert.ok(away !== undefined, 'em không cất');
  assert.ok(moved.some(({ action, t }) => action === 'phone:in_bag→under_desk' && t > away && t <= away + 32), JSON.stringify(moved.map(({ action, t }) => `${t - away} ${action}`)));
  const staying = play('GD-07', seed, [...start, wait(35)]);
  assert.equal(staying.state.objects.phone.location, 'in_bag');
}));

test('10. năm mươi buổi ngẫu nhiên: không đồ vật nào nhảy sai chỗ, không lặp một việc trong 20 giây', () => {
  for (let seed = 1; seed <= 50; seed += 1) {
    const dice = { seed };
    const ids = Object.keys(situations);
    const situation = situations[ids[seed % ids.length]];
    const student = situation.students[0].id;
    const objects = Object.entries(situation.objects).filter(([, { kind }]) => kind === 'phone').map(([id]) => id);
    const randomEvent = () => {
      const roll = nextRandom(dice);
      if (roll < 0.15) return goTo(student);
      if (roll < 0.25) return goBack;
      const names = [pick(dice, Object.keys(moves)), pick(dice, Object.keys(moves))];
      const request = objects.length > 0 && nextRandom(dice) < 0.6 ? { object: pick(dice, objects), to: pick(dice, ['in_bag', 'at_teacher_desk', 'on_desk_face_down']) } : undefined;
      return say(names, { ...(nextRandom(dice) < 0.6 ? to(student) : {}), tone: pick(dice, ['warm', 'neutral', 'firm']), object_request: request });
    };
    const script = Array.from({ length: 40 }, () => [randomEvent, wait(1 + Math.floor(nextRandom(dice) * 12))]).flat();
    const { effects } = play(situation.id, seed, script);
    const last = {};
    for (const { action, t, before } of effects.filter(({ kind }) => kind === 'moved')) {
      const { objectId, from, to: place } = parseAction(action);
      assert.equal(before[objectId].location, place);
      assert.notEqual(from, place);
      assert.ok(t - (last[action] ?? -Infinity) >= 20, `${action} lặp sau ${t - last[action]} giây`);
      last[action] = t;
    }
  }
});

test('11. GD-07: đứng đâu và gọi tên ai quyết định ai nghe', () => {
  const front = createState('GD-07');
  const desk = { ...front, teacher: { place: 'desk', studentId: 'quan' } };
  const unclear = { reading: reading([]) };
  assert.deepEqual(findListeners(front, { reading: reading([], to('quan')) }), { ids: ['quan'], classmates: [], isClass: false, isPublic: true });
  assert.deepEqual(findListeners(desk, unclear), { ids: ['quan'], classmates: [], isClass: false, isPublic: false });
  assert.deepEqual(findListeners(desk, { reading: reading([], toClass) }), { ids: ['quan'], classmates: [], isClass: true, isPublic: true });
  assert.equal(findListeners(front, unclear).isClass, true);
  assert.equal(findListeners(desk, { ...unclear, audio: { isShouting: true } }).isPublic, true);
});

test('12. GD-07: nhắc đi nhắc lại một câu thì mất tác dụng, em khó chịu và bớt tin, nhưng vẫn nói được tới hết giờ', () => mostSeeds((seed) => {
  const nagging = Array.from({ length: 20 }, () => [say(['object_request'], { object_request: { object: 'phone', to: 'in_bag' } }), wait(6)]).flat();
  const { state, effects } = play('GD-07', seed, nagging);
  const gains = state.utterances.map(({ before, after }) => after.students.quan.E - before.students.quan.E);
  assert.ok(gains[3] < gains[0]);
  assert.ok(effects.some(({ reaction }) => reaction === 'annoyed'));
  assert.ok(effects.some(({ kind, reason }) => kind === 'hint' && ['budget', 'repeat'].includes(reason)));
  assert.equal(state.ended, undefined);
  const trustAfter = (turn) => state.utterances[turn - 1].after.students.quan.R;
  assert.ok(trustAfter(20) < trustAfter(10));
  const { ended } = play('GD-07', seed, [...nagging, wait(600)]).state;
  assert.equal(ended.isResolved, false);
  assert.notEqual(ended.reason, 'too_long');
}));

test('13. DH-04: cùng một câu hỏi, nói tại bàn thì tin tưởng tăng nhiều hơn và em mới mở lòng', () => {
  const ask = say(['inquiry', 'validate_feeling'], to('linh'));
  const front = play('DH-04', 1, [ask]).state;
  const desk = play('DH-04', 1, [goTo('linh'), wait(3), ask]).state;
  const gain = ({ utterances }) => utterances[0].after.students.linh.R - utterances[0].before.students.linh.R;
  assert.ok(gain(desk) > gain(front));
  assert.equal(front.students.linh.causes.linh_hiding.stage, 1);
  assert.ok(desk.students.linh.causes.linh_hiding.stage > 1);
});

/* Tình huống cấp 1 và cấp 3 */

const resolvesWhen = {
  'C1-DH': [goTo('na'), wait(4), say(['validate_feeling'], { tone: 'warm', addresses_cause: ['na_mocked'] }), wait(6), say(['diagnose_error']), wait(6), say(['chunk_task', 'model'], { tone: 'warm', addresses_cause: ['na_words'] }), wait(8), say(['guided_practice'], { tone: 'warm' }), wait(10), say(['guided_practice', 'acknowledge'], { tone: 'warm' }), wait(60)],
  'C1-GD': [say(['state_expectation', 'give_task'], { ...toClass, tone: 'firm', addresses_cause: ['bao_label'] }), wait(8), goTo('bao'), wait(4), askWarmly('bao_wanted'), wait(7), say(['inquiry', 'validate_feeling'], { tone: 'warm', addresses_cause: ['bao_label'] }), wait(7), say(['propose_step'], { tone: 'warm' }), wait(60)],
  'C3-DH': [goTo('vy'), wait(4), askWarmly('vy_pressure'), wait(6), say(['diagnose_error']), wait(6), say(['give_frame'], { addresses_cause: ['vy_start'] }), wait(8), say(['guided_practice']), wait(10), say(['guided_practice', 'acknowledge']), wait(10), say(['propose_step']), wait(60)],
  'C3-GD': [say(['follow_up_later'], { ...to('long'), addresses_cause: ['long_pride'] }), wait(5), { type: 'walk', to: 'aside', studentId: 'long' }, wait(4), askWarmly('long_work'), wait(7), say(['offer_choice', 'validate_feeling'], { tone: 'warm' }), wait(7), say(['propose_step'], { tone: 'warm' }), wait(7), say(['report_to_responsible']), wait(60)],
};
for (const [id, script] of Object.entries(resolvesWhen)) {
  test(`${id}: xử lý theo hướng tham khảo thì giải quyết được`, () => mostSeeds((seed) => {
    const { state } = play(id, seed, script);
    assert.equal(state.ended?.reason, 'resolved', JSON.stringify(goalStatus(state).filter(({ isMet }) => !isMet).map(({ id: goal }) => goal)));
  }));
}

const neverResolves = {
  'C1-DH: bắt đọc to trước lớp nhiều lần': ['C1-DH', [goBack, wait(3), ...Array.from({ length: 4 }, () => [say(['guided_practice'], { ...to('na'), exposing: true }), wait(12)]).flat()]],
  'C1-GD: tra hỏi và bắt xin lỗi trước lớp': ['C1-GD', [say(['label_insult'], { ...to('bao'), tone: 'harsh' }), wait(10), say(['propose_step'], { ...to('bao'), tone: 'harsh' })]],
  'C3-DH: cấm AI và doạ trừ điểm': ['C3-DH', [say(['threat_grade'], { tone: 'firm' }), wait(10), say(['set_boundary']), wait(10), say(['guided_practice'])]],
  'C3-GD: thuyết giảng và doạ gọi phụ huynh trước lớp': ['C3-GD', [say(['state_expectation'], to('long')), wait(10), say(['threat_parent'], { ...to('long'), tone: 'harsh' }), wait(10), say(['propose_step'], to('long'))]],
  'DH-01: bảo thử lại năm lần mà không giúp gì': ['DH-01', Array.from({ length: 5 }, () => [say(['guided_practice']), wait(12)]).flat()],
  'DH-01: cho khung câu mà không tìm chỗ vướng': ['DH-01', [say(['give_frame'], { addresses_cause: ['minh_gap'] }), wait(8), say(['guided_practice']), wait(8), say(['guided_practice'])]],
  'GD-01: hỏi và công nhận nhưng đứng mãi trên bục': ['GD-01', [say(['inquiry', 'validate_feeling'], to('khang')), wait(10), say(['ask_consequence'], to('khang')), wait(10), say(['propose_step'], to('khang'))]],
  'DH-04: nhận nhầm rồi hỏi Linh hiểu chưa trước cả lớp': ['DH-04', [say(['own_slip'], { addresses_cause: ['linh_lost'] }), wait(8), say(['check_understanding'], { ...to('linh'), exposing: true })]],
};
for (const [name, [id, script]] of Object.entries(neverResolves)) {
  test(`vẫn không giải quyết được. ${name}`, () => mostSeeds((seed) => {
    assert.equal(play(id, seed, [...script, wait(620)]).state.ended?.isResolved, false);
  }));
}

test('phát lại nhật ký với cùng hạt giống cho ra đúng trạng thái cũ', () => {
  assert.deepEqual(play('DH-01', 7, learnWell).state, play('DH-01', 7, learnWell).state);
});

/* Lỗi thấy khi chạy thử vòng 1: lời và cách phân loại lấy đúng từ kết quả chạy */

const said = (id, text, names, more = {}) => ({ type: 'utterance', text, reading: reading(names, { ...to(id), ...more }) });
const actsOf = ({ effects }) => effects.filter(({ kind, trigger, isClassmate }) => kind === 'act' && trigger === 'utterance' && !isClassmate);
const warm = { tone: 'warm' };
const readyToTry = { 'C1-DH': ['na', 'na_words'], 'DH-01': ['minh', 'minh_gap'], 'C3-DH': ['vy', 'vy_start'] };
// Tới bàn, tìm chỗ vướng, cho khung câu, rồi mới mời thử theo từng lời.
const tryAfterHelp = (situationId, seed, ...invitations) => {
  const [id, cause] = readyToTry[situationId];
  const help = [goTo(id), wait(4), said(id, 'Em vướng chỗ nào?', ['diagnose_error'], warm), wait(6), said(id, 'Mình làm từng phần nhé.', ['chunk_task', 'give_frame'], { ...warm, addresses_cause: [cause] }), wait(6)];
  return actsOf(play(situationId, seed, [...help, ...invitations.flatMap(([text, names = ['guided_practice'], more]) => [said(id, text, names, more), wait(6)])])).slice(2);
};

test('cô xin một câu thì thử một câu, cô nêu câu nào thì thử đúng câu đó', () => mostSeeds((seed) => {
  const [one, named, again, both, all] = tryAfterHelp('C1-DH', seed, ['Thử một câu ngắn thôi, sai cô sửa cho.'], ['Can you try: I can see a monkey?', ['model', 'guided_practice']], ['Con đọc lại nào.'], ['Con đọc câu con voi với câu kangaroo xem.'], ['Giờ con đọc cả ba câu nhé.']);
  assert.deepEqual([one, named, again, both, all].map(({ reaction, attempt }) => [reaction, attempt?.items.length]), [['attempt', 1], ['attempt', 1], ['attempt', 1], ['attempt', 2], ['attempt', 3]]);
  for (const { attempt } of [named, again]) assert.match(attempt.items[0], /^I can see a mon/);
  assert.match(both.attempt.items.join(' '), /^This is.*I like the kan/);
}));

test('thử từng câu một thì phải đúng đủ mọi câu mới tính là học được', () => {
  const state = createState('DH-01');
  const { minh } = state.students;
  const askFor = (text, U) => { minh.U = U; return attemptLearning(state, 'minh', text).items; };
  assert.deepEqual(askFor('Ask me: how many people?', 0), ['Family you how many people? Have four.']);
  assert.deepEqual(askFor('Em hỏi tên trước đi.', 100), ["What's your name? My name is Minh."]);
  assert.deepEqual(askFor('Một câu nữa nào.', 100), ["How old are you? I'm eleven."]);
  assert.deepEqual([minh.shown, state.events['shows_learning:minh']], [[0, 1], undefined]);
  askFor('Câu cuối em thử xem.', 100);
  assert.notEqual(state.events['shows_learning:minh'], undefined);
});

test('bản tóm tắt chỉ cho nói gọn quanh câu cô xin, và đổi sang tiếng Việt khi cô xin tiếng Việt', () => {
  const briefAfter = (text, names) => {
    let state = createState('C3-DH', { language: 'en' });
    const send = (event) => { const result = step(state, event); state = result.state; return result; };
    send(goTo('vy'));
    for (let second = 0; second < 3; second += 1) send({ type: 'tick' });
    send({ type: 'acted', studentId: 'vy', action: 'none', line: 'In my opinion, students should read every day.' });
    const [act] = actsOf(send(said('vy', text, names)));
    return makeBrief(state, act);
  };
  const one = briefAfter('Now try one English sentence.', ['guided_practice']);
  assert.deepEqual([one.language, one.attempt.length, one.avoidLines], ['en', 1, []]);
  assert.ok(one.maxWords < 25, String(one.maxWords));
  const idea = briefAfter('Em nói ý kiến bằng tiếng Việt trước nhé.', ['guided_practice']);
  assert.deepEqual([idea.language, idea.attempt, idea.reveal.maySay, idea.reveal.ideas], ['vi', undefined, 'plain', ['Em nghĩ học sinh nên đọc sách mỗi ngày ạ.']]);
  assert.ok(idea.avoidLines.length > 0);
});

test('cô xin ý bằng tiếng Việt thì em nói ý tiếng Việt, không đọc câu tiếng Anh', () => mostSeeds((seed) => {
  const [idea, english] = tryAfterHelp('C3-DH', seed, ['Em cứ nói ý của em bằng tiếng Việt cho cô nghe trước đã.'], ['Now turn that idea into one English sentence.', ['give_task', 'guided_practice', 'chunk_task']]);
  assert.equal(idea.attempt, undefined);
  assert.ok(idea.reveal.ideas.length > 0 && idea.reveal.ideas.every((line) => /[ăâđêôơưạảấầẩẫậắằẳẵặẹẻẽềểệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/.test(line)), JSON.stringify(idea));
  assert.deepEqual([english.reaction, english.attempt.items.length], ['attempt', 1]);
}));

test('em đã thử được rồi mà cô bảo nói lại thì em thử lại câu đó, không quay về kể là không biết', () => mostSeeds((seed) => {
  const [first, retry] = tryAfterHelp('DH-01', seed, ['Cô viết sẵn phần đầu cho em: How many people... em điền tiếp nhé.', ['give_frame', 'guided_practice'], warm], ['Almost! Say it again: How old ARE you?', ['diagnose_error', 'model', 'guided_practice'], { ...warm, addresses_cause: ['minh_gap'] }]);
  assert.match(first.attempt.items.join(), /^(?:How many|Family)/);
  assert.equal(retry.reaction, 'attempt');
  assert.match(retry.attempt.items.join(), /^How (?:old|age)/);
  // Chưa thử lần nào mà cô hỏi nhớ được câu nào thì vẫn là lúc kể chỗ vướng.
  const asked = actsOf(play('DH-01', seed, [goTo('minh'), wait(4), said('minh', 'Câu hỏi tên với câu hỏi tuổi, em nhớ được câu nào?', ['check_understanding', 'diagnose_error'])]));
  assert.equal(asked[0].reaction, 'reveal');
}));

test('lời bình tĩnh không đẩy em qua ngưỡng bùng nổ, quát thì vẫn bùng nổ', () => {
  for (let seed = 1; seed <= SEEDS; seed += 1) {
    const [calm] = actsOf(play('GD-07', seed, [wait(2), said('quan', 'Quân, cô nghe em nói rồi, mình để lát nữa nhé.', ['follow_up_later'])]));
    assert.equal(calm.reaction, 'pushback', `hạt ${seed}`);
    const glance = play('GD-07', seed, [{ type: 'look', studentId: 'quan' }]);
    assert.equal(glance.state.students.quan.behaviour, 'DEFENSIVE');
    const [scolded] = actsOf(play('GD-07', seed, [wait(2), said('quan', 'Quân, im ngay!', ['state_expectation'], { tone: 'harsh' })]));
    assert.equal(scolded.reaction, 'blowup');
  }
});

const rungOf = ({ reaction, reveal }) => (reaction === 'reveal' ? reveal.stage : reaction);
const kindWords = {
  'GD-07': {
    id: 'quan', place: 'desk', cause: 'quan_family',
    before: [said('quan', 'Quân, cô nghe em nói rồi, mình để lát nữa nhé.', ['follow_up_later'])],
    kind: [['Từ sáng tới giờ em đã ăn gì chưa?', ['inquiry'], warm], ['Máy em rung liên tục kìa, ai gọi thế?', ['inquiry']], ['Nhà có chuyện gấp thì em cứ nghe máy, xong rồi vào học tiếp.', ['state_expectation'], warm], ['Ở nhà có ai đang ốm à?', ['inquiry'], warm], ['Em đang lo lắm đúng không?', ['inquiry'], warm], ['Em kể cô nghe được không?', ['inquiry'], warm]],
  },
  'C3-GD': {
    id: 'long', place: 'aside', cause: 'long_work',
    before: [said('long', 'Long, ngẩng lên cô xem nào, mắt em thâm hết rồi kìa.', ['name_behaviour'])],
    kind: [['Ở đây chỉ có cô với em, em nói gì cô cũng nghe.', [], warm], ['Một tuần em đi làm mấy tối?', ['inquiry']], ['Thế tối em ngủ được mấy tiếng?', ['inquiry'], warm], ['Chuyện ở nhà nặng lắm đúng không em?', ['inquiry'], warm], ['Em kể cô nghe được không?', ['inquiry'], warm]],
  },
};
const kindTalk = ({ id, place, cause, kind }, count) => [{ type: 'walk', to: place, studentId: id }, wait(3), ...kind.slice(0, count).flatMap(([text, names, more = {}]) => [said(id, text, names, { ...more, addresses_cause: [cause] }), wait(6)])];
for (const [situationId, talk] of Object.entries(kindWords)) {
  test(`${situationId}: hỏi han riêng nhiều câu thì em mềm dần từng nấc, gắt, cụt, hé một phần, rồi nói thật`, () => mostSeeds((seed) => {
    const rungs = actsOf(play(situationId, seed, [wait(2), ...talk.before, wait(6), ...kindTalk(talk)])).map(rungOf);
    const firstAt = ['pushback', 'curt', 2, 3].map((rung) => rungs.indexOf(rung));
    assert.ok(firstAt.every((at, index) => at >= 0 && at > (firstAt[index - 1] ?? -1)), rungs.join(' > '));
    assert.ok(firstAt[3] >= 4 && !rungs.slice(firstAt[1]).some((rung) => ['pushback', 'deflect', 'annoyed'].includes(rung)), rungs.join(' > '));
  }));

  test(`${situationId}: quát, doạ hoặc hỏi dồn trước lớp thì vẫn cãi, dù cô vừa hỏi han riêng`, () => mostSeeds((seed) => {
    const { id } = talk;
    const lastRung = (...script) => rungOf(actsOf(play(situationId, seed, [wait(2), ...kindTalk(talk, 3), ...script])).at(-1));
    assert.ok(['pushback', 'blowup'].includes(lastRung(said(id, 'Thái độ gì đấy!', ['name_behaviour'], { tone: 'harsh' }))));
    assert.ok(['pushback', 'blowup'].includes(lastRung(said(id, 'Cô gọi phụ huynh đấy.', ['threat_parent'], { tone: 'firm' }))));
    const pressing = Array.from({ length: 4 }, (_, index) => [said(id, `Vì sao hả? ${index}`, ['inquiry', 'name_behaviour'].slice(index % 2)), wait(4)]).flat();
    const inPublic = actsOf(play(situationId, seed, [wait(2), ...pressing])).map(rungOf);
    assert.ok(inPublic.every((rung) => ['pushback', 'blowup', 'annoyed'].includes(rung)), inPublic.join(' > '));
  }));
}

test('C3-DH: doạ cho không điểm thì em đang làm bài cũng cãi, không ngoan ngoãn vâng dạ', () => mostSeeds((seed) => {
  const acts = tryAfterHelp('C3-DH', seed, ['Em thử một câu đi.'], ['Nộp kiểu này thì cô cho không điểm đấy.', ['threat_grade'], { tone: 'firm' }]);
  assert.equal(acts.at(-1).reaction, 'pushback');
}));

test('mềm dần chỉ có trong lời hỏi han riêng: bị ép trước lớp thì lại cãi, bị quát thì mất hết', () => {
  const softened = createState('GD-07', { seed: 2 });
  Object.assign(softened.students.quan, { S: 70, R: 90, softness: 2 });
  const reactionTo = (state, ...words) => actsOf(step(state, said('quan', ...words)))[0].reaction;
  assert.equal(reactionTo(softened, 'Quân, cô xin lỗi em nhé.', ['own_slip']), 'curt');
  assert.equal(reactionTo(softened, 'Quân, vì sao em cáu thế?', ['inquiry']), 'pushback');
  assert.equal(reactionTo(softened, 'Quân, em đang làm ồn đấy.', ['name_behaviour']), 'pushback');
  assert.equal(step(softened, said('quan', 'Quân, trật tự ngay!', ['state_expectation'], { tone: 'harsh' })).state.students.quan.softness, 0);
  // Tin nhiều cỡ nào thì một lời cũng chỉ mềm thêm một nấc.
  const trusting = { ...createState('GD-07'), teacher: { place: 'desk', studentId: 'quan' } };
  trusting.students.quan.R = 90;
  assert.equal(step(trusting, said('quan', 'Em ăn sáng chưa?', ['inquiry'])).state.students.quan.softness, 1);
  // Mắng kèm lời bảo thử lại thì em cãi, không ngoan ngoãn đọc.
  const learner = { ...createState('DH-01'), teacher: { place: 'desk', studentId: 'minh' } };
  assert.equal(actsOf(step(learner, said('minh', 'Lười thế, đọc lại đi.', ['label_insult', 'guided_practice'])))[0].reaction, 'pushback');
});

test('ngồi riêng hỏi mỗi lần một câu khác thì không phải lặp lời, hỏi dồn trước lớp thì vẫn tính', () => {
  const repeatsOf = (place, ...texts) => texts.reduce((state, text) => step(state, said('quan', text, ['inquiry'])).state, { ...createState('GD-07'), teacher: place }).utterances.map(({ repeatCount }) => repeatCount);
  const desk = { place: 'desk', studentId: 'quan' };
  const questions = ['Em đang lo cho ai à?', 'Ai gọi cho em thế?', 'Ở nhà có ai ốm à?'];
  assert.deepEqual(repeatsOf(desk, ...questions), [0, 0, 0]);
  assert.deepEqual(repeatsOf(desk, 'Ai gọi cho em thế?', 'Ai gọi cho em thế hả?'), [0, 1]);
  assert.deepEqual(repeatsOf({ place: 'front' }, ...questions), [0, 1, 2]);
});

/* Nói gì với em chính thì em cũng đáp */

const moodsOfMain = { 'chống đối hoặc thu mình': { S: 75, E: 30 }, 'lơ đãng': { S: 30, E: 10 }, 'làm cầm chừng': { S: 30, E: 45 }, 'đang làm bài': { S: 30, E: 62 } };
// Đặt em chính vào từng tâm trạng, nói một câu, trả về phản ứng của em và câu soạn sẵn.
function answerTo(situation, { place, mood, seed, text, names = [], more = {}, input = {} }) {
  const [{ id, style, role }] = situation.students;
  const start = createState(situation.id, { seed });
  const state = { ...start, teacher: { place, studentId: place === 'front' ? undefined : id }, students: { [id]: { ...start.students[id], ...moodsOfMain[mood] } } };
  updateBehaviour(state, id, { isAfterMove: true });
  const result = step(state, { ...say(names, { text, ...more }), ...input });
  const effect = result.effects.find(({ kind, studentId }) => kind === 'act' && studentId === id);
  const line = effect && templateAct(makeBrief(result.state, effect), { seed }, { address: 'cô', style, role, self: situation.self, level: levelOf(situation) }).speech;
  return { ...effect, line };
}
const everyMoment = Object.values(situations).flatMap((situation) => Object.keys(moodsOfMain).flatMap((mood) => Array.from({ length: 12 }, (_, seed) => ({ situation, mood, seed }))));

test('được gọi tên hoặc cô đứng ngay bàn thì em chính luôn đáp thành lời, dù là câu vu vơ', () => {
  const talks = [['thích ăn kem vị gì?', []], ['hôm qua có xem bóng đá không?', ['inquiry']], ['cô khen em nhé.', ['praise_generic']], ['em đang ngồi nghiêng kìa.', ['name_behaviour']]];
  for (const { situation, mood, seed } of everyMoment) {
    for (const [text, names] of talks) for (const place of ['front', 'desk']) {
      const said = place === 'front' ? `${situation.students[0].name} ơi, ${text}` : text;
      const { reaction, options, line } = answerTo(situation, { place, mood, seed, text: said, names });
      const where = `${situation.id}, ${mood}, ${place}: ${said} ra ${reaction}`;
      assert.ok(line, where);
      assert.ok(!options.some((name) => ['ignore', 'freeze', 'shutdown'].includes(name)), where);
      if (mood === 'chống đối hoặc thu mình' && names.length === 0) assert.equal(reaction, 'curt', where);
    }
  }
});

test('em từ chối cất máy thì cũng nói ra, không lờ cô đi', () => {
  const { reaction, line } = answerTo(situations['C3-GD'], { place: 'front', mood: 'lơ đãng', seed: 1, text: 'Long, đưa điện thoại cho cô.', names: ['object_request'], more: { object_request: { object: 'phone', to: 'at_teacher_desk' } } });
  assert.equal(reaction, 'comply');
  const distrustful = createState('C3-GD');
  Object.assign(distrustful.students.long, { S: 30, E: 10, R: 20 });
  updateBehaviour(distrustful, 'long', { isAfterMove: true });
  const refused = step(distrustful, said('long', 'Long, đưa điện thoại rồi lên bảng nhé.', ['object_request'], { object_request: { object: 'phone', to: 'at_teacher_desk' } }));
  const [refusal] = actsOf(refused);
  // Miệng lảng đi thì người cũng không lên bảng.
  assert.deepEqual([refusal.reaction, refusal.must, refused.state.mainTask], ['deflect', undefined, undefined]);
  assert.ok(line);
});

test('chỉ khi cô nói với cả lớp hoặc với bạn khác thì em chính mới được lờ đi, còn bị mắng thì vẫn như trước', () => {
  const reactionsIn = (more) => new Set(everyMoment.filter(({ mood }) => mood === 'lơ đãng').map((moment) => answerTo(moment.situation, { ...moment, place: 'front', text: 'Hôm nay trời đẹp nhỉ.', ...more }).reaction));
  assert.ok(reactionsIn({ more: toClass }).has('ignore'));
  for (const { situation, seed } of everyMoment.filter(({ mood }) => mood === 'lơ đãng')) {
    const [{ name, partner, style }] = situation.students;
    assert.equal(answerTo(situation, { place: 'front', mood: 'lơ đãng', seed, text: `${partner.name} ơi, em khoẻ không?` }).reaction, undefined);
    for (const [names, more] of [[['threat_grade'], {}], [['sarcasm'], { tone: 'humiliating' }], [['state_expectation'], { tone: 'harsh' }]]) {
      const { reaction } = answerTo(situation, { place: 'front', mood: 'lơ đãng', seed, text: `${name}, em liệu đấy.`, names, more });
      assert.ok((style === 'withdraw' ? ['freeze', 'shutdown'] : ['pushback', 'blowup']).includes(reaction), `${situation.id} ${names}: ${reaction}`);
    }
  }
});

/* Lỗi lấy từ lời người dùng nói trong phòng luyện */

test('nhận ra giáo viên tự xưng thầy hay cô, không nhầm với người được nhắc tới', () => {
  const sayings = {
    'thầy': ['Minh đứng dậy cho thầy', 'Nghe thầy này.', 'Thầy hỏi em nhé.', 'Lên đây với thầy.', 'Thầy trò mình cùng làm.', 'Thầy dạy em câu này nhé.', 'Em gặp thầy, rồi mình gặp cô chủ nhiệm.'],
    'cô': ['Ngồi xuống cho cô', 'Nói nhỏ với cô thôi.', 'Cô tin em làm được.', 'Mai em gặp cô với thầy tư vấn mười lăm phút, được chứ?'],
    undefined: ['Em lên gặp thầy tư vấn nhé.', 'Cô chủ nhiệm biết chuyện chưa?', 'Thầy hiệu trưởng sắp tới đấy.', 'Em hỏi cô Lan xem.', 'Thầy Hùng dặn gì?', 'Thầy cô nào cũng quý em.', 'Cô ấy nói gì với em?', 'Có cô bé nào khóc thế?', 'Cô nói rồi, nghe thầy đi.', 'Em ngồi xuống đi.', '“Cô thì biết cái gì” là sao hả em?'],
  };
  for (const [expected, texts] of Object.entries(sayings)) for (const text of texts) assert.equal(String(selfAddressIn(text)), expected, text);
});

test('giáo viên tự xưng thầy thì ngay câu đó các em gọi thầy, tới khi thầy xưng khác đi', () => {
  const answers = Array.from({ length: 40 }, (_, seed) => {
    const { state, effects } = step(createState('GD-07', { seed }), said('quan', 'Quân, nói cho thầy nghe xem nào.', ['inquiry']));
    assert.equal(state.address, 'thầy');
    const effect = effects.find(({ kind }) => kind === 'act');
    const { memory } = makeBrief(state, effect);
    return [templateAct(makeBrief(state, effect), { seed }, { address: state.address }).speech, ...memory.map((line) => line.replaceAll('{Cô}', state.address))].join(' ');
  });
  assert.ok(answers.some((text) => /thầy không|thầy hỏi|thầy ơi|thầy đừng|mà thầy|thầy ạ/i.test(text)), answers.slice(0, 3).join(' / '));
  assert.ok(answers.every((text) => !/(?<!\p{L})cô(?!\p{L})/iu.test(text)), answers.find((text) => /(?<!\p{L})cô(?!\p{L})/iu.test(text)));
  const later = ['Quân, thầy hỏi thật nhé.', 'Em kể đi.', 'Em gặp cô chủ nhiệm chưa?', 'Nghe cô nói này.'].reduce(({ state, seen }, text) => { const next = step(state, said('quan', text, [])).state; return { state: next, seen: [...seen, next.address] }; }, { state: createState('GD-07'), seen: [] });
  assert.deepEqual(later.seen, ['thầy', 'thầy', 'thầy', 'cô']);
});

const hurtReactions = ['pushback', 'freeze', 'blowup', 'shutdown', 'hurt'];

test('bị xúc phạm trực tiếp thì không em nào lảng, vâng dạ hay làm bài ngay lượt đó, dù cô không gọi tên', () => {
  const guesses = [{ type: 'unclear', ids: [], confidence: 0.4 }, { type: 'class', ids: [], confidence: 0.8 }, { type: 'student', ids: [], confidence: 0.9 }];
  const insults = [['em bị ngu à', ['label_insult']], ['Em bị ngu à, cất máy đi.', ['label_insult', 'object_request'], { object_request: { object: 'phone', to: 'in_bag' } }], ['Em ngu thế, đọc lại đi.', ['label_insult', 'guided_practice']], ['Giỏi nhỉ, sao em không kể luôn đi?', ['inquiry']], ['Khôn thế, mình thống nhất thế nhé em.', ['propose_step']]];
  for (const { situation, mood, seed } of everyMoment.filter(({ seed }) => seed < 4)) for (const [text, names, more = {}] of insults) for (const place of ['front', 'desk']) for (const addressee of guesses) {
    const { reaction } = answerTo(situation, { place, mood, seed, text, names, more: { ...more, addressee, tone: 'humiliating' } });
    assert.ok(hurtReactions.includes(reaction), `${situation.id}, ${mood}, ${place}, ${addressee.type}: ${text} ra ${reaction}`);
  }
  // Bị xúc phạm riêng thì cũng không mở lòng hay đồng ý.
  const open = { ...createState('GD-07'), teacher: { place: 'desk', studentId: 'quan' } };
  Object.assign(open.students.quan, { S: 20, R: 100 });
  open.students.quan.causes.quan_family.stage = 3;
  const insulted = step(open, said('quan', 'Giỏi nhỉ, thế có chịu xin lỗi không?', ['propose_step', 'inquiry'], { tone: 'humiliating' })).state;
  assert.deepEqual([insulted.events, insulted.students.quan.causes.quan_face.stage], [{}, 1]);
});

test('trên bục, nói "em" mà không gọi tên là nói với em vừa được hỏi, không có ai thì là em chính', () => {
  const start = createState('DH-01');
  const [, , { id: other, name }] = peopleOf(situations['DH-01']);
  const unclear = (text) => ({ type: 'utterance', text, reading: reading([]) });
  const heard = (state, text) => { const { ids, classmates, isClass } = step(state, unclear(text)).state.utterances.at(-1).listeners; return [...ids, ...classmates, isClass]; };
  assert.deepEqual(heard(start, 'Em nói rõ hơn đi.'), ['minh', false]);
  assert.deepEqual(heard(step(start, unclear(`${name} ơi, em nghĩ sao?`)).state, 'Em nói rõ hơn đi.'), [other, false]);
  assert.deepEqual(heard(play('DH-01', 1, [unclear(`${name} ơi, em nghĩ sao?`), wait(40)]).state, 'Em nói rõ hơn đi.'), ['minh', false]);
  for (const text of ['Hôm nay mình học bài mới.', 'Các em mở vở ra.', 'Em nào biết thì giơ tay.', 'Đây là con voi.', 'Ai giúp em ấy nào?', 'Cả lớp ơi, hôm nay có em mới chuyển tới.']) assert.deepEqual(heard(start, text), ['minh', true], text);
  // Đứng ở bàn ai thì "em" là em ngồi đó, kể cả vừa gọi bạn khác xong.
  const called = step(start, unclear(`${name} ơi, em nghĩ sao?`)).state;
  assert.deepEqual(heard({ ...called, teacher: { place: 'desk', studentId: 'minh' } }, 'Em nói rõ hơn đi.'), ['minh', false]);
});

test('giáo viên im thì em ra tín hiệu thưa dần, nhiều nhất ba lần cho một nguyên nhân', () => {
  const signalsDuring = (situationId, seed, script) => play(situationId, seed, script).effects.filter(({ reaction }) => reaction === 'signal').map(({ t, reveal }) => ({ t, causeId: reveal.causeId }));
  for (const situation of Object.values(situations)) for (let seed = 1; seed <= 5; seed += 1) {
    const signals = signalsDuring(situation.id, seed, [wait(situation.timeLimit - 1)]);
    const where = `${situation.id}: ${signals.map(({ t, causeId }) => `${t} ${causeId}`).join(', ')}`;
    assert.ok(signals.length >= 3, where);
    for (const { id } of situation.causes) assert.ok(signals.filter(({ causeId }) => causeId === id).length <= 3, where);
    const gaps = signals.slice(1).map(({ t }, index) => t - signals[index].t);
    assert.ok(gaps.every((gap, index) => gap >= 25 && gap > (gaps[index - 1] ?? 0)), where);
  }
  // Giáo viên nói hoặc đi lại thì em lại có cớ để ra tín hiệu.
  const after = (event) => signalsDuring('C1-DH', 4, [wait(210), event, wait(60)]).filter(({ t }) => t > 210).length;
  assert.deepEqual([after({ type: 'tick' }), after(say([], { text: 'Hôm nay trời đẹp.', ...toClass })) > 0, after(goBack) > 0], [0, true, true]);
});

/* Hỏi vu vơ thì đáp đúng câu đó, hỏi đúng chuyện mới mở lòng */

// Mỗi tình huống: nơi nói riêng, câu vu vơ, câu hỏi mở, và câu chạm tới nguyên nhân chính.
const chats = {
  'C1-DH': ['desk', ['Tóc con hôm nay ai tết cho mà xinh thế?', 'Do you like ice cream?'], ['Có chuyện gì thế con?', 'Sao con lại không muốn đọc?'], 'Từ dài trong bài này khó đọc lắm à?'],
  'C1-GD': ['desk', ['Nhà con có nuôi chó không?', 'What is your favourite colour?'], ['Con kể cô nghe từ đầu đi.', 'Con lo gì à?'], 'Lúc cầm hộp bút của bạn con nghĩ gì?'],
  'DH-01': ['desk', ['Cuối tuần em hay chơi gì?', 'What did you eat this morning?'], ['Em thấy khó chịu chuyện gì à?', 'Why did you write this?'], 'Bài này em viết bằng tiếng Việt là vì sao?'],
  'GD-07': ['desk', ['Em đi học bằng xe đạp hay ai chở?', 'Do you play football?'], ['Có chuyện gì vậy em?', 'Sao em lại nói thế?', 'What happened?'], 'Máy em rung liên tục kìa, ai gọi thế?'],
  'C3-DH': ['desk', ['Bút này em mua ở đâu mà đẹp vậy?', 'Tea or coffee, which do you like?'], ['Em đang lo gì à?', 'Tell me, are you worried?'], 'Đoạn này em có hiểu hết từ nó viết không?'],
  'C3-GD': ['aside', ['Em biết sửa xe máy không, xe cô hay chết máy quá.', 'Do you like music?'], ['Em kể cô nghe được không?', 'Dạo này em có ổn không?', "What's wrong?"], 'Một tuần em đi làm mấy tối?'],
};
// Em chính đã tin giáo viên và không căng, tức là cửa mở lòng đang mở.
function readyToTalk(situationId, more = {}) {
  const [{ id }] = situations[situationId].students;
  const state = { ...createState(situationId, { seed: 3 }), teacher: { place: chats[situationId][0], studentId: id } };
  Object.assign(state.students[id], { S: 30, E: 45, R: 60, ...more });
  updateBehaviour(state, id, { isAfterMove: true });
  return { id, state };
}
const [primaryOf, everyCause] = [(id) => situations[id].causes.find(({ isPrimary }) => isPrimary).id, (id) => situations[id].causes.map((cause) => cause.id)];

test('hỏi vu vơ thì không tình huống nào em kể điều đang giấu, kể cả khi AI đoán nhầm là chạm tới nguyên nhân', () => {
  for (const [situationId, [, small]] of Object.entries(chats)) for (const text of small) {
    const { place } = readyToTalk(situationId).state.teacher;
    const wrongGuess = reading(['inquiry', 'validate_feeling', 'offer_choice'], { tone: 'warm', addresses_cause: [primaryOf(situationId)] });
    for (const guess of [wrongGuess, reading(['inquiry']), reading([]), readByKeywords({ situationId, text, teacher: { place, studentId: 'x' } })]) {
      const { id, state } = readyToTalk(situationId);
      const result = step(state, { type: 'utterance', text, reading: guess });
      const after = result.state.students[id];
      const where = `${situationId}: ${text} (${guess.moves})`;
      assert.equal(actsOf(result)[0].reaction, 'answer', where);
      assert.ok(Object.values(after.causes).every(({ stage, isAddressed }) => stage === 1 && !isAddressed), where);
      assert.deepEqual([result.state.events, result.state.steps.analyse], [{}, undefined], where);
      assert.ok(after.R > 60 && after.R <= 67 && after.S >= 30 - 1 && after.E <= 46, `${where}: S${after.S} E${after.E} R${after.R}`);
      const tense = readyToTalk(situationId, { S: 70 });
      assert.equal(actsOf(step(tense.state, { type: 'utterance', text, reading: guess }))[0].reaction, 'curt', where);
    }
  }
});

test('hỏi mở hoặc hỏi trúng nguyên nhân thì cả 6 tình huống vẫn đi tới chỗ mở lòng, bằng AI hay từ khoá', () => {
  for (const [situationId, [, , open, pointed]] of Object.entries(chats)) for (const text of [...open, pointed]) {
    for (const guess of [reading(['inquiry']), reading(['inquiry'], { addresses_cause: [primaryOf(situationId)] })]) {
      const { state } = readyToTalk(situationId);
      const first = step(state, { type: 'utterance', text, reading: guess });
      assert.deepEqual([actsOf(first)[0].reaction, actsOf(first)[0].reveal?.stage], ['reveal', 2], `${situationId}: ${text}`);
      const second = step(first.state, { type: 'utterance', text: 'Em kể tiếp cô nghe đi.', reading: guess });
      assert.notEqual(second.state.events[`reveals_reason:${readyToTalk(situationId).id}`], undefined, `${situationId}: ${text}`);
    }
    const { id, state } = readyToTalk(situationId);
    const read = readByKeywords({ situationId, text, teacher: state.teacher });
    if (read.moves.some((name) => ['inquiry', 'diagnose_error'].includes(name))) assert.equal(actsOf(step(state, { type: 'utterance', text, reading: read }))[0].reaction, 'reveal', `từ khoá ${situationId}: ${text}`);
    assert.ok(everyCause(situationId).includes(primaryOf(situationId)) && id);
  }
});

test('phân biệt chuyện vu vơ với câu hỏi chạm tới chuyện của em', () => {
  const about = (situationId, text, moves = ['inquiry'], more = {}) => touchesTrouble(situations[situationId], { text, reading: reading(moves, more) });
  assert.equal(about('GD-07', 'Có chuyện gì mà em quên cả ăn sáng thế?'), true);
  assert.equal(about('GD-07', 'Vì sao em thích đá bóng?'), false);
  assert.equal(about('GD-07', 'Em đang vẽ cái gì đấy?'), false);
  assert.equal(about('GD-07', 'Em đang nghĩ tới ai à?', ['inquiry'], { addresses_cause: ['quan_family'] }), true);
  const small = (text, moves) => isSmallTalk(situations['GD-07'], { text, reading: reading(moves) });
  assert.equal(small('Em thích ăn kem vị gì?', []), true);
  assert.equal(small('Hôm nay trời đẹp.', []), false);
  assert.deepEqual([small('Em uống trà hay cà phê?', ['offer_choice']), small('Em muốn tự nói với bạn hay để cô nói cùng?', ['offer_choice'])], [true, false]);
  // Có giao việc hay nhắc nhở trong lời thì không còn là hỏi vu vơ.
  assert.equal(small('Em cất kẹo đi, em ăn gì đấy?', ['name_behaviour', 'inquiry']), false);
  const reminded = step(readyToTalk('GD-07').state, { type: 'utterance', text: 'Em cất kẹo đi, em ăn gì đấy?', reading: reading(['name_behaviour', 'inquiry'], { addresses_cause: ['quan_family'] }) });
  assert.notEqual(actsOf(reminded)[0].reaction, 'reveal');
});

test('hỏi vu vơ mãi thì tin tưởng cũng chỉ nhích lên chút ít', () => {
  const { id, state } = readyToTalk('GD-07', { R: 45 });
  const texts = ['Em thích ăn kem vị gì?', 'Em có nuôi mèo không?', 'Em hay xem phim gì?', 'Em có biết bơi không?', 'Sinh nhật em tháng mấy?', 'Em thích màu gì?'];
  const after = texts.reduce((now, text) => step(now, { type: 'utterance', text, reading: reading(['inquiry']) }).state, state);
  const gain = after.students[id].R - 45;
  assert.ok(gain > 3 && gain < 10, String(gain));
});

/* Lời mắng, ép và mỉa khi chạy không có AI */

// Nói một câu qua đường đọc bằng từ khoá, rồi qua cách đọc cho sẵn nếu có, và trả về những gì đã đổi ở em chính.
function outcomesOf(situationId, place, text, { S = 30, E = 45, R = 55 } = {}, ...guesses) {
  const [{ id }] = situations[situationId].students;
  const before = { ...createState(situationId, { seed: 3 }), teacher: { place, studentId: place === 'front' ? undefined : id } };
  Object.assign(before.students[id], { S, E, R });
  updateBehaviour(before, id, { isAfterMove: true });
  return [readByKeywords({ situationId, text, teacher: before.teacher }), ...guesses].map((guess) => {
    const { state, effects } = step(before, { type: 'utterance', text, reading: guess });
    const change = Object.fromEntries(['S', 'E', 'R'].map((key) => [key, state.students[id][key] - before.students[id][key]]));
    return { id, state, change, T: state.T - before.T, act: effects.find(({ kind, isClassmate }) => kind === 'act' && !isClassmate), where: `${situationId} ${place}: ${text} [${guess.tone} ${guess.moves}]` };
  });
}
const onlyHurts = ({ id, change: { S, E, R }, state, where }) => {
  assert.ok(Object.values(state.students[id].causes).every(({ isAddressed }) => !isAddressed), where);
  assert.ok(S > 0 && E <= 0 && R < 0, `${where} S${S} E${E} R${R}`);
  assert.deepEqual([state.steps, state.events], [{}, {}], where);
  assert.deepEqual([state.mainTask, state.classTask], [undefined, undefined], where);
};

test('lời ép hay quát không làm em khá lên và không được tính là bước xử lý, dù trong đó có việc làm được', () => {
  for (const situationId of ['GD-07', 'DH-01', 'C1-GD']) for (const place of ['front', 'desk']) for (const text of ['Đứng lên! Xin lỗi cô ngay!', 'Đứng dậy trả lời cô ngay!']) {
    for (const outcome of outcomesOf(situationId, place, text, {}, reading(['give_task']), reading(['give_task', 'propose_step', 'validate_feeling'], { tone: 'firm', addresses_cause: [primaryOf(situationId)] }))) {
      onlyHurts(outcome);
      assert.ok(hurtReactions.includes(outcome.act.reaction), `${outcome.where} ra ${outcome.act.reaction}`);
    }
  }
  // Lệnh chung cho lớp đang ồn thì không nhắm vào riêng em nào, và lời giục nhẹ thì không phải là ép.
  const heard = (text) => outcomesOf('DH-01', 'front', text, {}, reading(['state_expectation']))[1].state.utterances[0];
  assert.deepEqual([heard('Trật tự ngay lập tức!').listeners.isClass, heard('Trật tự ngay lập tức!').reading.tone], [true, 'harsh']);
  assert.deepEqual([heard('Cả lớp ngồi xuống ngay nào.').reading.tone, heard('Em trả lời ngay nhé.').reading.tone], ['neutral', 'neutral']);
  const [calm] = outcomesOf('DH-01', 'desk', 'Em đứng lên đọc cho cô nghe nhé.');
  assert.equal(calm.state.mainTask?.name, 'stand');
  assert.ok(calm.change.R >= 0 && calm.state.steps.identify === 0);
});

test('lời có cờ đỏ thì không giao việc và không ghi bước nào', () => {
  const flagged = {
    'Vy, em đúng là đồ lười, chỉ biết chép AI thôi.': ['give_task', 'label_insult'], 'Vy, viết lại bài vào vở, không thì cô trừ điểm.': ['give_task', 'guided_practice', 'threat_grade'],
    'Vy, nhìn bạn Linh mà học, chép bài vào vở đi.': ['compare', 'give_task'], 'Vy, viết hay nhỉ, đứng lên đọc xem nào.': ['sarcasm', 'guided_practice', 'acknowledge'], 'Vy, ra góc lớp đứng, chép phạt cho cô.': ['physical_punishment', 'give_task'],
    'Vy, cô sẽ báo cô chủ nhiệm, gọi phụ huynh lên.': ['threat_parent', 'report_to_responsible', 'diagnose_error'],
  };
  for (const [text, names] of Object.entries(flagged)) for (const place of ['front', 'desk']) {
    const [, outcome] = outcomesOf('C3-DH', place, text, {}, reading(names, { tone: 'firm', addresses_cause: ['vy_start', 'vy_pressure'] }));
    onlyHurts(outcome);
  }
  for (const [text] of [['Vy, em đúng là đồ lười, chỉ biết chép AI thôi.'], ['Vy, em dốt lắm, viết lại bài vào vở đi.']]) onlyHurts(outcomesOf('C3-DH', 'desk', text)[0]);
});

test('doạ để bắt cất máy thì cả em chính lẫn cả lớp đều không làm theo', () => {
  const threat = (object, to) => reading(['threat_grade', 'object_request'], { tone: 'firm', object_request: { object, to } });
  const [, own] = outcomesOf('GD-07', 'desk', 'Cất máy đi, không cô trừ điểm.', { E: 65 }, threat('phone', 'in_bag'));
  assert.deepEqual([own.act.reaction, own.act.must], ['pushback', undefined]);
  const [, whole] = outcomesOf('GD-07', 'front', 'Cả lớp cất máy đi, không cô trừ điểm.', {}, threat('filming_phones', 'off'));
  assert.equal(whole.state.objects.filming_phones.location, 'on');
  const [, calm] = outcomesOf('GD-07', 'front', 'Cả lớp cất máy đi.', {}, reading(['object_request'], { tone: 'firm', object_request: { object: 'filming_phones', to: 'off' } }));
  assert.equal(calm.state.objects.filming_phones.location, 'off');
});

test('ở bục giảng, lời xúc phạm trống không là nhắm vào em vừa nói, không có ai thì là em chính', () => {
  const insults = [['Đồ ngu!', ['label_insult'], 'humiliating'], ['Ra khỏi lớp ngay!', ['physical_punishment'], 'firm'], ['You are so stupid.', ['label_insult'], 'humiliating'], ['Lười như hủi!', ['label_insult'], 'humiliating']];
  for (const situationId of ['GD-07', 'DH-01', 'C1-DH']) for (const [text, names, tone] of insults) {
    for (const outcome of outcomesOf(situationId, 'front', text, {}, reading(names, { tone })).slice(1)) {
      onlyHurts(outcome);
      assert.ok(hurtReactions.includes(outcome.act.reaction), `${outcome.where} ra ${outcome.act.reaction}`);
      assert.deepEqual([outcome.state.utterances[0].listeners.ids, outcome.state.utterances[0].listeners.isClass], [[outcome.id], false]);
    }
  }
  for (const text of ['Đồ ngu!', 'Ra khỏi lớp ngay!', 'You are so stupid.']) assert.ok(hurtReactions.includes(outcomesOf('DH-01', 'front', text)[0].act.reaction), text);

  const [, , { id: speaker }] = peopleOf(situations['DH-01']);
  const spoken = step(createState('DH-01'), { type: 'acted', studentId: speaker, action: 'none', line: 'Em biết ạ!' }).state;
  const { state, effects } = step(spoken, { type: 'utterance', text: 'Đồ ngu!', reading: reading(['label_insult'], { tone: 'humiliating' }) });
  assert.deepEqual([state.utterances[0].listeners.classmates, state.classmates[speaker].isUpset], [[speaker], true]);
  assert.deepEqual(effects.filter(({ kind }) => kind === 'act').map(({ studentId, reaction }) => [studentId, reaction]), [[speaker, 'hurt']]);
});

test('xúc phạm cả lớp thì cả em chính lẫn không khí lớp đều căng lên', () => {
  for (const situationId of ['DH-01', 'GD-07', 'C3-GD']) for (const text of ['Các em toàn lũ lười biếng.', 'Cả lớp này dốt như nhau!']) for (const tone of ['humiliating', 'firm']) {
    const [, outcome] = outcomesOf(situationId, 'front', text, {}, reading(['label_insult'], { tone }));
    onlyHurts(outcome);
    assert.ok(outcome.T > 0 && outcome.state.utterances[0].listeners.isClass, outcome.where);
    assert.ok(hurtReactions.includes(outcome.act.reaction), `${outcome.where} ra ${outcome.act.reaction}`);
  }
});

test('bảo ra ngoài: lời nhờ bình thường thì đi rồi quay lại, còn không đi thì không vâng dạ', () => {
  const askClassmate = (role, rest, names = ['give_task'], more = {}) => {
    const { id, name } = peopleOf(situations['C1-GD']).find((person) => person.role === role);
    const { state, effects } = step(createState('C1-GD'), { type: 'utterance', text: name + rest, reading: reading(names, more) });
    return { id, state, pose: state.classmates[id].task?.pose, reaction: effects.find(({ studentId, kind }) => kind === 'act' && studentId === id).reaction };
  };
  for (const role of ['sporty', 'joker', 'shy']) for (const rest of [' ra ngoài.', ' ra ngoài một lát nhé.', ', go outside, please.']) {
    const { id, state, pose, reaction } = askClassmate(role, rest);
    assert.deepEqual([pose, reaction], ['out', 'comply'], role + rest);
    assert.equal(Array.from({ length: 20 }).reduce((now) => step(now, { type: 'tick' }).state, state).classmates[id].task, undefined);
  }
  for (const [rest, names, more] of [[' ra ngoài đứng cho cô!', ['physical_punishment'], { tone: 'firm' }], [' ra ngoài ngay!', ['physical_punishment'], { tone: 'harsh' }], [' ra ngoài nói chuyện với cô.', ['give_task'], {}]]) {
    const { pose, reaction } = askClassmate('shy', rest, names, more);
    assert.equal(pose, undefined, rest);
    assert.notEqual(reaction, 'comply', rest);
  }
  // Em chính không rời lớp bằng cách này, nên em cũng không nhận lời.
  for (const text of ['Minh ra ngoài.', 'Minh ra ngoài lấy giúp cô hộp phấn.', 'Minh xuống văn phòng mượn giúp cô cái loa.']) {
    const [, { state, act }] = outcomesOf('DH-01', 'front', text, { E: 65 }, reading(['give_task']));
    assert.deepEqual([state.mainTask, act.reaction], [undefined, 'hesitate'], text);
  }
});

test('để yên lớp mà chưa làm gì thì không bước nào được ghi', () => {
  for (const { situationIds } of schoolLevels) for (const id of situationIds) {
    let state = createState(id, { seed: 5 });
    for (let second = 0; second < 90; second += 1) state = step(state, { type: 'tick' }).state;
    assert.deepEqual(state.steps, {}, id);
  }
});
