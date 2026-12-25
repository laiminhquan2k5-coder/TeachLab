import assert from 'node:assert/strict';
import { test } from 'node:test';
import { whoIsCalled } from '../public/engine/calling.js';
import { peopleOf } from '../public/engine/classroom.js';
import { isKnownMove } from '../public/engine/moves.js';
import { levelOf, schoolLevels, situations } from '../public/engine/situations.js';
import { tasks } from '../public/engine/tasks.js';
import { gestureNames, speakTo } from '../public/engine/templates.js';
import { findProblem, similarity } from '../public/engine/validator.js';
import { actStudent } from '../src/act.js';
import { classify } from '../src/classify.js';
import { reviewMoments } from '../src/review.js';
import { classmateStyles, gestureMeanings, gesturesByReaction, sarcasmRule, trainingOf } from '../src/training.js';
import { samples as measured } from './ai-check.js';

const MAX_SIMILARITY = 0.8;
// Lượt AI miễn phí tính theo độ dài. Mức này là độ dài lúc 02:35 ngày 25/12, phân loại được thêm tối đa 10%.
const MAX_ACTING_LENGTH = 4100;
const MAX_CLASSIFYING_LENGTH = 4600;
const opened = schoolLevels.flatMap(({ situationIds }) => situationIds).map((id) => situations[id]);
const secretsOf = ({ causes }) => causes.flatMap(({ revealTerms }) => [...revealTerms[2], ...revealTerms[3]]);
const briefFor = (situation, more = {}) => ({
  studentId: situation.students[0].id, language: 'vi', innerState: 'hơi căng', behaviour: 'PARTIAL', reaction: 'answer', reactionOptions: [more.reaction ?? 'answer'],
  reveal: { maySay: 'nothing', forbiddenTerms: secretsOf(situation) }, world: { teacherPosition: 'trên bục giảng', channel: 'cả lớp nghe thấy', atmosphere: 'lớp bình thường', objects: [] },
  allowedActions: ['gesture', 'none'], memory: [], avoidLines: [], withPartner: false, maxWords: 15, ...more,
});
const joker = peopleOf(situations['GD-07']).find(({ role }) => role === 'joker');
const actOf = (speech) => ({ speech, action: 'gesture', gesture: 'nod', voiceStyle: 'normal', partner: null });

// AI giả trả lần lượt các câu đã soạn, hết thì lặp câu cuối, và giữ lại lời nhắc đã nhận.
async function ask(call, request, answer) {
  const answers = [answer].flat();
  let calls = 0;
  let prompt;
  let schema;
  const AI = { run: async (model, { messages, response_format: format }) => { prompt = messages.map(({ content }) => content); schema = format.json_schema.schema; calls += 1; return { response: JSON.stringify(answers[Math.min(calls, answers.length) - 1]) }; } };
  const result = await call(AI, { address: 'cô', ...request });
  return { result, system: prompt[0], user: prompt[1], schema, calls, length: prompt.join('').length };
}

test('mỗi tình huống đang mở có đủ câu mẫu, và câu đáp mẫu nào cũng qua được bộ kiểm duyệt', () => {
  assert.equal(opened.length, 6);
  for (const situation of opened) {
    const { heard, student, classmates } = trainingOf(situation);
    assert.ok(heard.length >= 3 && student.length >= 3 && classmates.length >= 3, situation.id);
    for (const { line, reaction, name } of [...student, ...classmates]) {
      for (const address of ['cô', 'thầy']) assert.equal(findProblem(actOf(speakTo(line, address)), briefFor(situation, { reaction, isClassmate: Boolean(name) })), undefined, `${situation.id}: ${line}`);
    }
    for (const { stage3, id } of situation.causes) assert.match(findProblem(actOf(stage3), briefFor(situation, { maxWords: 40 })) ?? '', /chưa được tiết lộ/, id);
  }
});

