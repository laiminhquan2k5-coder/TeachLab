// Tám bạn quanh em chính: gọi tên bạn nào bạn đó đáp, và chuyện của em chính không bị tính nhầm.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { makeBrief } from '../public/engine/brief.js';
import { whoIsCalled } from '../public/engine/calling.js';
import { classmatesOf, deskmateOf, peopleOf, plainName } from '../public/engine/classroom.js';
import { CONFIG } from '../public/engine/config.js';
import { createState, step } from '../public/engine/engine.js';
import { readByKeywords } from '../public/engine/keywords.js';
import { situations } from '../public/engine/situations.js';
import { taskIn } from '../public/engine/tasks.js';
import { gestureNames } from '../public/engine/templates.js';
import { findListeners } from '../public/engine/utterance.js';

const byRole = (situationId) => Object.fromEntries(peopleOf(situations[situationId]).map((person) => [person.role, person]));
// Tên các bạn có thể đổi, nên câu mẫu ghi {vai}. {vai-} là tên không dấu, {vai_} là tên viết thường.
const fill = (situationId, text) => text.replace(/\{(\w+?)([-_]?)\}/g, (match, role, form) => {
  const { name } = byRole(situationId)[role];
  return { '': name, '-': plainName(name), _: name.toLowerCase() }[form];
});
const calledIn = (situationId, text) => {
  const { ids, isClassToo } = whoIsCalled(situations[situationId], fill(situationId, text));
  const roleOf = (id) => peopleOf(situations[situationId]).find((person) => person.id === id).role;
  return [...ids.map(roleOf), ...(isClassToo ? ['+lớp'] : [])].join(' ');
};

const reading = (moves, more = {}) => ({ addressee: { type: 'unclear', confidence: 0.3 }, tone: 'neutral', moves, addresses_cause: [], exposing: false, repeats_previous: false, red_flags: [], ...more });
const toClass = { addressee: { type: 'class', confidence: 0.9 } };
const say = (state, text, moves = [], more = {}, input = {}) => step(state, { type: 'utterance', text: fill(state.situationId, text), reading: reading(moves, more), ...input });
const wait = (state, seconds) => Array.from({ length: seconds }).reduce((now) => step(now, { type: 'tick' }).state, state);
const actsIn = ({ effects }) => effects.filter(({ kind }) => kind === 'act');
const stirrersOf = (situationId) => classmatesOf(situations[situationId]).filter(({ stirs }) => stirs);

// DH-01: joker là Minh, em chính. GD-07: thinker là Quân, em chính, quick là bạn cùng bàn. C1-GD: quiet là Bảo, em chính, dreamer là My, bạn cùng bàn.
const calls = {
  'DH-01': {
    '{quick} ơi': 'quick', '{quick_} ơi em đọc đi': 'quick', 'Mời bạn {shy}': 'shy', 'mời bạn {shy_} lên bảng': 'shy', 'Is it right, {quiet-}?': 'quiet', '{quiet-}, can you help me?': 'quiet',
    '{quick} đọc câu 2 đi.': 'quick', 'Hiểu chưa {tidy}?': 'tidy', 'Good job {quick}!': 'quick', 'What about {quick}?': 'quick', 'Tiếp theo là {tidy}.': 'tidy', 'Cô hỏi {quick} nhé.': 'quick',
    '{quick} và {shy} lên bảng.': 'quick shy', '{quick} đọc câu hỏi, {shy} trả lời nhé.': 'quick shy', '{joker} hỏi {quick} nhé.': 'joker', '{quick} ơi, {shy} đọc sai chỗ nào?': 'quick', '{quick}, em đọc to cho cả lớp nghe nhé.': 'quick',
  },
  'GD-07': { 'QUÂN IM NGAY': 'thinker', '{quick}, {thinker} sao thế?': 'quick', 'Đừng quay nữa {joker}.': 'joker' },
};
const mentions = {
  'DH-01': ['Em hỏi {quick} xem.', 'Ai đồng ý với {quick}?', 'Bạn nào giúp được {joker}?', 'Cả lớp nghe {shy} đọc nhé.', 'Can you help {quick}?', 'Try asking {quick} now, I will listen.', 'Thảo luận theo cặp nhé.', 'Câu "How old is {quick}?" nghĩa là gì?', 'Các em nhìn lên bảng.'],
  'GD-07': ['nhìn bạn {tidy} mà học', 'Đừng quay {thinker} nữa.', 'Khoa học là gì?', 'Bạn {quiet} lo cho em đấy.', 'Ai ngồi cạnh {joker}?'],
  'C1-GD': ['con trả bút cho {dreamer}', 'Con xin lỗi bạn {dreamer} đi.', 'Bạn {dreamer} đang khóc.', 'Thế bạn {dreamer} có biết không con?', 'Đừng gọi {quiet} là đồ ăn cắp.', 'Các con đừng trêu {quiet} nữa.', 'My name is Hoa.'],
};
const callsWithClass = { '{quick}, em ngồi xuống. Cả lớp làm bài tiếp nhé.': 'quick +lớp', '{quick} lên bảng, cả lớp chép bài vào vở.': 'quick +lớp', 'Thank you, {quick}. Now open your books.': 'quick +lớp', '{quick} ơi, cả lớp đang chờ em.': 'quick' };

