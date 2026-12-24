import assert from 'node:assert/strict';
import { test } from 'node:test';
import { makeBrief } from '../public/engine/brief.js';
import { peopleOf, plainName } from '../public/engine/classroom.js';
import { createState, step } from '../public/engine/engine.js';
import { roles, voiceOf } from '../public/engine/roles.js';
import { levelOf, schoolLevels, situations } from '../public/engine/situations.js';
import { gestureNames, talkOf, templateAct } from '../public/engine/templates.js';
import { findProblem } from '../public/engine/validator.js';

const shown = schoolLevels.flatMap(({ situationIds }) => situationIds.map((id) => situations[id]));
const secretsOf = ({ causes }) => causes.flatMap(({ revealTerms }) => [...revealTerms[2], ...revealTerms[3]]);

// Lời giáo viên theo từng loại, không lấy từ các vòng chạy thử.
const said = {
  ask: ['Hôm qua em ngủ được mấy tiếng?', 'Chuyện gì xảy ra vậy em?', 'Con đọc tới đâu rồi', 'Vì sao em không làm bài?', 'Where is your book'],
  opinion: ['Theo em thì thế có công bằng không?', 'Em nghĩ sao về chuyện này?', 'What do you think about it?'],
  survey: ['Ai làm xong rồi thì giơ tay.', 'Bạn nào chưa hiểu thì giơ tay lên nhé.'],
  invite: ['Ai biết câu này nào?', 'Who can answer this question?'],
  order: ['Con mở vở ra đi.', 'Em đọc giúp cô câu này được không?', 'Mời em lên bảng.', 'Please read the first sentence.', 'Các con quay về làm bài tiếp.'],
  listen: ['Các em nghe thầy nói này.', 'Cả lớp nhìn lên bảng.'],
  comfort: ['Con đừng sợ, cô ở đây rồi.', 'Thầy hiểu là em đang mệt.', "Don't worry, take your time."],
  remind: ['Con đừng trêu bạn nữa.', 'Yến, thôi nói chuyện đi em.', 'Be quiet, please.', 'Các em trật tự.'],
  threat: ['Không làm là cô trừ điểm đấy.'],
  offer: ['Hay là mai em gặp cô một lát nhé?', 'Mình thử cách khác được không em?', 'Em cứ nghỉ một lát, lúc nào ổn thì vào.'],
  praise: ['Giỏi lắm, con đọc đúng rồi.', 'Good job, Khánh!'],
  sorry: ['Cô nhầm, để cô nói lại.', 'Cô xin lỗi em.', 'I am sorry.'],
  thanks: ['Cảm ơn em.', 'Thank you.', 'Cô cảm ơn các em nhé.'],
  ack: ['Ừ.', 'Okay.', 'Thế à.'],
  speak: ['Hùng ơi, em nói đi.', 'Em kể cô nghe đi.', 'Go ahead.'],
  call: ['Quân!', 'Na ơi.'],
  tell: ['Hôm nay trời đẹp.', 'Bài hôm nay nói về gia đình.'],
};
const classReactions = ['answer', 'comply', 'stop', 'hurt', 'greet'];
const ownReactions = ['comply', 'partial', 'deflect', 'pushback', 'curt', 'blowup', 'hesitate', 'agree', 'annoyed', 'puzzled', 'answer'];
const silentReactions = ['freeze', 'ignore', 'shutdown'];

const briefOf = (situation, reaction, text, more = {}) => ({
  isClassmate: true, situationId: situation.id, language: 'vi', reaction, behaviour: 'ON_TASK', innerState: 'thoải mái, đang làm bài, tin giáo viên',
  allowedActions: ['gesture', 'none'], reveal: { maySay: 'nothing', forbiddenTerms: secretsOf(situation) }, avoidLines: [], maxWords: reaction === 'curt' ? 8 : 15,
  teacherUtterance: text && { text, tone: 'neutral', isToMe: true }, ...more,
});
const act = (speech, more = {}) => ({ speech, action: 'gesture', voiceStyle: 'normal', partner: null, ...more });