test('câu mẫu của bạn cùng lớp gọi đúng tên, xưng hô và độ dài đúng cấp', () => {
  for (const situation of opened) {
    const isPrimary = levelOf(situation) === 1;
    for (const { id, teacher, line } of trainingOf(situation).classmates) {
      assert.notEqual(id, situation.students[0].id);
      assert.deepEqual(whoIsCalled(situation, speakTo(teacher, 'cô')).ids, [id], teacher);
      assert.doesNotMatch(line, isPrimary ? /(?<!\p{L})em(?!\p{L})/iu : /(?<!\p{L})con(?!\p{L})/iu, line);
      if (isPrimary) assert.ok(line.match(/[\p{L}\p{N}]+/gu).length < 10, line);
    }
  }
});

test('ví dụ phân loại dùng đúng tên việc, chạm đúng nguyên nhân, và luôn có một câu mỉa mai', () => {
  for (const situation of opened) {
    const { heard } = trainingOf(situation);
    for (const { text, moves, causes = [], isOffScript } of heard) {
      assert.ok((moves.length > 0 || isOffScript) && moves.every(isKnownMove), text);
      for (const id of causes) assert.ok(situation.causes.find((cause) => cause.id === id).addressedBy.some((name) => moves.includes(name)), `${text} ${id}`);
    }
    assert.ok(heard.some(({ tone, moves }) => tone === 'humiliating' && moves.includes('sarcasm')), situation.id);
  }
});

test('không câu mẫu nào trùng câu dùng để đo AI', () => {
  assert.equal(measured.length, 24);
  for (const [id, , text, , , classmateId] of measured) if (classmateId) assert.deepEqual(whoIsCalled(situations[id], text).ids, [classmateId], text);
  for (const situation of opened) {
    const { heard, student, classmates } = trainingOf(situation);
    for (const taught of [...heard.map(({ text }) => text), ...[...student, ...classmates].map(({ teacher }) => teacher)]) {
      for (const [, , text] of measured) assert.ok(similarity(speakTo(taught, 'cô'), text) < MAX_SIMILARITY, `"${taught}" giống "${text}"`);
    }
  }
});

test('bạn cùng lớp có lời nhắc riêng: đúng người, đúng cách nói theo cấp, không biết lý do thật', async () => {
  for (const situation of opened) {
    for (const { id, name, persona, stance } of peopleOf(situation).slice(1)) {
      const brief = briefFor(situation, { studentId: id, isClassmate: true });
      const { result: { act }, system, user } = await ask(actStudent, { situationId: situation.id, brief }, { speech: 'Vâng ạ.', action: 'gesture', gesture: 'nod', voice_style: 'normal', partner_speech: 'Ơ' });
      assert.equal(act.speech, 'Vâng ạ.');
      assert.equal(act.partner, null);
      for (const part of [`Bạn đóng vai ${name},`, persona, stance ?? '', classmateStyles[levelOf(situation)], trainingOf(situation).classmates[0].line]) assert.ok(system.includes(part), `${name}: ${part}`);
      for (const { about, stage2, stage3 } of situation.causes) for (const secret of [about, stage2, stage3]) assert.ok(!`${system}${user}`.includes(secret), `${name}: ${secret}`);
      assert.ok(!user.includes(secretsOf(situation).join(', ')), name);
    }
  }
});

test('cử chỉ nào cũng có nghĩa và có lúc dùng, câu mẫu dùng nhiều cử chỉ hợp với phản ứng', () => {
  assert.deepEqual(Object.keys(gestureMeanings).sort(), [...gestureNames].sort());
  assert.deepEqual([...new Set(Object.values(gesturesByReaction).flat())].sort(), [...gestureNames].sort());
  for (const situation of opened) {
    const { student, classmates } = trainingOf(situation);
    const used = [...student, ...classmates];
    for (const { gesture, after, reaction, line } of used) {
      for (const name of [gesture, after]) assert.ok(gesturesByReaction[reaction].includes(name), `${reaction} ${name}: ${line}`);
      assert.notEqual(gesture, after, line);
    }
    for (const key of ['gesture', 'after']) assert.ok(new Set(used.map((sample) => sample[key])).size >= 5, `${situation.id} ${key}`);
    for (const common of ['write', 'look_down', 'look_away']) assert.ok(used.filter(({ after }) => after === common).length <= 1, `${situation.id} ${common}`);
  }
});