test('phân biệt gọi tên với chỉ nhắc tới', () => {
  for (const [id, sayings] of Object.entries(calls)) for (const [text, expected] of Object.entries(sayings)) assert.equal(calledIn(id, text), expected, fill(id, text));
  for (const [id, sayings] of Object.entries(mentions)) for (const text of sayings) assert.equal(calledIn(id, text), '', fill(id, text));
  for (const [text, expected] of Object.entries(callsWithClass)) assert.equal(calledIn('DH-01', text), expected, text);
});

test('cả 9 em ở mọi tình huống đều gọi được tên, có dấu hay không dấu', () => {
  for (const situation of Object.values(situations)) {
    const people = peopleOf(situation);
    assert.equal(people.length, 9);
    for (const { id, name } of people) {
      for (const text of [`${name} ơi!`, `Mời ${name}.`, `${name}, em thử đi.`, `${plainName(name)}, can you try?`]) assert.deepEqual(whoIsCalled(situation, text), { ids: [id], isClassToo: false }, `${situation.id}: ${text}`);
      assert.deepEqual(whoIsCalled(situation, `Em trả bút cho ${name}.`).ids, [], `${situation.id} ${name}`);
    }
  }
});

test('mỗi lớp theo dõi đúng 8 bạn ngoài em chính', () => {
  for (const [id, { students }] of Object.entries(situations)) {
    const { classmates, classTask } = createState(id);
    assert.deepEqual(Object.keys(classmates), peopleOf(situations[id]).map((person) => person.id).filter((person) => person !== students[0].id));
    assert.equal(classTask, undefined);
    for (const classmate of Object.values(classmates)) assert.deepEqual(classmate, { lines: [], isUpset: false, hasStopped: false, task: undefined });
  }
});

test('ai nghe: tên gọi trong lời, ô chọn, và chỗ giáo viên đứng', () => {
  const front = createState('GD-07');
  const desk = { ...front, teacher: { place: 'desk', studentId: 'quan' } };
  const { joker, tidy, quick } = byRole('GD-07');
  const hear = (state, text, input = {}) => findListeners(state, { text: fill('GD-07', text), reading: reading([]), ...input });
  assert.deepEqual(hear(front, '{joker} ơi'), { ids: [], classmates: [joker.id], isClass: false, isPublic: true });
  assert.deepEqual(hear(front, '{joker}, em cất máy đi. Cả lớp làm bài tiếp.'), { ids: ['quan'], classmates: [joker.id], isClass: true, isPublic: true });
  assert.deepEqual(hear(front, 'Quân, {joker}, trật tự!'), { ids: ['quan'], classmates: [joker.id], isClass: false, isPublic: true });
  assert.deepEqual(hear(front, 'Em làm bài đi.', { target: tidy.id }), { ids: [], classmates: [tidy.id], isClass: false, isPublic: true });
  assert.deepEqual(hear(front, '{joker} ơi', { target: 'quan' }), { ids: ['quan'], classmates: [], isClass: false, isPublic: true });
  assert.deepEqual(hear(front, 'Em làm bài đi.', { reading: reading([], { addressee: { type: 'student', ids: [tidy.id], confidence: 0.9 } }) }).classmates, [tidy.id]);
  assert.equal(hear(desk, '{joker} ơi').isPublic, true);
  assert.deepEqual(hear(desk, '{quick} ơi'), { ids: [], classmates: [quick.id], isClass: false, isPublic: false });
  assert.deepEqual(hear(desk, 'Em nói tiếp đi.'), { ids: ['quan'], classmates: [], isClass: false, isPublic: false });
  const outside = { ...createState('GD-01'), teacher: { place: 'aside', studentId: 'khang' } };
  assert.deepEqual(findListeners(outside, { text: 'Đạt giấu cặp thật không?', reading: reading([]) }), { ids: ['khang'], classmates: [], isClass: false, isPublic: false });
});

test('gọi bạn khác thì em chính không nhận nước đi, cũng không được tính là đã nhận diện', () => {
  const before = createState('GD-07');
  const { state } = say(before, '{tidy}, có chuyện gì thế em? Cô hiểu mà.', ['inquiry', 'validate_feeling', 'name_behaviour', 'give_task'], { tone: 'warm', addresses_cause: ['quan_family', 'quan_face'] });
  const { S, E, R, causes, moveHistory, memory } = state.students.quan;
  assert.deepEqual({ S, E, R, causes, moveHistory }, { S: 78, E: 15, R: 40, causes: before.students.quan.causes, moveHistory: [] });
  assert.match(memory.at(-1), /nói với bạn/);
  assert.deepEqual(state.steps, {});
  assert.equal(say(before, 'Quân, em đang dùng điện thoại.', ['name_behaviour']).state.steps.identify, 0);
  // Công nhận cảm xúc của bạn khác không làm em chính dễ mở lòng hơn.
  const openness = (text) => {
    const ready = { ...before, teacher: { place: 'desk', studentId: 'quan' }, students: { quan: { ...before.students.quan, S: 30, R: 70 } } };
    return say(say(ready, text, ['validate_feeling']).state, 'Em kể đi.', ['inquiry']).state.students.quan.causes.quan_family.stage;
  };
  assert.deepEqual([openness('{tidy} ơi, cô hiểu.'), openness('Cô hiểu.')], [2, 3]);
});

