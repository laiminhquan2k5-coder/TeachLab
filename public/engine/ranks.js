// Cấp độ sau mỗi tình huống. Xếp theo luật cố định nên ai chấm cũng ra một kết quả, AI không tham gia.
import { stepNames } from './goals.js';
import { situations } from './situations.js';
import { speakTo } from './templates.js';

const SPARE_TURNS = 3;

export const ranks = [
  { rank: 1, name: 'Chán', rule: 'Hết giờ mà chưa xử lý xong, học sinh mất bình tĩnh quá lâu, hoặc chưa đạt nửa số mục tiêu.' },
  { rank: 2, name: 'Tạm được', rule: 'Dừng giữa chừng, nhưng đã đạt từ nửa số mục tiêu.' },
  { rank: 3, name: 'Tốt', rule: 'Đạt đủ mục tiêu trong giờ, còn lời chưa phù hợp hoặc nói hơi nhiều lượt.' },
  { rank: 4, name: 'Xuất sắc', rule: `Đạt đủ mục tiêu, không có lời nào chưa phù hợp, và chỉ hơn cách xử lý tham khảo nhiều nhất ${SPARE_TURNS} lượt nói.` },
];

const unfitMoment = ({ review }) => review.moments.find(({ indicators }) => indicators.some(({ isFit }) => !isFit));
const isBrief = ({ turns, review }) => turns <= review.referenceLength + SPARE_TURNS;

export function rankOf(record) {
  const { isResolved, reason, goals } = record;
  if (isResolved) return !unfitMoment(record) && isBrief(record) ? 4 : 3;
  const metCount = goals.filter(({ isMet }) => isMet).length;
  return reason === 'stopped' && metCount > 0 && metCount * 2 >= goals.length ? 2 : 1;
}

// Mỗi buổi chỉ một phản hồi: việc đáng làm nhất để lên cấp tiếp theo.
export function feedbackFor(record) {
  const { situationId, isResolved, reason, goals, turns, address, review } = record;
  if (rankOf(record) === 4) return 'Bạn vừa đạt mục tiêu vừa giữ được cách nói phù hợp. Hãy thử lại ở chế độ Thử thách, không có gợi ý.';
  if (reason === 'crisis') return 'Học sinh mất bình tĩnh quá lâu nên buổi luyện phải dừng. Lần sau bạn hạ giọng và trấn an em trước, rồi mới nhắc tới việc cần làm.';
  const missed = goals.find(({ isMet }) => !isMet);
  if (!isResolved && missed) {
    const step = Object.keys(stepNames).find((name) => situations[situationId].guidance[name] && review.steps.some((past) => past.name === stepNames[name] && past.at === null));
    const question = step && speakTo(situations[situationId].guidance[step][0], address ?? 'cô');
    return `Mục tiêu còn thiếu: ${missed.label}.${question ? ` Lần sau bạn thử bước ${stepNames[step]}: ${question}` : ''}`;
  }
  const moment = unfitMoment(record);
  if (!moment) return `Bạn nói ${turns} lượt, cách xử lý tham khảo cần khoảng ${review.referenceLength} lượt. Gom ý gọn lại là lên cấp 4.`;
  return `Câu “${moment.text}” chưa đạt tiêu chí “${moment.indicators.find(({ isFit }) => !isFit).name}”. Đổi cách nói ở chỗ này là lên cấp 4.`;
}