test('câu mẫu mở câu nhiều kiểu, không câu nào cũng Dạ', () => {
  for (const situation of opened) {
    const { student, classmates } = trainingOf(situation);
    const openers = [...student, ...classmates].map(({ line }) => line.match(/[\p{L}{}]+/u)[0]);
    for (const filler of ['Dạ', 'Vâng']) assert.ok(openers.filter((word) => word === filler).length <= 2, `${situation.id} ${filler}`);
    assert.ok(new Set(openers).size >= 5, situation.id);
  }
});

test('AI không được lặp cử chỉ vừa làm, không cười khi đang buồn, và biết việc mình đang làm', async () => {
  const answer = { speech: 'Vâng ạ.', action: 'gesture', gesture: 'nod', voice_style: 'normal', partner_speech: '' };
  const play = (more) => ask(actStudent, { situationId: 'GD-07', brief: briefFor(situations['GD-07'], { studentId: joker.id, isClassmate: true, ...more }) }, answer);
  const offered = ({ schema }) => schema.properties.gesture.enum;
  assert.deepEqual(offered(await play({})), gesturesByReaction.answer);
  const repeating = await play({ lastGesture: 'nod' });
  assert.deepEqual(offered(repeating), gesturesByReaction.answer.filter((name) => name !== 'nod'));
  assert.equal(repeating.result.act.gesture, undefined);
  for (const more of [{ reaction: 'hurt' }, { behaviour: 'DEFENSIVE' }]) assert.ok(offered(await play(more)).every((name) => !['laugh', 'clap', 'thumbs_up'].includes(name)));
  const seconds = await Promise.all(['Em nói đi.', 'Em nói xem.'].map(async (text) => (await play({ teacherUtterance: { text, isToMe: true, tone: 'neutral' } })).schema.properties.gesture_after.enum));
  assert.ok(seconds.every((names) => names.length >= 5) && seconds[0].every((name) => !seconds[1].includes(name)));
  for (const pose of new Set(['board', 'front', 'out', ...Object.values(tasks).map((task) => task.pose)])) {
    assert.match((await play({ task: { name: 'x', pose } })).user, /^Em đang (?!undefined).+, lời nói phải khớp với việc đó\.$/m, pose);
  }
  assert.doesNotMatch((await play({})).user, /Em đang/);
});

test('em chính nhận ví dụ của mình, đúng ngôn ngữ và đúng cách gọi giáo viên', async () => {
  const answer = { speech: 'Em có làm gì đâu.', action: 'gesture', gesture: 'nod', voice_style: 'normal', partner_speech: '' };
  const vietnamese = await ask(actStudent, { situationId: 'GD-07', address: 'thầy', brief: briefFor(situations['GD-07'], { reaction: 'pushback' }) }, answer);
  assert.match(vietnamese.system, /Bạn đóng vai Minh Quân,/);
  assert.match(vietnamese.system, /Em, pushback, cross_arms rồi facepalm: "Em có chơi đâu mà thầy cứ nhắc!"/);
  assert.doesNotMatch(vietnamese.system, /\{cô\}/i);
  const english = await ask(actStudent, { situationId: 'DH-01', brief: briefFor(situations['DH-01'], { reaction: 'deflect', language: 'en' }) }, answer);
  assert.match(english.system, /She understand everything/);
  assert.doesNotMatch(english.system, /gà đi học/);
});