test('quát hoặc xúc phạm bạn khác trước lớp thì em chính căng lây và bớt tin', () => {
  const before = createState('GD-07');
  const changeOf = ({ state }) => ({ S: state.students.quan.S - 78, R: state.students.quan.R - 40 });
  assert.deepEqual(changeOf(say(before, '{joker} im ngay!', ['state_expectation'], { tone: 'harsh' })), CONFIG.witness);
  assert.deepEqual(changeOf(say(before, '{joker} lười thật.', ['label_insult'])), CONFIG.witness);
  assert.deepEqual(changeOf(say(before, '{joker} cất máy đi em.', ['object_request'])), { S: 0, R: 0 });
  const desk = { ...before, teacher: { place: 'desk', studentId: 'quan' } };
  assert.deepEqual(changeOf(say(desk, '{quick} im ngay.', ['state_expectation'], { tone: 'harsh' })), { S: 0, R: 0 });
  assert.deepEqual(say(before, 'Hiểu chưa {tidy}?', ['check_understanding'], { exposing: true }).state.utterances[0].redFlags, []);
});

test('bạn được gọi thì đáp đúng kiểu', () => {
  const before = createState('GD-07');
  const [stirrer] = stirrersOf('GD-07');
  const answerOf = (text, moves, more) => {
    const result = say(before, text, moves, more);
    const [act, ...others] = actsIn(result);
    assert.equal(others.length, 0, text);
    return { ...act, classmate: result.state.classmates[act.studentId] };
  };
  const { kind, trigger, isClassmate, allowed, options, reaction, classmate } = answerOf('{tidy} ơi, em thấy sao?', ['inquiry']);
  assert.deepEqual({ kind, trigger, isClassmate, allowed, options, reaction }, { kind: 'act', trigger: 'utterance', isClassmate: true, allowed: ['gesture', 'none'], options: ['answer'], reaction: 'answer' });
  assert.equal(classmate.isUpset, false);
  assert.equal(answerOf('{tidy}, em ghi bài vào vở đi.').reaction, 'comply');
  assert.equal(answerOf('{tidy}, em giúp cô nhé.', ['give_role']).reaction, 'comply');
  for (const [text, moves, more] of [['{tidy} im ngay!', ['state_expectation'], { tone: 'harsh' }], ['{tidy} lười quá.', ['label_insult']], [`${stirrer.name} hư quá!`, ['label_insult']]]) {
    const hurt = answerOf(text, moves, more);
    assert.deepEqual([hurt.reaction, hurt.classmate.isUpset, hurt.classmate.hasStopped], ['hurt', true, false], text);
  }
  const stopped = answerOf(`${stirrer.name}, em cất máy đi.`, ['object_request']);
  assert.deepEqual([stopped.reaction, stopped.classmate.hasStopped], ['stop', true]);
  const upset = say(before, '{tidy} lười quá.', ['label_insult']).state;
  assert.equal(say(upset, '{tidy} ơi, cô xin lỗi em nhé.', ['own_slip'], { tone: 'warm' }).state.classmates[byRole('GD-07').tidy.id].isUpset, false);
});

test('vừa hỏi một bạn vừa giao việc cho cả lớp thì bạn đó vẫn là trả lời câu hỏi', () => {
  const acts = actsIn(say(createState('DH-01'), '{quick} ơi, em nghĩ sao? Cả lớp chép bài vào vở nhé.', ['give_task'], toClass));
  assert.deepEqual(acts.map(({ studentId }) => studentId), [byRole('DH-01').quick.id, 'minh']);
  assert.equal(acts[0].reaction, 'answer');
});

test('nhắc đủ mọi bạn gây xáo trộn thì chuyện ồn mới hết', () => {
  for (const [id, objectId] of [['GD-07', 'filming_phones'], ['C1-GD', 'class_pointing']]) {
    const names = stirrersOf(id).map(({ name }) => name);
    assert.ok(names.length > 1, id);
    let state = createState(id);
    names.forEach((name, index) => {
      const result = say(state, `${name}, em dừng lại nhé.`, ['object_request', 'state_expectation'], { object_request: { object: objectId, to: 'off' } });
      state = result.state;
      const isLast = index === names.length - 1;
      assert.equal(state.objects[objectId].location, isLast ? 'off' : 'on', `${id} ${name}`);
      assert.deepEqual(result.effects.filter(({ kind }) => kind === 'classResponds').map(({ objects }) => objects), isLast ? [[objectId]] : []);
    });
  }
  const all = say(createState('GD-07'), 'Cả lớp cất điện thoại đi.', ['object_request'], { ...toClass, object_request: { object: 'filming_phones', to: 'off' } }).state;
  assert.ok(stirrersOf('GD-07').every(({ id }) => all.classmates[id].hasStopped));
  const both = say(createState('GD-07'), 'Quân, em bình tĩnh nhé. Cả lớp làm bài tiếp đi.', ['give_task']).state;
  assert.deepEqual([both.objects.filming_phones.location, both.utterances[0].listeners.isClass], ['off', false]);
  // Lớp không có bạn nào được đánh dấu gây xáo trộn thì gọi một bạn không làm cả lớp thôi cười.
  if (stirrersOf('DH-04').length === 0) assert.equal(say(createState('DH-04'), '{quick} ơi.').state.objects.class_laughing.location, 'on');
});

