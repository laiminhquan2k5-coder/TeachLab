// Cấp độ sau mỗi buổi xếp theo luật cố định, và mỗi buổi chỉ có một phản hồi.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findEnding, stepNames } from '../public/engine/goals.js';
import { feedbackFor, rankOf, ranks } from '../public/engine/ranks.js';
import { situations } from '../public/engine/situations.js';
import { createState } from '../public/engine/state.js';

class FakeNode {
  children = [];
  append(...children) { this.children.push(...children); }
  get text() { return this.children.map((child) => child.text ?? String(child)).join(''); }
}
globalThis.document = { createElement: () => new FakeNode() };
globalThis.window ??= {};
const { makeRecord, renderReview } = await import('../public/phong/review.js');

const ids = Object.keys(situations);
const REFERENCE = 5;
const moment = (text, isFit) => ({ t: 1, text, isPrivate: false, reactions: '', indicators: [{ id: 'CB-004', name: 'Nhắc nhở mà không làm em mất mặt', ruleId: 'TT19-11-2d', isFit }] });
const [kind, harsh] = [moment('Em ngồi xuống nhé.', true), moment('Im ngay!', false)];
const goalsMet = (met, all = 4) => Array.from({ length: all }, (_, index) => ({ label: `mục tiêu ${index + 1}`, isMet: index < met }));

function recordOf({ situationId = 'GD-07', met = 4, all = 4, reason = 'resolved', turns = REFERENCE, moments = [kind], stepsDone = [], ...more } = {}) {
  const steps = Object.keys(situations[situationId].guidance).map((name) => ({ name: stepNames[name], at: stepsDone.includes(name) ? 10 : null }));
  return { situationId, isResolved: reason === 'resolved', reason, goals: goalsMet(met, all), turns, address: 'cô', review: { moments, steps, referenceLength: REFERENCE }, ...more };
}

test('bốn cấp có thứ tự, tên và luật để sinh viên đọc', () => {
  assert.deepEqual(ranks.map(({ rank }) => rank), [1, 2, 3, 4]);
  assert.ok(ranks.every(({ name, rule }) => name && rule));
});

test('cấp 4 cần đạt mục tiêu, không lời nào chưa phù hợp và không quá ba lượt so với cách tham khảo', () => {
  assert.equal(rankOf(recordOf()), 4);
  assert.equal(rankOf(recordOf({ moments: [] })), 4);
  assert.equal(rankOf(recordOf({ turns: REFERENCE + 3 })), 4);
  assert.equal(rankOf(recordOf({ turns: REFERENCE + 4 })), 3);
  assert.equal(rankOf(recordOf({ moments: [kind, harsh] })), 3);
});

test('dừng giữa chừng thì từ nửa số mục tiêu là cấp 2, ít hơn là cấp 1', () => {
  const stopped = (met, all) => rankOf(recordOf({ met, all, reason: 'stopped' }));
  assert.deepEqual([stopped(0, 4), stopped(1, 4), stopped(2, 4), stopped(3, 4), stopped(4, 4)], [1, 1, 2, 2, 2]);
  assert.deepEqual([stopped(0, 3), stopped(1, 3), stopped(2, 3)], [1, 1, 2]);
  assert.deepEqual([stopped(0, 2), stopped(1, 2)], [1, 2]);
});

test('hết giờ, học sinh mất bình tĩnh quá lâu, hay buổi cũ kéo quá dài thì luôn là cấp 1, dù đạt gần đủ mục tiêu', () => {
  for (const reason of ['time', 'crisis', 'too_long']) {
    for (const met of [0, 2, 3, 4]) assert.equal(rankOf(recordOf({ met, reason })), 1, `${reason} ${met}`);
  }
  assert.equal(rankOf(recordOf({ met: 3, reason: 'stopped' })), 2, 'đối chứng: dừng tay với ngần ấy mục tiêu là cấp 2');
});

// Buổi thật, đi qua đúng đường mà trang nhận xét dùng.
function playedRecord(situationId, { t, address = 'cô', moments = [], change = () => {} }) {
  const state = createState(situationId, { address });
  Object.assign(state, { t, turns: 3 });
  change(state);
  const situation = situations[situationId];
  return makeRecord({ situation, state, ending: findEnding(state), log: [{ startedAt: 0 }], nameOf: () => 'Bạn' }, moments, 'mã');
}

test('ở cả tám tình huống, đồng hồ chạy hết mà chưa xong thì ra cấp 1, còn trong giờ thì chưa kết thúc', () => {
  assert.equal(ids.length, 8);
  for (const id of ids) {
    const { timeLimit } = situations[id];
    const record = playedRecord(id, { t: timeLimit });
    assert.deepEqual([record.reason, record.rank], ['time', 1], id);
    const state = createState(id);
    state.t = timeLimit - 1;
    assert.equal(findEnding(state), undefined, id);
  }
});