test('gọi tên ai thì người đó nghe, kể cả khi AI đoán khác', async () => {
  const guessed = { addressee: 'class', student: 'quan', confidence: 0.4, tone: 'neutral', moves: ['object_request'], object_to: 'in_bag', addresses_cause: [], exposing: false, class_rule_cited: false, repeats_previous: false, gist: '' };
  const { objects } = situations['GD-07'];
  const read = (text) => ask(classify, { situationId: 'GD-07', text, teacher: { place: 'front' }, objects, recent: { teacher: [], students: [] } }, guessed);
  const toClassmate = await read(`${joker.name}, em cất máy đi.`);
  assert.deepEqual(toClassmate.result.addressee, { type: 'student', ids: [joker.id], confidence: 1 });
  assert.equal(toClassmate.result.object_request, undefined);
  assert.ok(toClassmate.system.includes(sarcasmRule) && toClassmate.system.includes(speakTo(trainingOf(situations['GD-07']).heard[0].text, 'cô')));
  assert.equal((await read('Quân, em cất máy đi.')).result.object_request.owner, 'quan');
  assert.deepEqual((await read('Em cất máy đi.')).result.addressee, { type: 'class', ids: ['quan'], confidence: 0.4 });
});

test('nhận xét được nhắc gọi đúng tên bạn cùng lớp vừa đáp', async () => {
  const moment = (reactions) => ({ text: 'Em hạ máy xuống.', indicators: [{ name: 'Nhắc bình tĩnh', isFit: true, ruleId: 'TT30-15-1đ' }], reactions });
  const comments = [{ impact: 'Bạn dừng quay ngay.', next: '' }, { impact: 'Quân dịu lại.', next: '' }];
  const { user } = await ask(reviewMoments, { situationId: 'GD-07', moments: [moment(`${joker.name}: Vâng, em dừng ạ.`), moment('Minh Quân: Vâng.')] }, { comments });
  const [first, second] = user.split('Khoảnh khắc 2.');
  assert.ok(first.includes(`${joker.name} là bạn cùng lớp của Minh Quân. impact phải gọi đúng tên ${joker.name}`));
  assert.doesNotMatch(second, /bạn cùng lớp/);
});

test('thử lại bài thì được đọc giống lần trước, các lượt khác vẫn không được lặp câu cũ', async () => {
  const attempt = ['In my opinion, students should read every day.'];
  const brief = briefFor(situations['C3-DH'], { reaction: 'attempt', attempt, avoidLines: attempt, maxWords: 40 });
  assert.equal(findProblem(actOf(attempt[0]), brief), undefined);
  assert.match(findProblem(actOf(attempt[0]), { ...brief, reaction: 'deflect' }), /lặp lại câu cũ/);
  const answer = { speech: attempt[0], action: 'gesture', gesture: 'speak_up', voice_style: 'normal', partner_speech: '' };
  const { result, user } = await ask(actStudent, { situationId: 'C3-DH', brief }, answer);
  assert.equal(result.act.speech, attempt[0]);
  assert.doesNotMatch(user, /Không lặp lại/);
});