// Nói chuyện nhiều lượt liền trong một buổi, bộ máy chỉ nhắc lại 3 câu gần nhất như thật.
function talkOn(brief, options, turns, dice = { seed: turns }) {
  const acts = [];
  for (let turn = 0; turn < turns; turn += 1) {
    const avoidLines = acts.map(({ speech }) => speech).filter(Boolean).slice(-3);
    acts.push(templateAct({ ...brief, avoidLines }, dice, options));
  }
  return acts;
}

// Câu chung chỉ khác nhau theo cấp, nên mỗi cấp thử một lớp là đủ.
const onePerLevel = shown.filter(({ group }) => group === 'GD');

// Mọi cách ghép người nói, phản ứng, thứ tiếng và lời giáo viên. visit nhận brief và cách gọi.
function everyCase(visit, { situationsToTry = onePerLevel, languages = ['vi', 'en'] } = {}) {
  for (const situation of situationsToTry) {
    const level = levelOf(situation);
    const { self } = situation;
    for (const language of languages) {
      for (const [talk, [text]] of Object.entries(said)) {
        for (const { role } of peopleOf(situation)) for (const reaction of classReactions) for (const behaviour of ['ON_TASK', 'DEFENSIVE']) visit(briefOf(situation, reaction, text, { language, behaviour }), { role, self, level }, talk);
        const { style, role } = situation.students[0];
        for (const reaction of [...ownReactions, ...silentReactions]) visit(briefOf(situation, reaction, text, { language, isClassmate: undefined }), { style, role, self, level }, talk);
      }
    }
  }
}

test('hiểu giáo viên đang hỏi, nhờ, dỗ, nhắc hay đề nghị', () => {
  for (const [kind, texts] of Object.entries(said)) for (const text of texts) assert.equal(talkOf(text), kind, text);
  assert.equal(talkOf('Em nói lại nhé: How old are you?'), 'order');
  for (const text of ['Em xin lỗi bạn đi.', 'Say sorry to your friend.', 'Ừ, em làm tiếp đi.']) assert.equal(talkOf(text), 'order', text);
  assert.equal(talkOf('Máy em rung kìa. Ai gọi em thế?'), 'ask');
});

test('mọi câu dự phòng của em chính và các bạn đều qua bộ kiểm duyệt', () => {
  // Câu của mỗi cấp được soi với điều cần giấu của cả hai lớp cấp đó, câu trùng chỉ soi một lần.
  const checked = new Set();
  everyCase((brief, options, talk) => {
    for (const line of talkOn(brief, { ...options, address: 'thầy' }, 12)) {
      const key = [options.level, brief.isClassmate, brief.reaction, line.voiceStyle, line.speech].join('|');
      if (checked.has(key)) continue;
      checked.add(key);
      for (const situation of shown.filter((item) => levelOf(item) === options.level)) {
        const secret = { ...brief, reveal: { maySay: 'nothing', forbiddenTerms: secretsOf(situation) } };
        assert.equal(findProblem(line, secret), undefined, `${situation.id} ${options.role ?? options.style} ${brief.reaction} ${talk} ${brief.language}: ${line.speech}`);
      }
    }
  });
  assert.ok(checked.size > 3000, String(checked.size));
});

test('6 lượt liền không lặp câu, và hai bạn trong lớp không nói y như nhau', () => {
  everyCase((brief, options, talk) => {
    if (silentReactions.includes(brief.reaction)) return;
    const lines = talkOn(brief, options, 6).map(({ speech }) => speech);
    assert.equal(new Set(lines).size, 6, `${options.role ?? options.style} ${brief.reaction} ${talk} ${brief.language}: ${lines.join(' | ')}`);
  });
  const dice = { seed: 2 };
  const lines = ['quick', 'shy', 'tidy', 'sporty'].map((role) => templateAct(briefOf(situations['GD-07'], 'answer', said.order[0]), dice, { role }).speech);
  assert.equal(new Set(lines).size, 4, lines.join(' | '));
});

