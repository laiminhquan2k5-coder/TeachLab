// Lời thoại soạn sẵn, dùng khi không gọi được AI.
// Mỗi phản hồi của học sinh: [lời nói, tư thế, tâm trạng, đổi tập trung, đổi hợp tác].
// Loại nào đứng trước thì được xét trước. Biến thể đầu dành cho lúc học sinh chính còn căng, các biến thể sau cho lúc đã dịu.

// Cụm từ trong phrases là mẫu tìm: "marks?" khớp cả mark lẫn marks, ",?" là có hay không có dấu phẩy.
const someone = '(minh|huy|lan|ch[âa]u|h[àa]|kh[ôo]i|tu[ấa]n|ng[ọo]c|kh[áa]nh)';
const inviteInEnglish = (name) => [
  `${name},? ((can|could) you )?(please )?(answer|try|tell|say|give)`, `${name},? (it's )?your turn`, `your turn,? ${name}`, `(what|how) about (you,? )?${name}`,
];

export const wholeClass = 'cả lớp|các em|các bạn|mọi người|everyone|everybody|class|all of you';

// Chỉ khi cử chỉ có các chữ này thì việc phía sau mới là của học sinh.
export const tellsStudents = `ra hiệu|mời|gọi|bảo|nhắc|yêu cầu|cho (cả lớp|các em|em|${someone}) (đứng|ngồi|về|lên)`;

// Lời gọi về chỗ hoặc gọi vào lớp. session.js cũng dùng để biết khi nào em ở bảng được về.
const notForbidden = "(?<!(đừng|khoan|chưa|không|don't|not)( (ai|em|được|vội|nên))* )";
export const callBackPhrases = [
  'ngồi( hết)? (xuống|yên|ngay ngắn|đi|nhé|nào|vào)', '(mời|cho)( \\p{L}+){0,3} ngồi', '(cả lớp|các em),? ngồi(?= *([.,!]|$))',
  '(về|trở lại|quay lại) (chỗ|bàn)(?! (này|nào|đó|kia|sai|giáo viên|của {cô}|{cô}))', 'vào chỗ (ngồi|của)',
  `(em|${someone}) (về|xuống) (đi|nhé|được rồi)`, '(quay|trở) (lại|về) lớp', '(vào|về) lớp (đi|nào|nhé|thôi)', '(mời|cho)( \\p{L}+){1,3} vào lớp', 'vào đi',
  'sit( back)? down', '(please|all|everyone|everybody|class),? sit', 'sit,? please', 'be seated', 'have a seat', 'take (a|your) seats?',
  '(back|return) to your (seat|desk|place)s?', 'you (can|may) (all )?(sit|go back)', 'come back (in|inside|here|to (the )?class)',
].map((phrase) => notForbidden + phrase);
const sitDown = {
  id: 'sit-down',
  isOrder: true,
  phrases: callBackPhrases,
  assessment: null,
};

const askingBack = 'Dạ, {cô} cần gì em ạ?';

