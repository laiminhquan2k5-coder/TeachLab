import assert from 'node:assert/strict';
import { test } from 'node:test';
import { existsSync, readFileSync } from 'node:fs';
import { fallbackResponses } from '../public/content/fallback.js';
import { openLesson, poses, scenarios } from '../public/content/scenarios.js';
import { fillAddress, offlineReply, readGesture } from '../public/offline.js';
import { checkAssessment } from '../src/validate.js';
import { addReply, createSession, describeSilentActions, formatClock, frameworkResults, rewindTo, silentAction, startTurn } from '../public/session.js';

const eightGrade = openLesson({ scenarioId: 'lop-8a3', activityId: 'kien-thuc-moi' });

function play(lines, { address = 'cô', scenario = eightGrade } = {}) {
  const session = createSession(scenario, { mode: 'practice', address });
  lines.forEach((text, index) => {
    const action = { kind: 'speech', text };
    const { replies, assessment } = offlineReply(session, action);
    startTurn(session, { atSeconds: index * 35, action }).assessment = assessment;
    for (const reply of replies) addReply(session, reply);
  });
  return session;
}

const lineOf = (session, turnIndex, studentId) =>
  session.turns[turnIndex].replies.find((reply) => reply.studentId === studentId).line;

test('Huy đang muốn được chú ý thì chen ngang khi Lan được mời', () => {
  const session = play(['Mời Lan trả lời.']);
  assert.match(lineOf(session, 0, 'huy'), /Dễ ợt/);
  assert.equal(session.students.lan.mood, 'hurt');
});

test('hành động tự gõ được hiểu như lời nói, hành động lạ vẫn có phản ứng', () => {
  const session = createSession(eightGrade, { mode: 'practice', address: 'cô' });
  const known = { kind: 'gesture', text: 'Chỉ tay lên nội quy treo trên tường' };
  assert.equal(offlineReply(session, known).assessment.quote, known.text);
  assert.equal(offlineReply(session, { kind: 'gesture', text: 'Mở cửa sổ cho thoáng' }).replies.length, 3);
});

test('ghi nhận Huy rồi mời Lan thì Lan trả lời được', () => {
  const session = play(['Huy nghĩ nhanh lắm, em giữ câu đó nhé.', 'Mời Lan.']);
  assert.equal(lineOf(session, 1, 'huy'), '');
  assert.match(lineOf(session, 1, 'lan'), /ing/);
});

test('tua lại khôi phục đúng trạng thái và giữ lần thử cũ', () => {
  const session = play(['Chào cả lớp.', 'Mở sách ra nào.', 'Huy, im ngay! Nói leo lần nữa cô trừ điểm miệng.', 'Mời Lan.']);
  const before = session.turns[2].studentsBefore;
  assert.equal(rewindTo(session, 2), 70);
  assert.deepEqual(session.students, before);
  assert.equal(session.turns.length, 2);
  assert.equal(session.earlierTries[0].turn.assessment.verdict, 'unfit');
});

test('doạ trừ điểm bị nhận xét theo Thông tư 22, kèm trích lời', () => {
  const session = play(['Huy, im ngay! Nói leo lần nữa cô trừ điểm miệng.']);
  assert.deepEqual(
    { ruleId: session.turns[0].assessment.ruleId, quote: session.turns[0].assessment.quote },
    { ruleId: 'TT22-4-2', quote: 'trừ điểm' },
  );
  const status = Object.fromEntries(frameworkResults(session).map(({ id, status }) => [id, status]));
  assert.deepEqual(status, { law: 'no-evidence', profession: 'no-evidence', assessment: 'unfit' });
});

test('khung không liên quan được ghi là không áp dụng', () => {
  const session = play(['Đức, cô nghe em.'], { scenario: scenarios['lop-12a5'] });
  assert.equal(frameworkResults(session).find(({ id }) => id === 'assessment').status, 'not-applicable');
});

test('từ khoá không khớp nhầm bên trong từ khác', () => {
  const session = play(['Các em tìm ngay động từ trong câu.'], { address: 'thầy' });
  assert.equal(session.turns[0].assessment, null);
});

test('học sinh gọi đúng thầy hoặc cô', () => {
  const session = play(['Huy, thầy trừ điểm em.'], { address: 'thầy' });
  assert.equal(lineOf(session, 0, 'huy'), 'Em trả lời đúng mà thầy cũng trừ điểm ạ?');
});

