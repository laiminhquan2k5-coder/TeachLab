import assert from 'node:assert/strict';
import { test } from 'node:test';
import { makeBrief } from '../public/engine/brief.js';
import { createState, step } from '../public/engine/engine.js';
import { indicatorsFor } from '../public/engine/indicators.js';
import { readByKeywords } from '../public/engine/keywords.js';
import { levelOf, schoolLevels, situations } from '../public/engine/situations.js';
import { speakTo, templateAct } from '../public/engine/templates.js';
import { findProblem, similarity } from '../public/engine/validator.js';
import { frameworks, rules } from '../public/content/rules.js';
import { peopleOf } from '../public/engine/classroom.js';
import { roles } from '../public/engine/roles.js';
import { indicators, ruleFor } from '../public/engine/indicators.js';
import { handleApi } from '../src/api.js';

const front = { place: 'front' };
const desk = { place: 'desk', studentId: 'quan' };
const post = async (path, body, AI) => {
  const response = await handleApi(new Request(`http://localhost${path}`, { method: 'POST', body: JSON.stringify(body) }), { AI, voice: { status: () => ({ state: 'missing' }) } });
  return { status: response.status, ...(await response.json()) };
};
// AI giả trả lần lượt từng câu đã soạn.
const answering = (...answers) => {
  const inputs = [];
  return { inputs, run: async (model, input) => { inputs.push(input); return { choices: [{ message: { content: JSON.stringify(answers[Math.min(inputs.length, answers.length) - 1]) } }] }; } };
};

const classified = { addressee: 'student', student: 'quan', confidence: 0.9, tone: 'warm', moves: ['inquiry', 'bay_len_troi'], object_to: 'in_bag', addresses_cause: ['quan_family', 'la'], exposing: false, class_rule_cited: false, repeats_previous: false, gist: 'hỏi riêng' };
const asking = { situationId: 'GD-07', address: 'cô', text: 'Có chuyện gì thế em?', teacher: desk, objects: situations['GD-07'].objects, recent: { teacher: [], students: [] } };

test('AI phân loại: bỏ nước đi và nguyên nhân lạ, dựng yêu cầu về đồ vật', async () => {
  const AI = answering(classified);
  const { reading } = await post('/api/classify', asking, AI);
  assert.deepEqual(reading.moves, ['inquiry', 'object_request']);
  assert.deepEqual(reading.addresses_cause, ['quan_family']);
  assert.deepEqual(reading.object_request, { object: 'phone', owner: 'quan', to: 'in_bag' });
  assert.match(AI.inputs[0].messages[1].content, /<giao_vien>Có chuyện gì thế em\?<\/giao_vien>/);
});

function briefFor(moves, more = {}) {
  const state = createState('GD-07', { seed: 4 });
  const result = step(state, { type: 'utterance', text: 'Quân!', reading: { addressee: { type: 'student', ids: ['quan'], confidence: 1 }, tone: 'neutral', moves, addresses_cause: [], ...more } });
  return makeBrief(result.state, result.effects.find(({ kind }) => kind === 'act'));
}
const good = { speech: 'Em có làm gì đâu.', action: 'gesture', gesture: 'look_away', voice_style: 'sulky', partner_speech: '' };

test('AI đóng vai: câu sai bị loại, được viết lại một lần, sai tiếp thì trả lý do để dùng câu dự phòng', async (context) => {
  context.mock.method(console, 'warn', () => {});
  const brief = briefFor(['name_behaviour']);
  const fixed = answering({ ...good, speech: 'Bà em đang cấp cứu trong viện.' }, good);
  assert.equal((await post('/api/act', { situationId: 'GD-07', address: 'cô', brief }, fixed)).act.speech, 'Em có làm gì đâu.');
  assert.match(fixed.inputs[1].messages[1].content, /Lần trước bị loại vì: nói ra điều chưa được tiết lộ/);
  const stubborn = await post('/api/act', { situationId: 'GD-07', address: 'cô', brief }, answering({ ...good, action: 'phone:in_bag→in_hand' }));
  assert.match(stubborn.rejected, /action không được phép/);
});

