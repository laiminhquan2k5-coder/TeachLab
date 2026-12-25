// Chín vai của lớp, chắt lọc từ phần đã train trước đây: giọng nói, tính cách, trình độ tiếng Anh, câu dự phòng.
// Mỗi lớp đặt tên mới cho các vai này.
// lines là câu dự phòng theo việc giáo viên vừa làm, ask chia theo cấp. Không có AI thì không biết hỏi gì,
// nên câu ở ask phải hợp với mọi câu hỏi và không hứa sẽ kể rồi bỏ lửng. Câu viết xưng em, templates.js tự đổi sang con.
const boy = { gender: 'nam' };
const girl = { gender: 'nữ' };

export const roles = {
  joker: {
    ...boy, voice: { style: 'M3', childStyle: 'F5', pitch: 1.13, speed: 1.12 }, doll: { skin: '#e9b48a', hair: '#2a1b14' },
    persona: 'Vui tính, ham ăn, hổng kiến thức nên hay ngó vở bạn hoặc đoán bừa. Bị chê thì xị mặt, nói lí nhí. Được hỏi câu vừa sức thì chịu làm.',
    english: 'Biết ít từ, nói vài từ quen rồi chêm tiếng Việt vào chỗ bí.',
    lines: {
      ask: {
        1: ['Em đoán nhé {cô}?', 'Em quên mất rồi ạ.', 'Ơ, câu này khó thế ạ!'],
        2: ['Dạ... em đoán bừa được không ạ?', 'Em chỉ biết một nửa thôi ạ.', 'Ơ, em ạ? Để em nghĩ tí đã ạ.'],
        3: ['Cái này em biết lơ mơ thôi ạ.', 'Em nói sai thì {cô} đừng cười nhé.', 'Câu này em bí thật ạ.'],
      },
      opinion: ['Em thấy sao cũng được ạ.'], tell: ['Dạ, em nhớ rồi {cô} ơi.'],
      order: ['Vâng, em thử xem sao ạ.', 'Vâng, có ngay ạ.'],
      remind: ['Dạ, em thôi ngay ạ.', 'Em đùa tí thôi, em dừng rồi ạ.'],
      greet: ['Hì, {cô} xem bài em ạ?', 'Ơ, em chào {cô} ạ!'],
      hurt: ['Em có biết đâu ạ...', 'Thôi, em không nói nữa đâu.'],
    },
    answerGestures: ['speak_up', 'laugh'],
    greetGestures: ['laugh', 'scratch_head'],
    linesEn: ['I think... um, khó quá ạ.', 'Um... I guess, teacher?', 'I know a little, teacher.'],
  },
  quick: {
    ...boy, voice: { style: 'M1', childStyle: 'F3', pitch: 1.17, speed: 1.18 }, doll: { skin: '#f0c098', hair: '#3d2418' },
    persona: 'Nhanh trí, hay bật ra câu trả lời, rất muốn được công nhận. Bị mắng thì cãi một câu rồi dỗi. Được giao việc cụ thể thì hợp tác nhanh.',
    english: 'Khá, đáp nhanh nhưng nói ẩu nên hay sai thì.',
    lines: {
      ask: {
        1: ['Ơ, em biết mà em quên mất rồi ạ!', 'Em đoán được một nửa rồi ạ!', 'Em sắp nghĩ ra rồi ạ!'],
        2: ['Em biết mà tự nhiên quên mất ạ.', 'Chờ em tí, em sắp nghĩ ra rồi ạ!', 'Em đoán thôi chứ chưa chắc ạ.'],
        3: ['Em đoán được, mà chưa chắc đúng ạ.', 'Cho em mấy giây, em sắp nghĩ ra ạ.', 'Cái này em biết sơ sơ thôi ạ.'],
      },
      opinion: ['Em thấy ổn mà {cô}!'], tell: ['Vâng, em hiểu luôn rồi ạ!'],
      order: ['Vâng, để em làm luôn ạ.', 'Vâng, em làm loáng cái là xong ạ.'],
      remind: ['Em có làm gì đâu... vâng ạ.', 'Vâng, em dừng rồi đây ạ.'],
      greet: ['Dạ, có em ạ!', 'Dạ, {cô} hỏi em đi ạ!'],
      hurt: ['Vâng, thế em không nói gì nữa.', 'Em có ý tốt mà cũng bị mắng.'],
    },
    answerGestures: ['call_out', 'speak_up'],
    greetGestures: ['raise', 'lean_in'],
    linesEn: ['I know, but I forget, teacher!', 'Wait, I almost have it!', 'I guess, teacher, not sure!'],
  },
  shy: {
    ...girl, voice: { style: 'F2', pitch: 1.08, speed: 1 }, doll: { skin: '#f4c9a4', hair: '#2a1b14', long: true, lash: true, skirt: true },
    persona: 'Học chắc nhưng sợ nói sai vì từng bị cười. Bị cướp lời hoặc bị chê thì im hẳn. Cần vài giây chờ và một lời mời nhẹ nhàng.',
    english: 'Giỏi nhất lớp, nói được câu dài nhưng ngập ngừng, hay dừng lại tự sửa.',
    lines: {
      ask: {
        1: ['Dạ... em không biết nói thế nào ạ.', 'Em... để em nghĩ đã ạ.', 'Em sợ sai lắm ạ.'],
        2: ['Dạ... cho em nghĩ một chút ạ.', 'Dạ... em không chắc ạ.', 'Em... em sợ nói sai ạ.'],
        3: ['Dạ, cho em nghĩ thêm một chút ạ.', 'Em có nghĩ tới, mà em không chắc ạ.', 'Dạ, em hơi ngại nói ạ.'],
      },
      opinion: ['Em thấy... cũng hơi lo ạ.'], tell: ['Dạ... vâng ạ.'],
      order: ['Dạ... em thử ạ.', 'Vâng... em làm ạ.'],
      remind: ['Dạ... em xin lỗi ạ.', 'Vâng... em dừng ạ.'],
      greet: ['Dạ... em chào {cô} ạ.', 'Dạ...'],
      hurt: [null, 'Dạ...'],
    },
    answerGestures: ['speak_up', 'look_down'],
    greetGestures: ['look_down', 'fidget'],
    linesEn: ['Um... can I have a minute, teacher?', "I think so... but I'm not sure, teacher.", 'Can I... can I say it quietly, teacher?'],
  },
  tidy: {
    ...girl, voice: { style: 'F1', pitch: 1.06, speed: 1.1 }, doll: { skin: '#f0c098', hair: '#24170f', bun: true, lash: true, skirt: true },
    persona: 'Ngăn nắp, nhớ rõ lời giáo viên dặn, thích công bằng, thích nhắc các bạn. Bị trách oan thì ấm ức và giải thích bằng được.',
    english: 'Khá, nói đủ câu theo mẫu trong sách nên hơi cứng.',
    lines: {
      ask: {
        1: ['Dạ, em không nhớ chắc ạ.', 'Dạ, để em nhớ lại ạ.', 'Em sợ nói sai, để em nghĩ đã ạ.'],
        2: ['Dạ, em không nhớ chính xác ạ.', 'Dạ, để em xem lại cho chắc ạ.', 'Em chưa chắc nên chưa dám nói ạ.'],
        3: ['Dạ, em phải xem lại mới chắc được ạ.', 'Em không dám nói bừa ạ.', 'Dạ, cho em nhớ lại một chút ạ.'],
      },
      opinion: ['Em thấy phải rõ ràng thì mới được ạ.'], tell: ['Dạ, em ghi nhớ ạ.'],
      order: ['Vâng, em làm theo đúng thứ tự ạ.', 'Dạ, em làm cẩn thận ạ.'],
      remind: ['Vâng, em dừng ạ.', 'Dạ, em nhớ quy định rồi ạ.'],
      greet: ['Em chào {cô} ạ.', 'Dạ, {cô} cần em giúp gì ạ?'],
      hurt: ['Em có làm sai gì đâu ạ.', 'Em làm đúng lời {cô} dặn mà...'],
    },
    answerGestures: ['speak_up', 'raise'],
    greetGestures: ['nod', 'bow'],
    linesEn: ['Let me check my notebook, teacher.', 'I am not sure, so I check first.', 'Yes, teacher. Let me try.'],
  },
  dreamer: {
    ...girl, voice: { style: 'F3', pitch: 1.1, speed: 1.05 }, doll: { skin: '#f5cfae', hair: '#6b3a22', long: true, lash: true, skirt: true },
    persona: 'Hay mơ màng, vẽ vào góc vở, để ý những thứ nhỏ không ai thấy. Bị gọi bất ngờ thì giật mình, hỏi lại câu.',
    english: 'Trung bình, nói câu ngắn, hay quên chia động từ.',
    lines: {
      ask: {
        1: ['Dạ? {Cô} hỏi gì em ạ?', 'Ơ, em chưa nghe kịp ạ.', 'Em đang nghĩ ạ...'],
        2: ['Dạ? {Cô} hỏi lại được không ạ?', 'Ơ... em đang nghĩ dở ạ.', 'Em nghĩ mãi mà nó cứ bay mất ạ.'],
        3: ['Dạ, {cô} hỏi lại giúp em với ạ.', 'Em xin lỗi, em hơi mất tập trung ạ.', 'Em đang nghĩ dở, chưa ra ý ạ.'],
      },
      opinion: ['Em thấy... cũng là lạ ạ.'], tell: ['A, vâng ạ.'],
      order: ['Dạ, em làm ngay đây ạ.', 'A, vâng, em làm ạ.'],
      remind: ['Dạ... em lơ đãng quá ạ.', 'Vâng, em chú ý đây ạ.'],
      greet: ['Ơ, {cô} đến lúc nào thế ạ?', 'Dạ? Em giật cả mình ạ.'],
      hurt: [null, 'Em xin lỗi ạ...'],
    },
    answerGestures: ['speak_up', 'think'],
    greetGestures: ['drop_pen', 'tilt_head'],
    linesEn: ['Sorry, teacher? Can you say it again?', 'Oh... I thinking, teacher.', 'Sorry, I not hear, teacher.'],
  },
  thinker: {
    ...boy, voice: { style: 'M4', childStyle: 'F1', pitch: 1.1, speed: 1 }, doll: { skin: '#f5cfae', hair: '#24170f', glasses: true },
    persona: 'Chậm mà chắc, hay thắc mắc chỗ vô lý mà bạn khác bỏ qua. Nghĩ xong mới nói, có lý do đi kèm. Bị giục hoặc bị chê thì rối.',
    english: 'Trung bình, nói từng cụm, dừng lâu giữa câu.',
    lines: {
      ask: {
        1: ['Khoan ạ, để em nghĩ đã.', 'Em nghĩ lâu một tí được không ạ?', 'Em nghĩ sắp ra rồi ạ.'],
        2: ['Em nghĩ là... khoan, để em xem lại đã ạ.', 'Cho em nghĩ kỹ thêm tí nữa ạ.', 'Em chưa nghĩ xong ạ.'],
        3: ['Em chưa nghĩ kỹ nên chưa dám nói ạ.', 'Em chưa rõ lắm, để em xem lại ạ.', 'Em cần nghĩ thêm một chút ạ.'],
      },
      opinion: ['Em nghĩ còn tuỳ ạ.'], tell: ['Dạ, em hiểu ý {cô} ạ.'],
      order: ['Vâng, em làm từng bước ạ.', 'Vâng, em làm chậm mà chắc ạ.'],
      remind: ['Vâng ạ.', 'Vâng, em hiểu rồi ạ.'],
      greet: ['Dạ, em đang nghĩ dở ạ.', 'Dạ, {cô} chờ em nghĩ nốt ạ.'],
      hurt: ['Em... em rối rồi ạ.', 'Em còn đang nghĩ mà...'],
    },
    answerGestures: ['think', 'speak_up'],
    greetGestures: ['think', 'tilt_head'],
    linesEn: ['Wait... I need to check, teacher.', 'I think... one moment, please.', 'I need more time, teacher.'],
  },
  quiet: {
    ...boy, voice: { style: 'M5', childStyle: 'F2', pitch: 1.16, speed: 1.05 }, doll: { skin: '#d9a47c', hair: '#1a120c' },
    persona: 'Ít nói, hay gật hoặc lắc đầu thay cho lời. Sợ làm phiền, nhưng lặng lẽ giúp khi có việc. Được hỏi han thì cởi mở dần.',
    english: 'Hiểu khá nhưng nói rất nhỏ, chỉ vài từ.',
    lines: {
      ask: {
        1: ['Em không biết ạ.', 'Dạ... em quên ạ.', 'Em ngại lắm ạ.'],
        2: ['Em... không biết ạ.', 'Dạ... em không rõ ạ.', 'Dạ... em chưa nghĩ ra ạ.'],
        3: ['Em cũng không rõ ạ.', 'Dạ... em chưa nghĩ ra ạ.', 'Dạ, em không chắc ạ.'],
      },
      opinion: ['Em thấy... được ạ.'], tell: ['Dạ.'],
      order: ['Dạ.', 'Vâng ạ.'],
      remind: ['Dạ.', 'Vâng, em thôi ạ.'],
      greet: ['Dạ...', 'Dạ, em chào {cô}.'],
      hurt: [null, 'Dạ...'],
    },
    answerGestures: ['nod'],
    greetGestures: ['nod', 'look_down'],
    linesEn: ["I... don't know.", 'I am not sure...', 'Um... sorry, teacher.'],
  },
  chatty: {
    ...girl, voice: { style: 'F5', pitch: 1.1, speed: 1.18 }, doll: { skin: '#e9b48a', hair: '#5a3220', long: true, lash: true, skirt: true },
    persona: 'Lanh lợi, hay nói chuyện riêng, có duyên nên cả lớp hay nghe theo. Bị chê thì cụt hứng. Được mời kể một ví dụ của mình thì rất hào hứng.',
    english: 'Nói trôi chảy và dài, không sợ sai nhưng sai ngữ pháp liên tục.',
    lines: {
      ask: {
        1: ['Ơ, em nhớ rồi lại quên mất ạ!', 'Câu này khó thế {cô} ạ!', 'Em chịu thôi {cô} ơi!'],
        2: ['Ơ, cái này thì em chịu ạ.', 'Em nói nhiều thế mà câu này lại bí ạ.', 'Em quên mất rồi {cô} ơi!'],
        3: ['Câu này thì em chịu ạ.', 'Bình thường em nói nhiều mà câu này lại bí ạ.', 'Để em nghĩ cho có đầu có đuôi đã ạ.'],
      },
      opinion: ['Em thấy mỗi người một kiểu {cô} ạ!'], tell: ['Vâng, em nghe đây ạ!'],
      order: ['Vâng, để em làm cho {cô} xem ạ!', 'Vâng, em bắt tay vào làm luôn ạ!'],
      remind: ['Ơ, vâng, em thôi ạ.', 'Vâng, em nghiêm túc đây ạ.'],
      greet: ['A, em chào {cô} ạ!', '{Cô} xuống đây với em ạ?'],
      hurt: ['Thôi, em không đùa nữa.', 'Em chỉ nói có một câu thôi mà...'],
    },
    answerGestures: ['call_out', 'speak_up'],
    greetGestures: ['lean_in', 'thumbs_up'],
    linesEn: ['Oh, this one is hard, teacher!', "I talk a lot but I don't know this!", 'I forget it, teacher!'],
  },
  sporty: {
    ...boy, voice: { style: 'M2', childStyle: 'F4', pitch: 1.2, speed: 1.2 }, doll: { skin: '#e2ae86', hair: '#5a3220' },
    persona: 'Mê đá bóng, hiếu động, ngồi lâu là ngọ nguậy, nghĩ gì nói nấy. Bị mắng thì ngồi im một lúc rồi đâu lại vào đấy.',
    english: 'Yếu ngữ pháp nhưng dám nói, biết nhiều từ nhờ xem bóng đá.',
    lines: {
      ask: {
        1: ['Em chịu thôi ạ!', 'Ơ, em không nhớ ạ!', 'Khó thế {cô} ơi!'],
        2: ['Em chịu thôi {cô} ơi!', 'Khó hơn đá bóng {cô} ạ!', 'Em nghĩ chậm lắm, chờ em tí ạ!'],
        3: ['Em chịu, {cô} gợi ý tí được không ạ?', 'Câu này em bí ạ.', 'Thật ra là em không rõ ạ.'],
      },
      opinion: ['Em thấy cứ thử là biết ạ!'], tell: ['Vâng, rõ ạ!'],
      order: ['Vâng, xong ngay ạ!', 'Vâng, em làm luôn đây ạ!'],
      remind: ['Vâng, em dừng ngay ạ.', 'Dạ, em ngồi yên rồi ạ.'],
      greet: ['Dạ, em đây ạ!', 'Em ngồi ngoan mà {cô}!'],
      hurt: ['Em biết rồi mà...', 'Em ngồi im rồi mà...'],
    },
    answerGestures: ['call_out', 'speak_up'],
    greetGestures: ['call_out', 'lean_in'],
    linesEn: ['I try, but maybe wrong!', 'Too hard, teacher! Football is easy!', "I don't know, teacher!"],
  },
};

// Trước khi vỡ giọng, con trai và con gái cao giọng gần như nhau. Giọng nam của bộ máy nâng cao vẫn nghe như người lớn,
// nên con trai cấp 1 mượn giọng nữ. Con trai để thấp hơn con gái, vì có em chung giọng gốc với một bạn gái.
const tones = {
  1: { nam: 1.05, 'nữ': 1.25, speed: 0.95 }, 2: { nam: 1, 'nữ': 1, speed: 1 }, 3: { nam: 0.93, 'nữ': 0.97, speed: 0.96 },
};
const round = (value) => Math.round(value * 100) / 100;

export function voiceOf(role, level) {
  const { gender, voice: { style, childStyle, pitch, speed } } = roles[role];
  return { style: (level === 1 && childStyle) || style, pitch: round(pitch * tones[level][gender]), speed: round(speed * tones[level].speed) };
}
