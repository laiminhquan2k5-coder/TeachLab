// Hiểu lời giáo viên bằng phần đã học từ hàng nghìn câu mẫu, chạy ngay trên máy khi không có AI.
// Trọng số trong learned-weights.js do công cụ train tạo ra, không sửa tay.
import { biases, names, rules, weights } from './learned-weights.js';
import { moves } from './moves.js';

// Mỗi cụm một, hai, ba chữ liền nhau là một dấu hiệu, kèm dấu hỏi, chỗ đứng và những gì phần từ khoá đã nhận ra.
export function signsOf({ text, isPrivate, hasLesson, found, tone }) {
  const words = ['^', ...(text.toLowerCase().replace(/(?<!\p{L})thầy(?!\p{L})/gu, 'cô').match(/[\p{L}\p{N}]+/gu) ?? []), '$'];
  const groups = [1, 2, 3].flatMap((size) => words.slice(size - 1).map((_, at) => words.slice(at, at + size).join(' ')));
  return [...new Set([...groups, ...found.map((name) => `#${name}`), `#${found.length > 0 ? 'có' : 'trống'}`, `#${tone}`,
    isPrivate ? '@riêng' : '@lớp', ...(text.includes('?') ? ['?'] : []), ...(hasLesson ? ['#bài'] : [])])];
}

export function chancesOf(signs) {
  const known = signs.filter((sign) => Object.hasOwn(weights, sign)).map((sign) => weights[sign]);
  const share = 1 / Math.sqrt(known.length || 1);
  const sums = names.map((_, index) => biases[index]);
  for (const pairs of known) for (let at = 0; at < pairs.length; at += 2) sums[pairs[at]] += (pairs[at + 1] / 10) * share;
  return Object.fromEntries(names.map((name, index) => [name, 1 / (1 + Math.exp(-sums[index]))]));
}

const isFlag = (name) => moves[name].isRedFlag || name === 'discipline_task';
const MOST_MOVES = 3;

// Việc nào chắc thì lấy. Không việc nào chắc thì lấy việc khả dĩ nhất, trừ lời xúc phạm hay doạ, vì đoán nhầm ở đó là oan cho giáo viên.
export function movesFromLearning(reading) {
  const chances = chancesOf(signsOf(reading));
  const likely = names.filter((name) => chances[name] >= rules.least).sort((a, b) => chances[b] - chances[a]);
  // Ngoài kiểu xúc phạm mà từ khoá đã thấy, phần học chỉ thêm khi chưa có kiểu nào, để một câu không bị tính nhiều lần.
  const insults = likely.filter((name) => moves[name].isInsult);
  const seen = insults.filter((name) => reading.found.includes(name));
  const counted = seen.length > 0 ? seen : insults.slice(0, 1);
  const ranked = likely.filter((name) => !moves[name].isInsult || counted.includes(name));
  const sure = ranked.filter((name) => chances[name] >= (isFlag(name) ? rules.flag : rules.sure));
  return (sure.length > 0 ? sure : ranked.filter((name) => !isFlag(name)).slice(0, 1)).slice(0, MOST_MOVES);
}
