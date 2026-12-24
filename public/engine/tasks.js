// Bảo gì làm nấy: lời giáo viên ứng với việc các em làm. Mẫu câu lấy từ phần đã train và đo trước đây.
const words = (list) => new RegExp(`(?<!\\p{L})(?:${list})(?!\\p{L})`, 'iu');

// Lời nhắc tới việc đã làm, sẽ làm, không cần làm hoặc nghĩa của từ thì không phải lời bảo làm ngay.
const helperWords = '(?: (?:ai|em|bạn|nào|các|cần|phải|được|nên|có|cho|vội|giữ|you|have|need|to))*';
const nextWords = (count) => `(?: (?!(?:thì|rồi|và|then|and) )[\\p{L}\\p{N}]+){0,${count}}`;
const notNow = [
  `(?:đừng|không|chưa|khỏi|khoan|dừng|ngừng|stop|đã|đang|từng|(?<!vừa .*)vừa|(?<!why )don['’]t|do not|not|never|no need|do you|did \\p{L}+|have you)${helperWords}`,
  `(?:lát nữa|tí nữa|lần sau|hôm qua|ngày mai|về nhà|sao|(?:cô|thầy) thấy|why(?! don['’]t)|later|yesterday|tomorrow)${nextWords(5)}`,
  "(?<!(?:giúp|hộ|cho|cùng|với) )(?:cô|thầy)|I(?: will| can|['’]ll)?|let me|they",
  '(?<!từ )từ|chữ|là|word|verb|say|means?|what does',
].join('|');
const alreadyDone = `(?:${nextWords(2)} (?:xong|rất|quá|rồi(?= đấy| ạ|\\P{L}*$))|${nextWords(6)} (?:chưa(?! ai)|à|hả))(?!\\p{L})`;
const aboutMeaning = ' (?:có )?(?:nghĩa|là|tiếng Anh|means?|in (?:English|Vietnamese))(?!\\p{L})';
const request = (list) =>
  new RegExp(`(?<!\\p{L})(?<!(?<!\\p{L})(?:${notNow}) )(?:${list})(?!\\p{L})(?!${alreadyDone}|${aboutMeaning})`, 'iu');

// Nhờ một việc ngoài lớp. Đuổi ra ngoài hay mời ra nói chuyện thì không phải.
const outside = '(?:ngoài|hành lang|sân|văn phòng|phòng \\p{L}+|thư viện|căng tin|lớp bên)';
const errand = '(?:lấy|mượn|mang|xách|gọi|báo|rửa|giặt|đổ|gửi|nộp|photo)';