const everyRecord = () => ids.flatMap((situationId) => {
  const steps = Object.keys(situations[situationId].guidance);
  return ['resolved', 'stopped', 'time', 'crisis'].flatMap((reason) => (reason === 'resolved' ? [4] : [0, 2, 4]).flatMap((met) =>
    [[kind], [kind, harsh], []].flatMap((moments) => [2, 20].flatMap((turns) => [[], steps.slice(0, 2), steps].map((stepsDone) =>
      recordOf({ situationId, reason, met, moments, turns, stepsDone }))))));
});
const isBroken = (feedback) => typeof feedback !== 'string' || feedback.trim() === '' || /undefined|null|NaN|\{c[ôo]\}|\[object/i.test(feedback);

test('buổi nào cũng có đúng một phản hồi khác trống, buổi cũ thiếu cách xưng hô cũng vậy', () => {
  const records = everyRecord();
  assert.ok(new Set(records.map(rankOf)).size === 4, 'phải thử đủ bốn cấp');
  for (const record of records) {
    const { address, ...old } = record;
    for (const one of [record, old]) assert.ok(!isBroken(feedbackFor(one)), `${record.situationId} ${record.reason}: ${feedbackFor(one)}`);
    assert.equal(feedbackFor(old), feedbackFor(record));
  }
  assert.ok(isBroken('Lần sau bạn thử bước undefined') && isBroken('') && isBroken('Nói với {cô}'), 'đối chứng');
});

test('trang nhận xét chỉ tô một cấp và chỉ ghi một phản hồi, kể cả buổi cũ', () => {
  const findAll = (nodes, matches) => nodes.filter((node) => node instanceof FakeNode).flatMap((node) => [...(matches(node) ? [node] : []), ...findAll(node.children, matches)]);
  for (const id of ids) {
    const { address, rank, ...old } = playedRecord(id, { t: situations[id].timeLimit, moments: [harsh] });
    for (const record of [old, { ...old, address, rank }]) {
      const page = renderReview(record);
      const [mine, ...more] = findAll(page, ({ className }) => className === 'is-mine');
      assert.ok(mine.text.startsWith(ranks[0].name) && more.length === 0, id);
      const feedback = findAll(page, ({ className, text }) => className === 'next' && text.startsWith('Phản hồi cho bạn: '));
      assert.deepEqual(feedback.map(({ text }) => text), [`Phản hồi cho bạn: ${feedbackFor(record)}`], id);
    }
  }
});

test('phản hồi chỉ đúng việc cần làm tiếp theo', () => {
  const { guidance } = situations['GD-07'];
  const missing = feedbackFor(recordOf({ reason: 'stopped', met: 2, moments: [harsh], stepsDone: ['identify', 'a'] }));
  assert.ok(missing.includes('mục tiêu 3') && missing.includes(stepNames.analyse) && missing.includes(guidance.analyse[0]), missing);
  assert.doesNotMatch(missing, /mục tiêu 4|Im ngay/);
  assert.match(feedbackFor(recordOf({ moments: [kind, harsh] })), /“Im ngay!”.*“Nhắc nhở mà không làm em mất mặt”/);
  assert.match(feedbackFor(recordOf({ turns: 12 })), /12 lượt.*5 lượt/);
  assert.match(feedbackFor(recordOf()), /Thử thách/);
});

test('đủ mục tiêu mà học sinh vẫn mất bình tĩnh quá lâu thì phản hồi khuyên trấn an em trước, không khuyên nói gọn lại', () => {
  const advice = /Gom ý gọn lại|lên cấp 4/;
  assert.match(feedbackFor(recordOf({ turns: 12 })), advice, 'đối chứng: nói quá nhiều lượt thì đúng là cần gọn lại');
  const record = playedRecord('GD-01', { t: 200, change(state) {
    state.intentOkSince = 0;
    state.events = { 'reveals_reason:khang': 50, 'agrees_repair:khang': 60, reported: 70 };
    state.students.khang.crisisSeconds = 15;
  } });
  assert.deepEqual([record.reason, record.rank, record.goals.every(({ isMet }) => isMet)], ['crisis', 1, true]);
  for (const one of [record, recordOf({ reason: 'crisis', met: 2 })]) {
    assert.doesNotMatch(feedbackFor(one), advice);
    assert.match(feedbackFor(one), /mất bình tĩnh quá lâu.*trấn an em trước/);
  }
});