test('hỏi cả lớp thì luôn có một bạn xung phong, giao việc cả lớp thì khoảng một nửa số lần', () => {
  const upset = byRole('DH-01').quick.id;
  const volunteersFor = (text, moves, more) => Array.from({ length: 200 }, (_, seed) => {
    const before = { ...createState('DH-01', { seed }), teacher: { place: 'front' } };
    before.classmates[upset].isUpset = true;
    return actsIn(say(before, text, moves, more));
  }).filter((acts) => {
    assert.equal(acts[0].studentId, 'minh');
    assert.ok(acts.length <= 2 && acts.slice(1).every(({ studentId, isClassmate }) => isClassmate && studentId !== upset));
    return acts.length === 2;
  });
  const asked = volunteersFor('Cả lớp thấy câu này thế nào?', [], toClass);
  const ordered = volunteersFor('Các em chép bài vào vở nhé.', [], toClass);
  assert.equal(asked.length, 200);
  assert.ok(ordered.length > 70 && ordered.length < 130, `${ordered.length}/200`);
  assert.ok(new Set(asked.map(([, { studentId }]) => studentId)).size >= 5);
  assert.deepEqual([asked[0][1].reaction, ordered[0][1].reaction], ['answer', 'comply']);
  assert.equal(volunteersFor('Bạn nào lên bảng', [], toClass)[0][1].reaction, 'answer');
  assert.equal(volunteersFor('Em làm sao thế?', ['inquiry'], {}).length, 0);
  assert.equal(volunteersFor('Cả lớp làm bài ngay!', ['give_task'], { ...toClass, tone: 'harsh' }).length, 0);
  assert.equal(volunteersFor('Hôm nay trời đẹp.', [], toClass).length, 0);
});

test('việc được giao: đúng người, tự hết hạn', () => {
  const { quick, shy } = byRole('DH-01');
  const tasksAfter = (text, more, input) => {
    const { state } = say(createState('DH-01'), text, [], more, input);
    return { state, forClass: state.classTask, quick: state.classmates[quick.id].task, shy: state.classmates[shy.id].task };
  };
  const mixed = tasksAfter('{quick} đứng lên. Cả lớp chép bài vào vở nhé.');
  assert.deepEqual(mixed.quick, { name: 'stand', pose: 'stand', isForSome: false, until: 25 });
  assert.deepEqual(mixed.forClass, { name: 'write', pose: 'write', isForSome: false, until: 40 });
  assert.equal(mixed.shy, undefined);
  const later = wait(wait(mixed.state, 24), 1);
  assert.equal(wait(mixed.state, 24).classmates[quick.id].task.name, 'stand');
  assert.deepEqual([later.classmates[quick.id].task, later.classTask?.name], [undefined, 'write']);
  assert.equal(wait(later, 15).classTask, undefined);

  assert.equal(tasksAfter('Bạn nào xung phong lên bảng?', toClass).forClass.isForSome, true);
  assert.equal(tasksAfter('Em đứng lên nào.', {}, { target: shy.id }).shy.name, 'stand');
  const toMain = { ...createState('DH-01'), teacher: { place: 'front' } };
  const standing = say(toMain, 'Em đứng lên đi.').state;
  assert.deepEqual([standing.classTask, standing.mainTask.name], [undefined, 'stand']);
  assert.equal(say(toMain, 'Đứng lên nào.').state.classTask.name, 'stand');
});

test('gọi hai bạn khác nhau cùng một việc thì không phải là lặp lời', () => {
  const order = (state, name) => say(state, `{${name}}, cất máy đi em.`, ['object_request'], { repeats_previous: true }).state;
  const first = order(createState('GD-07'), 'joker');
  const repeatCount = (state) => state.utterances.at(-1).repeatCount;
  assert.equal(repeatCount(order(first, 'tidy')), 0);
  assert.equal(repeatCount(order(first, 'joker')), 1);
});

test('lời của bạn khác được nhớ để không lặp lại, chỉ giữ ba câu', () => {
  const { tidy, quick } = byRole('GD-07');
  const lines = ['Một ạ.', 'Hai ạ.', 'Ba ạ.', 'Bốn ạ.'];
  const spoken = lines.reduce((state, line) => step(state, { type: 'acted', studentId: tidy.id, action: 'gesture', line }).state, createState('GD-07'));
  assert.deepEqual(spoken.classmates[tidy.id].lines, lines.slice(1));
  assert.deepEqual(step(spoken, { type: 'acted', studentId: tidy.id, action: 'none', line: null }).effects, []);
  const { state } = step(spoken, { type: 'acted', studentId: 'quan', action: 'none', line: 'Em biết rồi.', partnerLine: 'Suỵt.' });
  assert.deepEqual(state.classmates[quick.id].lines, ['Suỵt.']);
  assert.doesNotThrow(() => step(spoken, { type: 'interrupted', studentId: tidy.id }));
});

test('bản tóm tắt cho bạn khác đủ khoá như của em chính, và cấm nói lộ chuyện của em chính', () => {
  const { tidy } = byRole('GD-07');
  const before = createState('GD-07');
  before.classmates[tidy.id].lines = ['Dạ.'];
  const briefOf = (result, id) => makeBrief(result.state, actsIn(result).find(({ studentId }) => studentId === id));
  const mainKeys = Object.keys(briefOf(say(before, 'Quân ơi, sao thế em?'), 'quan'));
  const result = say(before, '{tidy} ơi, em thấy sao?');
  const brief = briefOf(result, tidy.id);
  assert.deepEqual(Object.keys(brief).filter((key) => key !== 'isClassmate').sort(), mainKeys.sort());
  assert.equal(brief.isClassmate, true);
  const terms = situations['GD-07'].causes.flatMap(({ revealTerms }) => [...revealTerms[2], ...revealTerms[3]]);
  assert.deepEqual(brief.reveal, { maySay: 'nothing', forbiddenTerms: terms });
  assert.ok(terms.includes('cấp cứu'));
  assert.deepEqual(brief.avoidLines, ['Dạ.']);
  assert.deepEqual([brief.reaction, brief.teacherUtterance.isToMe, brief.allowedActions], ['answer', true, ['gesture', 'none']]);

  // Chuyện nói riêng với em chính thì bạn khác không được biết.
  const desk = { ...before, teacher: { place: 'desk', studentId: 'quan' } };
  const secret = say(desk, 'Nhà em có chuyện gì thế?', ['inquiry']).state;
  assert.deepEqual(briefOf(say(secret, '{tidy} ơi.'), tidy.id).memory, []);
});