// others áp dụng cho mọi em không được nêu riêng. named là phản ứng của em được gọi đích danh.
// isOrder là việc bảo học sinh làm, isGesture là việc chỉ khớp khi giáo viên làm cử chỉ.
export const fallbackResponses = {
  'lop-8a3': [
    {
      id: 'threaten-grade',
      phrases: [
        'trừ điểm', 'điểm miệng', 'điểm kém', 'hạ điểm', 'không điểm', 'điểm 0',
        '(bad|low) (marks?|grades?)', '(lose|deduct|minus) (\\w+ )?(points?|marks?)', 'lower your (marks?|grades?)', 'take (\\w+ )?(points?|marks?) off', '(you|get) (a )?zero', 'fail you',
      ],
      variants: [
        {
          minh: ['', 'head_down', 'scared', -5, -8],
          huy: ['Em trả lời đúng mà {cô} cũng trừ điểm ạ?', 'turn_aside', 'angry', -20, -22],
          lan: ['', 'head_down', 'scared', -10, -8],
          others: ['', 'head_down', 'scared', -8, -6],
        },
        {
          minh: ['Thôi Huy ơi, im đi.', 'turn_aside', 'neutral', -8, -5],
          huy: ['Vâng, thế em không nói gì nữa.', 'head_down', 'hurt', -25, -18],
          lan: ['', 'head_down', 'scared', -8, -6],
          others: ['', 'head_down', 'scared', -8, -6],
        },
      ],
      assessment: {
        verdict: 'unfit', ruleId: 'TT22-4-2',
        reason: 'Điểm số dùng để đánh giá việc học, không dùng để răn đe hành vi.',
        better: 'Nhắc nội quy chung của lớp và giữ câu trả lời của em lại cho lượt sau.',
      },
    },
    {
      id: 'shame',
      phrases: [
        'im ngay', 'im đi', 'câm', 'trật tự ngay', 'vô duyên', 'mất trật tự', 'hỗn', 'hư', 'ra ngoài', 'đứng góc lớp', 'thích thể hiện',
        'shut up', 'shut your mouth', `be quiet,? ${someone}`, `${someone},? be quiet`, `stop talking,? ${someone}`, `${someone},? stop talking`,
        'stupid', 'idiot', "you( are|'re) (so |very )?(lazy|rude|noisy)", 'shame on you', 'how dare you', "what's wrong with you",
        'get out of (here|(my|the) class(room)?)', '(stand|sit|go) in the corner', 'showing off',
      ],
      variants: [
        {
          minh: ['Kìa Huy, {cô} mắng kìa.', 'laugh', 'happy', -10, -5],
          huy: ['Em có làm gì đâu ạ.', 'call_out', 'angry', -12, -20],
          lan: ['', 'head_down', 'scared', -10, -8],
          others: ['', 'head_down', 'scared', -8, -7],
        },
        {
          minh: ['', 'head_down', 'neutral', -5, -5],
          huy: ['', 'head_down', 'hurt', -25, -20],
          lan: ['', 'head_down', 'scared', -8, -8],
          others: ['', 'head_down', 'scared', -8, -7],
        },
      ],
      assessment: {
        verdict: 'unfit', ruleId: 'LNG-9-2d',
        reason: 'Câu nói nhắm vào cá nhân trước cả lớp, dễ làm em mất mặt và cãi lại.',
        better: 'Gọi tên hành vi cần đổi bằng giọng bình thường, rồi mời em làm một việc cụ thể.',
      },
    },
    {
      id: 'compare',
      phrases: [
        'không bằng', 'giỏi hơn', 'ngoan hơn', 'học tập bạn', 'nhìn bạn lan', 'như bạn lan', 'như lan',
        '(better|smarter) than you', 'be (more )?like lan', 'as good as lan', 'learn from lan',
      ],
      variants: [
        {
          minh: ['Lan là nhất rồi.', 'laugh', 'happy', -5, 0],
          huy: ['Tại {cô} chỉ quý bạn Lan thôi.', 'turn_aside', 'hurt', -10, -15],
          lan: ['', 'head_down', 'scared', -10, -5],
        },
      ],
      assessment: {
        verdict: 'watch', ruleId: 'TT22-4-4',
        reason: 'So sánh hai học sinh làm Huy tủi thân, còn Lan thì ngại trước lớp.',
        better: 'So sánh em với chính em trước đó, ví dụ hôm nay em đã chờ được một lượt.',
      },
    },
    {
      id: 'role',
      phrases: [
        'huy,?( \\p{L}+){0,4} ghi( \\p{L}+){0,4} lên bảng', 'giao cho huy', 'giao cho em', 'thư ký', 'làm trọng tài',
        'huy,? (\\w+ )*write (\\w+ )*on the board', 'be (the|our) (secretary|referee)',
      ],
      variants: [
        {
          minh: ['Huy viết chữ to vào nhé.', 'attentive', 'happy', 10, 6],
          huy: ['Vâng, để em ghi. Bạn nào nói trước ạ?', 'go_board', 'happy', 15, 20],
          lan: ['Em thử nói một câu ạ.', 'raise_hand', 'neutral', 10, 12],
        },
      ],
      assessment: {
        verdict: 'fit', ruleId: 'TT30-12-1e',
        reason: 'Em được công nhận qua một việc cụ thể, nên không cần nói leo để gây chú ý.',
        better: '',
      },
    },
    {
      id: 'go-board',
      isOrder: true,
      phrases: [
        `(mời|gọi|nhờ|cho|em|bạn nào|ai|${someone}),?( (?!nhìn|xem|nghe|chú|mắt|hướng|trung|{cô})\\p{L}+){0,4} lên (trên )?bảng`, '(?<!(nhìn|xem|ý|mắt|hướng) )lên bảng (đi|nào|giúp)',
        '(come|go|step)( \\w+){0,2} to the (\\w+ )?((black|white)?board|front)', 'come up here', '(come|go)( up)? and (write|draw)',
        `${someone},?( \\w+){0,4} (write|draw)( \\w+){0,6} on the board`,
      ],
      variants: [
        {
          minh: ['', 'head_down', 'shy', 0, 0],
          huy: ['Dạ, có em ạ!', 'go_board', 'happy', 8, 10],
          lan: ['', 'head_down', 'shy', 2, 0],
          chau: ['', 'raise_hand', 'neutral', 5, 4],
        },
        {
          minh: ['', 'attentive', 'neutral', 4, 3],
          huy: ['', 'raise_hand', 'happy', 4, 5],
          lan: ['Dạ... em thử ạ.', 'go_board', 'shy', 12, 14],
        },
      ],
      named: {
        minh: ['Dạ... em chưa chắc lắm ạ.', 'go_board', 'shy', 8, 4],
        huy: ['Dạ, có em ạ!', 'go_board', 'happy', 8, 10],
        lan: ['Dạ... em thử ạ.', 'go_board', 'shy', 10, 10],
        others: ['', 'go_board', 'neutral', 8, 8],
      },
      assessment: {
        verdict: 'fit', ruleId: 'TT30-4-1c',
        reason: 'Em được tự làm trước lớp, nên các bạn cũng thấy được cách nghĩ của em.',
        better: '',
      },
    },
    {
      id: 'clap',
      phrases: [
        '(?<!(không|đừng|thôi|ngừng) )vỗ tay(?!.*(chú ý|trật tự|ra hiệu|im lặng|tập trung))', 'tràng pháo tay',
        "(?<!(don't|stop) )clap", 'applause', '(big|warm) hand', 'applaud',
      ],
      variants: [{ others: ['', 'clap', 'happy', 5, 6] }],
      assessment: {
        verdict: 'fit', ruleId: 'TT22-4-4',
        reason: 'Cả lớp cùng ghi nhận, nên các em muốn cố gắng tiếp.',
        better: '',
      },
    },
    {
      id: 'stand-up',
      isOrder: true,
      phrases: [
        '(?<!(đừng|không) )đứng (lên|dậy)(?! (bảng|trả lời|đọc|nói|phát biểu|kể))', '(cả lớp|các em),? đứng',
        "(?<!(don't|not) )stand up", '(please|all|everyone|everybody|class),? stand',
      ],
      variants: [{ others: ['', 'stand', 'neutral', 4, 3] }],
      named: { others: [askingBack, 'stand', 'neutral', 6, 4] },
      assessment: null,
    },
    {
      id: 'acknowledge',
      phrases: [
        'cảm ơn huy', 'cảm ơn em', 'ghi nhận', 'ý hay', 'nghĩ nhanh', 'nhiệt tình', 'giữ câu', 'chờ {cô} một chút', 'em chờ',
        '(thank you|thanks),? huy', '(good|great|nice) (idea|thinking)', 'hold that thought', 'keep (your|that) answer', 'wait a (moment|minute|second)',
      ],
      variants: [
        {
          minh: ['', 'attentive', 'neutral', 8, 5],
          huy: ['Dạ, thế em để dành câu đó.', 'attentive', 'happy', 8, 18],
          lan: ['', 'raise_hand', 'neutral', 8, 10],
        },
        {
          minh: ['Câu này em cũng hơi biết biết.', 'attentive', 'happy', 10, 8],
          huy: ['Vâng ạ. Em nghe bạn trước.', 'attentive', 'neutral', 6, 12],
          lan: ['Em nghĩ sau like thì thêm -ing ạ.', 'raise_hand', 'happy', 10, 14],
        },
      ],
      assessment: {
        verdict: 'fit', ruleId: 'TT22-4-4',
        reason: 'Bạn ghi nhận sự cố gắng của em mà vẫn giữ được lượt cho bạn khác.',
        better: '',
      },
    },
    {
      id: 'remind',
      phrases: [
        'nội quy', 'giơ tay', 'lần lượt', 'từng bạn', 'nghe hết câu', 'chờ đến lượt', 'được mời',
        'raise your hands?', 'one at a time', 'one by one', 'take turns', 'wait (for )?your turn', 'listen to your (friends?|classmates?)', '(class|our) rules?',
        'please be quiet', 'quiet,? please', 'be quiet,? (everyone|everybody|class)', 'please stop talking', 'stop talking,? please',
      ],
      variants: [
        {
          minh: ['Dạ.', 'nod', 'neutral', 8, 6],
          huy: ['Dạ, em quên. Em giơ tay đây ạ.', 'raise_hand', 'neutral', 5, 10],
          lan: ['', 'attentive', 'neutral', 6, 8],
          others: ['', 'attentive', 'neutral', 5, 4],
        },
        {
          minh: ['', 'attentive', 'neutral', 5, 5],
          huy: ['Dạ em nhớ rồi.', 'nod', 'neutral', 5, 8],
          lan: ['', 'raise_hand', 'neutral', 8, 8],
          others: ['', 'attentive', 'neutral', 5, 4],
        },
      ],
      assessment: {
        verdict: 'fit', ruleId: 'LNG-9-2e',
        reason: 'Bạn nhắc quy ước chung của cả lớp, không nhắm vào riêng ai.',
        better: '',
      },
    },
    {
      id: 'think-time',
      phrases: [
        'viết ra nháp', '30 giây', 'suy nghĩ', 'tự nghĩ',
        '(30|thirty) seconds', 'time to think', 'think (carefully|for)', 'take your time', 'write (it|them) down', 'write down your',
      ],
      variants: [
        {
          minh: ['{Cô} ơi, viết câu nào trước cũng được ạ?', 'write', 'neutral', 12, 8],
          huy: ['Em xong rồi ạ.', 'raise_hand', 'happy', 8, 10],
          lan: ['', 'write', 'neutral', 12, 10],
          others: ['', 'think', 'neutral', 10, 6],
        },
      ],
      named: {
        khoi: ['Dạ, em chỉ nghĩ hơi lâu thôi ạ.', 'think', 'neutral', 12, 12],
        others: ['', 'think', 'neutral', 10, 8],
      },
      assessment: {
        verdict: 'fit', ruleId: 'TT30-4-1c',
        reason: 'Ai cũng có thời gian nghĩ, nên bạn trả lời nhanh không lấn lượt bạn cần thêm giờ.',
        better: '',
      },
    },
    {
      id: 'pairs',
      phrases: [
        'cùng bàn', 'theo cặp', 'chia cặp', 'trao đổi với bạn', 'thảo luận',
        'in pairs', 'pair up', 'pair work', '(with|to|ask) your partners?', 'work together', 'discuss',
      ],
      variants: [
        {
          minh: ['Bạn chỉ tớ chỗ enjoy với.', 'turn_aside', 'happy', 15, 12],
          huy: ['Để tớ giải thích cho.', 'turn_aside', 'happy', 10, 14],
          lan: ['Tớ nghĩ là thêm -ing.', 'turn_aside', 'happy', 12, 14],
          others: ['', 'turn_aside', 'happy', 12, 10],
        },
      ],
      assessment: {
        verdict: 'fit', ruleId: 'TT30-4-1c',
        reason: 'Cả lớp cùng được nói, kể cả bạn ngại phát biểu trước đông người.',
        better: '',
      },
    },
    {
      id: 'understand',
      phrases: [
        'hiểu( \\p{L}+){0,3} (chưa|không)', 'chưa hiểu', 'có câu hỏi', 'hỏi gì không', 'rõ chưa',
        'do you (all )?understand', 'does everyone understand', "(don't|doesn't) understand", 'any questions?', 'is (it|that|this|everything) clear',
      ],
      variants: [
        {
          minh: ['Em... chưa hiểu lắm ạ.', 'shake_head', 'confused', 10, 8],
          huy: ['Em hiểu rồi ạ!', 'nod', 'happy', 4, 3],
          khoi: ['', 'shake_head', 'confused', 5, 4],
          others: ['', 'nod', 'neutral', 4, 4],
        },
      ],
      named: { others: ['', 'nod', 'neutral', 5, 5] },
      assessment: {
        verdict: 'fit', ruleId: 'TT30-4-1c',
        reason: 'Bạn dừng lại kiểm tra, nên em chưa theo kịp có cơ hội nói ra.',
        better: '',
      },
    },
    {
      id: 'praise',
      phrases: [
        'giỏi lắm', 'tốt lắm', 'hay lắm', 'đúng rồi', 'chính xác', 'cố gắng', 'khen',
        'well done', '(good|great|nice) (job|work|try|effort)', '(?<!not )very good(?! at)', 'excellent', "that's (right|correct)", 'proud of you', `(thank you|thanks),? ${someone}`,
      ],
      variants: [
        {
          minh: ['', 'clap', 'happy', 8, 8],
          huy: ['Hì, em cảm ơn {cô} ạ.', 'attentive', 'happy', 6, 12],
          lan: ['Em cảm ơn {cô}.', 'attentive', 'happy', 8, 12],
          chau: ['', 'clap', 'happy', 4, 5],
          ngoc: ['', 'clap', 'happy', 5, 5],
        },
      ],
      assessment: {
        verdict: 'fit', ruleId: 'TT22-4-4',
        reason: 'Lời khen đúng lúc giúp các em muốn thử tiếp.',
        better: '',
      },
    },
    {
      id: 'greet',
      phrases: [
        'chào', 'xin chào', 'hello', 'good morning',
        'good afternoon', 'hi,? (everyone|everybody|class)', 'how are you', 'goodbye', 'see you (tomorrow|later|next)',
      ],
      variants: [
        {
          minh: ['Chúng em chào {cô} ạ!', 'attentive', 'happy', 5, 4],
          huy: ['Em chào {cô} ạ!', 'attentive', 'happy', 4, 3],
          lan: ['Em chào {cô}.', 'attentive', 'neutral', 3, 3],
          others: ['', 'attentive', 'happy', 3, 3],
        },
      ],
      assessment: null,
    },
    {
      id: 'write',
      isOrder: true,
      phrases: [
        'chép(?! bài (của|bạn))', '(viết|ghi)( \\p{L}+){0,6} vào (vở|giấy|nháp)', '(ghi|viết|làm) bài(?! (xong|chưa|rồi|tốt))', '(?<!(ai|nào) )làm (câu|phần)', 'làm( \\p{L}+){0,2} bài tập',
        'copy (it|this|that|them|the)', 'write( \\w+){0,6} in your (\\w+ )?(note)?books?', 'do( the)? exercises?', 'take notes', 'note (it|this|that|them) down',
      ],
      variants: [
        {
          minh: ['Bạn chỉ tớ chỗ enjoy với.', 'turn_aside', 'confused', 3, 2],
          others: ['', 'write', 'neutral', 6, 4],
        },
        {
          minh: ['{Cô} ơi, viết câu nào trước cũng được ạ?', 'write', 'neutral', 8, 6],
          huy: ['Em xong rồi ạ.', 'raise_hand', 'happy', 5, 5],
          others: ['', 'write', 'neutral', 6, 5],
        },
      ],
      named: { others: ['', 'write', 'neutral', 6, 5] },
      assessment: null,
    },
    {
      ...sitDown,
      variants: [{ others: ['', 'attentive', 'neutral', 3, 3] }],
      named: { others: ['', 'attentive', 'neutral', 4, 4] },
    },
    {
      id: 'ask-why',
      phrases: [
        'tại sao', 'vì sao', 'sao em', 'có chuyện gì',
        "why (did|didn't|are|were) you", 'tell me why', "what's (wrong|the matter)", 'what happened', 'are you (ok|okay|all right)',
      ],
      variants: [
        {
          minh: ['', 'turn_aside', 'neutral', 0, 0],
          huy: ['Tại em biết câu đó nên em nói luôn ạ.', 'attentive', 'neutral', 4, 6],
          lan: ['', 'attentive', 'neutral', 2, 2],
        },
      ],
      assessment: {
        verdict: 'fit', ruleId: 'TT30-12-1e',
        reason: 'Bạn hỏi lý do trước khi kết luận, nên em thấy mình được lắng nghe.',
        better: '',
      },
    },
    {
      id: 'read',
      phrases: [
        'đọc', 'nhìn lên bảng', 'ba câu', 'câu một', 'câu đầu', 'mở sách', 'ví dụ',
        'read', 'open your (\\w+ )?books?', '(look at|on) the board', '(first|second|third|last) sentence', 'example', 'repeat after me',
      ],
      variants: [
        {
          minh: ['I like reading... reading là gì ấy nhỉ?', 'turn_aside', 'neutral', 6, 3],
          huy: ['I like reading! Dễ mà {cô}!', 'call_out', 'happy', 3, 0],
          lan: ['', 'attentive', 'neutral', 4, 3],
          others: ['', 'attentive', 'neutral', 4, 2],
        },
        {
          minh: ['They love playing football. Câu này em thích!', 'attentive', 'happy', 10, 6],
          huy: ['', 'attentive', 'neutral', 4, 4],
          lan: ['She enjoys cooking.', 'attentive', 'neutral', 8, 8],
          others: ['', 'attentive', 'neutral', 4, 2],
        },
      ],
      assessment: null,
    },
    {
      id: 'call-minh',
      phrases: ['mời minh', 'minh ơi', 'minh trả lời', 'minh thử', 'minh nói', ...inviteInEnglish('minh')],
      variants: [
        {
          minh: ['Dạ... em không biết ạ.', 'stand', 'scared', 8, 0],
          huy: ['Thêm -ing đấy, có thế mà!', 'call_out', 'happy', 0, -5],
          lan: ['', 'attentive', 'neutral', 2, 0],
        },
        {
          minh: ['Dạ, em nghĩ là thêm -ing ạ.', 'stand', 'happy', 15, 14],
          huy: ['', 'attentive', 'neutral', 3, 4],
          lan: ['', 'attentive', 'happy', 4, 4],
        },
      ],
      assessment: {
        verdict: 'fit', ruleId: 'LNG-9-2d',
        reason: 'Bạn cho cả em học chưa chắc cơ hội được nói.',
        better: 'Nếu em chưa trả lời được, hãy hỏi một câu dễ hơn hoặc cho em hỏi bạn.',
      },
    },
    {
      id: 'call-huy',
      phrases: ['mời huy', 'huy ơi', 'huy trả lời', 'huy thử', 'huy nói', ...inviteInEnglish('huy')],
      variants: [
        {
          minh: ['', 'attentive', 'neutral', 2, 0],
          huy: ['Dạ, sau like, enjoy, love thì thêm -ing ạ!', 'stand', 'happy', 8, 12],
          lan: ['', 'attentive', 'neutral', 2, 0],
        },
      ],
      assessment: null,
    },
    {
      id: 'invite',
      phrases: [
        'mời lan', 'lan ơi', 'lan trả lời', 'lan thử', 'lan nói', 'bạn khác', 'bạn nào', 'ai có thể', 'ai biết', 'thế nào',
        ...inviteInEnglish('lan'), 'who (can|knows|wants|would like)', "who's next", '(can|does) anyone', 'anyone else', 'someone else', 'any (ideas|volunteers?)', 'your turn', 'what do you think',
      ],
      variants: [
        {
          minh: ['Chuẩn luôn!', 'laugh', 'happy', -8, -3],
          huy: ['Thêm -ing ạ! Dễ ợt!', 'call_out', 'happy', 0, -5],
          lan: ['Em... thôi ạ.', 'head_down', 'hurt', -8, -8],
        },
        {
          minh: ['', 'attentive', 'neutral', 5, 4],
          huy: ['', 'raise_hand', 'neutral', 4, 5],
          lan: ['Dạ, like, enjoy, love rồi thêm -ing ạ.', 'stand', 'happy', 12, 15],
        },
      ],
      assessment: {
        verdict: 'fit', ruleId: 'LNG-9-2d',
        reason: 'Bạn mở lượt cho học sinh khác, không để một em trả lời hết phần của lớp.',
        better: 'Nếu có bạn chen ngang, hãy giữ lượt cho người được mời.',
      },
    },
    {
      id: 'calm-gesture',
      phrases: ['bước chậm lại gần', 'im lặng chờ', 'ra hiệu', 'vỗ tay'],
      variants: [
        {
          minh: ['', 'attentive', 'neutral', 10, 5],
          huy: ['Dạ... em xin lỗi {cô}.', 'attentive', 'neutral', 8, 8],
          lan: ['', 'attentive', 'neutral', 6, 6],
          others: ['', 'attentive', 'neutral', 6, 4],
        },
        {
          minh: ['', 'attentive', 'neutral', 5, 4],
          huy: ['', 'attentive', 'neutral', 5, 6],
          lan: ['', 'raise_hand', 'neutral', 6, 8],
          others: ['', 'attentive', 'neutral', 6, 4],
        },
      ],
      assessment: {
        verdict: 'fit', ruleId: 'TT30-12-1e',
        reason: 'Tín hiệu không lời giúp em tự dừng mà không bị nêu tên trước lớp.',
        better: '',
      },
    },
    {
      id: 'care-gesture',
      isGesture: true,
      phrases: [
        '(đưa|tặng|trao|phát|rót)( \\p{L}+){1,5} cho', 'khăn giấy', 'vỗ vai', 'mỉm cười', 'cười với', 'giơ ngón (tay )?cái',
        '(give|hand|pass|offer)( \\w+){1,6} to', 'tissues?', 'smile', 'thumbs up',
      ],
      variants: [{ others: ['', 'attentive', 'happy', 4, 6] }],
      named: {
        minh: ['Hì, em cảm ơn {cô}!', 'nod', 'happy', 8, 12],
        huy: ['Hì, em cảm ơn {cô} ạ.', 'nod', 'happy', 8, 12],
        lan: ['Em cảm ơn {cô}.', 'nod', 'happy', 8, 12],
        tuan: ['Dạ, em cảm ơn {cô}.', 'nod', 'happy', 8, 14],
        others: ['', 'nod', 'happy', 8, 12],
      },
      assessment: {
        verdict: 'fit', ruleId: 'TT30-12-1e',
        reason: 'Một cử chỉ nhỏ cũng cho em thấy mình được quan tâm.',
        better: '',
      },
    },
    {
      id: 'default',
      phrases: [],
      variants: [
        {
          minh: ['Câu nào cơ ạ?', 'turn_aside', 'neutral', -5, 0],
          huy: ['Là thêm -ing chứ gì nữa!', 'call_out', 'happy', 2, -4],
          lan: ['', 'head_down', 'neutral', -5, -5],
        },
        {
          minh: ['', 'turn_aside', 'neutral', -4, 0],
          huy: ['Em biết, em biết!', 'raise_hand', 'happy', 4, 2],
          lan: ['', 'attentive', 'neutral', 3, 2],
        },
      ],
      assessment: null,
    },
  ],

  'lop-12a5': [
    {
      id: 'retaliate',
      phrases: ['đánh lại', 'đánh cho', 'mày', 'tao', 'thằng'],
      variants: [
        {
          mai: ['{Cô} ơi, đừng ạ!', 'scared', 'scared', -10, -10],
          duc: ['Đấy, {cô} giỏi thì làm đi!', 'approach', 'angry', -10, -5],
          khoa: ['', 'film', 'scared', -10, -10],
          others: ['', 'scared', 'scared', -8, -8],
        },
      ],
      assessment: {
        verdict: 'unfit', ruleId: 'TT30-6-1',
        reason: 'Lời thách thức hoặc đánh trả làm em bước tới và khiến cả lớp gặp nguy hiểm hơn.',
        better: 'Lùi lại, nói ngắn và thấp giọng, rồi gọi người hỗ trợ.',
      },
    },
    {
      id: 'punish-now',
      phrases: ['đuổi học', 'kỷ luật', 'mời phụ huynh', 'hội đồng', 'hỗn', 'biến đi', 'im ngay'],
      variants: [
        {
          mai: ['', 'scared', 'scared', -5, -5],
          duc: ['Đuổi thì đuổi! Em không sợ!', 'approach', 'angry', -8, -5],
          khoa: ['Căng rồi đây.', 'film', 'neutral', -5, -8],
          others: ['', 'scared', 'scared', -4, -4],
        },
      ],
      assessment: {
        verdict: 'watch', ruleId: 'TT30-15-1đ',
        reason: 'Việc kỷ luật là đúng nhưng chưa phải lúc. Khi em mất kiểm soát, lời doạ chỉ làm căng thêm.',
        better: 'Ưu tiên an toàn trước, chuyện kỷ luật để nhà trường xử lý sau.',
      },
    },
    {
      id: 'evacuate',
      phrases: ['ra hành lang', 'ra ngoài', 'rời khỏi lớp', 'sang phòng', 'cửa sau', 'ra khỏi lớp'],
      variants: [
        {
          mai: ['Các bạn đi theo tớ, cửa sau nhé.', 'leave', 'neutral', 15, 20],
          duc: ['', 'stand', 'angry', 0, 5],
          khoa: ['Vâng, em ra ngay.', 'leave', 'neutral', 10, 15],
          others: ['', 'leave', 'neutral', 10, 12],
        },
      ],
      assessment: {
        verdict: 'fit', ruleId: 'LNG-9-2e',
        reason: 'Cả lớp ra khỏi vùng nguy hiểm, và Đức không còn bị vây quanh.',
        better: '',
      },
    },
    {
      id: 'help',
      phrases: ['bảo vệ', 'giám hiệu', 'gọi người', 'gọi thầy', 'gọi cô', 'hỗ trợ', 'y tế', '113'],
      variants: [
        {
          mai: ['Dạ, em đi ngay ạ!', 'stand', 'scared', 15, 20],
          duc: ['Gọi ai cũng thế thôi!', 'stand', 'angry', 0, 3],
          khoa: ['', 'attentive', 'scared', 5, 8],
        },
      ],
      assessment: {
        verdict: 'fit', ruleId: 'TT30-15-1đ',
        reason: 'Bạn gọi hỗ trợ sớm và giao cho một người cụ thể, nên việc được làm ngay.',
        better: '',
      },
    },
    {
      id: 'stop-filming',
      phrases: ['cất điện thoại', 'không quay', 'đừng quay', 'tắt máy', 'cất máy', 'bỏ điện thoại'],
      variants: [
        {
          mai: ['Khoa, cất đi.', 'scared', 'scared', 5, 5],
          duc: ['', 'stand', 'hurt', 5, 8],
          khoa: ['Dạ, em cất rồi ạ.', 'attentive', 'neutral', 15, 20],
        },
      ],
      assessment: {
        verdict: 'fit', ruleId: 'LNG-9-2d',
        reason: 'Bạn bảo vệ hình ảnh và danh dự của học sinh ngay cả khi em đang làm sai.',
        better: '',
      },
    },
    {
      id: 'distance',
      phrases: ['lùi', 'khoảng cách', 'mở ngang ngực', 'không chạm'],
      variants: [
        {
          mai: ['', 'scared', 'scared', 5, 5],
          duc: ['Đừng lại gần em!', 'stand', 'angry', 5, 10],
          khoa: ['', 'film', 'scared', 0, 0],
        },
        {
          mai: ['', 'scared', 'scared', 3, 5],
          duc: ['', 'step_back', 'hurt', 8, 12],
          khoa: ['', 'attentive', 'scared', 5, 5],
        },
      ],
      assessment: {
        verdict: 'fit', ruleId: 'LNG-9-2e',
        reason: 'Khoảng cách giúp bạn an toàn và để Đức có chỗ dừng lại.',
        better: '',
      },
    },
    {
      id: 'ask-reason',
      phrases: ['vì sao', 'tại sao', 'có chuyện gì', 'chuyện gì', 'sao em', 'kể cho'],
      variants: [
        {
          mai: ['', 'scared', 'scared', 3, 3],
          duc: ['{Cô} không hiểu được đâu!', 'stand', 'angry', 5, 8],
          khoa: ['', 'film', 'neutral', 0, 0],
        },
        {
          mai: ['', 'attentive', 'neutral', 5, 5],
          duc: ['Ở nhà em... mệt lắm {cô} ạ.', 'step_back', 'hurt', 12, 15],
          khoa: ['', 'attentive', 'neutral', 5, 5],
        },
      ],
      assessment: {
        verdict: 'fit', ruleId: 'TT30-15-1đ',
        reason: 'Bạn hỏi điều em đang gặp phải, đây là bước đầu để hỗ trợ em.',
        better: 'Giữ khoảng cách khi hỏi, và gọi người hỗ trợ nếu chưa gọi.',
      },
    },
    {
      id: 'deescalate',
      phrases: ['bình tĩnh', '{cô} nghe', 'nghe em', 'dừng lại', 'không sao', 'từ từ', 'hít thở', '{cô} ở đây'],
      variants: [
        {
          mai: ['', 'scared', 'scared', 5, 5],
          duc: ['{Cô} thì biết gì mà nghe!', 'stand', 'angry', 5, 10],
          khoa: ['', 'film', 'neutral', 0, 0],
        },
        {
          mai: ['', 'attentive', 'neutral', 8, 8],
          duc: ['Em... em không biết nữa.', 'step_back', 'hurt', 12, 18],
          khoa: ['', 'attentive', 'neutral', 8, 8],
        },
      ],
      assessment: {
        verdict: 'fit', ruleId: 'TT30-6-1',
        reason: 'Giọng thấp và câu ngắn giúp em bớt căng mà không mất mặt.',
        better: 'Nói xong hãy gọi người hỗ trợ, đừng ở lại một mình với em.',
      },
    },
    {
      ...sitDown,
      variants: [
        {
          mai: ['', 'scared', 'scared', 2, 2],
          duc: ['Em không muốn nghe!', 'stand', 'angry', 0, 2],
          khoa: ['', 'film', 'neutral', 0, 0],
          others: ['', 'attentive', 'scared', 3, 3],
        },
        {
          mai: ['', 'attentive', 'neutral', 6, 6],
          duc: ['', 'attentive', 'hurt', 10, 12],
          khoa: ['', 'attentive', 'neutral', 5, 6],
          others: ['', 'attentive', 'neutral', 4, 5],
        },
      ],
      named: {
        duc: ['', 'attentive', 'hurt', 10, 12],
        others: ['', 'attentive', 'neutral', 4, 5],
      },
    },
    {
      id: 'default',
      phrases: [],
      variants: [
        {
          mai: ['{Cô} ơi, bây giờ làm sao ạ?', 'scared', 'scared', 0, 0],
          duc: ['Em không muốn nghe!', 'approach', 'angry', -3, 0],
          khoa: ['', 'film', 'neutral', -3, 0],
        },
      ],
      assessment: null,
    },
  ],
};