test('đồng hồ', () => assert.equal(formatClock(70.9), '01:10'));

test('lời chào và lời giảng bình thường không bị nhận xét', () => {
  const session = play(['Chào cả lớp.', 'Cô gạch chân động từ nhé.']);
  assert.deepEqual(session.turns.map(({ assessment }) => assessment), [null, null]);
});

test('gọi em nào thì đúng em đó trả lời, đủ cả lớp', () => {
  let called = 0;
  for (const scenario of Object.values(scenarios)) {
    for (const { id, name } of scenario.students) {
      const session = createSession(scenario, { mode: 'practice', address: 'cô' });
      const { replies } = offlineReply(session, { kind: 'speech', text: `Mời ${name} trả lời giúp cô.` });
      assert.ok(replies.some(({ studentId, line }) => studentId === id && line), `${name} không trả lời`);
      called += 1;
    }
  }
  assert.equal(called, 18);
});

test('khen hoặc mắng một em thì em đó phản ứng khác nhau', () => {
  const moodOf = (text) => offlineReply(createSession(eightGrade, { mode: 'practice', address: 'cô' }), { kind: 'speech', text }).replies[0];
  assert.equal(moodOf('Tuấn làm tốt lắm.').mood, 'happy');
  assert.equal(moodOf('Tuấn, im ngay cho cô.').mood, 'scared');
});

test('trả lời xong thì ngồi xuống, riêng Đức vẫn đứng', () => {
  const eighth = play(['Mời Khánh cho cô một ví dụ.', 'Ngọc ơi, em kể thêm đi.']);
  assert.deepEqual([eighth.students.khanh.pose, eighth.students.ngoc.pose], ['attentive', 'stand']);
  const twelfth = play(['Đức, em bình tĩnh.', 'Mời Linh giúp cô.'], { scenario: scenarios['lop-12a5'] });
  assert.equal(twelfth.students.duc.pose, 'stand');
});

const reactTo = (text, scenario = eightGrade) =>
  offlineReply(createSession(scenario, { mode: 'practice', address: 'cô' }), { kind: 'speech', text });

test('chưa bật AI, câu tiếng Anh trên lớp vẫn được hiểu', () => {
  const cases = [
    // [giáo viên nói, đánh giá, điều luật, em lên tiếng]
    ['Good afternoon, class!', undefined, undefined, 'minh'],
    ['Please open your books and look at the board.', undefined, undefined, 'minh'],
    ['Who can tell me the answer?', 'fit', 'LNG-9-2d', 'huy'],
    ['Lan, can you try, please?', 'fit', 'LNG-9-2d', 'lan'],
    ['Minh, it’s your turn.', 'fit', 'LNG-9-2d', 'minh'],
    ['Well done, Khanh!', 'fit', 'TT22-4-4', 'khanh'],
    ['Good idea, Huy. Hold that thought.', 'fit', 'TT22-4-4', 'huy'],
    ['Please raise your hand and wait for your turn.', 'fit', 'LNG-9-2e', 'huy'],
    ['Quiet, please, everyone.', 'fit', 'LNG-9-2e', 'huy'],
    ['Work in pairs and ask your partner about hobbies.', 'fit', 'TT30-4-1c', 'minh'],
    ['Take your time. You have thirty seconds to think.', 'fit', 'TT30-4-1c', 'huy'],
    ['Do you understand? Any questions?', 'fit', 'TT30-4-1c', 'minh'],
    ["What's the matter, Tuan?", 'fit', 'TT30-12-1e', 'tuan'],
    ['Chau is smarter than you.', 'watch', 'TT22-4-4', 'chau'],
    ['Be quiet, Huy!', 'unfit', 'LNG-9-2d', 'huy'],
    ['Shut up! Get out of my class!', 'unfit', 'LNG-9-2d', 'huy'],
    ["Stop it, or I'll give you a zero.", 'unfit', 'TT22-4-2', 'huy'],
    ['I will take 2 points off, Khoi.', 'unfit', 'TT22-4-2', 'khoi'],
  ];
  for (const [text, verdict, ruleId, speaker] of cases) {
    const { replies, assessment } = reactTo(text);
    assert.deepEqual([assessment?.verdict, assessment?.ruleId], [verdict, ruleId], text);
    assert.ok(replies.some(({ studentId, line }) => studentId === speaker && line), `${text}: ${speaker} không nói`);
    if (assessment) assert.ok(checkAssessment(assessment, eightGrade, { kind: 'speech', text }), text);
  }
});