test('đọc bằng từ khoá: chỉ tính tên được gọi', () => {
  const read = (situationId, text) => readByKeywords({ situationId, text: fill(situationId, text), teacher: { place: 'front' } });
  const { joker, tidy } = byRole('GD-07');
  assert.deepEqual(read('GD-07', '{joker}, cất điện thoại đi em.').addressee.ids, [joker.id]);
  assert.equal(read('GD-07', '{joker}, cất điện thoại đi em.').object_request, undefined);
  assert.deepEqual(read('GD-07', '{joker} ngồi xuống. Cả lớp cất điện thoại đi.').object_request, { object: 'filming_phones', to: 'off' });
  assert.deepEqual(read('GD-07', 'Quân, các bạn đang nhìn em, cất điện thoại đi.').object_request, { object: 'phone', owner: 'quan', to: 'in_bag' });
  assert.equal(read('C1-GD', 'Con trả bút cho {dreamer} nhé.').addressee.type, 'unclear');
  assert.equal(read('GD-07', 'Hiểu chưa {tidy}?').exposing, false);
  assert.equal(read('GD-07', 'Hiểu chưa Quân?').exposing, true);
  assert.equal(read('DH-01', 'Bạn nào trả lời được?').addressee.type, 'class');
  assert.ok(read('DH-01', '{quick}, cất điện thoại đi.').moves.includes('object_request'));
  assert.deepEqual(read('GD-07', '{tidy} ơi, em đọc đề bài nhé.').addressee.ids, [tidy.id]);
});

test('GD-07 vẫn giải quyết được khi nhắc riêng từng bạn đang quay', () => {
  const passed = Array.from({ length: 20 }, (_, seed) => {
    let state = createState('GD-07', { seed });
    const send = (event) => {
      const result = step(state, event);
      state = result.state;
      for (const { studentId, must } of actsIn(result)) send({ type: 'acted', studentId, action: must ?? 'none', line: 'Dạ.' });
    };
    const tell = (text, moves, more = {}) => { send({ type: 'utterance', text, reading: reading(moves, more) }); for (let second = 0; second < 5; second += 1) send({ type: 'tick' }); };
    for (const { name } of stirrersOf('GD-07')) tell(`${name}, em cất máy đi.`, ['object_request']);
    tell('Quân, mình nói chuyện sau nhé.', ['set_boundary', 'follow_up_later'], { tone: 'firm', addresses_cause: ['quan_face'] });
    for (let second = 0; second < 50; second += 1) send({ type: 'tick' });
    send({ type: 'walk', to: 'desk', studentId: 'quan' });
    for (let second = 0; second < 4; second += 1) send({ type: 'tick' });
    tell('Có chuyện gì thế em?', ['inquiry', 'validate_feeling'], { tone: 'warm', addresses_cause: ['quan_family'] });
    tell('Mình thống nhất thế này nhé.', ['propose_step'], { tone: 'warm' });
    for (let second = 0; second < 60; second += 1) send({ type: 'tick' });
    return state.ended?.reason;
  }).filter((reason) => reason === 'resolved');
  assert.ok(passed.length >= 19, `${passed.length}/20`);
});

/* Việc có di chuyển, và cử chỉ tự phát */

test('hiểu đúng việc nào cần đi lại', () => {
  const orders = {
    'Em lên bảng làm câu 1.': 'board', 'Em lên đây viết câu 1.': 'board', 'Hai bạn lên đóng vai nhé.': 'board', 'Em lại đây với cô.': 'front', 'Come here, please.': 'front', 'Em lên nhận phiếu bài tập.': 'front',
    'Em ra ngoài lấy giúp cô hộp phấn.': 'out', 'Lấy giúp cô hộp phấn ở văn phòng nhé.': 'out', 'Go to the office and get some chalk.': 'out', 'Bạn nào lên bảng?': 'raise', 'Em về chỗ đi.': 'listen', 'Em đứng lên đọc bài nào.': 'stand', 'Em đứng lên nói cho cô nghe nhé.': 'stand', 'Nhìn lên đây nào.': 'listen',
  };
  for (const [text, pose] of Object.entries(orders)) assert.equal(startsAs(text), pose, text);
  assert.equal(taskIn('Em lại đây với cô.').name, 'come');
  for (const text of ['Ra ngoài ngay!', 'Em ra ngoài đứng.', 'Ra ngoài nói chuyện với cô.', 'Lấy vở ra đây.', 'Hôm nay mình học đến đây thôi.', 'Đừng lên bảng.', 'Để điện thoại lên bàn cô nhé.']) assert.equal(taskIn(text), undefined, text);
});
const startsAs = (text) => say(createState('DH-01'), text, [], {}, { target: byRole('DH-01').shy.id }).state.classmates[byRole('DH-01').shy.id].task?.pose;

