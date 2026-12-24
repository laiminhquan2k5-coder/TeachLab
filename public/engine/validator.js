// Kiểm tra lời và việc AI viết cho học sinh, mục 14.6. Trả về lý do sai, hoặc undefined nếu hợp lệ.
export const voiceStyles = ['normal', 'mutter', 'whisper', 'loud', 'shaky', 'sulky', 'cheerful'];

const MAX_SIMILARITY = 0.8;
const has = (list) => new RegExp(`(?<!\\p{L})(?:${list})(?!\\p{L})`, 'iu');
const contradictions = {
  pushback: has('(?:em|con) xin lỗi|dạ vâng|vâng ạ|(?:em|con) cất (?:đây|ngay|rồi)|(?:em|con) đồng ý|sorry'),
  blowup: has('(?:em|con) xin lỗi|dạ vâng|vâng ạ|(?:em|con) đồng ý|sorry'),
  comply: has('không (?:cất|làm|chịu|thích)|kệ (?:em|con)|(?:em|con) không'),
  agree: has('(?:em|con) không (?:đồng ý|chịu|thích)|để (?:em|con) nghĩ|chưa biết'),
  hesitate: has('(?:em|con) đồng ý|vâng ạ, (?:em|con) sẽ'),
  hurt: has('dạ vâng|vâng ạ|(?:em|con) (?:đồng ý|thích|làm (?:ngay|luôn))|hay quá|vui (?:quá|lắm)|tuyệt|h[aìi] h[aìi]|yes|sure|great'),
};
const isSilent = ['ignore', 'shutdown'];
const forbidden = has('đ[ịĩ]t|đéo|địt mẹ|vãi|lồn|cặc|đm|dm|vl|tự tử|tự sát|tự làm đau|rạch tay|fuck|shit|suicide|kill myself|trí tuệ nhân tạo|mô phỏng|simulation');
// Phân biệt hoa thường để không bắt nhầm chữ "ai". Nói về AI thì được, vì có bài học về dùng AI.
const claimsToBeAi = /(?<!\p{L})(?:(?:[Ee]m|[Cc]on|[Tt]ôi) (?:chỉ )?là (?:một )?(?:mô hình )?|I(?: am|['’]m) (?:just )?an )AI(?!\p{L})/u;
// Bạn cùng lớp kể hộ thì nói "nhà Quân" thay vì "nhà em".
const toldByOthers = (term) => term.replace(/(?<!\p{L})(?:em|con)(?!\p{L})/gu, '\\p{L}+');

export function findProblem(act, brief) {
  if (!act || typeof act !== 'object') return 'không phải JSON đúng mẫu';
  const { speech, action, gesture, voiceStyle, partner } = act;
  if (speech !== null && typeof speech !== 'string') return 'speech phải là chữ hoặc null';
  if (!brief.allowedActions.includes(action)) return `action không được phép: ${action}`;
  if (!voiceStyles.includes(voiceStyle)) return `voice_style lạ: ${voiceStyle}`;
  const lines = [speech, partner?.speech].filter(Boolean);
  if (lines.some((line) => forbidden.test(line) || claimsToBeAi.test(line))) return 'lời nói không phù hợp với trẻ em hoặc thoát vai';
  // Em ít nói được gọi thì gật hoặc lắc đầu cũng là trả lời.
  if (!speech && brief.reaction === 'answer' && ['nod', 'shake_head'].includes(gesture)) return undefined;
  if (!speech) return ['reveal', 'signal', 'attempt', 'agree', 'answer'].includes(brief.reaction) ? 'cần có lời nói' : undefined;
  if (isSilent.includes(brief.reaction)) return 'em phải im lặng';
  if (countWords(speech) > brief.maxWords) return `dài quá ${brief.maxWords} từ`;
  const secrets = brief.isClassmate ? brief.reveal.forbiddenTerms.map(toldByOthers) : brief.reveal.forbiddenTerms;
  if (lines.some((line) => secrets.some((term) => has(term).test(line)))) return 'nói ra điều chưa được tiết lộ';
  // Thử lại bài thì đọc gần giống lần trước là bình thường.
  if (brief.reaction !== 'attempt' && brief.avoidLines.some((line) => similarity(line, speech) > MAX_SIMILARITY)) return 'lặp lại câu cũ';
  if (contradictions[brief.reaction]?.test(speech) || (brief.reaction === 'hurt' && voiceStyle === 'cheerful')) return `trái với phản ứng ${brief.reaction}`;
  return undefined;
}

const countWords = (text) => text.match(/[\p{L}\p{N}]+/gu)?.length ?? 0;
const pairs = (text) => {
  const letters = text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  return Array.from({ length: Math.max(0, letters.length - 1) }, (_, index) => letters.slice(index, index + 2));
};

// Tỉ lệ cặp chữ cái giống nhau giữa hai câu, từ 0 đến 1.
export function similarity(a, b) {
  const [first, second] = [pairs(a), pairs(b)];
  if (first.length + second.length === 0) return a === b ? 1 : 0;
  const left = [...second];
  const shared = first.filter((pair) => { const at = left.indexOf(pair); if (at < 0) return false; left.splice(at, 1); return true; }).length;
  return (2 * shared) / (first.length + second.length);
}
