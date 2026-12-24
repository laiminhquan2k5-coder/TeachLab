// Chia câu thành các đoạn tiếng Việt và tiếng Anh, để bộ giọng đọc đúng từng thứ tiếng.
// Tiếng cười viết rời như "hi hi" tính là một từ, để không lẫn với "hi" và "he" của tiếng Anh.
const WORD = /\b(h[aei])(?: \1)+\b|-?[\p{L}\p{M}\d]+(?:['’-][\p{L}\p{M}\d]+)*/giu;
const VIETNAMESE_MARK = /\p{M}|đ/iu;
// Từ không có nguyên âm (B, TV), có chữ số hoặc là đuôi từ (-ing) thì đọc theo từ đứng cạnh.
const FOLLOWS_NEIGHBOR = /^-|\d|^[^aeiouy]+$/i;

// Âm tiết không dấu là thanh ngang, không đi với âm cuối c, ch, p, t, nên "not" hay "book" chắc chắn là tiếng Anh.
const BEFORE_E_I = '(?:[bdhklmnrstvx]|[cgkpt]h|ngh|nh|tr|qu)?(?:eo?|e[mn]|eng|i[amnu]?|inh)';
const BEFORE_A_O_U = '(?:[bcdghlmnrstvx]|[ckpt]h|gi|ng|nh|tr|qu)?(?:a[imnouy]?|ang|anh|o[aimn]?|ong|oa[iny]|oang|oanh|oen?|u[aimny]?|ung|uynh)';
const PLAIN_SYLLABLE = new RegExp(`^(${BEFORE_E_I}|${BEFORE_A_O_U}|(?:[hklmstv]|th|qu)?y)(?: ?\\1)*$`, 'i');
const ALSO_ENGLISH = new Set(`a am an ban be bin bun can chin day den do go gum gun ham hang he hen hi him hung i in
  lay long lung man may me men mom mum my no on ran ray run sang say so son song sum sun sung tan ten than the them then
  thin tin to ton tray van via`.split(/\s+/));

const SURELY_OTHER = 3;
const LIKELY_VIETNAMESE = 1.5;
const LEANING = 0.4;

export function splitByLanguage(text) {
  const words = [...text.matchAll(WORD)];
  let previousEnd = 0;
  let vi = { cost: 0, languages: [] };
  let en = { cost: 0, languages: [] };
  for (const { 0: word, index } of words) {
    const gap = text.slice(previousEnd, index);
    const cost = readingCost(word, previousEnd === 0 || /[.!?]/.test(gap));
    const changeCost = costOfChange(gap);
    [vi, en] = [
      readNext('vi', cost.vi, vi, en, changeCost),
      readNext('en', cost.en, en, vi, changeCost),
    ];
    previousEnd = index + word.length;
  }
  return cutWhereLanguageChanges(text, words, (en.cost < vi.cost ? en : vi).languages);
}

// Chọn cách đọc cả câu có tổng "độ gượng" nhỏ nhất, nên từ mơ hồ và tên riêng tự đi theo các từ xung quanh.
function readNext(language, wordCost, same, other, changeCost) {
  const best = other.cost + changeCost <= same.cost ? { ...other, cost: other.cost + changeCost } : same;
  return { cost: best.cost + wordCost, languages: [...best.languages, language] };
}

function readingCost(word, startsSentence) {
  // Viết hoa là trí tuệ nhân tạo, viết thường là "ai" trong "ai đó".
  if (word === 'AI') return { vi: SURELY_OTHER, en: 0 };
  const letters = word.normalize('NFD');
  if (FOLLOWS_NEIGHBOR.test(letters)) return { vi: 0, en: 0 };
  const hasMark = VIETNAMESE_MARK.test(letters);
  if (!hasMark && !word.split('-').every((part) => PLAIN_SYLLABLE.test(part))) return { vi: SURELY_OTHER, en: 0 };
  if (ALSO_ENGLISH.has(word.toLowerCase())) return { vi: LEANING, en: 0 };
  const isName = !startsSentence && /^\p{Lu}/u.test(word);
  if (isName) return { vi: 0, en: LEANING };
  return { vi: 0, en: hasMark ? SURELY_OTHER : LIKELY_VIETNAMESE };
}

function costOfChange(gap) {
  if (/['"‘’“”]/.test(gap)) return 0.1;
  return /[^\s]/.test(gap) ? 0.5 : 1;
}

function cutWhereLanguageChanges(text, words, languages) {
  const starts = words.flatMap(({ index }, i) => {
    if (i > 0 && languages[i] === languages[i - 1]) return [];
    const openingQuote = text.slice(0, index).match(/['"‘“(]*$/)[0];
    return [{ language: languages[i], at: i === 0 ? 0 : index - openingQuote.length }];
  });
  if (starts.length === 0) return [{ language: 'vi', text }];
  return starts.map(({ language, at }, i) => ({ language, text: text.slice(at, starts[i + 1]?.at).trim() }));
}