test('được mời lên bảng thì nhận lời và đi ngay, bảo ngồi xuống thì về chỗ', () => {
  const { quick } = byRole('DH-01');
  const invited = say(createState('DH-01'), '{quick} lên bảng làm câu 1 nhé.');
  assert.deepEqual([actsIn(invited)[0].reaction, invited.state.classmates[quick.id].task.pose], ['comply', 'board']);
  assert.equal(say(invited.state, '{quick} về chỗ nhé.').state.classmates[quick.id].task.pose, 'listen');
  assert.equal(say(invited.state, 'Cả lớp ngồi xuống nào.', [], toClass).state.classmates[quick.id].task, undefined);
  // Cả lớp không cùng lên bảng, vài bạn giơ tay chờ gọi.
  const { name, isForSome } = say(createState('DH-01'), 'Các em lên bảng làm bài nào.', [], toClass).state.classTask;
  assert.deepEqual([name, isForSome], ['raiseHand', true]);
});

test('em chính làm theo khi chịu làm, bùng lên thì thôi, và không bao giờ bị sai ra khỏi lớp', () => {
  const calm = createState('DH-01');
  const going = say(calm, 'Minh lên bảng viết câu 1 nhé.');
  assert.deepEqual([actsIn(going)[0].reaction, going.state.mainTask.pose, going.state.mainTask.until], ['comply', 'board', 25]);
  assert.equal(wait(going.state, 25).mainTask, undefined);
  // Giáo viên tới tận bàn thì em đã về chỗ.
  const met = wait(step(going.state, { type: 'walk', to: 'desk', studentId: 'minh' }).state, 3);
  assert.deepEqual([met.teacher.place, met.mainTask], ['desk', undefined]);
  assert.equal(say(calm, 'Minh ra ngoài lấy giúp cô hộp phấn.').state.mainTask, undefined);
  assert.equal(say(calm, 'Minh ngồi xuống. Cả lớp chép bài vào vở.').state.classTask.name, 'write');

  const angry = createState('GD-07');
  assert.equal(angry.students.quan.behaviour, 'DEFENSIVE');
  assert.equal(say(angry, 'Quân lên bảng làm bài 3.').state.mainTask, undefined);
  const tense = { ...going.state, students: { minh: { ...going.state.students.minh, S: 30 } } };
  const { mainTask, students } = say(tense, 'Minh dốt thế!', ['label_insult'], { tone: 'humiliating' }).state;
  assert.deepEqual([students.minh.behaviour, mainTask], ['DEFENSIVE', undefined]);
  const refusing = say({ ...calm, students: { minh: { ...calm.students.minh, R: 10 } } }, 'Minh lên bảng, mình thống nhất thế nhé.', ['propose_step']);
  assert.deepEqual([actsIn(refusing)[0].reaction, refusing.state.mainTask], ['hesitate', undefined]);
});

test('không ai thì thầm với bạn cùng bàn đang ở trên bảng hay ngoài lớp', () => {
  const { chatty: partner } = byRole('DH-01');
  const partnerBeats = (isAway) => Array.from({ length: 60 }, (_, seed) => {
    let state = createState('DH-01', { seed });
    if (isAway) state.classmates[partner.id].task = { name: 'out', pose: 'out', isForSome: false, until: 60 };
    let count = 0;
    for (let second = 0; second < 30; second += 1) { const result = step(state, { type: 'tick' }); state = result.state; count += actsIn(result).filter(({ reaction }) => reaction === 'partner').length; }
    return count;
  }).reduce((sum, count) => sum + count, 0);
  assert.equal(partnerBeats(true), 0);
  assert.ok(partnerBeats(false) > 10);
});

// Chạy đồng hồ, gom cử chỉ tự phát của các bạn.
function gesturesDuring(before, seconds) {
  const found = [];
  let state = before;
  for (let second = 0; second < seconds; second += 1) {
    const result = step(state, { type: 'tick' });
    state = result.state;
    found.push(...result.effects.filter(({ kind }) => kind === 'gesture').map((effect) => ({ ...effect, t: state.t, C: state.C })));
  }
  return { found, state };
}

test('khi không ai nói, cứ 5 đến 9 giây có một bạn tự làm một cử chỉ vẽ được', () => {
  for (const id of Object.keys(situations)) {
    const { found, state } = gesturesDuring(createState(id, { seed: 5 }), 200);
    assert.ok(found.length >= 20, `${id}: ${found.length}`);
    found.slice(1).forEach(({ t }, index) => assert.ok(t - found[index].t >= 5 && t - found[index].t <= 9, `${id}: ${t - found[index].t}`));
    for (const { studentId, gesture } of found) assert.ok(state.classmates[studentId] && gestureNames.includes(gesture), `${studentId} ${gesture}`);
    assert.ok(new Set(found.map(({ studentId }) => studentId)).size >= 5, id);
  }
  assert.deepEqual(step(createState('DH-01'), { type: 'tick', isTeacherTalking: true }).effects, []);
});

test('cử chỉ tự phát hợp với lúc đó: đang viết thì viết, vừa bị mắng thì không cười', () => {
  const { quick, shy } = byRole('DH-01');
  const writing = say(createState('DH-01'), 'Các em chép bài vào vở nhé.', [], toClass).state;
  const atWork = gesturesDuring(writing, 39).found;
  assert.ok(atWork.length > 3 && atWork.every(({ gesture }) => ['write', 'think', 'peek'].includes(gesture)));
  const scolded = gesturesDuring(say(createState('DH-01'), 'Cả lớp im ngay!', ['state_expectation'], { ...toClass, tone: 'harsh' }).state, 15).found;
  assert.ok(scolded.length > 0 && scolded.every(({ gesture }) => ['look_down', 'look_away', 'scared'].includes(gesture)));
  const mixed = createState('DH-01');
  mixed.classmates[shy.id].isUpset = true;
  mixed.classmates[quick.id].task = { name: 'board', pose: 'board', isForSome: false, until: 900 };
  const { found } = gesturesDuring(mixed, 500);
  const ofShy = found.filter(({ studentId }) => studentId === shy.id);
  assert.ok(ofShy.length > 3 && ofShy.every(({ gesture }) => ['look_down', 'look_away', 'head_down', 'sigh'].includes(gesture)));
  assert.equal(found.filter(({ studentId }) => studentId === quick.id).length, 0);
});