export const tasks = {
  board: { pose: 'board', seconds: 25, asks: request("(?<!đứng |(?:nhìn|ngước|hướng|quay|chú ý|theo dõi|mắt)(?: \\p{L}+){0,2} |(?<!giúp )(?:cô|thầy) (?:viết|ghi|vẽ|dán|treo|chiếu)(?: \\p{L}+){0,5} )lên (?:bảng|trước lớp|(?:đây )?(?:viết|vẽ|ghi|làm|chữa|nói|kể|đọc|trình bày|giới thiệu))|(?:come|go|step)(?: up)? to the (?:board|front)|(?:write|draw|do|put)(?: \\p{L}+){0,6} on the board") },
  come: { pose: 'front', seconds: 12, asks: request("(?<!(?:nhìn|ngước|hướng|quay|chú ý|theo dõi|mắt|lấy|bỏ|để|đặt)(?: \\p{L}+){0,3} )(?:lại|lên|ra|qua) đây(?! (?:viết|vẽ|ghi|làm|chữa|nói|kể|đọc|trình bày|giới thiệu))|lại gần (?:cô|thầy)|(?:lên|ra) (?:nhận|lấy)|(?:lên|ra|lại) gặp (?:cô|thầy)|come (?:up |over )?here|come to me") },
  out: { pose: 'out', seconds: 20, asks: request(`(?:ra|xuống|sang|lên|qua) ${outside}(?: \\p{L}+){0,5} ${errand}|${errand}(?: \\p{L}+){1,6} (?:ở|từ|dưới|ngoài|bên|trên) ${outside}|go (?:outside|out|to the (?:office|library))(?: \\p{L}+){0,3} (?:get|bring|borrow|fetch)|(?:get|bring|borrow|fetch)(?: \\p{L}+){1,5} from (?:the )?(?:office|library)|ra (?:ngoài|hành lang|sân)(?! (?:đứng|ngay|cho|quỳ|nói|gặp|kể|với))|go (?:outside|out)(?! (?:now|and stand))`) },
  perform: { pose: 'board', seconds: 25, asks: request('diễn(?! ra| tả| giải| đạt| viên| văn)|đóng vai|thuyết trình|act (?:it )?out|role[ -]?play|perform') },
  write: { pose: 'write', seconds: 40, asks: request('chép(?! phạt| bài của)|ghi (?:bài|chép|lại|vào)|(?<!lên (?:\\p{L}+ ){0,6})viết (?:bài|lại|(?:một|hai|ba|bốn|năm|\\d+) (?:câu|từ|ví dụ))|(?:làm|viết|ghi|vẽ|trả lời)(?: [\\p{L}\\p{N}]+){0,6} (?:vào|ra) (?:vở|nháp|giấy|phiếu)|làm (?:bài|câu)(?: [\\p{L}\\p{N}]+){0,6} trong|take notes?|copy (?:it|this|that|them|these|those|the|down)|write(?: \\p{L}+){0,2} down|write(?: [\\p{L}\\p{N}]+){1,6} in(?:to)? your (?:notebooks?|books?)|write (?:an?|one|two|three|\\d+) (?:sentences?|paragraph)(?!.* on the board)') },
  stand: { pose: 'stand', seconds: 25, asks: request('đứng (?:hết )?(?:lên|dậy)|cả lớp đứng(?=\\P{L}*$)|stand up(?! for)|please stand|on your feet') },
  sit: { pose: 'listen', seconds: 6, asks: request("ngồi (?:hết )?(?:xuống|đi|nào|nhé)|cả lớp ngồi(?=\\P{L}*$)|mời (?:em|bạn|cả lớp|các em|\\p{Lu}\\p{L}+) ngồi|(?:về|trở lại) (?:chỗ|bàn)|sit down|(?:take|have) (?:a|your) seats?|be seated|(?:back|return) to your (?:seats?|desks?)") },
  clap: { pose: 'clap', seconds: 6, asks: request('vỗ tay|tràng pháo tay|clap|round of applause|a big hand') },
  raiseHand: { pose: 'raise', seconds: 10, asks: request("(?<!(?:nhớ|muốn nói thì) )giơ (?:cao )?tay(?! trước khi| và chờ| và nghe| rồi (?:mới|hãy|chờ))|xung phong|(?<!remember to )raise your hands?(?! before| first)|(?:put )?(?:your )?hands up|any volunteers?") },
  pairs: { pose: 'pairs', seconds: 40, asks: request("thảo luận|trao đổi|(?:theo|chia|làm|từng) (?:cặp|nhóm)|đổi vở|(?:hỏi|nói|kể|quay sang)(?: \\p{L}+){0,3} (?:bạn (?:cùng bàn|bên cạnh)|nhau)|in (?:pairs|groups)|pair up|discuss|(?:talk|turn|speak) (?:to|with) (?:your|a) (?:partners?|friends?|neighbou?rs?)|with your partners?") },
  think: { pose: 'think', seconds: 20, asks: request('suy nghĩ(?! của| gì| sao| thế nào)|nghĩ (?:kỹ|kĩ|xem|thử|đi|trong|thêm|ra|một|\\d+)|think (?:about|carefully|hard|first|for|again)|time to think|take (?:your time|a (?:moment|minute))') },
  nod: { pose: 'nod', seconds: 4, asks: request('gật đầu|nod') },
  shakeHead: { pose: 'shake', seconds: 4, asks: request('lắc đầu|shake your heads?') },
  look: { pose: 'listen', seconds: 12, asks: request("nhìn (?:lên|cô|thầy|về phía)|chú ý(?! của)|dừng (?:bút|tay|viết|chép|thảo luận|lại)|(?:bỏ|đặt|hạ) bút xuống|hết giờ|nghe (?:cô|thầy|bạn)|look (?:up|here|at (?:me|the board))|eyes on|listen(?: to me)?|time['’]?s up|time is up|pens down|stop writing") },
};
const conditional = words('(?<!(?:chưa|không|đừng) )ai(?! cũng)|em nào|bạn nào|một (?:em|bạn)|nếu|who|if|anyone|anybody|someone');
const leavesRoom = words('ra (?:ngoài|hành lang|sân)|cửa sau|go outside|leave the (?:class)?room');
const vietnamese = /(?<!(?:đừng|không|chưa|bớt)(?: \p{L}+){0,2} )(?:bằng|nói|dùng|thử) tiếng (?:Việt|mẹ đẻ)|in Vietnamese/iu;
export const asksForVietnamese = (text) => vietnamese.test(text.normalize('NFC'));

export const leavesClass = (text) => leavesRoom.test(text.normalize('NFC')) || taskIn(text)?.name === 'out';

// Bắt làm ngay, không cho em lựa chọn. Có "nhé", "giúp" thì chỉ là lời giục.
const forcingOne = words("(?:đứng (?:lên|dậy)|ngồi xuống|xin lỗi|trả lời|khai|nói)(?: \\p{L}+){0,4} (?:ngay|mau)(?! (?:nhé|nha|giúp|đi em))|apologi[sz]e (?:to \\p{L}+ )?(?:right )?now|stand up (?:right )?now");
const forcingAnyone = words('cấm (?:cãi|nói|khóc)|ngay lập tức');
export const forcesOne = (text) => forcingOne.test(text.normalize('NFC'));
export const isForced = (text) => forcesOne(text) || forcingAnyone.test(text.normalize('NFC'));

export const isMoving = (name) => ['board', 'front', 'out'].includes(tasks[name]?.pose);

// Việc cuối cùng được bảo làm trong lời nói. isForSome là chỉ vài em hợp thì làm.
export function taskIn(text) {
  const plain = text.normalize('NFC').replace(/["“][^"”]*["”]/g, '');
  if (leavesRoom.test(plain) && !tasks.out.asks.test(plain)) return undefined;
  const found = plain.split(/(?<=[.!?…])\s+|[,;:]\s*|\n/).flatMap((clause) =>
    Object.keys(tasks).map((name) => ({ name, at: clause.search(tasks[name].asks) })).filter(({ at }) => at >= 0).sort((a, b) => a.at - b.at));
  const last = found.at(-1)?.name;
  const isForSome = conditional.test(plain);
  return last && { name: isForSome && isMoving(last) ? 'raiseHand' : last, isForSome };
}
