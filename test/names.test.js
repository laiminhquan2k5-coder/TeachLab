// Tên hai chữ: gọi "Khánh Vy" hay chỉ "Vy" đều đúng em, còn nhắc tới tên thì không phải là gọi.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { whoIsCalled } from '../public/engine/calling.js';
import { callName, peopleOf, plainName } from '../public/engine/classroom.js';
import { situations } from '../public/engine/situations.js';

const classes = Object.values(situations).map((situation) => ({ situation, people: peopleOf(situation) }));
const firstWord = (name) => name.split(' ')[0];
const bare = (name) => plainName(name).toLowerCase();

function forEveryone(check) {
  let checked = 0;
  for (const { situation, people } of classes) for (const person of people) { check(situation, person); checked += 1; }
  assert.equal(checked, 72, 'tám lớp, mỗi lớp chín em');
}
const assertCalled = (situation, text, ids) => assert.deepEqual(whoIsCalled(situation, text).ids, ids, `${situation.id}: ${text}`);

test('em nào cũng có tên hai chữ, và trong một lớp không có hai em trùng tên gọi', () => {
  assert.equal(callName('Khánh Vy'), 'Vy');
  forEveryone((situation, { name }) => assert.match(name, /^\p{Lu}\p{Ll}* \p{Lu}\p{Ll}*$/u, situation.id));
  for (const { situation, people } of classes) assert.equal(new Set(people.map(({ name }) => bare(callName(name)))).size, people.length, situation.id);
});

test('gọi cả tên hai chữ hay chỉ chữ sau đều nhận đúng một em', () => {
  forEveryone((situation, { id, name }) => {
    for (const called of [name, callName(name)]) {
      for (const text of [`${called} ơi!`, `Mời ${called}.`, `Cô mời ${called} đọc bài.`, `${called}, em thử đi.`, `Hiểu chưa ${called}?`, `${called} đọc bài đi em.`]) assertCalled(situation, text, [id]);
    }
  });
});

test('viết hoa hết, viết thường trước chữ ơi, hay không dấu thì vẫn nhận đúng em', () => {
  forEveryone((situation, { id, name }) => {
    for (const called of [name, callName(name)]) {
      const spellings = [
        `${called.toUpperCase()} ơi`, `${called.toUpperCase()} NGỒI XUỐNG`, `${called.toLowerCase()} ơi`, `mời ${called.toLowerCase()} đọc bài`,
        `${plainName(called)} ơi`, `${bare(called)} ơi`, `${plainName(called)}, can you try?`, `${called} ơi`.normalize('NFD'),
      ];
      for (const text of spellings) assertCalled(situation, text, [id]);
    }
    assertCalled(situation, `${firstWord(name)} ${callName(name).toUpperCase()} ơi`, [id]);
  });
});

test('câu chỉ nhắc tới tên thì không tính là gọi', () => {
  forEveryone((situation, { name }) => {
    for (const mentioned of [name, callName(name), name.toUpperCase(), name.toLowerCase()]) {
      for (const text of [`Em trả bút cho ${mentioned}.`, `Em hỏi ${mentioned} xem.`, `Đừng trêu ${mentioned} nữa.`, `Ai đồng ý với ${mentioned}?`, `Bút của ${mentioned} đâu?`]) assertCalled(situation, text, []);
    }
  });
});

test('nhắc tới tên không dấu cũng không tính là gọi', () => {
  forEveryone((situation, { name }) => {
    for (const text of [`Em trả bút cho ${plainName(name)}.`, `Đừng trêu ${plainName(name)} nữa.`]) assertCalled(situation, text, []);
  });
});

test('gọi hai em một lúc bằng tên hai chữ thì nhận đủ hai em, không thêm ai', () => {
  let pairs = 0;
  for (const { situation, people } of classes) {
    for (const one of people) for (const other of people) {
      if (one === other) continue;
      pairs += 1;
      assertCalled(situation, `${one.name} và ${other.name} lên bảng.`, [one.id, other.id]);
      assertCalled(situation, `${one.name} ơi, em trả bút cho ${other.name} đi.`, [one.id]);
    }
  }
  assert.equal(pairs, 8 * 9 * 8);
});

test('gọi cả tên thì không bị lẫn với từ thường, như Đăng Khoa học bài với khoa học', () => {
  const called = {
    'GD-07': { 'Đăng Khoa học bài đi em.': ['khoa'], 'ĐĂNG KHOA HỌC BÀI ĐI': ['khoa'], 'Khoa học là gì?': [], 'Môn khoa học hay nhỉ?': [], 'Cả lớp học khoa học nhé.': [] },
    'DH-04': { 'Minh Khoa học bài đi.': ['khoa'], 'Đức Tài liệu mà làm bài đi em.': ['tai'], 'Mở tài liệu ra.': [], 'Đức tính tốt là gì?': [] },
    'C1-GD': { 'Gia Bảo với Hà My lên bảng.': ['bao', 'bao_partner'], 'Gia Bảo là bạn của các con.': [], 'Cô bảo là trật tự.': [] },
    'GD-01': { 'Thành Đạt được điểm cao.': [], 'Quốc gia nào đông dân nhất?': [] },
  };
  for (const [id, sayings] of Object.entries(called)) for (const [text, ids] of Object.entries(sayings)) assertCalled(situations[id], text, ids);
});

test('chữ đầu của tên không trùng tên gọi của bạn khác cùng lớp, nên gọi mỗi chữ đầu thì không trúng nhầm ai', () => {
  const clashesIn = (names) => names.filter((name) => names.some((other) => other !== name && bare(callName(other)) === bare(firstWord(name))));
  for (const { situation, people } of classes) {
    assert.deepEqual(clashesIn(people.map(({ name }) => name)), [], situation.id);
    for (const { name } of people) assertCalled(situation, `${firstWord(name)} ơi`, []);
  }
  assert.deepEqual(clashesIn(['Bảo Ngọc', 'Gia Bảo']), ['Bảo Ngọc'], 'đối chứng');
});