test('lời đáp không lạc với lời giáo viên', () => {
  const blamed = /có làm gì|lúc nào cũng|sai đâu|ảnh hưởng|các bạn cũng thế|I do nothing|not my fault/i;
  const obeying = /làm (?:đây|ngay|đúng|luôn|theo|từng)|bắt đầu|xong ngay|có ngay|do it now/i;
  const promising = /(?:để|cho) (?:em|con) (?:nói|kể|trả lời)|(?:em|con) (?:kể|nói (?:luôn|thẳng|cả buổi))/i;
  const claiming = /(?:em|con) biết ạ|know this one/i;
  const mishearing = /(?<!\p{L})ồn|không nghe rõ|gọi (?:em|con) ạ|đến lượt (?:em|con)/iu;
  const comforted = /cảm ơn|đỡ rồi|hết buồn|thank/i;
  const asked = [blamed, obeying, promising, claiming, comforted];
  const offTopic = { ask: asked, opinion: asked, order: [blamed, comforted], listen: [blamed, comforted], comfort: [obeying, promising, blamed], offer: [blamed, comforted], remind: [promising, comforted], sorry: [obeying, promising], tell: [obeying, promising, comforted] };
  let checked = 0;
  everyCase((brief, options, talk) => {
    if (['greet', 'hurt', 'stop', 'puzzled', 'annoyed', 'agree', 'hesitate'].includes(brief.reaction) || (brief.isClassmate && brief.reaction === 'comply')) return;
    for (const text of said[talk]) {
      for (const { speech } of talkOn({ ...brief, teacherUtterance: { text, tone: 'neutral', isToMe: true } }, options, 10)) {
        for (const sign of talk === 'call' ? [] : [mishearing, ...(offTopic[talk] ?? [])]) assert.doesNotMatch(speech ?? '', sign, `"${text}" ${options.role ?? options.style} ${brief.reaction}: ${speech}`);
        checked += 1;
      }
    }
  });
  assert.ok(checked > 10000, String(checked));
});

test('bị nhắc thì nhận hoặc chống chế, được dỗ thì đáp lời dỗ, được nhờ thì nhận việc', () => {
  const linesTo = (talk, reaction = 'answer') => Object.keys(roles).flatMap((role) => said[talk].flatMap((text) => talkOn(briefOf(situations['GD-07'], reaction, text), { role }, 8).map(({ speech }) => speech)));
  for (const line of linesTo('remind')) assert.match(line, /vâng|dạ|dừng/i, line);
  for (const line of linesTo('comfort')) assert.match(line, /cảm ơn|đỡ|nghe|yên tâm|ổn|hết buồn/, line);
  for (const line of linesTo('order', 'comply')) assert.match(line, /vâng|dạ/i, line);
});

test('nhắc cả lớp thì em chính không cãi như bị nhắc riêng, bị mỉa mai thì không đáp như được hỏi han', () => {
  const linesFor = (teacherUtterance) => talkOn(briefOf(situations['GD-07'], 'pushback', undefined, { isClassmate: undefined, teacherUtterance }), {}, 6).map(({ speech }) => speech).join(' ');
  assert.doesNotMatch(linesFor({ text: 'Các em trật tự.', tone: 'firm', isToMe: false }), /Em có làm gì|cũng là em/);
  assert.match(linesFor({ text: 'Em trật tự.', tone: 'firm', isToMe: true }), /Em có làm gì|cũng là em/);
  assert.doesNotMatch(linesFor({ text: 'Bao giờ em mới lớn?', tone: 'humiliating', isToMe: true }), /hỏi/);
});