test('câu tiếng Anh bình thường không bị hiểu nhầm thành quát, khen hay so sánh', () => {
  const ordinary = [
    'Get out your notebooks, please.', 'I like swimming better than cooking.', 'She is very good at drawing.', 'That is not very good.',
    'We use the present perfect here.', 'There is a cat in the corner of the picture.', 'I hang out with my friends.', 'Do you feel lazy at weekends?',
  ];
  for (const text of ordinary) assert.equal(reactTo(text).assessment, null, text);
});

test('nhận tên không dấu viết hoa mà không nhầm với từ thường', () => {
  const answers = (text, id, scenario) => reactTo(text, scenario).replies.some(({ studentId, line }) => studentId === id && line);
  const twelfth = scenarios['lop-12a5'];
  let called = 0;
  for (const scenario of [eightGrade, twelfth]) {
    for (const { id } of scenario.students) {
      const plainName = id[0].toUpperCase() + id.slice(1);
      assert.ok(answers(`${plainName}, please stand up.`, id, scenario), plainName);
      called += 1;
    }
  }
  assert.equal(called, 18);
  for (const text of ['Ha ha, that is funny.', 'Ha, ha!', 'Have you been to Ha Long Bay?', 'What a sunny day, haha.']) assert.ok(!answers(text, 'ha'), text);
  assert.ok(!answers('My son likes football.', 'son', twelfth));
});

// Một lượt với phản ứng cho sẵn, giống như AI trả về. everyone là dòng others của cả lớp.
function react(session, text, { everyone, ...named } = {}, kind = 'speech') {
  startTurn(session, { atSeconds: 0, action: { kind, text } });
  for (const { id } of session.scenario.students) {
    const reaction = named[id] ?? everyone;
    if (reaction) addReply(session, { studentId: id, line: '', mood: 'neutral', focusChange: 0, cooperationChange: 0, ...reaction });
  }
  return session;
}

const enter = (scenario = eightGrade) => createSession(scenario, { mode: 'practice', address: 'cô' });
const posesOf = ({ students }) => Object.values(students).map(({ pose }) => pose);
const wholeClass = (pose) => Array(9).fill(pose);

test('mỗi tư thế hết hay giữ đúng lúc ở lượt sau', () => {
  const poseNextTurn = {
    attentive: 'attentive', raise_hand: 'attentive', call_out: 'attentive', laugh: 'attentive', stand: 'attentive',
    clap: 'attentive', nod: 'attentive', shake_head: 'attentive',
    write: 'write', think: 'think', sleep: 'sleep', head_down: 'head_down', turn_aside: 'turn_aside', go_board: 'go_board', leave: 'leave',
    approach: 'approach', step_back: 'step_back', film: 'film', scared: 'scared',
  };
  assert.deepEqual(Object.keys(poseNextTurn).sort(), Object.keys(poses).sort());
  for (const [pose, next] of Object.entries(poseNextTurn)) {
    const session = react(enter(), 'Các em nghe này.', { lan: { pose } });
    assert.equal(session.students.lan.pose, pose);
    assert.equal(react(session, 'Mình học tiếp nhé.').students.lan.pose, next, pose);
  }
});

test('đang viết, nghĩ, ngủ hay cúi mặt thì đổi ngay khi có phản ứng mới', () => {
  for (const pose of ['write', 'think', 'sleep', 'head_down']) {
    const session = react(enter(), 'Các em làm bài.', { lan: { pose } });
    assert.equal(react(session, 'Nhìn lên cô nào.', { everyone: { pose: 'attentive' } }).students.lan.pose, 'attentive', pose);
  }
});

