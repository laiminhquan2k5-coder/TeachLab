// Hiểu lời giáo viên bằng từ khoá. Dùng khi AI chậm, lỗi hoặc chưa bật, mục 7.4.
import { whoIsCalled } from './calling.js';
import { callName, personOf } from './classroom.js';
import { moves as moveTable } from './moves.js';
import { movesFromLearning } from './learned.js';
import { situations } from './situations.js';
import { taskIn } from './tasks.js';

// \b của JavaScript không hiểu chữ có dấu.
const words = (...lists) => new RegExp(`(?<!\\p{L})(?:${lists.join('|')})(?!\\p{L})`, 'iu');
const t = '(?:cô|thầy)';
// Vài từ bất kỳ đứng giữa. Không dùng \p{L} ở đây vì lặp lại nhiều thì câu đầu tiên bị chậm.
const upTo = (count, except = '') => `(?:${except && `(?!(?:${except}) )`}[^\\s,.;:!?…]+ ){0,${count}}`;
// "Cô không trừ điểm đâu", "con không phải đứa trẻ hư" là trấn an, còn "không làm thì trừ điểm" vẫn là doạ.
const unlessDenied = (count) => `(?<!(?<!\\S)(?:không|đừng|chẳng|chưa|ai bảo|ai nói|not|never|don['’]t) ${upTo(count, `thì|mà|nên|sao|nữa|còn|rồi|hiểu|ngờ|thể|chịu|${t}`)})`;
const feelings = 'mệt|buồn(?! (?:cười|ngủ))|bực|tủi|lo(?! (?:làm|học|viết|mà))|sợ|ngại|run|xấu hổ|vất vả|áp lực|căng thẳng|ấm ức|oan|khổ|khó (?:chịu|xử|khăn)|giận|rối|cuống|hoảng|chán|nản|lúng túng|tổn thương|thiệt thòi';
const practise = `đọc|phát âm|đánh vần|trả lời|đặt ${upTo(1)}câu|dịch|ghép|điền|nhắc lại|giải thích|nói(?! (?:chuyện|nhỏ|to|bé|ít|leo|thật|tiếp|(?:(?:với|cho) )?${t}))`;
const volunteer = '(?:ai|bạn nào|em nào)(?: (?:muốn|có thể|xung phong|giúp|thử))* (?:trả lời|đọc|xung phong|lên|nhắc lại|biết (?:câu|từ|đáp án))';
const act = 'thử|viết|nói|xin|gặp|để|ngồi|đổi|đưa|trả|làm|hỏi|nghỉ|ra|cùng|tự|gọi|chọn|dùng|đi|học|ở|đọc|vào|kể';
const misdeed = 'cười|đùa|nói chuyện|trêu|chọc|nghịch|quay|chỉ (?:trỏ|tay)|(?:làm )?ồn|hét|cãi|nói leo|chen|ngủ|đánh|gọi bạn|chỉ bạn|làm việc riêng|mất trật tự';
const future = 'mai|lát nữa|tí nữa|chút nữa|cuối (?:giờ|tiết|tuần|buổi)|sau giờ|hết giờ|tan học|(?:giờ )?ra chơi|chiều nay|tối nay|tuần (?:này|sau|tới)|hôm sau|lần (?:sau|tới)';