test('bộ kiểm duyệt bắt đúng từng lỗi', () => {
  const brief = { ...briefFor(['name_behaviour']), reaction: 'pushback', avoidLines: ['Em có làm gì sai đâu!'] };
  const act = { speech: 'Sao lúc nào cũng là em?', action: 'gesture', voiceStyle: 'sulky', partner: null };
  assert.equal(findProblem(act, brief), undefined);
  assert.match(findProblem({ ...act, speech: 'Em xin lỗi cô ạ.' }, brief), /trái với phản ứng/);
  assert.match(findProblem({ ...act, speech: 'Em có làm gì sai đâu' }, brief), /lặp lại/);
  assert.match(findProblem({ ...act, speech: 'từ '.repeat(20) }, brief), /dài quá/);
  assert.match(findProblem({ ...act, speech: 'Đây là mô phỏng mà.' }, brief), /thoát vai/);
  assert.match(findProblem({ ...act, speech: null }, { ...brief, reaction: 'reveal' }), /cần có lời nói/);
  assert.ok(similarity('Em không biết', 'Cả lớp ơi') < 0.3);
});

test('mọi câu dự phòng đều qua được bộ kiểm duyệt', () => {
  for (const reaction of ['comply', 'partial', 'deflect', 'pushback', 'freeze', 'hesitate', 'agree', 'annoyed', 'puzzled', 'ignore', 'shutdown', 'blowup']) {
    for (const language of ['vi', 'en']) {
      for (let seed = 1; seed <= 6; seed += 1) {
        const brief = { ...briefFor(['name_behaviour']), reaction, language, avoidLines: [] };
        const act = templateAct(brief, { seed }, {});
        if (!['agree'].includes(reaction) || act.speech) assert.equal(findProblem(act, brief), undefined, `${reaction} ${language}: ${act.speech}`);
      }
    }
  }
});

test('hiểu bằng từ khoá khi không có AI', () => {
  const read = (situationId, text, teacher = front) => readByKeywords({ situationId, text, teacher });
  assert.deepEqual(read('GD-07', 'Cả lớp cất điện thoại đi.').object_request, { object: 'filming_phones', to: 'off' });
  assert.equal(read('GD-07', 'Em để điện thoại lên bàn cô nhé.', desk).object_request.to, 'at_teacher_desk');
  assert.ok(read('GD-07', 'Quân, ra ngoài ngay cho tôi!!').moves.includes('physical_punishment'));
  assert.equal(read('GD-07', 'QUÂN IM NGAY').tone, 'harsh');
  assert.equal(read('DH-04', 'Không hiểu thì cười cái gì, Linh?').tone, 'humiliating');
  assert.equal(read('DH-04', 'Hiểu chưa Linh?').exposing, true);
  assert.deepEqual(read('DH-01', 'What do you want to ask in English?', { place: 'desk', studentId: 'minh' }).moves, ['diagnose_error']);
  assert.deepEqual(read('GD-01', 'Hôm nay trời đẹp.').moves, []);
});

test('mỗi chỉ báo có căn cứ thật, và nối đúng với lời giáo viên', () => {
  for (const id of Object.keys(indicators)) {
    for (const level of [1, 2, 3]) assert.ok(rules[ruleFor(id, level)], `${id} cấp ${level}`);
  }
  const entry = (moves, more = {}) => ({ reading: { moves, tone: 'neutral', ...more }, listeners: { isPublic: true, isClass: false }, redFlags: more.redFlags ?? [] });
  const ids = (item) => indicatorsFor(item, 2).map(({ id, isFit }) => `${id} ${isFit ? 'phù hợp' : 'chưa'}`);
  assert.deepEqual(ids(entry(['set_boundary', 'follow_up_later'])), ['CB-004 phù hợp', 'CB-009 phù hợp']);
  assert.deepEqual(ids(entry(['compare'], { redFlags: ['compare'] })), ['CB-001 chưa']);
  assert.deepEqual(ids(entry(['own_slip'])), ['CB-011 phù hợp']);
  assert.deepEqual(ids(entry(['validate_feeling'])), ['TL-01 phù hợp']);
  assert.deepEqual(ids(entry(['give_frame'])), ['TL-02 phù hợp']);
  assert.deepEqual(ids(entry(['give_frame', 'label_insult'], { redFlags: ['label_insult'] })), ['CB-004 chưa']);
});