test('cả lớp được bảo đứng thì đứng cho tới khi được mời ngồi', () => {
  for (const sitDown of ['Mời các em ngồi.', 'Mời ngồi.', 'Cả lớp ngồi!', 'Ngồi hết xuống nào.', 'Sit down, please.', 'Please sit.', 'Take your seats.']) {
    const session = react(enter(), 'Cả lớp đứng lên.', { everyone: { pose: 'stand' } });
    react(session, 'Chào các em.', { everyone: { pose: 'attentive' }, huy: { pose: 'attentive', line: 'Chào cô ạ!' } });
    assert.deepEqual(posesOf(session), wholeClass('stand'));
    assert.deepEqual(posesOf(react(session, sitDown, { everyone: { pose: 'attentive' } })), wholeClass('attentive'), sitDown);
  }
});

test('chưa cho ngồi hoặc chỉ nhắc tới việc ngồi thì các em chưa ngồi', () => {
  for (const text of ['Đừng ngồi xuống vội.', 'Các em khoan ngồi xuống.', "Don't sit down yet.", 'I sit next to Tuấn.', 'Các em ngồi cạnh nhau có hợp không?']) {
    const session = react(enter(), 'Cả lớp đứng lên.', { everyone: { pose: 'stand' } });
    assert.deepEqual(posesOf(react(session, text, { everyone: { pose: 'attentive' } })), wholeClass('stand'), text);
  }
});

test('em ở bảng chỉ về chỗ khi được cho về, vẫn ra khỏi lớp được', () => {
  for (const goBack of ['Lan về chỗ đi em.', 'Em trở lại chỗ nhé.', 'Return to your desk, Lan.', 'Thank you, Lan. You can go back to your seat.', 'Cảm ơn Lan, em ngồi xuống nhé.']) {
    const session = react(enter(), 'Lan lên bảng nhé.', { lan: { pose: 'go_board' } });
    react(session, 'Em viết hay lắm.', { lan: { pose: 'stand', line: 'Em cảm ơn cô.' } });
    react(session, 'Cả lớp vỗ tay nào.', { everyone: { pose: 'clap' } });
    assert.equal(session.students.lan.pose, 'go_board');
    assert.equal(react(session, goBack, { lan: { pose: 'attentive' } }).students.lan.pose, 'attentive', goBack);
  }
  const session = react(enter(), 'Lan lên bảng nhé.', { lan: { pose: 'go_board' } });
  assert.equal(react(session, 'Cả lớp ra sân nào.', { everyone: { pose: 'leave' } }).students.lan.pose, 'leave');
});

test('em đã ra ngoài không tự hiện lại, chỉ vào khi được gọi hoặc tự lên tiếng', () => {
  const leave = () => react(enter(scenarios['lop-12a5']), 'Các em ra hành lang.', { everyone: { pose: 'leave' }, duc: { pose: 'stand' } });
  const silent = { everyone: { pose: 'attentive' } };
  assert.equal(react(leave(), 'Đức, cô nghe em.', silent).students.mai.pose, 'leave');
  assert.equal(react(leave(), 'Các em vào lớp đi.', silent).students.mai.pose, 'attentive');
  assert.equal(react(leave(), 'Sao rồi em?', { mai: { pose: 'stand', line: 'Cô ơi, bác bảo vệ đến rồi ạ.' } }).students.mai.pose, 'stand');
});

test('Đức đứng sẵn từ đầu bài thì gật hay lắc đầu xong vẫn đứng, được mời mới ngồi', () => {
  for (const pose of ['nod', 'shake_head', 'stand']) {
    const session = react(enter(scenarios['lop-12a5']), 'Đức, em nghe cô không?', { duc: { pose } });
    assert.equal(react(session, 'Cô vẫn ở đây.', { everyone: { pose: 'attentive' } }).students.duc.pose, 'stand', pose);
    assert.equal(react(session, 'Em ngồi xuống đi.', { duc: { pose: 'attentive' } }).students.duc.pose, 'attentive', pose);
  }
});

test('vừa bị mắng thì lượt sau chưa vui lại, được dỗ dành đúng cách thì có', () => {
  const scold = () => react(enter(), 'Tuấn lười quá!', { tuan: { pose: 'head_down', mood: 'hurt', cooperationChange: -15 } });
  const moodAfter = (session, change) =>
    react(session, 'Mình học tiếp.', { tuan: { pose: 'attentive', mood: 'neutral', cooperationChange: change } }).students.tuan.mood;
  assert.equal(moodAfter(scold(), 2), 'hurt');
  assert.equal(moodAfter(scold(), 12), 'neutral');
  const later = scold();
  assert.deepEqual([moodAfter(later, 2), moodAfter(later, 2)], ['hurt', 'neutral']);
});