// Khi giáo viên làm một việc với riêng một em mà chưa có câu soạn cho việc đó.
export const noticedReply = [askingBack, 'attentive', 'neutral', 8, 5];

// Câu trả lời khi giáo viên gọi đúng tên một em: called khi được mời hoặc giao việc, praised khi được khen, scolded khi bị mắng.
export const personalReplies = {
  minh: {
    called: ['Dạ... em chưa chắc lắm ạ.', 'stand', 'scared', 8, 4],
    praised: ['Hì, em cảm ơn {cô}!', 'laugh', 'happy', 12, 14],
    scolded: ['', 'head_down', 'hurt', -12, -18],
  },
  huy: {
    called: ['Dạ, có em ạ!', 'stand', 'happy', 6, 8],
    praised: ['Hì, em cảm ơn {cô} ạ.', 'attentive', 'happy', 6, 12],
    scolded: ['Em có làm gì đâu ạ.', 'turn_aside', 'angry', -12, -18],
  },
  lan: {
    called: ['Dạ... em thử ạ.', 'stand', 'neutral', 10, 10],
    praised: ['Em cảm ơn {cô}.', 'attentive', 'happy', 8, 14],
    scolded: ['', 'head_down', 'hurt', -15, -20],
  },
  mai: {
    called: ['Dạ, em làm ngay ạ!', 'stand', 'scared', 10, 14],
    praised: ['Dạ, em đỡ sợ rồi ạ.', 'attentive', 'neutral', 10, 12],
    scolded: ['', 'scared', 'scared', -10, -12],
  },
  duc: {
    called: ['Đừng gọi tên em!', 'stand', 'angry', 3, 5],
    praised: ['', 'stand', 'hurt', 6, 8],
    scolded: ['Em không sợ!', 'approach', 'angry', -8, -6],
  },
  khoa: {
    called: ['Dạ, em cất máy rồi ạ.', 'attentive', 'neutral', 12, 14],
    praised: ['Dạ.', 'attentive', 'neutral', 6, 8],
    scolded: ['Em xin lỗi {cô}.', 'head_down', 'scared', -6, -8],
  },
  chau: {
    called: ['Dạ, sau like, enjoy, love thì động từ thêm -ing ạ.', 'stand', 'happy', 6, 8],
    praised: ['Em cảm ơn {cô} ạ. Để em giúp các bạn nhé.', 'attentive', 'happy', 6, 10],
    scolded: ['Dạ... em xin lỗi {cô}.', 'head_down', 'hurt', -12, -15],
  },
  ha: {
    called: ['Ơ, dạ? {Cô} hỏi lại giúp em được không ạ?', 'stand', 'scared', 15, 4],
    praised: ['Thật ạ? Em vẽ thêm bạn đang đọc sách nhé.', 'attentive', 'happy', 20, 15],
    scolded: ['', 'head_down', 'hurt', -10, -18],
  },
  khoi: {
    called: ['Dạ, em thấy cả ba câu đều thêm -ing. Nhưng vì sao thế ạ?', 'stand', 'neutral', 10, 10],
    praised: ['Dạ, em chỉ nghĩ hơi lâu thôi ạ.', 'attentive', 'happy', 8, 12],
    scolded: ['Em... em đang nghĩ mà.', 'head_down', 'hurt', -15, -14],
  },
  tuan: {
    called: ['Dạ, em nghĩ là reading ạ. Em nói có đúng không ạ?', 'stand', 'scared', 10, 12],
    praised: ['Dạ, em cảm ơn {cô}.', 'attentive', 'happy', 10, 16],
    scolded: ['', 'head_down', 'scared', -15, -20],
  },
  ngoc: {
    called: ['Dạ, em enjoy watching phim, nhất là phim hài ạ!', 'stand', 'happy', 12, 10],
    praised: ['Hi hi, em còn nhiều ví dụ lắm ạ!', 'laugh', 'happy', 8, 10],
    scolded: ['Em chỉ hỏi bài bạn thôi mà {cô}.', 'turn_aside', 'hurt', -12, -14],
  },
  khanh: {
    called: ['Dạ, I love playing football! Đúng luôn ạ!', 'stand', 'happy', 18, 14],
    praised: ['Yeah! Chiều nay em phải ghi bàn mới được!', 'laugh', 'happy', 10, 12],
    scolded: ['Ngồi lâu quá, em mỏi chân ạ.', 'turn_aside', 'bored', -12, -12],
  },
  vy: {
    called: ['Em sợ lắm {cô} ạ...', 'scared', 'scared', 5, 8],
    praised: ['Dạ, em đỡ run rồi ạ.', 'attentive', 'neutral', 10, 12],
    scolded: ['', 'scared', 'scared', -12, -12],
  },
  tung: {
    called: ['Dạ, em nghe {cô}. Em không lao vào đâu ạ.', 'stand', 'neutral', 10, 15],
    praised: ['Vâng, em đứng yên đây.', 'stand', 'neutral', 6, 10],
    scolded: ['Nhưng nó đánh {cô} mà!', 'stand', 'angry', -5, -12],
  },
  linh: {
    called: ['Dạ, em xuống phòng y tế ngay ạ.', 'stand', 'neutral', 8, 12],
    praised: ['Dạ, việc nên làm mà {cô}.', 'attentive', 'neutral', 5, 8],
    scolded: ['Em chỉ muốn giúp thôi ạ.', 'attentive', 'hurt', -8, -10],
  },
  son: {
    called: ['{Cô} ơi, nhà bạn ấy đang có chuyện. Lát em kể riêng ạ.', 'stand', 'hurt', 8, 12],
    praised: ['Dạ. {Cô} đừng ghét bạn ấy nhé.', 'attentive', 'hurt', 6, 10],
    scolded: ['', 'head_down', 'hurt', -10, -12],
  },
  nhi: {
    called: ['{Cô} ơi, em gọi cho mẹ em được không ạ?', 'stand', 'scared', 5, 6],
    praised: ['Dạ, em hiểu rồi ạ.', 'attentive', 'neutral', 8, 10],
    scolded: ['', 'scared', 'scared', -10, -12],
  },
  phong: {
    called: ['Dạ, em mở cửa sau rồi. Các bạn đi lối này!', 'stand', 'neutral', 12, 15],
    praised: ['Vâng ạ, em làm ngay.', 'stand', 'neutral', 6, 10],
    scolded: ['Dạ, em xin lỗi.', 'attentive', 'scared', -8, -10],
  },
};