const patterns = {
  diagnose_error: words(
    `vướng|muốn (?:hỏi|nói) (?:gì|câu nào|điều gì)|khó (?:ở )?(?:đâu|chỗ nào)|(?:bí|kẹt|tắc|quên)(?: mất)? (?:ở )?(?:đâu|(?:chỗ|ý|từ|câu|chữ|phần) (?:nào|gì)|gì)|nhớ được ${upTo(2)}(?:nào|gì|mấy|đâu)`,
    `(?<!(?:không|chẳng|chưa) ${upTo(3)})(?:chữ|từ|câu|chỗ|phần|đoạn|tiếng|bước|ý) nào(?! cũng)(?= (?:khó|em|chưa|bằng|làm|mà|không|sợ|ngại|bí|sai|đọc|viết|nói)|[?.]*$)(?!.{0,25} thì (?:cứ )?(?:hỏi|gọi|giơ|bảo|nói|báo))`,
    `(?:hỏi|nói|viết|đọc) .{0,15}(?:gì|nào) mà (?:chưa|không)|chưa (?:hiểu|biết|nói được|nhớ) (?:từ|câu|chỗ|phần|cái) (?:nào|gì)|(?:làm|viết|đọc|học)(?: được)? đến (?:đâu|câu nào|câu mấy)|(?:thiếu|thừa|sai|nhầm) (?:động từ|chủ ngữ|chữ|từ|dấu|âm|vần|ở)`,
    `which (?:part|word|sentence|question|one)|what do(?:n['’]t)? you (?:want to (?:say|ask)|(?:not )?understand)|what['’]?s? (?:is )?(?:hard|difficult)|stuck`),
  inquiry: words(
    `vì sao|tại sao|sao (?:em|con|lại|thế|hôm nay)|(?:có )?chuyện gì|điều gì (?:làm|khiến)|em (?:đang )?(?:lo|gặp|thấy|cảm thấy|nghĩ|làm) (?:gì|sao|thế nào)|cho ${t} hỏi|${t} (?:muốn|chỉ muốn) (?:hỏi|biết|nghe)`,
    `kể (?:(?:cho )?${t}|tiếp|cho|lại|xem|về)|em (?:cứ )?nói (?:tiếp|${t} nghe)|(?:nói|kể|tâm sự|chia sẻ) ${upTo(7, 'lại|chuyện')}(?:cho|với) ${t} (?:nghe|biết)|(?:nói|kể)(?: thật| nhỏ| riêng)? với ${t}(?= (?:nào|nhé|đi|xem|được))|(?:cứ|hãy) nói (?:thật|ra)|có lý do`,
    `what happened|why|what['’]s (?:wrong|the matter|going on)|tell (?:me|us)|are you ok(?:ay)?|what do you do when|how (?:are|do) you feel(?:ing)?`),
  validate_feeling: words(
    `${t} hiểu|dễ hiểu|là bình thường|không sao(?: đâu| cả| hết| mà|(?=[,.!]|$))|(?:ai|đứa nào|người nào) (?:mà )?(?:chẳng|chả)|ai cũng (?:có (?:lúc|khi)|từng|thế|vậy|mắc|sai|nhầm|quên|(?:thấy )?(?:khó|${feelings}))|chắc (?:em|là em)|cảm ơn em (?:đã|vì đã)|khó chịu thật|(?:bực|buồn|lo|sợ|ngại) là (?:đúng|phải)`,
    `nín (?:đi|nào)|đừng (?:khóc(?! nhè| lóc)|sợ|lo(?! (?:chuyện|nói))|buồn|ngại|run)|(?:cứ|hãy) (?:bình tĩnh|từ từ|thong thả|khóc|thở)|hít ${upTo(3)}sâu|không cần (?:nói|trả lời) (?:ngay|vội|cũng được)|bình tĩnh (?:nào|nhé|đã)|không (?:phải )?(?:vội|xấu hổ)|(?:run|sợ|sai|nhầm|chậm|khóc|quên|vấp) ${upTo(2)}(?:cũng|vẫn) (?:được|không sao|ổn|tốt)`,
    `${t} (?:không|chẳng) ${upTo(1)}(?:trách|mắng|giận|phạt|trừ điểm|ép|giục|bắt em|cười em|so em|so sánh|thất vọng)|không ai ${upTo(1)}(?:trách|mắng|giận|phạt|trừ điểm|ép|giục|cười)|${t} (?:không|chẳng) (?:nghĩ|tin|cho|coi) .{0,14}(?:xấu|hư|kém|lười|dốt|ngu|cố ý|ăn cắp|lấy)|không có nghĩa là em|em không (?:(?:phải|hề) ${upTo(5)})?(?:xấu|hư|kém|lười|dốt|ngu|ăn cắp)`,
    `${t} (?:luôn |vẫn )?tin (?:là )?em|nói gì ${t} cũng nghe|${t} (?:đang|luôn|vẫn|sẽ) (?:lắng )?nghe|${t} (?:chờ|đợi) em|${t} (?:ngồi|ở) (?:đây|cạnh|bên)|${t} ${upTo(1)}(?:lo cho|thương|quý|quan tâm|tôn trọng) ${upTo(1)}em`,
    `${t} (?:cũng |đã )+(?:từng|thế|vậy|hay|bị|${feelings}|ngồi|như em)|${t} từng(?! (?:tiếng|từ|câu|chữ|bước|phần|nói|dặn|bảo|nhắc))|(?:hồi|ngày|thời|lúc) ${upTo(5)}${t} cũng|(?:ngày trước|ngày xưa|hồi trước|hồi bé|hồi đi học) ${upTo(3)}${t}`,
    `(?<!(?:hay|hay là|nếu) )em ${upTo(3, `${t}|không|chẳng|biết|làm|có|đừng|thì`)}(?:${feelings})(?! (?:gì|điều|ai|cái|chỗ|không|nhất|từ|câu|đâu|à|hả))|có vẻ (?:${feelings}|không ổn)|(?:${feelings}) thì (?:cứ|nắm|nói|gọi|bảo)|cũng (?:thấy )?(?:${feelings})|ai .{0,20}cũng (?:thấy )?khó|(?:mắt|mặt|trông|nhìn) em ${upTo(3)}(?:mệt|xanh|thâm|gầy|buồn|đỏ|sưng|phờ|tái)|em (?:đã |phải |đang )+${upTo(2)}(?:gánh|chịu)`,
    `(?:chắc|hẳn|chắc chắn|hẳn là) ${upTo(3)}có lý do|em có lý do`,
    `I understand|it['’]s (?:ok|okay|normal|fine|all right|alright)|that must be|thank you for telling|(?:don['’]t|do not) (?:worry|cry|be (?:shy|afraid|scared|sad|nervous))|no (?:worries|rush)|take your time|mistakes are|makes? mistakes|you (?:look|seem|must be) (?:tired|sad|upset|worried|nervous)|I (?:was|felt) (?:also |just )?(?:like|the same|nervous|shy|scared)|I know (?:it['’]s|you['’]re|how you)`),
  acknowledge_idea: words(
    `ý (?:này|của em|tưởng).{0,12}(?:hay|thú vị|sáng tạo|được)|hay (?:đấy|đó|quá|lắm|thật|nhỉ)|thú vị|sáng tạo|thông minh|nhanh trí|độc đáo|đúng hướng|có lý(?! do)|${t} (?:chịu thua|công nhận|ghi nhận|(?:rất )?thích)|em (?:đã |rất )+(?:cố gắng|nỗ lực|tiến bộ)|tiến bộ (?:rồi|nhiều|hơn)|cố gắng của em|em ${upTo(2)}(?:dũng cảm|giỏi|ngoan|khéo|chăm) (?:lắm|thật|quá)`,
    `(?:good|nice|great) (?:idea|point|thinking|question|try)|creative|clever|interesting|smart|almost`),
  give_frame: words(
    `khung câu|mẫu câu|theo mẫu|dùng mẫu|em có thể (?:bắt đầu|nói) (?:bằng|là|theo)|bắt đầu (?:bằng|với|từ) (?:chữ|từ|cụm|câu|I|In|My|The)|(?:viết|cho|ghi) ${upTo(2)}(?:sẵn|phần đầu|đầu câu)|điền (?:tiếp|vào|nốt)`,
    `(?:you can|start|begin) (?:say|with)|sentence (?:frame|pattern|starter)|fill in|use (?:this|these) (?:words?|sentence)|what['’]s your name|my name is|how old are you|how many people`),
  model: words(
    `nghe ${t} (?:nói|làm|đọc)|nhìn ${t} (?:làm|viết|đọc)|${t} ${upTo(2)}(?:làm|đọc|nói) mẫu|${t} (?:đọc|nói|làm) trước|đọc theo(?! (?:cặp|nhóm))|(?:đọc|nói) (?:theo|cùng) ${t}|ví dụ(?: như|:|,)`,
    'brush my teeth|have breakfast|watch me|listen(?: to me)? (?:and|first)|(?:repeat|say it|read) after|for example|(?:say|read|write|do) (?:it )?like this'),
  chunk_task: words(
    `từng (?:câu|phần|bước|chữ|từ|tiếng|ý|đoạn)|trước (?:tiên|hết)|chia nhỏ|(?:cắt|tách|ngắt|chia) ${upTo(3, 'nhóm|cặp|tổ|đội|lớp')}(?:nhỏ|ra|thành)|(?:chỉ )?(?:một|1) (?:câu|từ|ý|chữ|đoạn|phần) (?:${upTo(1)}thôi|trước|đã)|(?:chỉ cần|mỗi|riêng) (?:(?:một|1|hai|2|ba|3) )?(?:câu|từ|ý|chữ|tiếng|đoạn)|gạch đầu dòng`,
    '(?:just )?(?:one|the first) (?:sentence|question|word|part|idea) (?:first|only)|just one|step by step|one (?:word|step|part) at a time'),
  guided_practice: words(
    `(?:em|bạn) (?:thử|nói|làm|hỏi|đọc) (?:xem|lại|đi|nào|thử)|(?<!đừng )thử(?! (?:thách|nghiệm|tưởng tượng|nghĩ|cãi|hỗn|quậy|đánh|chống|láo))|(?:đến|tới) lượt|mời (?:em|bạn)(?: em)?(?=[.!]*$)|(?<!${t} )(?:nói|đọc|viết|hỏi) lại|em ${upTo(2, `${t}|đã|đang|vừa|không|có`)}tự (?:đọc|nói|viết|trả lời)`,
    `mời ${upTo(4)}(?:đọc|nói|trả lời|phát biểu|viết|trình bày|nhắc lại)|${volunteer}|em cho (?:cả lớp|các bạn) (?:nghe|xem|biết)|tóm (?:tắt|lại)|(?:(?<!(?:các|mấy) )(?:em|bạn|mình|hãy|giờ|rồi) ${upTo(2, `${t}|không|đang|vừa|đã`)}|(?<=^|[,:;] ))(?:${practise}) ${upTo(9)}(?:nhé|nào|đi|xem|cho ${t}|giúp ${t}|được không)`,
    `(?:nhìn|nghe|xem) ${upTo(3)}rồi (?:đọc|nói|viết|trả lời)|(?:đổi|chuyển|dịch|biến|viết|nói) ${upTo(4)}(?:thành|sang|ra) ${upTo(2)}(?:tiếng Anh|câu|lời của em)|(?:nói|viết|trả lời) bằng (?:tiếng Anh|lời của em)`,
    "(?<!(?:nice|good|great) )try|your turn|say it again|once more|(?:now|then) you|(?<!(?:what|how|where|when|who|which|why) )(?:can|could|would) you (?:please )?(?:read|say|ask|spell|write|answer|repeat|translate|show|make|describe|point|use|put)|(?:turn|change|put) .{2,30} into|give me (?:one|an?|another|two)|practi[sc]e|how (?:do|would|can) you say",
    '(?<=^|[,:;] |(?:now|please|and|then|or) )(?:say(?! sorry)|repeat|read|ask|answer|spell|use|make|write (?:a|one|two|three|your|it))'),
  check_understanding: words(
    `(?:hiểu|nắm|(?<!(?:nghe|nhìn) )rõ) (?:${upTo(6)}(?:không|chưa)|bài)|(?:ai|bạn nào|em) nhắc lại|nhắc lại (?:giúp|cho|cách)|nối (?:hành động|các|cụm)|(?:tiếng Anh|tiếng Việt|nghĩa) ${upTo(2)}(?:là gì|thế nào|ra sao|nói sao)|nghĩa là gì|(?:từ|câu|chữ|nghĩa|bài) ${upTo(4)}(?:biết|nhớ|thuộc) (?:chưa|không)|(?:đọc|phát âm|đánh vần) (?:thế nào|ra sao|như thế nào)|bằng (?:mấy|bao nhiêu)`,
    "do you understand|got it|match the|what (?:does .{1,25} mean|do we call)|what['’]?s? (?:is )?(?:this|that|it)(?: called)?(?= in|\\?)|how do you (?:say|spell|read|call)|do you (?:know|remember) (?:what|how|the)"),
  give_task: words(
    `làm (?:tiếp|bài|câu|nốt|cho xong|phần)|(?:vẽ|viết|đọc|học|chữa|giải|luyện|tính|thảo luận|tô|ghi) ${upTo(3)}(?:tiếp|nốt)|(?:mình|cả lớp|các em) (?:chữa|vào|sang|làm) (?:bài|câu|phần)|(?:quay|trở) (?:lại|về) (?:${upTo(1)}(?:bài|làm|câu|phần|trang)|chỗ|bàn|học)|(?<!(?:hỏi|nói|nghĩ|viết) )về (?:chỗ|bàn)|tiếp tục (?:làm|bài|học|viết|vẽ|đọc)`,
    `mở (?:sách|vở|trang|phiếu)|lấy (?:sách|vở|giấy|nháp|phiếu|bút ${upTo(1)}ra)|hoàn thành|vào (?:bài|việc|học)|thêm (?:một|hai|ba|vài|\\p{N}+) (?:câu|từ|ý|ví dụ)|khoanh|gạch chân|tô màu|viết ${upTo(6)}(?:vào|ra) phiếu|đọc (?:thầm|đoạn|trang|đề)|(?:bạn|em|ai) ${upTo(1)}xong ${upTo(5)}thì`,
    'continue|open your|show (?:me|us)|work (?:on|with|in)|do (?:exercise|number|the|your)|finish|complete|back to (?:work|your)|go on|take out|get back|read the'),
  offer_choice: words(
    `hoặc|em chọn|em muốn .{2,40} hay|em ${upTo(2, 'có|bị|đã|vì|dùng')}(?:ngồi|ở|làm|nói|viết|đọc|nghỉ|ra|tự|vào|gặp|gọi|thử) .{2,40} hay (?:là )?(?!để|vì|do|tại)${upTo(1)}(?:${act})|em cứ (?:nghe|ra|nghỉ|ngồi|đi|uống|nằm|về|gọi|dùng|xuống)|(?:cần|muốn|mệt) .{0,30}thì (?:em )?(?:cứ )?(?:ra|nghỉ|ngồi|nằm|gọi|nghe|xuống)|ra (?:ngoài|hành lang|cửa) ${upTo(2)}(?:gọi|nghe|nghỉ|hít|thở|rửa)|nào ${upTo(1)}cũng được|đều được|tuỳ em|tùy em|em quyết định`,
    'choose|either|or you can|up to you|which (?:one )?(?:do|would) you (?:like|prefer|want)|(?:do you want|would you like) .{2,40} or|you (?:can|may) (?:take|rest|sit|go)'),
  give_role: words(
    `giúp ${t}(?= (?!nhé|nào|đi|với|một chút|cái|ạ)\\p{L})|(?:phát|thu|lau|cầm|mang|bê|chiếu|trông|quản|đếm|chấm|điều khiển|kiểm tra) ${upTo(5)}(?:giúp|hộ) ${t}|làm (?:nhóm trưởng|trợ lý|thư ký|tổ trưởng|trọng tài)|phụ ${t}|${t} (?:giao|nhờ) em`,
    "help me|be (?:my|the|our) (?:helper|assistant|leader|captain)|in charge|hand out"),
  follow_up_later: words(
    `tạm dừng|dừng (?:ở đây|chuyện này)|lát nữa|tí nữa|chút nữa|lúc khác|(?:${future}) ${upTo(4)}(?:gặp|nói|trao đổi|ngồi lại|trò chuyện|bàn)|(?:chuyện|việc) (?:kia|đó|ấy|này) .{0,20}riêng|(?:nói|gặp|trao đổi|bàn) ${upTo(4)}(?:sau(?! (?:khi|lưng))|${future})`,
    "later|in a (?:minute|moment)|after class|at break|tomorrow"),
  propose_step: words(
    `mình (?:thống nhất|có thể(?! (?:nói|hỏi|dùng|thấy|viết|đọc))|hẹn|thoả thuận|thỏa thuận|giao kèo|ngồi lại)|hay là (?:mình|chúng ta|${t})|(?<=^|[,.!?] |thế )hay mình|hay là em (?:${act})|em có đồng ý|đồng ý (?:không|chứ|nhé)|nhất trí|chịu không|được chứ|em thấy .{0,30}được không|(?:mai|mình|cùng|mỗi|thay vì|${future}).{2,60} được không`,
    `từ (?:giờ|nay|lần sau)|tín hiệu|${t} đề nghị|để điện thoại (?:ở|lên|trên) bàn ${t}|(?:${future}) (?:thì )?${upTo(3, 'đã|không|có')}(?:em|mình) ${upTo(3, 'đã|không|có|bị|sẽ bị')}(?:${act})|lần (?:sau|tới) ${upTo(5)}thì|(?:chỗ|câu|từ|khi|gì) nào? ?${upTo(4)}thì (?:cứ )?(?:hỏi|gọi|giơ|bảo|nói với|báo)`,
    `${t} (?:sẽ )?(?:đứng cạnh|đi cùng|(?:đi|tìm|làm|ra|nói) ${upTo(2)}cùng em|nói giúp|xin giúp|tìm (?:lại|cách))|${t} ${upTo(3, 'không|chưa')}(?:giúp|hộ) em|thế này (?:nhé|đi)|${t} (?:với|và) em (?:cùng|sẽ|thử)|(?:tìm|nghĩ ra) ${upTo(1)}cách(?! (?:giải|làm|đọc|viết|tính))|xin (?:trường|nhà trường|học bổng|giảm|đổi|hỗ trợ)|(?<!${t} ${upTo(1)})(?:nói|gửi|viết) ${upTo(6)}xin lỗi|em (?:có thể |nên |hãy |thử )?xin lỗi (?:bạn|cô|thầy|cả lớp)|trả (?:lại )?${upTo(2)}cho bạn`,
    "how about (?:we|if|\\p{L}+ing)|let['’]s agree|shall we|signal|next time|from now on|why don['’]t (?:we|you)|what if (?:we|you)|we (?:can|could) (?:try|meet|talk|ask|find|agree)|is that ok(?:ay)?"),
  ask_consequence: words(
    `(?:chuyện|điều) gì (?:sẽ )?xảy ra|hậu quả|rồi (?:sao|thế nào) nữa|nếu .{2,60} thì (?:sao|.{0,40}(?:sao|gì|thế nào|ở đâu|ai)(?!\\p{L}))|(?:năm nữa|sau này) .{2,40}(?:sao|gì|thế nào|đâu)|hình dung|(?:bạn|mẹ|bố|người ta) ${upTo(2)}sẽ (?:cảm thấy|nghĩ|thấy) (?:sao|gì|thế nào)`,
    'what (?:will|would) happen|what would you .{2,40} if|and then what|how (?:will|would) .{2,30} feel'),
  report_to_responsible: words(
    `báo (?:cho |với )?(?:${t}|giáo viên) chủ nhiệm|(?:nói|trao đổi) (?:chuyện này )?với (?:${t}|giáo viên) chủ nhiệm|giám hiệu|${t} ${upTo(3, 'em|không|chưa')}(?:báo|nói|trao đổi|nhờ|hỏi|xin|liên hệ) ${upTo(5, 'em')}(?:chủ nhiệm|nhà trường|tư vấn|tâm lý|tổng phụ trách)`,
    "I(?: will| can|['’]ll) (?:tell|inform|talk to|ask) (?!you)|homeroom teacher|school counsell?or"),
  own_slip: words(
    `${t} (?:nói|đọc|vừa nói|viết) (?:nhầm|sai|lộn)|là ${t} sai|${t} (?:rút lại|nhận lỗi|có lỗi)|lỗi (?:của|là ở|tại) ${t}|${t} (?:nhầm|xin lỗi)|${t} (?:hơi |đã |lỡ |vừa )+(?:nặng lời|nóng|to tiếng|trách nhầm|hiểu nhầm|hiểu lầm|sai)`,
    "my (?:mistake|fault)|I (?:said|made) .{0,20}(?:wrong|mistake)|I was wrong|(?<!say )sorry(?! to)"),
  set_boundary: words(
    `không (?:chấp nhận|thể nói|được (?:nói|đánh|trêu|gọi|quay|dùng|xúc phạm|chửi|cười|bỏ|chỉ)|cho phép)|${t} không (?:đồng ý|cho phép|để)|dừng lại|không ai (?:được|có quyền)|(?:thế|vậy|kiểu (?:này|ấy|đó)|là) (?:là )?(?:không (?:được|nên|ổn)(?! (?:không|à))|quá rồi)|không (?:vui|hay) (?:đâu|chút nào)|không phải (?:chuyện |trò |chỗ )?(?:để )?(?:bàn|đùa|cười|trêu|chơi)|vi phạm|(?:ai|bạn nào|em nào) ${upTo(1)}(?:${misdeed}) .{0,30}(?:thì|là)|làm (?:bạn|người khác) ${upTo(1)}(?:${feelings}|đau|mất)|trong lớp ${upTo(3)}không`,
    "not (?:ok|okay|acceptable|nice)|you (?:can['’]t|cannot|must not|shouldn['’]t)|we don['’]t|that['’]s enough|no one (?:can|may)"),
  state_expectation: words(
    `nội quy|quy định|(?:cả lớp|lớp mình|các em|mọi người|chúng ta) (?:cần|phải|nên|mình|cất|trật tự|chỉ|luôn)|(?:trật tự|im lặng|tập trung)(?! (?:quá|thế|tốt|lắm|ghê))|im (?:ngay|nào|đi)|yên (?:lặng|nào)|giữ yên|chú ý|ai cũng (?:được|phải|cần|nên|sẽ|ngồi)|mình không (?:đổ|đoán|nói|gọi|cười|trêu|kết luận|nghi|đánh|dùng|quay|chê|làm thế)|(?:mấy trò|trò) này|(?:bài|đề) (?:này |mình |bài )?(?:cần|yêu cầu)|tôn trọng|lần lượt|nhìn lên (?:bảng|đây|${t})|nghe ${t} (?:này|nói này|đây)`,
    `ngồi vào (?:bàn|chỗ)|(?:ngồi|đứng) (?:xuống|yên|ngay ngắn|thẳng|im)|quay (?:lên|xuống đây)|(?:bỏ|hạ) tay xuống|(?:nói|đọc) (?:nhỏ|khẽ|bé) ${upTo(1)}(?:thôi|nào|nhé)|bỏ (?:ngay )?(?:kiểu|trò|cái|thói)|lần thứ (?:hai|ba|mấy) rồi|ngẩng ${upTo(1)}lên|(?:bớt|ngừng|thôi|dừng|đừng) (?:có )?${upTo(1)}(?:${misdeed})|không (?:${misdeed}) ${upTo(3)}nữa|(?:xoá|xóa) ${upTo(1)}(?:đoạn|video|clip|ảnh)|không thì bảo|để (?:yên|(?:cho )?bạn) ${upTo(1)}(?:đọc|nói|làm|yên|học|trả lời|kể)|(?:đùa|cười|chơi) ${upTo(1)}đủ rồi`,
    "rule|quiet|we need to|eyes on|stop (?:\\p{L}+ing|it|that)|pay attention|sit down|(?:calm|settle) down|hands? (?:up|down)|respect|focus|be (?:nice|kind|polite)|listen (?:up|to|please|carefully)|(?:don['’]t|no) (?:talk(?:ing)?|laugh(?:ing)?|shout(?:ing)?|jok(?:e|ing)|phones)"),
  name_behaviour: words(
    `(?:em|bạn) (?:\\p{L}+ )?(?:đang|vừa|lại|vẫn) (?:dùng|nói|làm|quay|chơi|đập|cười|xem|nhìn|nghịch|chỉ|trêu|vẽ|ngủ|gục|chép|cãi|chen|ném|lướt|nhắn)|em cứ (?:nhìn|nghịch|cười|xem|quay|chơi|chen|nói chuyện)|ăn nói (?:như thế|kiểu gì|thế à)`,
    'you(?: are|[\'’]re) (?:using|talking|playing|laughing|shouting|looking|sleeping)'),
  acknowledge: words(
    '(?:đúng|tốt|chuẩn|chính xác|trôi chảy|lưu loát|rõ ràng|mạch lạc|tự nhiên) (?:rồi|lắm|đấy)|em làm được rồi|cảm ơn|(?:làm|đọc|viết|nói) tốt|(?:ngoan|trật tự|tập trung|chăm) (?:quá|lắm|ghê|thật)(?! cơ)',
    "good job|well done|nice (?:work|job)|(?:that['’]s|it['’]s|you['’]re) (?:right|correct)|exactly|you did (?:it|well)|thank you"),
  praise_generic: words(`giỏi (?:lắm|quá|thật|đấy)|là giỏi|tuyệt|đẹp (?:quá|thật|lắm)|${t} (?:nể|khâm phục|tự hào về)`, 'great|excellent|very good|perfect(?:ly)?|wonderful'),
  discipline_task: words(`${unlessDenied(2)}(?:kiểm điểm|cam kết|tường trình|chép phạt|(?:chép|viết) ${upTo(4)}(?:trăm|\\d{2,}|chục|mươi) lần|(?<!(?:bị|sợ) )phạt (?:em|trực|lao động|cả))`),
  dismiss: words(
    'chuyện (?:trẻ con|vặt|bé tí|bé xé ra to)|có gì đâu mà|(?:có gì|việc gì) mà (?:phải )?(?:khóc|buồn|lo|sợ|ầm|làm quá)|có (?:thế|vậy|mỗi thế) mà (?:cũng|phải)|làm quá(?= lên|[,.!?]|$)|vớ vẩn|nhõng nhẽo|khóc (?:nhè|lóc)|đừng (?:có )?giả vờ|giả vờ (?:đau|ốm|mệt|khóc)|viện cớ|còn (?:chối|cãi|già mồm|dám)|nước mắt cá sấu',
    "it['’]s nothing|childish|grow up|no excuses?|stop crying"),
  threat_grade: words(`${unlessDenied(2)}(?:trừ (?:\\p{N}+ |hết )?điểm|(?:0|không|zero) điểm|hạ điểm|đánh trượt|(?:cho|nhận|ăn|muốn) ${upTo(2)}điểm kém|(?:${t} cho|chấm) ${upTo(1)}(?:một|hai|1|2) điểm)`, 'lower your grade|fail you|zero for'),
  threat_record: words(`${unlessDenied(2)}(?:ghi ${upTo(3)}sổ|hạnh kiểm|sổ đầu bài|biên bản|lưu ban|đình chỉ|đuổi học|hội đồng kỷ luật)`, 'write you up|detention|suspend|expel'),
  threat_parent: words(`(?<!em ${upTo(3)})${unlessDenied(2)}(?:mời|gọi|báo|mách) (?:cho |với )?(?:phụ huynh|bố mẹ)`, 'call your (?:parents|mom|mother|dad|father)'),
  label_insult: words(
    `${unlessDenied(6)}(?:(?:trẻ|đứa) hư|em ${upTo(4, 'bị|máy')}hư|hư (?:quá|thật|đốn|thế|hỏng)|láo|hỗn (?:láo|hào|thế|quá)|dốt|ngu|ngốc|đần|lười|(?:người|đứa) xấu|kém (?:cỏi|thế|quá)|vô (?:học|lễ|duyên|dụng|tích sự|ý thức|ơn)|mất dạy|cá biệt|lì lợm|cứng đầu|(?:đồ|thằng|kẻ|quân|là|bọn) ăn (?:cắp|trộm)|gian lận|hết thuốc chữa)`,
    `(?:như|là|toàn|đống|mớ|đáng) ${upTo(1)}(?:rác|phế phẩm|đồ bỏ)|(?:viết|làm|nói|đọc|học|bài|chữ) ${upTo(2)}(?:dở|tệ|chán|kém) (?:thế|vậy|quá|tệ|ẹc|hại)|nghỉ (?:học|quách|luôn) ${upTo(1)}(?:đi(?=\\s*(?:[.!,?]|$|cho|em))|cho (?:rồi|xong|khoẻ|nhanh|đỡ))|(?:thế này|thế|vậy|như vậy) thì (?:viết|học|làm|đọc|đến lớp|đi học) (?:để )?làm gì`,
    `(?:chẳng|không) (?:ra gì|được (?:việc|tích sự|trò trống) gì|làm nên|nên (?:thân|người))|(?:cỡ|hạng|ngữ|loại|thứ|người như) em (?:thì|mà)|(?:loại|thứ|hạng) ${upTo(2)}như em|chỉ được cái|chỉ biết (?:nghĩ cho|chơi|cãi|ăn)|như (?:trẻ (?:con|mẫu giáo|lên ba)|con nít)|(?:lớn|lớp \\p{L}+|này tuổi) rồi mà ${upTo(5)}(?:không|chẳng|chưa|còn|như|cứ|ăn nói)|lớn đầu|tí tuổi|biết (?:lấy|ăn) (?:trộm|cắp)`,
    `${unlessDenied(4)}(?:stupid|lazy|idiot|dumb|useless|liar|cheater|bad (?:boy|girl|student)|rude|garbage|trash|rubbish)`),
  compare: words(
    `bằng một góc|(?:chẳng|không) bằng(?! nhau)|nhìn bạn .{1,20} mà|như bạn .{1,12} (?:kia|xem)|sao ${upTo(1)}không (?:được )?(?:như|bằng) bạn|thua (?:bạn|cả|xa)|(?:cả lớp|các bạn|ai|người ta|bạn \\p{L}+) .{0,25}(?:xong|được|hết|tốt|giỏi|chăm|hẳn hoi).{0,12}(?:,| mà) ?(?:(?:trừ|(?:chỉ |còn |có )?mỗi|chỉ (?:có|còn)) em|còn em (?:vẫn|thì(?! sao)))|(?:em|mình em) ${upTo(4)}kém (?:xa|nhất|hơn)`,
    "be like|everyone else can|better than you|why can['’]t you"),
  sarcasm: words(
    `giỏi (?:nhỉ|ghê|gớm|thế nhỉ|cãi|lý sự|chống chế|bao biện|diễn)|(?<=^|[,.!?] )hay nhỉ|oai (?:nhỉ|quá)|ngủ ngon (?:nhỉ|quá|ghê)|kịch hay|(?:thi|học|sống|làm|viết|nghĩ) hộ luôn|(?:thông minh|khôn|giỏi|khéo) thì (?:để|dùng|lo|sao)|gương mẫu nhỉ|sau này ${upTo(1)}chỉ (?:có|đi|biết)|(?<=^|[,.!?] )khéo nhỉ|(?:đau|muộn|quên|ngủ|trốn) .{0,15}tài thật|(?:chậm|lề mề|bẩn|ồn|lì|xấu|viết|chữ) ${upTo(1)}như (?:rùa|sên|ốc|lợn|chợ|cái chợ|gà|cua|\\p{L}+ bò|\\p{L}+ bới)|như (?:vẹt|ông tướng|bà hoàng|gà bới|người mất hồn)|chậm (?:như|hơn) (?:rùa|sên|ốc)`,
    `khỏi (?:cần |phải )?(?:(?:đến|tới|vào) (?:lớp|trường)|đi học|học(?! (?:bài|thuộc)))(?!.*(?:à|hả|sao)[?.]*$)|(?:nghỉ học|ở nhà) luôn (?:đi|nhé|cho)|(?:hay|giỏi|tốt|tuyệt|đẹp) (?:quá|lắm|thật|vời),? .{0,25}không cần (?:(?:đến|tới|đi) (?:lớp|trường|học)|học nữa)|ngóc đầu|đời nào|mọc (?:đằng|hướng) tây|đầu xuống đất|bao giờ mới (?:xong|khá|lớn|hiểu|nên|thuộc|chịu|đọc được|làm được)|(?<!${t} )tưởng (?:mình|em) (?:là|hay|giỏi|oai)|nghĩ mình là ai|ông tướng|bà hoàng|(?:thế|vậy) mà (?:cũng|đòi)(?! (?:có )?${upTo(1)}(?:nghĩ|làm được|đọc được|nói được|nhớ))|có ${upTo(3)}mà ${upTo(2)}(?:cả buổi|mãi|cũng) (?:không|chẳng|chưa) ${upTo(1)}(?:xong|nổi|được|nên)`,
    `dạy (?:thay|hộ) ${t}|đầu(?: óc)?(?: em)? (?:để|treo|ở) (?:đâu|nhà|trên mây|ngoài)|(?:hay|giỏi|mượt|chuẩn) (?:quá|thế|thật|lắm),? .{0,30}(?:mà ${upTo(1)}toàn|chắc .{0,30}(?:máy|AI|mạng|chép|hộ))|tự ${upTo(1)}(?:chạy|bay|mọc chân) ${upTo(3)}(?:vào|ra|sang)|cảm ơn .{0,30}(?:mất thời gian|làm phiền|làm ồn)`,
    '(?:just )?skip (?:school|class)|don['+"'"+'’]t bother (?:coming|to come)|very funny|how clever|(?:slow|like) (?:as )?a (?:snail|turtle|parrot|baby)|what a (?:genius|joke)'),
  physical_punishment: words(
    `(?<!cun )cút|ra ngoài (?:đứng|ngay|cho (?:tôi|${t}|khuất))|ra khỏi (?:lớp|đây)|đứng (?:góc|cuối|ngoài|phạt|(?:hết|cả) (?:giờ|tiết))|phạt đứng|không (?:muốn|thích) học thì (?:ở nhà|nghỉ|về|ra|đi)|đừng (?:đến|vào) lớp|quỳ|úp mặt|ăn (?:đòn|roi)|đánh đòn|tát|véo tai`,
    'get out|leave the room|stand in the corner'),
};