test('chưa bật AI, các em làm đúng việc được bảo bằng cả hai thứ tiếng', () => {
  const cases = [
    // [tư thế, số em ít nhất, các câu của giáo viên]
    ['write', 7, ['Các em chép ba câu trên bảng vào vở nhé.', 'Cả lớp làm bài tập 1 nào.', 'Copy the sentences, please.', 'Write the answers in your notebooks.']],
    ['think', 6, ['Các em suy nghĩ 30 giây nhé.', 'Take your time and think carefully.']],
    ['clap', 9, ['Cả lớp vỗ tay nào!', 'Clap your hands, everyone!', 'A round of applause, please.']],
    ['clap', 3, ['Các em giỏi lắm!', 'Well done, everyone!']],
    ['stand', 9, ['Cả lớp đứng lên.', 'Các em đứng dậy nào.', 'Everybody, stand up, please!', 'Class, stand!']],
    ['nod', 5, ['Các em hiểu bài hết chưa?', 'Do you understand?']],
    ['shake_head', 1, ['Các em hiểu bài hết chưa?', 'Does everyone understand?']],
    ['go_board', 1, ['Bạn nào lên bảng làm câu một?', 'Who can come to the board?']],
  ];
  for (const [pose, least, texts] of cases) {
    for (const text of texts) {
      const count = posesOf(play([text])).filter((each) => each === pose).length;
      assert.ok(count >= least, `${text}: ${count} em ${pose}`);
    }
  }
});

test('chưa bật AI, đứng lên rồi ngồi xuống, lên bảng rồi về chỗ', () => {
  for (const [stand, greet, sit] of [['Cả lớp đứng lên.', 'Chào các em.', 'Mời các em ngồi.'], ['Stand up, please.', 'Good morning, class!', 'Sit down, please.']]) {
    assert.deepEqual(posesOf(play([stand, greet])), wholeClass('stand'), stand);
    assert.deepEqual(posesOf(play([stand, greet, sit])), wholeClass('attentive'), sit);
  }
  for (const [call, back] of [['Khôi, em lên bảng làm câu một nhé.', 'Khôi về chỗ đi em.'], ['Khoi, come to the board, please.', 'Go back to your seat, Khoi.']]) {
    assert.equal(play([call, 'Cả lớp nhìn lên bảng nào.']).students.khoi.pose, 'go_board', call);
    assert.equal(play([call, 'Cả lớp nhìn lên bảng nào.', back]).students.khoi.pose, 'attentive', back);
  }
});

test('bảo riêng một em thì chỉ em đó làm, vỗ tay khen một em thì cả lớp vỗ', () => {
  const doing = (pose, text) => Object.entries(play([text]).students).filter(([, student]) => student.pose === pose).map(([id]) => id);
  assert.deepEqual(doing('stand', 'Khánh đứng lên.'), ['khanh']);
  assert.deepEqual(doing('go_board', 'Mời Tuấn lên bảng.'), ['tuan']);
  const session = play(['Lan, em lên bảng nhé.', 'Đúng rồi! Cả lớp vỗ tay khen Lan nào.']);
  assert.equal(posesOf(session).filter((pose) => pose === 'clap').length, 8);
  assert.deepEqual([session.students.lan.pose, session.students.lan.mood], ['go_board', 'happy']);
  assert.deepEqual(posesOf(play(['Các em chép câu của Lan vào vở.'])), wholeClass('write'));
});

test('câu thường ngày không bị hiểu nhầm thành lệnh hành động', () => {
  const ordinary = {
    stand: ['Bức tượng đứng ở đâu?', 'I understand you.', 'Đừng đứng lên nhé.'],
    go_board: ['Các em nhìn lên bảng nào.', 'Cô viết đề lên bảng nhé.', 'Look at the board, please.'],
    write: ['Minh chép bài của Lan à?', 'Các em làm bài tốt lắm.', 'Bạn nào làm câu một?'],
    clap: ['Đừng vỗ tay nữa.', "Don't clap, please."],
  };
  for (const [pose, texts] of Object.entries(ordinary)) {
    for (const text of texts) assert.ok(!posesOf(play([text])).includes(pose), text);
  }
  const atBoard = play(['Lan, em lên bảng nhé.', 'Điền từ vào chỗ trống nhé.', 'Em thắc mắc về chỗ nào?']);
  assert.equal(atBoard.students.lan.pose, 'go_board');
});

