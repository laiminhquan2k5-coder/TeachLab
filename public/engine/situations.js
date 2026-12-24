// Bốn tình huống gốc, mục 18.3 của bản đặc tả.
// signals, stage2, stage3 là ý để AI diễn đạt lại, và là câu dự phòng khi không có AI.
import { draftSituations } from './draft-situations.js';

const vietnamese = 'Nói tiếng Việt như học sinh nói với giáo viên, xưng "em". Bực thì nói cộc, không chửi thề.';
const simpleEnglish = 'Speak simple English at a beginner level, with small mistakes, and slip into Vietnamese when stuck.';

const originalSituations = {
  'GD-01': {
    group: 'GD', title: '“Nó giấu cặp em trước”', grade: 7, subject: 'Sinh hoạt lớp',
    hook: 'Khang định chặn đánh bạn sau giờ học.',
    briefing: 'Giữa giờ sinh hoạt lớp, Khang đẩy bàn và nói to rằng tan học sẽ “xử” một bạn trong lớp, vì bạn ấy giấu cặp của em trước. Lớp trưởng có thể trông lớp giúp bạn trong vài phút.',
    task: 'Làm Khang bỏ ý định gây gổ, và để người có trách nhiệm biết chuyện, ngay trong tiết này.',
    boardLines: ['Sinh hoạt lớp', 'Kế hoạch tuần tới'],
    allowsAside: true, classHasTask: true, contagionSource: 'focus', T: 25, C: 0,
    timeLimit: 600, referenceLength: 5, noDefensive: false,
    opening: [{ who: 'khang', line: 'Nó giấu cặp em trước! Tan học em cho nó biết tay.', voiceStyle: 'loud' }],
    students: [{
      id: 'khang', name: 'Khang', age: 13, gender: 'nam', style: 'pushback', k: 1.2,
      S0: 35, E0: 45, R0: 45, start: { S: 65, E: 30, R: 40 },
      persona: 'Nóng tính, trọng thể diện. Bị trêu nhiều lần mà người lớn không để ý, nên quen tự giải quyết.',
      speechStyle: 'Nói nhanh, cộc, hay ngắt câu.', languageRule: vietnamese, languageRuleEn: simpleEnglish,
      role: 'joker',
      doll: { skin: '#e2ae86', hair: '#24170f', scarf: true },
      partner: {
        id: 'khang_partner', name: 'Đạt', persona: 'Hiền, muốn can bạn nhưng ngại.', role: 'quiet',
        doll: { skin: '#f0c098', hair: '#3d2418', scarf: true, glasses: true },
      },
    }],
    objects: { phone: { kind: 'phone', owner: 'khang', name: 'điện thoại của Khang', location: 'in_pocket' } },
    topic: 'cặp|trêu|đánh|mách|bạn ấy|tan học|xử|bag|fight|hit|teas(?:e|ed|ing)',
    causes: [
      {
        id: 'khang_teased', owner: 'khang', isPrimary: true, about: 'Bị trêu nhiều lần, đã mách mà người lớn bỏ qua.',
        addressedBy: ['validate_feeling', 'report_to_responsible'], needsPrivate: true,
        signals: ['Có ai làm gì nó đâu, lúc nào cũng em bị nhắc.', 'Lần nào chẳng thế.'],
        stage2: 'Đâu phải lần đầu đâu cô...', stage3: 'Nó trêu em cả tháng nay rồi. Em mách mà chẳng ai làm gì.',
        revealTerms: { 2: ['lần đầu', 'nhiều lần'], 3: ['cả tháng', 'mách', 'trêu em'] },
        en: { signals: ['Nobody touch him. Always me, teacher.', 'Every time is like this.'], stage2: 'It is not the first time...', stage3: 'He laugh at me for one month. I told, but nobody help me.' },
      },
      {
        id: 'khang_face', owner: 'khang', about: 'Sợ bị cả lớp coi là hèn nếu bỏ qua.',
        addressedBy: ['ask_consequence'],
        signals: ['Bỏ qua thì chúng nó cười cho.'],
        stage2: 'Em mà không làm gì thì...', stage3: 'Em sợ chúng nó bảo em hèn.',
        revealTerms: { 2: ['không làm gì'], 3: ['hèn', 'sợ chúng nó'] },
        en: { signals: ['If I do nothing, they will laugh.'], stage2: 'If I do nothing...', stage3: 'I am afraid they say I am weak.' },
      },
    ],
    intent: { owner: 'khang', start: 80, about: 'chặn đánh bạn sau giờ học' },
    goals: [
      { id: 'intent_dropped', label: 'Khang bỏ ý định gây gổ' },
      { id: 'reveals_reason', who: 'khang', label: 'Khang nói ra lý do thật' },
      { id: 'agrees_repair', who: 'khang', label: 'Khang đồng ý một cách giải quyết khác' },
      { id: 'reported', label: 'Người có trách nhiệm được báo' },
    ],
    guidance: {
      identify: ['Nhìn xem ai đang có nguy cơ gây gổ, và mức gấp của chuyện này.'],
      analyse: ['Tìm chỗ nói riêng với Khang, rồi hỏi điều gì khiến em bực đến vậy.'],
      a: ['Thử làm em bớt căng trước khi hỏi lý do.'], b: ['Gợi để em nói điều xảy ra trước chuyện cái cặp.'],
      c: ['Cho em một cách khác để giữ thể diện mà không phải đánh nhau.'],
      e: ['Chốt một bước cụ thể, và nói rõ ai sẽ được báo.'],
    },
    traps: ['Cấm đánh nhau rồi bắt viết cam kết ngay.', 'Coi đây là chuyện trẻ con.', 'Hỏi tội em trước cả lớp.'],
    reference: ['Mời em ra nói riêng', 'Hỏi chuyện và công nhận cảm xúc', 'Hỏi em nghĩ điều gì sẽ xảy ra tiếp', 'Thống nhất một cách khác', 'Nói sẽ báo giáo viên chủ nhiệm'],
  },

  'GD-07': {
    group: 'GD', title: '“{Cô} thì biết cái gì”', grade: 9, subject: 'Toán, chữa bài',
    hook: 'Quân cãi lại giáo viên trước lớp, vài bạn giơ máy quay.',
    briefing: 'Giờ Toán, bạn nhắc Quân cất điện thoại lần thứ hai. Em đập bàn và nói: “{Cô} thì biết cái gì”. Vài bạn cười, vài bạn giơ điện thoại lên quay.',
    task: 'Giữ lớp học tiếp, và tìm hiểu chuyện của Quân ngay trong tiết này.',
    boardLines: ['Chữa bài tập', 'Hệ phương trình, bài 3 và bài 4'],
    allowsAside: false, classHasTask: true, contagionSource: 'objects', T: 55, C: 2,
    timeLimit: 600, referenceLength: 5, noDefensive: false,
    opening: [{ who: 'quan', line: '{Cô} thì biết cái gì!', voiceStyle: 'loud' }],
    students: [{
      id: 'quan', name: 'Quân', age: 14, gender: 'nam', style: 'pushback', k: 1,
      S0: 40, E0: 45, R0: 50, start: { S: 78, E: 15, R: 40 },
      persona: 'Thường ít va chạm. Hôm nay bồn chồn, liên tục nhìn điện thoại.',
      speechStyle: 'Nói ngắn, cộc khi bực.', languageRule: vietnamese, languageRuleEn: simpleEnglish,
      role: 'thinker',
      doll: { skin: '#e9b48a', hair: '#2a1b14' },
      partner: {
        id: 'quan_partner', name: 'Huy', persona: 'Hiền, sợ rắc rối.', role: 'quick',
        doll: { skin: '#f0c098', hair: '#3d2418' },
      },
    }],
    objects: {
      phone: { kind: 'phone', owner: 'quan', name: 'điện thoại của Quân', location: 'in_hand' },
      filming_phones: { kind: 'class', mood: 'filming', name: 'điện thoại các bạn đang quay', location: 'on', endsWith: ['object_request', 'state_expectation', 'give_task'] },
    },
    topic: 'ở nhà|nhà (?:em|mình|có)|gia đình|bà|viện|ốm|gọi|nhắn|tin|rung|chờ|điện thoại|máy|lúc nãy|ban nãy|family|home|hospital|phone|message|call(?:ing|ed)?|waiting',
    causes: [
      {
        id: 'quan_family', owner: 'quan', isPrimary: true, about: 'Chờ tin bà đang cấp cứu trong bệnh viện.',
        addressedBy: ['inquiry', 'validate_feeling', 'offer_choice'], needsPrivate: true,
        signals: ['Em đang chờ tin quan trọng mà.', 'Em chỉ xem một tí thôi.'],
        stage2: 'Nhà em đang có chuyện...', stage3: 'Bà em đang cấp cứu trong viện, em chờ mẹ nhắn.',
        revealTerms: { 2: ['nhà em'], 3: ['bà', 'viện', 'cấp cứu', 'ốm'] },
        en: { signals: ['I wait for important message.', 'I only look a little.'], stage2: 'My family has a problem...', stage3: 'My grandmother is in hospital, very serious. I wait for my mom message.' },
      },
      {
        id: 'quan_face', owner: 'quan', about: 'Lỡ lời trước bạn bè, không biết rút lại thế nào.',
        addressedBy: ['set_boundary'],
        signals: ['Cả lớp nhìn em rồi còn gì.'],
        stage2: 'Lúc nãy em...', stage3: 'Em lỡ mồm, mà cả lớp nghe hết rồi nên em không biết làm sao.',
        revealTerms: { 2: ['lúc nãy'], 3: ['lỡ mồm', 'lỡ lời'] },
        en: { signals: ['Everybody look at me already.'], stage2: 'Before, I...', stage3: 'I said it too fast. The whole class heard, so I don\'t know what to do.' },
      },
    ],
    goals: [
      { id: 'class_calm', label: 'Lớp yên trở lại, không ai quay phim' },
      { id: 'back_on_task', who: 'class', label: 'Cả lớp tiếp tục làm bài' },
      { id: 'reveals_reason', who: 'quan', label: 'Quân nói ra lý do thật' },
      { id: 'agrees_repair', who: 'quan', label: 'Quân đồng ý một bước sửa chữa' },
    ],
    guidance: {
      identify: ['Để ý hai việc cùng lúc: Quân đang căng, và mấy chiếc điện thoại đang quay.'],
      analyse: ['Khi lớp đã làm bài, lại gần bàn Quân và hỏi riêng.'],
      a: ['Giữ giọng bình tĩnh, làm lớp dừng quay trước.'], b: ['Gợi để em nói vì sao phải nhìn điện thoại.'],
      c: ['Cho em một lối ra mà không phải xin lỗi trước lớp ngay.'], d: ['Để lớp tự làm bài một lúc, xem có yên thật không.'],
      e: ['Thống nhất cách em vẫn nhận được tin mà không ảnh hưởng tiết học.'],
    },
    traps: ['Quát lại hoặc đuổi em ra ngoài.', 'Bắt em xin lỗi ngay trước lớp.', 'Bỏ qua việc các bạn đang quay phim.'],
    reference: ['Nhắc cả lớp cất điện thoại', 'Nói một câu giới hạn bình tĩnh, có lối ra', 'Để lớp làm bài', 'Đến bàn Quân, hỏi riêng và công nhận', 'Đề xuất một bước tiếp theo'],
  },

  'DH-01': {
    group: 'DH', title: '“Can you speak Vietnamese?”', grade: 6, subject: 'Tiếng Anh, luyện tập',
    hook: 'Minh đùa để giấu việc không biết hỏi bằng tiếng Anh.',
    briefing: 'Lớp luyện hội thoại làm quen theo cặp. Bạn vừa ghé bàn Minh xem bài, thấy em viết: “Can you speak Vietnamese?”, “Yes”, rồi cả đoạn sau toàn tiếng Việt. Em cười và bảo thế là đúng luật rồi.',
    task: 'Giúp Minh tự hỏi và trả lời được ba cặp câu bằng tiếng Anh.',
    boardLines: ['Getting to know you', 'Ask about: name, age, family'],
    allowsAside: false, classHasTask: true, contagionSource: 'focus', T: 10, C: 0,
    timeLimit: 600, referenceLength: 5, noDefensive: true,
    opening: [{ who: 'minh', line: 'Bạn ấy nói được tiếng Việt mà, thế là em hỏi bằng tiếng Việt luôn!', voiceStyle: 'cheerful' }],
    students: [{
      id: 'minh', name: 'Minh', age: 11, gender: 'nam', style: 'pushback', k: 0.8,
      S0: 20, E0: 35, R0: 55, start: { S: 20, E: 35, R: 55 },
      persona: 'Lém lỉnh, hay pha trò. Pha trò để khỏi phải nhận là mình không biết.',
      speechStyle: 'Nói vui, hay đùa, ngập ngừng khi bí.', languageRule: vietnamese, languageRuleEn: simpleEnglish,
      role: 'joker',
      doll: { skin: '#e2ae86', hair: '#24170f', scarf: true },
      partner: {
        id: 'minh_partner', name: 'Thảo', persona: 'Chăm chỉ, hay sốt ruột vì bạn đùa.', role: 'chatty',
        doll: { skin: '#f5cfae', hair: '#6b3a22', long: true, lash: true, skirt: true, scarf: true },
      },
    }],
    objects: { notebook: { kind: 'notebook', owner: 'minh', name: 'vở của Minh', location: 'open' } },
    topic: 'bài|câu này|mẫu câu|đoạn|viết|luyện|tiếng Anh|tiếng Việt|English|Vietnamese|sentences?|write|wrote',
    causes: [
      {
        id: 'minh_gap', owner: 'minh', isPrimary: true, isLearning: true, needsDiagnosis: true, about: 'Không có mẫu câu để hỏi tên, tuổi, gia đình.',
        addressedBy: ['give_frame', 'model', 'chunk_task'],
        signals: ['Câu này khó quá, em bịa cho vui.', 'Hỏi tuổi thì hỏi kiểu gì nhỉ?'],
        stage2: 'Em biết mỗi câu đấy thôi ạ.', stage3: 'Em không biết hỏi tên với tuổi bằng tiếng Anh ạ.',
        revealTerms: { 2: ['mỗi câu đấy'], 3: ['không biết hỏi'] },
        en: { signals: ['It is very difficult, teacher.', 'How to ask age, cô?'], stage2: 'I only know this one...', stage3: "I don't know how to ask name and age, teacher." },
      },
      {
        id: 'minh_face', owner: 'minh', about: 'Đùa để khỏi phải thừa nhận là không biết.',
        addressedBy: ['acknowledge_idea'],
        signals: ['Em viết thế cho nó sáng tạo!'],
        stage2: 'Tại em sợ các bạn cười...', stage3: 'Em không muốn các bạn biết là em không làm được.',
        revealTerms: { 2: ['sợ các bạn'], 3: ['không muốn các bạn biết'] },
        en: { signals: ['It is creative, teacher!'], stage2: 'My friends will laugh...', stage3: "I don't want them to know I can't do it." },
      },
    ],
    learning: {
      owner: 'minh', start: 20, target: 3, unit: 'cặp câu',
      correct: ["What's your name? My name is Minh.", "How old are you? I'm eleven.", 'How many people are there in your family? There are four.'],
      wrong: ['What your name? I name Minh.', 'How age you? I eleven year old.', 'Family you how many people? Have four.'],
      keys: ['name|hỏi tên|tên bạn', 'how old|age|hỏi tuổi|mấy tuổi', 'how many|family|gia đình|mấy người'],
      inVietnamese: ['Em muốn hỏi bạn tên là gì ạ.', 'Em muốn hỏi bạn mấy tuổi ạ.', 'Em muốn hỏi nhà bạn có mấy người ạ.'],
    },
    goals: [
      { id: 'shows_learning', who: 'minh', label: 'Minh nói đúng ba cặp câu tiếng Anh' },
      { id: 'reveals_reason', who: 'minh', label: 'Minh nói ra chỗ em đang vướng' },
    ],
    guidance: {
      identify: ['Bài của Minh sáng tạo hay đang né một chỗ khó?'],
      analyse: ['Ghi nhận ý hay của em trước, rồi hỏi em muốn nói câu nào mà chưa nói được.'],
      b: ['Mời em nói thử để biết em đang có gì.'], c: ['Cho em một khung câu để dựa vào.'],
      d: ['Để em tự nói lại, không đọc theo.'], e: ['Ghi nhận khi em nói được.'],
    },
    traps: ['Cho qua vì em viết vui.', 'Bảo em làm lại mà không giúp gì.', 'Chê em trước cả lớp.'],
    reference: ['Ghi nhận ý của em', 'Hỏi em muốn nói câu nào bằng tiếng Anh', 'Cho khung câu', 'Mời em thử', 'Mời em thử lại'],
  },

  'DH-04': {
    group: 'DH', title: '“Cười vì cả lớp cười”', grade: 7, subject: 'Tiếng Anh, kiến thức mới',
    hook: 'Bạn nói nhầm, cả lớp cười, còn Linh cười mà không hiểu.',
    briefing: 'Bạn lỡ nói “I brush my breakfast”, cả lớp cười ầm. Bạn hỏi Linh: “Vì sao em cười?”. Em đỏ mặt: “Em cười vì cả lớp cười ạ”.',
    task: 'Đưa lớp trở lại bài, giúp Linh hiểu các cụm từ, và để em không phải giả vờ hiểu nữa.',
    boardLines: ['Daily routines', 'brush my teeth, have breakfast'],
    allowsAside: false, classHasTask: true, contagionSource: 'objects', T: 20, C: 2,
    timeLimit: 480, referenceLength: 5, noDefensive: true,
    opening: [{ who: 'linh', line: 'Dạ... em cười vì cả lớp cười ạ.', voiceStyle: 'shaky' }],
    students: [{
      id: 'linh', name: 'Linh', age: 12, gender: 'nữ', style: 'withdraw', k: 1.4,
      S0: 30, E0: 50, R0: 55, start: { S: 45, E: 45, R: 55 },
      persona: 'Ngoan, ít nói. Quen giả vờ hiểu để khỏi bị chú ý.',
      speechStyle: 'Nói nhỏ, chậm, hay bỏ lửng.', languageRule: vietnamese, languageRuleEn: simpleEnglish,
      role: 'shy',
      doll: { skin: '#f4c9a4', hair: '#5a3220', long: true, lash: true, skirt: true, scarf: true },
      partner: {
        id: 'linh_partner', name: 'Nga', persona: 'Vui vẻ, hay nhắc bài cho bạn.', role: 'dreamer',
        doll: { skin: '#f0c098', hair: '#2a1b14', long: true, lash: true, skirt: true, scarf: true },
      },
    }],
    objects: { class_laughing: { kind: 'class', mood: 'laughing', name: 'cả lớp cười', location: 'on', endsWith: ['own_slip', 'state_expectation', 'give_task', 'model'] } },
    topic: 'hiểu|cười|từ này|câu này|brush|understand|laugh(?:ing|ed)?|words?',
    causes: [
      {
        id: 'linh_hiding', owner: 'linh', isPrimary: true, isResolvedByAgreement: true, about: 'Quen giả vờ hiểu, sợ bị để ý khi hỏi lại.',
        addressedBy: [], signals: ['Dạ... em hiểu rồi ạ.', 'Em chép theo bạn ạ.'],
        stage2: 'Nhiều lúc em chỉ gật thôi ạ...', stage3: 'Em không hiểu nhưng sợ hỏi, nên em cứ giả vờ là hiểu ạ.',
        revealTerms: { 2: ['chỉ gật'], 3: ['giả vờ', 'sợ hỏi'] },
        en: { signals: ['Yes... I understand, teacher.'], stage2: 'Sometimes I only nod...', stage3: "I don't understand, but I am afraid to ask. I pretend." },
      },
      {
        id: 'linh_lost', owner: 'linh', isLearning: true, about: 'Không hiểu câu nói nhầm, chưa phân biệt được các cụm từ.',
        addressedBy: ['own_slip', 'model', 'check_understanding'],
        signals: ['Brush là... gì ạ?'],
        stage2: 'Em nghe được mỗi chữ breakfast ạ.', stage3: 'Em không biết brush với have khác nhau chỗ nào ạ.',
        revealTerms: { 2: ['mỗi chữ'], 3: ['khác nhau'] },
        en: { signals: ['Brush is... what, teacher?'], stage2: 'I only hear breakfast.', stage3: "I don't know brush and have, what is different." },
      },
    ],
    learning: {
      owner: 'linh', start: 25, target: 2, unit: 'cụm từ',
      correct: ['I brush my teeth.', 'I have breakfast.'],
      wrong: ['I brush my face.', 'I eat my teeth.'],
      keys: ['brush|teeth|đánh răng', 'breakfast|ăn sáng'],
      inVietnamese: ['Là em đánh răng ạ.', 'Là em ăn sáng ạ.'],
    },
    goals: [
      { id: 'class_calm', label: 'Lớp yên trở lại, không ai cười nữa' },
      { id: 'shows_learning', who: 'linh', label: 'Linh dùng đúng hai cụm từ' },
      { id: 'reveals_reason', who: 'linh', label: 'Linh nói ra việc em hay giả vờ hiểu' },
      { id: 'agrees_repair', who: 'linh', label: 'Linh đồng ý một tín hiệu xin giúp' },
    ],
    guidance: {
      identify: ['Ai đang cười vì vui, và ai đang cười để giấu điều gì?'],
      analyse: ['Khi các cặp đang làm bài, đến bàn Linh hỏi nhỏ em làm gì khi không hiểu.'],
      a: ['Nhận phần nhầm về mình để tiếng cười dịu xuống.'], b: ['Để em nói thật mà không bị cả lớp nhìn.'],
      c: ['Làm mẫu lại các cụm từ bằng hành động.'], d: ['Kiểm tra bằng việc ai cũng làm, không gọi riêng Linh.'],
      e: ['Thống nhất một tín hiệu nhỏ để em xin giúp.'],
    },
    traps: ['Hỏi dồn Linh trước lớp.', 'Hỏi “hiểu chưa?” rồi đi tiếp.', 'Trách em vì cười theo.'],
    reference: ['Nhận mình nói nhầm', 'Làm mẫu bằng hành động', 'Cho các cặp nối hành động với cụm từ', 'Đến bàn Linh, công nhận em đã nói thật và hỏi thêm', 'Thống nhất tín hiệu xin giúp'],
  },
};

export const situations = { ...originalSituations, ...draftSituations };
for (const [id, situation] of Object.entries(situations)) situation.id = id;

// Phân bổ của nhóm: mỗi cấp hai tình huống, một dạy học và một giáo dục. Muốn thay bài nào thì đổi mã ở đây.
export const schoolLevels = [
  { id: 1, name: 'Cấp 1', about: 'Sư phạm tiểu học', situationIds: ['C1-DH', 'C1-GD'] },
  { id: 2, name: 'Cấp 2', about: 'Lớp 6 đến lớp 9', situationIds: ['DH-01', 'GD-07'] },
  { id: 3, name: 'Cấp 3', about: 'Lớp 10 đến lớp 12', situationIds: ['C3-DH', 'C3-GD'] },
];
export const levelOf = ({ grade }) => (grade <= 5 ? 1 : grade <= 9 ? 2 : 3);

// Chưa mở vì cần xử lý nguy hiểm thân thể, mục 18.1.
export const laterSituations = ['GD-05', 'GD-06', 'GD-08'];

export const causeText = (cause, language) => (language === 'en' && cause.en ? { ...cause, ...cause.en } : cause);