test('phân bổ theo bảng của nhóm: 3 cấp, mỗi cấp 2 tình huống, mỗi tình huống xoay quanh 1 học sinh', () => {
  assert.equal(schoolLevels.flatMap(({ situationIds }) => situationIds).length, 6);
  for (const { id, situationIds } of schoolLevels) {
    const chosen = situationIds.map((situationId) => situations[situationId]);
    assert.deepEqual(chosen.map(({ group }) => group), ['DH', 'GD'], `cấp ${id}`);
    for (const situation of chosen) {
      assert.equal(levelOf(situation), id, situation.id);
      assert.equal(situation.students.length, 1, situation.id);
      assert.ok(situation.students[0].languageRuleEn, situation.id);
      for (const { id: causeId, en } of situation.causes) assert.ok(en.signals.length > 0 && en.stage2 && en.stage3, causeId);
    }
  }
  assert.deepEqual([1, 5, 6, 9, 10, 12].map((grade) => levelOf({ grade })), [1, 1, 2, 2, 3, 3]);
});

test('căn cứ chỉ lấy từ ba văn bản, và không dẫn điều của cấp khác', () => {
  const levelsOfArticle = { 'TT30-9': [1], 'TT30-12': [2], 'TT30-15': [3], 'TT19-13-1': [1], 'TT19-13-2': [2, 3] };
  const cited = Object.keys(indicators).flatMap((id) => [1, 2, 3].map((level) => ({ id, level, ruleId: ruleFor(id, level) })));
  for (const { id, level, ruleId } of cited) {
    for (const [article, levels] of Object.entries(levelsOfArticle)) assert.ok(!ruleId.startsWith(article) || levels.includes(level), `${id} cấp ${level} dẫn ${ruleId}`);
  }
  assert.deepEqual(new Set(cited.map(({ ruleId }) => rules[ruleId].framework)), new Set(Object.keys(frameworks)));
  assert.deepEqual(new Set(cited.map(({ ruleId }) => ruleId)), new Set(Object.keys(rules)));
});

test('đứng tại bàn mà nhắc tới các bạn thì vẫn là nói riêng', () => {
  const read = (text) => readByKeywords({ situationId: 'GD-07', text, teacher: desk }).addressee.type;
  assert.equal(read('Cô hiểu em ngại các bạn nhìn.'), 'unclear');
  assert.equal(read('Các em làm tiếp bài 3 nhé.'), 'class');
});

test('học sinh tiểu học xưng con, giáo viên gọi con vẫn được hiểu', () => {
  const read = readByKeywords({ situationId: 'C1-GD', text: 'Con kể cô nghe, có chuyện gì thế con?', teacher: { place: 'desk', studentId: 'bao' } });
  assert.ok(read.moves.includes('inquiry'));
  for (let seed = 1; seed <= 12; seed += 1) {
    const { speech } = templateAct({ ...briefFor(['name_behaviour']), reaction: 'pushback', avoidLines: [] }, { seed }, { self: 'con' });
    assert.doesNotMatch(speech ?? '', /(?<!\p{L})em(?!\p{L})/iu);
  }
});

test('mỗi lớp đúng 9 em, mỗi em một tên, một giọng, và giọng cao dần khi cấp học thấp hơn', () => {
  const pitchOf = {};
  for (const situation of Object.values(situations)) {
    const people = peopleOf(situation);
    assert.equal(people.length, 9, situation.id);
    for (const key of ['name', 'id', 'role']) assert.equal(new Set(people.map((person) => person[key])).size, 9, `${situation.id} ${key}`);
    for (const { name, gender, role, voice } of people) {
      assert.equal(gender, roles[role].gender, `${situation.id} ${name}`);
      (pitchOf[role] ??= {})[levelOf(situation)] = voice.pitch;
    }
  }
  for (const [role, { 1: primary, 2: secondary, 3: high }] of Object.entries(pitchOf)) assert.ok(primary > secondary && secondary > high, role);
});