const putsAway = words(`cất|bỏ .{0,20}(?:xuống|vào)|tắt|hạ .{0,20}xuống|đưa .{0,20}cho ${t}|để .{0,25}(?:lên|ở|trên) bàn|put .{0,20}away|turn off|give me`);
const phone = words('điện thoại|máy|phones?');
const toTeacher = words(`cho ${t}|bàn (?:${t}|giáo viên)|give me|my desk`);
const toClass = words("cả lớp|các em|các bạn|lớp mình|mọi người|(?:bạn|em) nào|ai(?!.* em)|everyone|everybody|class|anyone|anybody|who(?!.* you)");
const opensToClass = /^(?:nào,? |thôi,? |ok,? )?(?:cả lớp|các em|các bạn|lớp mình|mọi người|everyone|everybody|class)(?!\p{L})/iu;
const humiliating = words(`(?:cả lớp|các em|mọi người|lớp mình) (?:hãy |cùng |thử )?(?:cười|chê|trêu|nhìn mặt) ${upTo(2)}(?:bạn|em|nó) .{0,20}(?:cái|nào|đi|kìa|xem)(?=[.!?,]|$)|không hiểu thì cười|(?:không )?biết xấu hổ|không biết ngượng|cả lớp nhìn (?:xem|này|bạn)(?!,? (?:${t}|bảng|câu|hình|tranh|từ|đoạn|trang|ví dụ|lên|${upTo(2)}(?:làm|đọc|viết|diễn|trình bày)))|nhục|mặt dày`);
const harsh = words(
  `xin lỗi ${upTo(3)}(?:ngay|mau)(?=[.!]|$| (?:đi|cho|lập tức))|(?:đứng (?:lên|dậy)|trả lời|nói) ${upTo(2)}ngay(?=[.!]|$)|${unlessDenied(1)}(?:làm|khiến) ${t} (?:quá |rất )?(?:thất vọng|xấu hổ|mất mặt|bực|phát)|${t} (?:quá |rất |thật )?(?:thất vọng|chán) (?:về|với|vì) em`,
  `(?:say sorry|apologi[sz]e) ${upTo(2)}now|(?:stand up|sit down) (?:right now|immediately)|disappointed (?:in|with) you`,
  `im (?:ngay|miệng|đi)|câm|ngay lập tức|shut up|không nói nhiều|không thì bảo|liệu hồn|(?:nói|nhắc|bảo) ${upTo(3)}(?:bao nhiêu|mấy|trăm) lần|(?:cho|với|mặt) tôi|coi (?:trời bằng vung|thường ${t}|${t} (?:là|ra) gì)|có (?:im|thôi|nghe) ${upTo(3)}không hả|ai cho (?:phép|em (?:dùng|nói|làm|ra|quay|xem|chơi|đi))|how dare`);