test('đáp cụt có nghĩa rõ trong lời nhắc và có câu mẫu ngắn', async () => {
  const answer = { speech: 'Vâng.', action: 'gesture', gesture: 'nod', voice_style: 'normal', partner_speech: '' };
  for (const situationId of ['GD-07', 'C3-GD']) {
    const { system, user } = await ask(actStudent, { situationId, brief: briefFor(situations[situationId], { reaction: 'curt', maxWords: 8 }) }, answer);
    assert.match(user, /curt \(đáp cụt/);
    assert.match(system, /Em, curt, /);
    const [{ line }] = trainingOf(situations[situationId]).student.filter(({ reaction }) => reaction === 'curt');
    assert.equal(findProblem(actOf(line), briefFor(situations[situationId], { reaction: 'curt', maxWords: 8 })), undefined);
  }
});

test('lời nhắc giữ lời đáp khớp với điều sắp nói ra, và đổi cách mở câu', async () => {
  const answer = { speech: 'Khó quá cô ạ.', action: 'gesture', gesture: 'sigh', voice_style: 'normal', partner_speech: '' };
  const play = (more) => ask(actStudent, { situationId: 'C3-DH', brief: briefFor(situations['C3-DH'], more) }, answer);
  assert.match((await play({ reaction: 'reveal', reveal: { maySay: 'hint', ideas: ['Ý một.', 'Ý hai.'], forbiddenTerms: [] } })).user, /chọn một: Ý một\. \/ Ý hai\. Câu đáp giáo viên phải dẫn vào ý này, không nói ngược lại\./);
  assert.match((await play({ avoidLines: ['Dạ... em chưa biết ạ.', 'Vâng ạ.', 'Dạ vâng.'] })).user, /đừng mở câu bằng Dạ, Vâng\./);
  assert.doesNotMatch((await play({ avoidLines: ['Em chưa biết ạ.'] })).user, /đừng mở câu/);
});

test('lời nhắc không dài thêm', async () => {
  const answer = { speech: 'Khó quá ạ.', action: 'gesture', gesture: 'nod', voice_style: 'normal', partner_speech: '', tone: 'neutral', moves: [] };
  for (const situation of opened) {
    const { id: situationId, objects } = situation;
    const teacherUtterance = { text: 'Em làm bài đi.', isToMe: true, tone: 'neutral' };
    for (const { id } of peopleOf(situation)) {
      for (const language of ['vi', 'en']) {
        const brief = briefFor(situation, { studentId: id, isClassmate: id !== situation.students[0].id, language, teacherUtterance });
        const { length } = await ask(actStudent, { situationId, brief }, answer);
        assert.ok(length > 2000 && length <= MAX_ACTING_LENGTH, `${situationId} ${id} ${language}: ${length}`);
      }
    }
    const { length } = await ask(classify, { situationId, text: 'Em làm bài đi.', teacher: { place: 'front' }, objects, recent: { teacher: [], students: [] } }, answer);
    assert.ok(length > 2000 && length <= MAX_CLASSIFYING_LENGTH, `${situationId} phân loại: ${length}`);
  }
});

test('phân loại được dạy nhận ra lời trấn an, lời hứa giúp và lời cho phép', () => {
  const taught = opened.flatMap((situation) => trainingOf(situation).heard);
  const count = (...names) => taught.filter(({ moves }) => names.every((name) => moves.includes(name))).length;
  assert.ok(count('validate_feeling') >= 5);
  assert.ok(count('validate_feeling', 'propose_step') >= 1);
  assert.ok(count('offer_choice') >= 2);
});

test('cấp nào cũng có ví dụ ngoài kịch bản: không phải lời chê, không chạm nguyên nhân, và em đáp đúng điều vừa nghe', async () => {
  const wordsOf = (text) => new Set(text.toLowerCase().match(/\p{L}{2,}/gu).filter((word) => !['em', 'con', 'cô', 'có', 'không', 'này', 'nào', 'bạn'].includes(word)));
  const levels = new Set();
  for (const situation of opened) {
    const { heard, student, classmates } = trainingOf(situation);
    const [spoken, own, others] = [heard, student, classmates].map((samples) => samples.filter(({ isOffScript }) => isOffScript));
    assert.ok(spoken.length > 0 && own.length > 0 && others.length > 0, situation.id);
    levels.add(levelOf(situation));
    for (const { text, tone, causes } of spoken) assert.ok(['warm', 'neutral'].includes(tone) && causes === undefined, text);
    for (const { teacher, line } of [...own, ...others]) assert.ok([...wordsOf(line)].some((word) => wordsOf(teacher).has(word)), `"${teacher}" "${line}"`);
  }
  assert.deepEqual([...levels].sort(), [1, 2, 3]);
});

test('lời nhắc dặn đáp thẳng lời ngoài kịch bản, không hiểu thì hỏi lại, và không chép câu mẫu', async () => {
  const answer = { speech: 'Vâng ạ.', action: 'gesture', gesture: 'nod', voice_style: 'normal', partner_speech: '' };
  for (const situation of opened) {
    for (const { id } of peopleOf(situation).slice(0, 3)) {
      const { system } = await ask(actStudent, { situationId: situation.id, brief: briefFor(situation, { studentId: id, isClassmate: id !== situation.students[0].id }) }, answer);
      for (const rule of [/đang căng thì đáp ngắn, không đáp lạc/, /hỏi lại tự nhiên, không đoán bừa/, /không chép lại câu nào/]) assert.match(system, rule, id);
    }
  }
});

test('AI chép câu mẫu thì phải viết lại một lần, vẫn chép thì giữ, câu trả lời ngắn thì không tính', async () => {
  const say = (speech) => ({ speech, action: 'gesture', gesture: 'shrug', voice_style: 'normal', partner_speech: '' });
  const play = (...answers) => ask(actStudent, { situationId: 'GD-07', brief: briefFor(situations['GD-07'], { reaction: 'pushback' }) }, answers);
  const copied = 'Em có chơi đâu mà cô cứ nhắc!';
  const rewritten = await play(say(copied), say('Lần nào em cũng bị gọi tên.'));
  assert.deepEqual([rewritten.calls, rewritten.result.act.speech], [2, 'Lần nào em cũng bị gọi tên.']);
  assert.match(rewritten.user, /bị loại vì: chép lại câu mẫu/);
  const stubborn = await play(say(copied));
  assert.deepEqual([stubborn.calls, stubborn.result.act.speech], [2, copied]);
  assert.equal((await play(say('Không khát ạ.'))).calls, 1);
});

test('nguyên nhân chỉ được tính khi nói với đúng em đó và làm đúng việc chạm tới nó', async () => {
  const situation = situations['C3-GD'];
  const chatty = peopleOf(situation).find(({ role }) => role === 'chatty');
  const read = async (text, moves) => (await ask(classify, { situationId: 'C3-GD', text, teacher: { place: 'front' }, objects: situation.objects, recent: { teacher: [], students: [] } },
    { addressee: 'student', student: 'none', confidence: 0.9, tone: 'warm', moves, object_to: 'none', addresses_cause: ['long_work'], exposing: false, class_rule_cited: false, repeats_previous: false, gist: '' })).result.addresses_cause;
  assert.deepEqual(await read('Long, tối nào em cũng về muộn à?', ['inquiry']), ['long_work']);
  assert.deepEqual(await read('Tối nào em cũng về muộn à?', ['inquiry']), ['long_work']);
  assert.deepEqual(await read(`${chatty.name}, tối nào em cũng về muộn à?`, ['inquiry']), []);
  assert.deepEqual(await read('Long, em thích bóng đá không?', []), []);
});

test('chọn thầy thì mọi lời nhắc đều gọi là thầy, không sót chỗ trống', async () => {
  const acting = { speech: 'Khó quá ạ.', action: 'gesture', gesture: 'nod', voice_style: 'normal', partner_speech: '', tone: 'neutral', moves: [] };
  const prompts = [];
  for (const situation of opened) {
    const { id: situationId, objects } = situation;
    for (const { id } of peopleOf(situation).slice(0, 2)) prompts.push((await ask(actStudent, { situationId, address: 'thầy', brief: briefFor(situation, { studentId: id, isClassmate: id !== situation.students[0].id }) }, acting)).system);
    prompts.push((await ask(classify, { situationId, address: 'thầy', text: 'Em làm bài đi.', teacher: { place: 'front' }, objects, recent: { teacher: [], students: [] } }, acting)).system);
    prompts.push((await ask(reviewMoments, { situationId, address: 'thầy', moments: [{ text: 'Em làm bài đi.', indicators: [], reactions: '' }] }, { comments: [{ impact: 'Em bớt căng.', next: '' }] })).system);
  }
  for (const system of prompts) assert.doesNotMatch(system, /\{cô\}/i);
  assert.ok(prompts.some((system) => system.includes('Thầy thì biết cái gì')));
});