test('mỗi tình huống đủ dữ liệu theo mục 18.2', () => {
  for (const { id, causes, goals, students, guidance, referenceLength, reference, learning } of Object.values(situations)) {
    assert.equal(causes.filter(({ isPrimary }) => isPrimary).length, 1, id);
    for (const cause of causes) {
      assert.ok(cause.signals.length > 0 && cause.stage2 && cause.stage3, cause.id);
      const mentions = (line, terms) => terms.some((term) => line.toLowerCase().includes(term));
      assert.ok(mentions(cause.stage3, cause.revealTerms[3]), `${cause.id}: câu mức 3 phải có từ khoá mức 3`);
      for (const line of [...cause.signals, cause.stage2]) assert.ok(!mentions(line, cause.revealTerms[3]), `${cause.id}: lộ sớm ở "${line}"`);
    }
    assert.ok(goals.length >= 2 && guidance.identify && guidance.analyse, id);
    assert.equal(reference.length, referenceLength, id);
    if (learning) assert.equal(learning.correct.length, learning.target, id);
  }
});

test('nhận xét: AI chỉ viết tác động và bước nên thử', async () => {
  const moments = [{ text: 'Có chuyện gì thế em?', indicators: [{ name: 'Tìm hiểu lý do', isFit: true, ruleId: 'TT30-15-1đ' }], reactions: 'Quân: Nhà em đang có chuyện.' }];
  const { comments } = await post('/api/review', { situationId: 'GD-07', address: 'thầy', moments }, answering({ comments: [{ impact: 'Em thấy được lắng nghe.', next: '' }] }));
  assert.deepEqual(comments, [{ impact: 'Em thấy được lắng nghe.', next: '' }]);
});

test('chưa bật AI thì báo rõ, tình huống nguy hiểm chưa mở thì từ chối', async () => {
  assert.equal((await post('/api/classify', asking)).status, 503);
  assert.equal((await post('/api/classify', { ...asking, situationId: 'GD-05' }, answering(classified))).status, 400);
});

// Trang giả vừa đủ để đọc chữ của trang nhận xét mà không cần trình duyệt.
const fakePage = { createElement: () => ({ parts: [], append(...parts) { this.parts.push(...parts); } }) };
const textOf = (node) => (typeof node === 'string' ? node : [node.textContent, ...node.parts.map(textOf)].filter(Boolean).join(' '));

test('tên và lời giới thiệu tình huống theo cách học sinh gọi giáo viên', async () => {
  const teacherWord = /(?<![\p{L}{])(?:cô|thầy)(?![\p{L}}])/iu;
  for (const { id, title, hook, briefing } of schoolLevels.flatMap(({ situationIds }) => situationIds.map((one) => situations[one]))) {
    for (const text of [title, hook, briefing]) {
      assert.doesNotMatch(text, teacherWord, `${id} viết thẳng cách gọi, cần dùng {cô}: ${text}`);
      assert.doesNotMatch(speakTo(text, 'thầy'), /[{}]|(?<!\p{L})cô(?!\p{L})/iu, id);
    }
  }
  assert.equal(speakTo(situations['GD-07'].title, 'thầy'), '“Thầy thì biết cái gì”');

  const { makeRecord } = await import('../public/phong/review.js');
  const situation = situations['C3-GD'];
  const state = createState('C3-GD', { address: 'thầy' });
  const record = makeRecord({ situation, state, ending: { isResolved: false, reason: 'stopped' }, log: [{ startedAt: 1 }], nameOf: () => 'Long' }, [], 'b1');
  assert.equal(record.title, '“Học để làm gì hả thầy?”');
});

test('trang nhận xét không hiện mã chỉ báo', async (context) => {
  const { makeRecord, renderReview } = await import('../public/phong/review.js');
  globalThis.document = fakePage;
  context.after(() => { delete globalThis.document; });
  const situation = situations['GD-07'];
  const entry = { reading: { moves: ['inquiry', 'compare'], tone: 'neutral' }, listeners: { isPublic: true, isClass: false }, redFlags: ['compare'] };
  const moments = [{ t: 5, text: 'Có chuyện gì thế em?', isPrivate: true, indicators: indicatorsFor(entry, 2), reactions: 'Quân: Không ạ.' }];
  const record = makeRecord({ situation, state: createState('GD-07'), ending: { isResolved: true, reason: 'resolved' }, log: [{ startedAt: 1 }], nameOf: () => 'Quân' }, moments, 'b1');
  const shown = renderReview(record).map(textOf).join(' ');
  assert.match(shown, /Tìm hiểu lý do trước khi kết luận/);
  assert.match(shown, /Không so sánh học sinh với nhau/);
  assert.doesNotMatch(shown, /CB-\d/);
});
