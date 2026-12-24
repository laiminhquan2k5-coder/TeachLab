// Phân biệt hỏi vu vơ với hỏi đúng chuyện của em. Đọc từ lời nói, nên dùng chung cho cả AI lẫn từ khoá.
const has = (list) => new RegExp(`(?<!\\p{L})(?:${list})(?!\\p{L})`, 'iu');

const feelings = 'lo|sợ|buồn|mệt|bực|giận|cáu|tức|khóc|ngại|nản|tủi|xấu hổ|áp lực|căng thẳng|khó chịu|khó khăn';
// Hỏi thẳng có chuyện gì thì luôn là hỏi đúng chuyện.
const opening = has(
  "chuyện gì|có chuyện|(?:bị|làm) sao (?:thế|vậy|à|đấy|hả)|sao (?:thế|vậy)|(?:có|không|vẫn) ổn|điều gì (?:làm|khiến)|lý do|giấu (?:cô|thầy|gì|điều)|what happened|what['’]?s (?:wrong|going on|the matter)|are you (?:ok|okay|all right)|is (?:everything|something)",
);
const everyday = has([
  'ăn (?:gì|sáng|trưa|tối|cơm|kem|kẹo|quà)|uống|kem|kẹo|trà|cà phê|nấu|xe (?:đạp|máy|buýt|điện)|ai (?:chở|đưa đi|đón)|đi học bằng|tóc|áo|giày|mua ở đâu|xinh|thời tiết|trời (?:mưa|nắng|nóng|lạnh|đẹp)',
  'cuối tuần|nghỉ hè|du lịch|sinh nhật|bóng (?:đá|rổ|chuyền)|đá bóng|phim|nhạc|bài hát|ca sĩ|game|trò chơi|chơi gì|nuôi|chó|mèo|sở thích|thích (?:\\p{L}+ ){0,3}(?:gì|nào)|màu gì|biết (?:bơi|hát|nấu|sửa|đàn|chơi)',
  'eat|ate|food|ice cream|drink|tea|coffee|bikes?|bus|hair|shirt|shoes|weather|weekend|holidays?|birthday|football|soccer|movies?|music|songs?|games?|pets?|dogs?|cats?|hobby|hobbies|favou?rite|colou?rs?',
].join('|'));
// Mời em kể, hỏi vì sao, hỏi cảm xúc: đúng chuyện, trừ khi đang nói về chuyện thường ngày.
const inviting = has(
  `vì sao|tại sao|sao (?:em|con)|kể|tâm sự|chia sẻ|nói (?:cho |với )?(?:cô|thầy) (?:nghe|biết)|(?:nghĩ|thấy|định) (?:gì|sao|thế nào)|vướng|${feelings}|why|tell (?:me|us)|how (?:do|are) you feel(?:ing)?|worried|afraid|scared|sad|upset|angry|tired|problem|difficult|hard|stuck`,
);
const asking = /\?|(?<!\p{L})(?:gì|nào|đâu|không|chưa|à|hả)[\s.!…]*$|(?<=\p{L} )(?:không|chưa|à|hả)(?=,)/iu;
const chatting = ['inquiry', 'validate_feeling', 'offer_choice', 'praise_generic', 'acknowledge_idea'];

// AI hay đoán rộng tay, nên chuyện thường ngày thì không tin nguyên nhân mà AI ghi.
export function touchesTrouble({ topic }, { text, reading }) {
  const said = text.normalize('NFC');
  if (opening.test(said)) return true;
  if (everyday.test(said)) return false;
  return inviting.test(said) || has(topic).test(said) || reading.addresses_cause?.length > 0 || reading.moves.includes('validate_feeling');
}

export function isSmallTalk(situation, { text, reading }) {
  const { moves } = reading;
  const said = text.normalize('NFC');
  // "Trà hay cà phê?" là hỏi vu vơ, còn "con tự nói hay để cô nói?" là cho em chọn thật.
  const isAsking = moves.includes('inquiry') || (asking.test(said) && (moves.length === 0 || (moves.includes('offer_choice') && everyday.test(said))));
  return isAsking && moves.every((name) => chatting.includes(name)) && !touchesTrouble(situation, { text, reading });
}