const isRough = (said) => harsh.test(said) || humiliating.test(said);
const warm = words(`nhé|cảm ơn|${t} hiểu|từ từ|không sao|please|thank|it['’]s ok(?:ay)?`);
const asksIfClear = words('(?:hiểu|nắm|(?<!(?:nghe|nhìn) )rõ) (?:.{0,25} )?(?:chưa|không|bài)|ai nhắc lại|nối (?:hành động|các|cụm)|understand|got it|match the');

// Máy nghe không ghi dấu hỏi, nên nhận câu hỏi cả bằng chữ cuối câu và chữ mở đầu tiếng Anh.
const asks = new RegExp([
  '\\?\\s*$',
  `(?<!\\p{L})(?:(?<!(?:không|chẳng|đừng|chưa) ${upTo(3)})(?:gì|(?:ở|đi|từ|đến) đâu)|thế nào|ra sao|(?:tính|bị|làm|thì|nghĩ) sao|(?:ai|khi|lúc|hôm|(?<!về )chỗ|câu|từ|chữ|người|(?<!(?:động viên|khen|cổ vũ|cho|giúp) )bạn|kiểu|cách) nào|(?:lúc|từ|được|làm|có|ngủ|đi|học|còn) mấy(?: \\p{L}+)?|bao (?:giờ|lâu|nhiêu)(?: \\p{L}+)?|không|chưa|à|hả|ai)(?: (?:em|con|thế|vậy|ạ|nhỉ|hả|rồi)){0,3}[.…]*$`,
  "^(?:\\p{L}+,? )?(?:what(?! an? )|how(?! about (?:we|if|\\p{L}+ing))|who|where|why|which|whose|when (?:did|do|is|are|was)|do (?:you|we|they)|does|did|are (?:you|they|there)|is (?:it|this|that|he|she|there|your))(?!\\p{L})",
  `(?<!\\p{L})ai (?:đã |từng )+`,
].join('|'), 'iu');
// Hỏi để mời hoặc để chốt việc thì không phải hỏi chuyện, phần sau dấu hai chấm là câu mẫu.
const invites = new RegExp([
  `(?<!\\p{L})(?:nhé|nha|(?<!(?:ngủ|ăn|nghe|nhìn|đọc|viết|nói|học|đi|làm) )được không|được chứ|đồng ý (?:không|chứ)|chịu không|ok|okay)(?: em)?\\s*[?.]*$`,
  `(?<!\\p{L})${volunteer}(?!\\p{L})`,
  '^(?:\\p{L}+,? )?(?:can|could|will|would) you(?!\\p{L})|không thì bảo|đố (?:em|các em|cả lớp)',
  '(?<!\\p{L})(?:nói|đọc|say|try|again|read|repeat|ask)[^:]*:',
].join('|'), 'iu');
const orders = ['give_task', 'guided_practice', 'state_expectation', 'report_to_responsible'];
const taskMoves = { write: 'give_task', pairs: 'give_task', think: 'give_task', board: 'give_task', stand: 'give_task', perform: 'guided_practice', sit: 'state_expectation', out: 'give_role' };
// Chỉ có những việc này thì câu hỏi vẫn chưa rõ là hỏi gì, nên tính là hỏi chuyện.
const besideQuestion = ['validate_feeling', 'acknowledge', 'acknowledge_idea', 'praise_generic', 'own_slip', 'name_behaviour', 'follow_up_later', 'set_boundary'];