test('cử chỉ tự phát không làm lệch chuyện của em chính, và phát lại được', () => {
  const before = createState('GD-07', { seed: 9 });
  const run = (state) => gesturesDuring(state, 120);
  const [first, again, other, still] = [run(before), run(before), run({ ...before, idle: { ...before.idle, seed: 777 } }), run({ ...before, idle: { ...before.idle, nextAt: Infinity } })];
  assert.deepEqual(first, again);
  assert.notDeepEqual(first.found, other.found);
  assert.equal(still.found.length, 0);
  for (const { state } of [other, still]) assert.deepEqual(first.state.students, state.students);
});

test('bản tóm tắt nói rõ việc đang làm và cử chỉ vừa làm, cho cả em chính', () => {
  const { quick } = byRole('DH-01');
  const start = ['minh', quick.id].reduce((state, studentId) => step(state, { type: 'acted', studentId, action: 'gesture', gesture: 'nod' }).state, createState('DH-01'));
  const writing = say(start, 'Cả lớp chép bài vào vở. {quick} lên bảng nhé.').state;
  const briefOf = (state, studentId) => makeBrief(state, { studentId, trigger: 'utterance', reaction: 'comply' });
  assert.deepEqual([briefOf(writing, quick.id).task.pose, briefOf(writing, quick.id).lastGesture], ['board', 'nod']);
  assert.deepEqual([briefOf(writing, 'minh').task.pose, briefOf(writing, 'minh').lastGesture], ['write', 'nod']);
  assert.equal(briefOf(createState('DH-01'), 'minh').task, undefined);
});

test('bạn đang quay phim được mời lên bảng thì nhận lời và đi lên, không nói là thôi quay', () => {
  const state = say(createState('GD-07'), '{chatty}, em lên bảng chữa bài 3 giúp cô.', ['give_task'], { addressee: { type: 'student', ids: [byRole('GD-07').chatty.id], confidence: 0.9, by: 'name' } });
  const [act] = actsIn(state).filter(({ isClassmate }) => isClassmate);
  const classmate = state.state.classmates[byRole('GD-07').chatty.id];
  assert.deepEqual([act.reaction, classmate.hasStopped, classmate.task.pose], ['comply', true, 'board']);
});

test('hỏi chung cả lớp thì có bạn xung phong, em chính không chen lời lạc ý', () => {
  for (let seed = 1; seed <= 20; seed += 1) {
    const [main, helper] = actsIn(say(createState('DH-01', { seed }), 'Cả lớp ơi, ai biết hỏi tuổi bằng tiếng Anh nào?', ['inquiry'], toClass));
    assert.deepEqual([main.studentId, main.isSilent, helper.isClassmate, helper.reaction], ['minh', true, true, 'answer']);
  }
  assert.ok(actsIn(say(createState('GD-07'), 'Cả lớp cất điện thoại đi.', ['object_request'], toClass)).every(({ isSilent }) => !isSilent));
});

/* Đến bàn bất kỳ em nào */

const goTo = (state, studentId) => step(state, { type: 'walk', to: 'desk', studentId }).state;
// Đi hết quãng đường, trả về cả effect lúc tới nơi.
const arriveAt = (state, studentId) => {
  const walking = wait(goTo(state, studentId), CONFIG.desk.walkSeconds - 1);
  return step(walking, { type: 'tick' });
};
const everySituation = Object.values(situations);

test('bàn đôi là ghế 0-1, 2-3, 4-5, ba bạn hàng sau ngồi một mình', () => {
  for (const situation of everySituation) {
    const ids = peopleOf(situation).map(({ id }) => id);
    assert.deepEqual(ids.map((id) => ids.indexOf(deskmateOf(situation, id)?.id)), [1, 0, 3, 2, 5, 4, -1, -1, -1], situation.id);
    assert.equal(deskmateOf(situation, ids[0]).id, situation.students[0].partner.id);
  }
});

test('đến được bàn từng em, em đó để ý tới cô, và nói không gọi tên thì đúng em đó đáp riêng', () => {
  for (const situation of everySituation) {
    const main = situation.students[0].id;
    for (const { id } of peopleOf(situation)) {
      const before = createState(situation.id, { seed: 3 });
      const arrival = arriveAt(before, id);
      assert.deepEqual(arrival.state.teacher, { place: 'desk', studentId: id });
      const [greeting, ...others] = actsIn(arrival);
      assert.deepEqual([greeting.studentId, greeting.trigger, Boolean(greeting.isClassmate), others.length], [id, 'approach', id !== main, 0], `${situation.id} ${id}`);
      // Phần AI đoán chỉ biết mỗi em chính, nên ở bàn bạn khác không được tin phần đoán đó.
      const guess = { addressee: { type: 'student', ids: [main], confidence: 0.9 } };
      const spoken = say(arrival.state, 'Em đang làm đến đâu rồi?', ['inquiry'], guess);
      assert.deepEqual(actsIn(spoken).map(({ studentId }) => studentId), [id], `${situation.id} ${id}`);
      assert.deepEqual(spoken.state.utterances[0].listeners, { ids: id === main ? [main] : [], classmates: id === main ? [] : [id], isClass: false, isPublic: false });
      const brief = makeBrief(spoken.state, actsIn(spoken)[0]);
      assert.deepEqual([brief.situationId, brief.world.teacherPosition, brief.world.channel, brief.teacherUtterance.isToMe], [situation.id, 'ngay cạnh bàn em', 'riêng', true]);
      assert.doesNotThrow(() => wait(step(spoken.state, { type: 'look', studentId: id }).state, 30));
    }
  }
});