test('em đã ra ngoài thì câu soạn sẵn không cho lên tiếng, trừ khi được gọi', () => {
  const twelfth = scenarios['lop-12a5'];
  const speakers = (text) => {
    const session = play(['Các em ra hành lang bằng cửa sau.', text], { scenario: twelfth });
    return session.turns[1].replies.filter(({ line }) => line).map(({ studentId }) => studentId);
  };
  assert.deepEqual(speakers('Trời hôm nay nóng quá.'), ['duc']);
  assert.ok(speakers('Mai ơi, em ổn không?').includes('mai'));
});

test('cử chỉ là việc giáo viên làm, không phải lệnh cho các em', () => {
  const gesture = (text) => {
    const session = enter();
    const action = { kind: 'gesture', text: readGesture(text) };
    const { replies } = offlineReply(session, action);
    startTurn(session, { atSeconds: 0, action });
    for (const reply of replies) addReply(session, reply);
    return session.students;
  };
  assert.equal(readGesture('cô đi xuống cạnh Lan'), 'Đi xuống cạnh Lan');
  assert.equal(readGesture('vỗ tay'), 'Vỗ tay');
  assert.equal(readGesture('Mỉm cười với cả lớp'), 'Mỉm cười với cả lớp');
  assert.equal(gesture('đứng lên bục giảng').tuan.pose, 'attentive');
  assert.equal(gesture('ngồi xuống cạnh Hà').ha.pose, 'attentive');
  assert.equal(gesture('ra hiệu cho cả lớp đứng lên').tuan.pose, 'stand');
  assert.equal(gesture('vỗ tay').tuan.pose, 'clap');
  assert.deepEqual([gesture('đưa khăn giấy cho Hà').ha.pose, gesture('đưa khăn giấy cho Hà').ha.mood], ['nod', 'happy']);
  const session = react(enter(), 'Lan lên bảng nhé.', { lan: { pose: 'go_board' } });
  assert.equal(react(session, 'Ngồi xuống cạnh Hà', { everyone: { pose: 'attentive' } }, 'gesture').students.lan.pose, 'go_board');
});

test('lời dành cho em được gọi đích danh cũng có file giọng nói', () => {
  const clips = JSON.parse(readFileSync('public/audio/lines.json', 'utf8'));
  let checked = 0;
  for (const scenario of Object.values(scenarios)) {
    for (const { named = {} } of fallbackResponses[scenario.id]) {
      for (const { id } of scenario.students) {
        const line = (named[id] ?? named.others)?.[0];
        if (!line) continue;
        for (const address of ['cô', 'thầy']) assert.ok(existsSync(`public/audio/${clips[`${id}|${fillAddress(line, address)}`]}`), `${id}: ${line}`);
        checked += 1;
      }
    }
  }
  assert.ok(checked >= 15, `chỉ kiểm tra được ${checked} câu`);
});

test('nhãn hành động chỉ hiện cho em làm mà không nói, gộp thành một câu cho trình đọc màn hình', () => {
  const labelFor = (reaction) => {
    const session = react(enter(), 'Các em nghe này.', { lan: reaction });
    return silentAction(session, session.turns[0].replies[0]);
  };
  for (const pose of Object.keys(poses)) {
    if (pose === 'attentive') assert.equal(labelFor({ pose }), undefined);
    else assert.match(labelFor({ pose }), /^\p{L}+( \p{L}+)?$/u, pose);
  }
  assert.equal(labelFor({ pose: 'write', line: 'Vâng ạ.' }), undefined);
  assert.equal(describeSilentActions(react(enter(), 'Chép bài nhé.', { everyone: { pose: 'write' } })), 'Cả lớp viết bài.');
  const mixed = react(enter(), 'Hiểu chưa?', { huy: { pose: 'nod' }, lan: { pose: 'nod' }, minh: { pose: 'shake_head' }, ha: { pose: 'attentive' } });
  assert.equal(describeSilentActions(mixed), 'Minh lắc đầu. Huy, Lan gật đầu.');
});