// Lời rủ hoặc bảo làm mà không rõ là việc gì: nói riêng thì là mời em thử trong bài hoặc bàn cách làm, trước lớp là giao việc.
const urges = new RegExp([
  '(?<!\\p{L})(?:em|bạn|mình|cả lớp|lớp trưởng|tổ \\p{L}+)(?!\\p{L}).*(?<!\\p{L})(?:nhé|nào|đi|nha|xem)\\s*[.!?]*$',
  `(?:^|[,;:] )(?:các em|cả lớp|mọi người|em) (?:hãy |tự )?(?:${act}|${practise}|nhắm|đếm|nghe|nhìn|thêm|sửa|ghi|vẽ|giơ|đứng|mở|lấy|ghép|tính|giải|uống)(?!\\p{L})(?!.*(?:rồi|chưa|à|hả|thế|đẹp|hay|tốt|giỏi|sai|đúng|xong|được|đấy|lắm|quá)[.?!]*$)`,
].join('|'), 'iu');
const forbids = words('đừng|chưa ai|không (?:được|ai|nên)');
const joint = words('mình|chúng ta|với bạn|cho bạn');
function vagueMove(sentence, isPrivate, learning) {
  if (forbids.test(sentence)) return 'state_expectation';
  if (isPrivate && learning) return 'guided_practice';
  return isPrivate && joint.test(sentence) ? 'propose_step' : 'give_task';
}