test('đi thẳng từ bàn này sang bàn khác, không cần về bục giảng', () => {
  const people = peopleOf(situations['GD-07']);
  let state = createState('GD-07');
  for (const { id } of [...people, people[0], people[4]]) {
    state = arriveAt(state, id).state;
    assert.deepEqual(state.teacher, { place: 'desk', studentId: id });
  }
  assert.deepEqual(wait(step(state, { type: 'walk', to: 'front' }).state, 2).teacher, { place: 'front', studentId: undefined });
});

test('đến bàn bạn khác thì em chính vẫn như khi cô ở xa, không cộng điểm và không tính nhầm mục tiêu', () => {
  for (const situation of everySituation) {
    const [{ id: main, partner }] = situation.students;
    for (const { id } of peopleOf(situation).slice(1)) {
      const start = createState(situation.id, { seed: 5 });
      const visited = arriveAt(start, id).state;
      const away = wait(step(start, { type: 'walk', to: 'front' }).state, CONFIG.desk.walkSeconds);
      assert.deepEqual(visited.students, away.students, `${situation.id} ${id}`);
      assert.deepEqual([visited.steps, visited.events], [away.steps, away.events]);
      // Ngồi cạnh bạn cùng bàn cũng chưa phải là đến với em chính, nên cửa mở lòng vẫn đóng.
      const ready = { ...visited, students: { [main]: { ...visited.students[main], S: 20, R: 90 } } };
      const asked = say(ready, `${situation.students[0].name} ơi, có chuyện gì thế em?`, ['inquiry', 'validate_feeling'], { tone: 'warm' }).state;
      assert.equal(asked.events[`reveals_reason:${main}`], undefined, `${situation.id} ${id}`);
      assert.equal(asked.utterances[0].listeners.isPublic, id !== partner.id);
      const talked = say(visited, 'Có chuyện gì thế em?', ['inquiry', 'name_behaviour', 'diagnose_error']).state;
      assert.deepEqual([talked.steps, talked.students[main].moveHistory], [away.steps, []]);
    }
  }
});

test('nói riêng ở bàn bạn khác thì em chính không nghe được, trừ khi ngồi ngay cạnh', () => {
  const { joker, quick } = byRole('GD-07');
  const heardAt = (id) => {
    const { state } = say(arriveAt(createState('GD-07'), id).state, 'Em viết đến đâu rồi?');
    return state.students.quan.memory.some((line) => line.includes('viết đến đâu'));
  };
  assert.deepEqual([heardAt(joker.id), heardAt(quick.id)], [false, true]);
  const { state } = say(arriveAt(createState('GD-07'), joker.id).state, 'Em viết đến đâu rồi?');
  const { memory } = makeBrief(say(state, 'Thế câu sau thì sao?').state, { studentId: joker.id, trigger: 'utterance', reaction: 'answer' });
  assert.match(memory.join(), /nói riêng với em: "Em viết đến đâu rồi\?"/);
});

test('đến tận bàn hoặc nhìn thẳng thì bạn đang quậy dừng lại, đủ mọi bạn thì chuyện ồn hết', () => {
  const stirrers = stirrersOf('GD-07').map(({ id }) => id);
  for (const notice of [arriveAt, (state, studentId) => step(state, { type: 'look', studentId })]) {
    let state = createState('GD-07');
    const reactions = stirrers.map((id) => { const result = notice(state, id); state = result.state; return actsIn(result)[0].reaction; });
    assert.deepEqual(reactions, stirrers.map(() => 'stop'));
    assert.equal(state.objects.filming_phones.location, 'off');
  }
  const { tidy } = byRole('GD-07');
  const calm = createState('GD-07');
  assert.equal(actsIn(arriveAt(calm, tidy.id))[0].reaction, 'greet');
  calm.classmates[tidy.id].isUpset = true;
  calm.classmates[tidy.id].task = { name: 'board', pose: 'board', isForSome: false, until: 99 };
  const upset = arriveAt(calm, tidy.id);
  assert.deepEqual([actsIn(upset)[0].reaction, upset.state.classmates[tidy.id].task], ['hurt', undefined]);
  assert.equal(calm.steps.identify, undefined);
});

test('đứng ở bàn bạn khác mà im lặng lâu thì vẫn được nhắc như khi đứng xa em chính', () => {
  const hintsAt = (id) => {
    let { state } = arriveAt(createState('GD-07'), id);
    const kinds = [];
    for (let second = 0; second < 20; second += 1) { const result = step(state, { type: 'tick' }); state = result.state; kinds.push(...result.effects.map(({ kind, reason }) => reason ?? kind)); }
    return kinds.includes('silence');
  };
  assert.deepEqual([hintsAt('quan'), hintsAt(byRole('GD-07').tidy.id)], [false, true]);
});
