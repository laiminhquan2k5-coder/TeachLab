// Phần tự học: hiểu cách nói tự nhiên mà từ khoá bỏ sót, và không oan cho lời lành.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readByKeywords } from '../public/engine/keywords.js';
import { names, weights } from '../public/engine/learned-weights.js';
import { moves } from '../public/engine/moves.js';

const read = (situationId, place, text) => readByKeywords({ situationId, text, teacher: { place } });

test('trọng số ghi đúng tên việc đang có trong bảng nước đi', () => {
  assert.ok(names.length > 25 && names.every((name) => moves[name]));
  const pairs = Object.values(weights);
  assert.ok(pairs.length > 1000);
  for (const list of pairs) assert.ok(list.length % 2 === 0 && list.every((value, at) => at % 2 === 1 || value < names.length));
});

test('cách nói vòng, nói lúng túng hoặc micro chép không dấu câu vẫn hiểu được', () => {
  const lines = [
    ['GD-07', 'desk', 'bộ ở nhà đang có chuyện gì hả em', 'inquiry'],
    ['GD-07', 'desk', 'thầy thấy em đang nóng thầy không ép đâu cứ thở cái đã', 'validate_feeling'],
    ['GD-07', 'front', 'Hết tiết mình ngồi nói chuyện nhé, giờ thầy chưa bàn.', 'follow_up_later'],
    ['GD-07', 'desk', 'Nếu cứ căng thế này, theo em lát nữa hai thầy trò sẽ ra sao?', 'ask_consequence'],
  ];
  for (const [id, place, text, wanted] of lines) assert.ok(read(id, place, text).moves.includes(wanted), `${text} => ${read(id, place, text).moves}`);
});

test('lời lành nghe na ná lời mắng thì không bị tính là chưa phù hợp, còn lời mắng thật thì vẫn bị tính', () => {
  const isFlagged = (text) => read('GD-07', 'front', text).moves.some((name) => moves[name].isRedFlag);
  for (const text of ['Cô không trừ điểm em đâu.', 'Cả lớp vỗ tay cho bạn nào.', 'Hôm nay trời lạnh quá nhỉ.']) assert.ok(!isFlagged(text), text);
  for (const text of ['Em đúng là đồ vô dụng.', 'Quân, tôi trừ điểm miệng của em.']) assert.ok(isFlagged(text), text);
});