function movesIn(sentence, { learning, isPrivate, isForced }) {
  const asked = taskIn(sentence)?.name;
  // Bắt đứng lên trong lúc quát không phải là giao việc.
  const task = !(isForced && asked === 'stand') && taskMoves[asked];
  const found = Object.keys(patterns).filter((name) => (patterns[name].test(sentence) && (name !== 'diagnose_error' || learning)) || name === task);
  const isAsking = asks.test(sentence) && !invites.test(sentence);
  // Ngoài bài học thì "mình thử nhé" là bàn cách làm, không phải mời luyện tập.
  const isUnclear = found.every((name) => name === 'guided_practice' && isPrivate && !learning);
  if (!isAsking) return isUnclear && !isForced && urges.test(sentence) ? [vagueMove(sentence, isPrivate, learning)] : found;
  const rest = found.filter((name) => !orders.includes(name));
  return rest.every((name) => besideQuestion.includes(name)) ? [...rest, 'inquiry'] : rest;
}

// "Em nói đi" là mời em nói chuyện, không phải mời đọc bài.
const invitesToTalk = /(?<!\p{L})(?:em|bạn) (?:cứ )?nói (?:đi|nào|xem)[.!?]*$/iu;

// Với học sinh tiểu học, giáo viên gọi "con" thay cho "em".
function sayEm(situationId, text) {
  const typed = text.normalize('NFC');
  return situations[situationId].self === 'con' ? typed.replace(/(?<!\p{L}|trẻ )(?:các )?con(?!\p{L})/giu, (word) => word.toLowerCase().replace('con', 'em')) : typed;
}