test('được hỏi han riêng thì em chính đáp cụt: vài chữ, không vâng dạ, không cãi, nói nhỏ', () => {
  everyCase((brief, options, talk) => {
    if (brief.reaction !== 'curt') return;
    for (const { speech, voiceStyle, action } of talkOn(brief, options, 8)) {
      assert.ok(speech.match(/\p{L}+/gu).length <= 8, speech);
      assert.doesNotMatch(speech, /vâng|dạ|sai đâu|không muốn/iu, `${talk}: ${speech}`);
      assert.deepEqual([voiceStyle, action], ['mutter', 'gesture']);
    }
  });
});

test('em chính được hỏi chuyện vu vơ thì đáp ngay, không né và không phải nghĩ', () => {
  for (const situation of shown) {
    const { style, role } = situation.students[0];
    for (const text of ['Tóc con ai tết cho đấy?', 'Em đi học bằng gì?', 'Em thích ăn kem vị gì?', 'Hôm qua em có xem bóng đá không?', 'Nhà em nuôi con gì?']) {
      for (const options of [{ style, role, self: situation.self, level: levelOf(situation) }, {}]) {
        const brief = briefOf(situation, 'answer', text, { isClassmate: undefined });
        for (const line of talkOn(brief, options, 6)) {
          assert.equal(findProblem(line, brief), undefined, line.speech);
          assert.ok(line.speech);
          assert.doesNotMatch(line.speech, /để (?:em|con) nghĩ|cho (?:em|con) nghĩ|không muốn|lúc khác|gợi ý/i, line.speech);
        }
      }
    }
  }
  const [first] = talkOn(briefOf(situations['C1-DH'], 'answer', 'Ai đưa con đi học?', { isClassmate: undefined }), { style: 'withdraw', role: 'shy', self: 'con' }, 1);
  assert.equal(first.speech, 'Dạ, mẹ đưa con đi ạ.');
});

test('cô đến tận bàn mà chưa nói gì thì mỗi vai chào một kiểu', () => {
  const greet = (role, language = 'vi') => talkOn(briefOf(situations['GD-07'], 'greet', undefined, { language }), { role }, 8);
  const firsts = Object.keys(roles).map((role) => greet(role).slice(0, 2).map(({ speech }) => speech).sort().join(' | '));
  assert.equal(new Set(firsts).size, 9, firsts.join('\n'));
  assert.ok(greet('dreamer').some(({ gesture }) => gesture === 'drop_pen'));
  assert.ok(greet('shy').every(({ gesture }) => ['look_down', 'fidget'].includes(gesture)));
  for (const role of Object.keys(roles)) for (const { speech } of [...greet(role), ...greet(role, 'en')]) assert.doesNotMatch(speech, /xin lỗi|hiểu rồi|biết rồi|làm ngay|sorry|understand/i, speech);
});