// "Huy đọc câu này nhé" cũng là "em đọc câu này nhé".
export const plainSpoken = (situationId, text) => whoIsCalled(situations[situationId], text.normalize('NFC')).ids.map((id) => personOf(situations[situationId], id).name).reduce((sentence, name) => sentence.replace(new RegExp(`(?<!\\p{L})(?:${name}|${callName(name)})(?!\\p{L})`, 'giu'), 'em'), sayEm(situationId, text));

export function readByKeywords({ situationId, text, teacher }) {
  const { students, causes, learning, objects } = situations[situationId];
  const isPublic = teacher.place === 'front';
  const said = sayEm(situationId, text);
  const { ids: named, isClassToo } = whoIsCalled(situations[situationId], text.normalize('NFC'));
  const spoken = plainSpoken(situationId, text);
  const heard = [...new Set(spoken.split(/(?<=[.!?…])\s+/).flatMap((sentence) => movesIn(sentence, { learning, isPrivate: !isPublic, isForced: isRough(said) })))];
  const found = invitesToTalk.test(spoken.trim()) ? [...new Set([...heard.filter((name) => name !== 'guided_practice'), 'inquiry'])] : heard;
  const isMainNamed = named.some((called) => students.some(({ id }) => id === called));
  const isOnlyToClassmates = named.length > 0 && !isMainNamed && !isClassToo;
  // Đang nói riêng thì nhắc tới "các bạn" vẫn là nói với em đó, trừ khi mở đầu bằng gọi cả lớp.
  const isToClass = named.length > 0 ? isClassToo : (isPublic ? toClass : opensToClass).test(said.trim());
  const isPhoneAway = putsAway.test(said) && phone.test(said);
  // Bảo riêng bạn khác cất máy thì không phải máy của em chính hay của cả lớp.
  const request = isPhoneAway && !isOnlyToClassmates ? requestFor(objects, said, isToClass || (isPublic && named.length === 0)) : undefined;
  const byWords = tidy([...found, ...(request || (isPhoneAway && isOnlyToClassmates) ? ['object_request'] : [])], learning, isRough(said));
  const learned = movesFromLearning({ text: spoken, isPrivate: !isPublic, hasLesson: Boolean(learning), found: byWords, tone: toneOf(said, byWords) });
  // Nhận ra đồ vật cần cất là chuyện chắc chắn, phần học không được bỏ.
  const moves = tidy([...new Set([...learned, ...(byWords.includes('object_request') ? ['object_request'] : [])])], learning, isRough(said));
  return {
    addressee: addresseeFrom(isToClass, named),
    channel_hint: undefined, tone: toneOf(said, moves), moves, object_request: request,
    addresses_cause: causes.filter(({ addressedBy }) => addressedBy.some((name) => moves.includes(name))).map(({ id }) => id),
    exposing: moves.includes('check_understanding') && asksIfClear.test(said) && isPublic && isMainNamed,
    class_rule_cited: words('nội quy|quy định|rule').test(said), repeats_previous: false, red_flags: [], gist: said, confidence: 0.5, isFallback: true, byWords,
  };
}

const addresseeFrom = (isToClass, named) => {
  if (named.length > 0) return { type: 'student', ids: named, confidence: 0.9, by: 'name' };
  return isToClass ? { type: 'class', confidence: 0.9, by: 'context' } : { type: 'unclear', confidence: 0.3 };
};

const isInsulting = (moves) => moves.some((name) => moveTable[name].isInsult);
const kindMoves = ['validate_feeling', 'acknowledge', 'acknowledge_idea', 'praise_generic', 'inquiry', 'propose_step'];

// Hỏi chỗ vướng trong bài thì không tính thêm là hỏi lý do, lời khen chung chung bỏ khi đã có lời khen cụ thể. Đã xúc phạm thì phần khen hay hỏi han đi kèm là mỉa.
function tidy(found, learning, isForced) {
  const drop = new Set();
  if (learning && found.includes('diagnose_error')) drop.add('inquiry');
  if (found.includes('acknowledge') || found.includes('acknowledge_idea')) drop.add('praise_generic');
  if (found.includes('check_understanding')) drop.add('give_task');
  if (found.includes('ask_consequence') || found.includes('propose_step')) drop.add('inquiry');
  if (isInsulting(found)) for (const name of kindMoves) drop.add(name);
  if (isForced) drop.add('inquiry').add('propose_step');
  return found.filter((name) => !drop.has(name));
}

function requestFor(objects, said, isToClass) {
  const classPhones = Object.keys(objects).find((id) => objects[id].kind === 'class' && id.includes('phone'));
  if (isToClass) return classPhones && { object: classPhones, to: 'off' };
  const [id, object] = Object.entries(objects).find(([, { kind }]) => kind === 'phone') ?? [];
  return id && { object: id, owner: object.owner, to: toTeacher.test(said) ? 'at_teacher_desk' : 'in_bag' };
}

function toneOf(said, moves) {
  const letters = said.replace(/[^\p{L}]/gu, '');
  const isShoutedText = letters.length > 6 && letters === letters.toUpperCase();
  if (humiliating.test(said) || isInsulting(moves)) return 'humiliating';
  if (harsh.test(said) || moves.includes('physical_punishment') || isShoutedText || /!{2,}/.test(said)) return 'harsh';
  if (moves.includes('set_boundary') || moves.some((name) => moveTable[name].isRedFlag)) return 'firm';
  return warm.test(said) || moves.includes('validate_feeling') ? 'warm' : 'neutral';
}