test('câu ngắn được đáp đúng phép: xin lỗi, cảm ơn, ừ, bảo nói đi, gọi tên', () => {
  const proper = {
    sorry: /không sao|có gì đâu|ngại|quên rồi|chuyện nhỏ|bỏ qua|để bụng|okay|no problem|all right|fine|never mind|forget|nothing/i,
    thanks: /không có gì|có gì đâu|chuyện nhỏ|có tí thôi|bình thường|không phải cảm ơn|welcome|no problem|nothing|okay|happy to help|small thing|normal/i,
    speak: /gì ạ|giống các bạn|nghĩ|gì để nói|cũng thế|khó nói|what|think|no idea|nothing to say|hard|don't know/i,
    call: /dạ|vâng|gì|sao|em|con|yes|here|me|teacher|hm|what/i,
  };
  let checked = 0;
  everyCase((brief, options, talk) => {
    if (!['sorry', 'thanks', 'ack', 'speak', 'call'].includes(talk) || ['hurt', 'greet', 'puzzled', 'agree', 'hesitate', 'blowup', ...silentReactions].includes(brief.reaction)) return;
    if (brief.isClassmate ? brief.reaction === 'comply' && ['speak', 'call'].includes(talk) : false) return;
    for (const text of said[talk]) {
      for (const { speech } of talkOn({ ...brief, teacherUtterance: { text, tone: 'neutral', isToMe: true } }, options, 6)) {
        if (talk === 'ack') assert.ok(speech.match(/[\p{L}']+/gu).length <= 4, `"${text}" ${brief.reaction}: ${speech}`);
        else assert.match(speech, proper[talk], `"${text}" ${options.role} ${brief.reaction}: ${speech}`);
        checked += 1;
      }
    }
  });
  assert.ok(checked > 10000, String(checked));
});

test('để yên lớp thì em chính nói với bạn cùng bàn những câu tự có nghĩa, bạn đáp khớp, và không lớp nào giống lớp nào', () => {
  const answering = /^(?:kệ|ừ|không|rồi|thôi|đúng|để tớ|sắp|chưa|thì|được|có chứ|yes|no|ok)(?!\p{L})/iu;
  const talksOf = new Map();
  for (const situation of Object.values(situations)) {
    const { style, role } = situation.students[0];
    const heard = [];
    for (const language of ['vi', 'en']) for (const seed of [1, 2]) for (const S of [15, 35, 68]) {
      let state = createState(situation.id, { seed, language });
      const dice = { seed };
      for (let second = 0; second < 240 && !state.ended; second += 1) {
        for (const student of Object.values(state.students)) student.S = S;
        const result = step(state, { type: 'tick' });
        state = result.state;
        for (const effect of result.effects.filter(({ reaction }) => reaction === 'partner')) {
          const brief = makeBrief(state, effect);
          const spoken = templateAct(brief, dice, { style, role, self: situation.self, level: levelOf(situation) });
          assert.equal(findProblem(spoken, brief), undefined, `${situation.id}: ${spoken.speech}`);
          heard.push([spoken.speech, spoken.partner.speech]);
        }
      }
    }
    assert.ok(heard.length >= 10, `${situation.id}: chỉ ${heard.length} lần`);
    for (const [line, reply] of heard) {
      const where = `${situation.id}: ${line} / ${reply}`;
      if (line === null) assert.match(reply, /cậu/i, where);
      else {
        assert.ok(line.match(/\p{L}+/gu).length >= 3 && (line.endsWith('?') || !answering.test(line)), where);
        if (line.endsWith('?')) assert.doesNotMatch(reply, /\?$/, where);
      }
      assert.doesNotMatch(`${line} ${reply}`, /(?<!\p{L})(?:em|con) (?:ạ|nghĩ|không)/iu, where);
    }
    talksOf.set(situation.id, new Set(heard.map(([line]) => line).filter(Boolean)));
  }
  const lines = [...talksOf.values()].flatMap((set) => [...set]);
  assert.equal(new Set(lines).size, lines.length);
});

test('hỏi đúng chuyện đang xảy ra thì bạn cùng lớp đáp đúng chuyện đó', () => {
  const answerOf = (id, role, text) => {
    const situation = situations[id];
    const person = peopleOf(situation).find((item) => item.role === role);
    return templateAct({ ...briefOf(situation, 'answer', text), studentId: person.id }, { seed: 1 }, { role, self: situation.self, level: levelOf(situation) }).speech;
  };
  assert.match(answerOf('C1-GD', 'tidy', 'Con nhìn thấy hộp bút khi nào?'), /thấy/);
  assert.match(answerOf('C1-DH', 'quick', 'Con voi tiếng Anh là gì?'), /elephant/);
  assert.match(answerOf('C3-DH', 'chatty', 'Em nghĩ sao về việc dùng AI?'), /thấy|nghĩ/);
  assert.match(answerOf('GD-07', 'sporty', 'Em quay video làm gì?'), /quay|gửi/);
  assert.match(answerOf('GD-07', 'tidy', 'Em có quay video không?'), /không quay|quay đâu/);
});

test('cấp 1 xưng con, cấp 2 và cấp 3 xưng em, gọi đúng thầy hay cô', () => {
  everyCase((brief, options) => {
    const isLittle = options.self === 'con';
    for (const { speech } of talkOn(brief, { ...options, address: 'thầy' }, 8)) {
      assert.doesNotMatch(speech ?? '', isLittle ? /(?<!\p{L})(?:em|cô)(?!\p{L})|[{}]/iu : /(?<!\p{L})(?:con|cô)(?!\p{L})|[{}]/iu, speech);
    }
  }, { languages: ['vi'] });
});

test('cử chỉ đa dạng và khớp với lời', () => {
  const texts = Object.values(said).flat();
  for (const situation of [situations['C1-GD'], situations['GD-07']]) {
    const dice = { seed: 5 };
    const used = [];
    for (let turn = 0; turn < 60; turn += 1) {
      const isMain = turn % 2 === 0;
      const { role } = peopleOf(situation)[turn % 9];
      const brief = briefOf(situation, isMain ? ownReactions[(turn / 2) % 5] : classReactions[turn % 4], texts[turn % texts.length], { isClassmate: isMain ? undefined : true });
      const { gesture, gestureAfter } = templateAct(brief, dice, { role: isMain ? undefined : role, style: isMain ? situation.students[0].style : undefined, self: situation.self });
      used.push(gesture, gestureAfter);
    }
    const most = Math.max(...used.map((name) => used.filter((other) => other === name).length));
    assert.ok(most <= used.length * 0.15, `${situation.id}: ${most} trên ${used.length}`);
    assert.ok(new Set(used).size >= 18, `${situation.id}: ${new Set(used).size}`);
  }
  everyCase((brief, options, talk) => {
    for (const { speech, gesture, gestureAfter } of talkOn(brief, options, 4)) {
      assert.ok(gestureNames.includes(gesture), gesture);
      // Lúc greet cô chưa nói gì, và bạn đang buồn thì bộ máy gửi hurt thay cho greet.
      if (brief.reaction === 'greet') continue;
      if (['hurt', ...silentReactions].includes(brief.reaction) || brief.behaviour === 'DEFENSIVE') assert.ok(![gesture, gestureAfter].some((name) => ['laugh', 'clap', 'call_out', 'thumbs_up'].includes(name)), `${speech} ${gesture}`);
      if (/không biết|don't know/.test(speech ?? '')) assert.ok(!['nod', 'thumbs_up'].includes(gesture), `${speech} ${gesture}`);
      if (talk === 'remind' && brief.isClassmate) assert.notEqual(gesture, 'call_out', speech);
    }
  });
});

test('nhận việc thì làm đúng việc đó, không lặp cử chỉ vừa làm, em ít nói không chen lời', () => {
  for (const role of Object.keys(roles)) {
    const actsOf = (reaction, more) => Array.from({ length: 30 }, (_, seed) => templateAct(briefOf(situations['GD-07'], reaction, said.ask[0], more), { seed }, { role }));
    for (const [pose, expected] of [['board', 'nod'], ['clap', 'clap'], ['write', 'write']]) assert.ok(actsOf('comply', { task: { name: pose, pose } }).every(({ gesture }) => gesture === expected), `${role} ${pose}`);
    assert.ok(actsOf('answer', { lastGesture: 'shrug' }).every(({ gesture }) => gesture !== 'shrug'), role);
  }
  const quiet = talkOn(briefOf(situations['GD-07'], 'answer', said.ask[0]), { role: 'quiet' }, 12);
  assert.ok(quiet.every(({ gesture }) => !['call_out', 'speak_up', 'laugh'].includes(gesture)));
});

test('bạn cùng lớp không nói hộ lý do thật của em chính, kể cả khi đổi cách xưng', () => {
  const problem = (id, speech) => findProblem(act(speech), briefOf(situations[id], 'answer'));
  assert.match(problem('GD-07', 'Nhà Quân đang có chuyện đấy ạ.'), /chưa được tiết lộ/);
  assert.match(problem('GD-07', 'Bà bạn ấy đang nằm viện ạ.'), /chưa được tiết lộ/);
  assert.match(problem('C3-GD', 'Tối Long bận đi làm mà cô.'), /chưa được tiết lộ/);
  assert.match(problem('C1-DH', 'Hôm trước các bạn nhại giọng Na ạ.'), /chưa được tiết lộ/);
  assert.equal(problem('GD-07', 'Em thấy Quân nhìn điện thoại suốt ạ.'), undefined);
});

test('bạn cùng lớp được gọi thì phải đáp, đang tủi thân thì không vui vẻ đồng ý', () => {
  const problem = (reaction, speech, more) => findProblem(act(speech, more), briefOf(situations['GD-07'], reaction));
  assert.match(problem('answer', null), /cần có lời nói/);
  assert.equal(problem('answer', null, { gesture: 'nod' }), undefined);
  assert.equal(problem('hurt', null), undefined);
  assert.match(problem('hurt', 'Vâng ạ, em làm ngay!'), /trái với phản ứng/);
  assert.match(problem('hurt', 'Em có làm gì đâu.', { voiceStyle: 'cheerful' }), /trái với phản ứng/);
  assert.equal(problem('hurt', 'Em có làm gì đâu.', { voiceStyle: 'sulky' }), undefined);
});

test('chữ "ai" và chuyện dùng AI được nói bình thường, tự nhận mình là AI thì không', () => {
  const problem = (speech) => findProblem(act(speech), briefOf(situations['C3-DH'], 'answer'));
  for (const speech of ['Ai làm thì người đó tự nhận ạ.', 'Em chỉ dùng AI để tra từ thôi ạ.', 'Em là ai cơ ạ?', 'Có ai làm gì nó đâu.', 'Bài dở thì ai chịu cho em ạ?', 'Em nhờ AI tra từ thôi ạ.']) assert.equal(problem(speech), undefined, speech);
  for (const speech of ['Em là AI nên không biết ạ.', 'Em là một mô hình AI ạ.', 'Em là trí tuệ nhân tạo ạ.', "I'm an AI, teacher."]) assert.match(problem(speech), /thoát vai/, speech);
});

test('tên bạn trong lớp không trùng chữ hay gặp trong giờ học', () => {
  const commonWords = `an ban bin can chi dung hai hang ho hung lan loan long mai my nam nghia nhung on phong phuong sang son tan than thanh thu tin to toan trang
    van viet anh day do den`.split(/\s+/);
  for (const situation of shown) {
    const written = situation.students.flatMap(({ name, partner }) => [name, partner.name]);
    const names = peopleOf(situation).map(({ name }) => name).filter((name) => !written.includes(name));
    assert.equal(names.length, 7, situation.id);
    assert.equal(new Set(peopleOf(situation).map(({ name }) => plainName(name))).size, 9, situation.id);
    for (const name of names) assert.ok(!commonWords.includes(plainName(name).toLowerCase()), `${situation.id}: ${name}`);
  }
});

test('chín em trong một lớp có chín giọng, và em trai cấp 1 không dùng giọng người lớn', () => {
  for (const level of [1, 2, 3]) {
    const voices = Object.keys(roles).map((role) => voiceOf(role, level));
    assert.equal(new Set(voices.map(({ style, pitch }) => `${style} ${pitch}`)).size, 9, `cấp ${level}`);
    // Hai em chung giọng gốc phải lệch ít nhất 1,5 nửa cung.
    for (const a of voices) for (const b of voices) assert.ok(a === b || a.style !== b.style || Math.abs(12 * Math.log2(a.pitch / b.pitch)) >= 1.5, `cấp ${level} ${a.style}`);
    if (level === 1) assert.ok(voices.every(({ style }) => style.startsWith('F')));
  }
});
