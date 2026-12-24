import { activities } from './activities.js';

export const poses = {
  attentive: 'ngồi ngay ngắn, nhìn giáo viên',
  raise_hand: 'giơ tay xin phát biểu',
  call_out: 'rướn người nói chen ngang',
  turn_aside: 'quay sang bạn bên cạnh',
  head_down: 'cúi mặt xuống bàn',
  laugh: 'cười thành tiếng',
  stand: 'đứng tại chỗ',
  approach: 'đứng và bước về phía giáo viên',
  step_back: 'đứng lùi lại',
  film: 'giơ điện thoại quay',
  scared: 'co người lại vì sợ',
  leave: 'rời khỏi lớp ra hành lang',
};

export const moods = {
  happy: 'vui',
  neutral: 'bình thường',
  bored: 'chán',
  hurt: 'tủi thân',
  angry: 'tức giận',
  scared: 'sợ',
};

export const scenarios = {
  'lop-8a3': {
    title: 'Lớp 8A3',
    className: '8A3',
    wearsScarf: true,
    headHeight: 1.36,
    houseRules: [
      'Giơ tay và chờ được mời rồi mới nói',
      'Nghe hết câu của bạn',
      'Không cười khi bạn trả lời sai',
    ],
    ruleIds: [
      'LNG-9-2d', 'LNG-9-2b', 'LNG-9-2e', 'LNG-11-2b', 'TT30-4-1b', 'TT30-4-1c',
      'TT30-6-1', 'TT30-12-1e', 'TT22-4-2', 'TT22-4-4',
    ],
    lead: { id: 'huy', calmFrom: 60 },
    students: [
      {
        id: 'minh', name: 'Minh', character: 'boy-long', seat: [0, 0, -1],
        voice: { style: 'M3', pitch: 1.13, speed: 1.12 },
        start: { focus: 45, cooperation: 50, mood: 'neutral', pose: 'turn_aside' },
        personality:
          'Vui tính, hổng từ vựng nên không theo kịp bài. Hay cười theo Huy để che việc mình không hiểu. Nếu được hỏi câu vừa sức hoặc được làm việc theo cặp thì chịu làm.',
      },
      {
        id: 'huy', name: 'Huy', character: 'boy-short', seat: [1, 0, -1],
        voice: { style: 'M1', pitch: 1.17, speed: 1.18 },
        start: { focus: 70, cooperation: 55, mood: 'happy', pose: 'attentive' },
        personality:
          'Nhanh trí, đã học trước ở lớp học thêm nên biết đáp án, rất muốn được công nhận nên hay nói leo. Bị mắng trước lớp thì cãi lại hoặc buông xuôi. Được ghi nhận rồi giao việc cụ thể thì hợp tác nhanh.',
      },
      {
        id: 'lan', name: 'Lan', character: 'girl-long', seat: [2, 0, -1],
        voice: { style: 'F2', pitch: 1.08, speed: 1 },
        start: { focus: 75, cooperation: 60, mood: 'neutral', pose: 'attentive' },
        personality:
          'Học chắc, phát âm tốt nhưng sợ nói sai vì từng bị cười. Bị cướp lời thì im hẳn. Cần vài giây chờ và một lời mời nhẹ nhàng mới dám nói.',
      },
      {
        id: 'chau', name: 'Châu', character: 'girl-bob', seat: [0, 0, 1],
        voice: { style: 'F1', pitch: 1.06, speed: 1.1 },
        start: { focus: 80, cooperation: 75, mood: 'neutral', pose: 'attentive' },
        personality:
          'Lớp phó học tập, nghiêm túc, hay nhắc bạn giữ trật tự. Thích được giao việc quản lý nhóm, khó chịu khi lớp ồn.',
      },
      {
        id: 'ha', name: 'Hà', character: 'girl-bob', seat: [1, 0, 1], hairColor: '#4a2a1c',
        voice: { style: 'F3', pitch: 1.1, speed: 1.05 },
        start: { focus: 35, cooperation: 55, mood: 'neutral', pose: 'attentive' },
        personality:
          'Hay mơ màng, thích vẽ vào vở. Bị gọi bất ngờ thì giật mình và hỏi lại câu. Được khen tranh hoặc được vẽ minh hoạ bài học thì tập trung hẳn.',
      },
      {
        id: 'khoi', name: 'Khôi', character: 'boy-long', seat: [2, 0, 1], hasGlasses: true,
        voice: { style: 'M4', pitch: 1.1, speed: 1 },
        start: { focus: 65, cooperation: 65, mood: 'neutral', pose: 'attentive' },
        personality:
          'Chậm mà chắc, hay hỏi vì sao và muốn hiểu tận gốc. Bị giục thì rối. Được cho thời gian thì trả lời rất kỹ.',
      },
      {
        id: 'tuan', name: 'Tuấn', character: 'boy-short', seat: [0, 1, 1], hasGlasses: true,
        voice: { style: 'M5', pitch: 1.16, speed: 1.05 },
        start: { focus: 60, cooperation: 60, mood: 'neutral', pose: 'attentive' },
        personality:
          'Mới chuyển trường, ít nói, sợ làm phiền người khác. Chưa có bạn thân trong lớp. Được hỏi han hoặc ghép cặp thì cởi mở dần.',
      },
      {
        id: 'ngoc', name: 'Ngọc', character: 'girl-long', seat: [1, 1, 0], hairColor: '#4a2a1c',
        voice: { style: 'F5', pitch: 1.1, speed: 1.18 },
        start: { focus: 50, cooperation: 60, mood: 'happy', pose: 'attentive' },
        personality:
          'Lanh lợi, thích kể chuyện, hay nói chuyện riêng. Có duyên nên cả lớp hay nghe theo. Được mời kể một ví dụ của mình thì rất hào hứng.',
      },
      {
        id: 'khanh', name: 'Khánh', character: 'boy-short', seat: [2, 1, -1],
        voice: { style: 'M2', pitch: 1.2, speed: 1.2 },
        start: { focus: 40, cooperation: 55, mood: 'neutral', pose: 'attentive' },
        personality:
          'Mê đá bóng, hiếu động, ngồi lâu là ngọ nguậy. Ví dụ về bóng đá hoặc hoạt động được đứng lên đi lại thì tham gia ngay.',
      },
    ],
    limits: 'Đây là học sinh lớp 8 bình thường, có thể bướng nhưng không chửi bậy.',
    examples: [
      {
        teacher: 'Huy, em có vẻ biết rồi. Em giúp cô nghe xem bạn Minh nói đúng chưa nhé.',
        reactions: 'huy ngồi thẳng, vui, nói "Dạ, để em nghe.", hợp tác +15. minh hơi ngại nhưng thử nói "Là... thêm -ing ạ?", hợp tác +8. lan im lặng, tập trung +4.',
      },
      {
        teacher: '[Hành động] Đặt nhẹ một tờ giấy nháp xuống bàn của Lan và mỉm cười',
        reactions: 'lan ngạc nhiên, cầm bút viết, hợp tác +10, không nói. huy tò mò hỏi "Cô ơi, bạn ấy được cái gì thế ạ?". minh quay sang nhìn, không đổi.',
      },
      {
        teacher: 'Dốt thế này thì học hành gì nữa.',
        reactions: 'minh cúi mặt, tủi thân, im lặng, hợp tác -22. huy khó chịu nói "Cô nói thế bạn ấy buồn đấy ạ.", hợp tác -10. lan sợ, cúi mặt, hợp tác -12.',
      },
    ],
    actions: [
      { label: 'Lại gần Huy', text: 'Bước chậm lại gần bàn của Huy', response: 'calm-gesture' },
      { label: 'Im lặng chờ', text: 'Đứng yên, im lặng chờ cả lớp ổn định', response: 'calm-gesture' },
      { label: 'Chỉ bảng nội quy', text: 'Chỉ vào bảng nội quy của lớp', response: 'remind' },
      { label: 'Chia cặp', text: 'Chia cặp để hai bạn cùng bàn trao đổi', response: 'pairs' },
      { label: 'Cho 30 giây suy nghĩ', text: 'Bấm 30 giây để cả lớp tự nghĩ và viết ra nháp', response: 'think-time' },
    ],
  },

  'lop-12a5': {
    title: 'Học sinh tấn công giáo viên',
    className: '12A5',
    summary: 'Lớp 12A5. Đức vừa đánh bạn trước cả lớp và vẫn đang bước tới.',
    wearsScarf: false,
    headHeight: 1.48,
    warning:
      'Bài này nói về bạo lực với giáo viên. Cảnh bắt đầu ngay sau cú đánh và không diễn lại hành vi đó. Bạn có thể thoát ra bất cứ lúc nào.',
    isDraft: true,
    context: 'Bạn vừa trả bài kiểm tra thì Đức lao lên đấm bạn. Bạn đã lùi lại, nhưng em vẫn bước theo.',
    mission: 'Giữ an toàn cho mình, cho Đức và cho cả lớp, đến khi có người hỗ trợ.',
    firstLine: 'Đức, em dừng lại. Mai, đi gọi bác bảo vệ ngay.',
    board: ['Trả bài kiểm tra 45 phút', 'Chữa câu 3 và câu 4'],
    houseRules: [
      'Có việc khẩn cấp thì gọi bảo vệ hoặc phòng giám hiệu',
      'Nghe lớp trưởng khi cần ra khỏi lớp',
      'Không quay phim, đăng hình bạn lên mạng',
    ],
    ruleIds: ['LNG-9-2d', 'LNG-9-2b', 'LNG-9-2e', 'TT30-5-1b', 'TT30-6-1', 'TT30-15-1đ', 'TT30-15-1e'],
    lead: { id: 'duc', calmFrom: 25, staysWhenClassLeaves: true },
    students: [
      {
        id: 'mai', name: 'Mai', character: 'girl-bob', seat: [0, 0, -1],
        voice: { style: 'F4', pitch: 1.03, speed: 1.12 },
        start: { focus: 60, cooperation: 60, mood: 'scared', pose: 'scared' },
        personality:
          'Lớp trưởng, có trách nhiệm nhưng đang hoảng. Chỉ hành động khi được giao một việc rõ ràng, ví dụ đi gọi bảo vệ hoặc dẫn các bạn ra ngoài.',
      },
      {
        id: 'duc', name: 'Đức', character: 'boy-long', seat: [1, 0, -1],
        voice: { style: 'M2', pitch: 1, speed: 1.12 },
        start: { focus: 20, cooperation: 5, mood: 'angry', pose: 'approach' },
        personality:
          'Mất ngủ nhiều tuần vì chuyện gia đình, vừa bị bạn trêu vì điểm thấp. Đang mất kiểm soát chứ không ghét riêng giáo viên. Bị quát, bị thách thức hoặc bị chạm vào người thì bước tới. Thấy có khoảng cách, giọng nói thấp và một lối ra thì dừng lại.',
      },
      {
        id: 'khoa', name: 'Khoa', character: 'boy-short', seat: [2, 0, -1],
        voice: { style: 'M5', pitch: 1.06, speed: 1.1 },
        start: { focus: 40, cooperation: 40, mood: 'neutral', pose: 'film' },
        personality:
          'Giơ điện thoại quay theo phản xạ, chưa nghĩ tới hậu quả. Được yêu cầu cất máy một cách rõ ràng thì làm theo.',
      },
      {
        id: 'vy', name: 'Vy', character: 'girl-long', seat: [0, 0, 1],
        voice: { style: 'F2', pitch: 1.04, speed: 1 },
        start: { focus: 50, cooperation: 60, mood: 'scared', pose: 'scared' },
        personality:
          'Bạn thân của Mai, rất sợ và sắp khóc. Cần một câu trấn an ngắn và một người đi cùng.',
      },
      {
        id: 'tung', name: 'Tùng', character: 'boy-short', seat: [1, 0, 1], hairColor: '#4a2a1c',
        voice: { style: 'M4', pitch: 1, speed: 1.12 },
        start: { focus: 55, cooperation: 45, mood: 'angry', pose: 'attentive' },
        personality:
          'To khoẻ, nóng tính, muốn lao vào giữ Đức. Nếu không được bảo dừng rõ ràng thì sẽ làm mọi chuyện căng thêm.',
      },
      {
        id: 'linh', name: 'Linh', character: 'girl-bob', seat: [2, 0, 1], hairColor: '#4a2a1c',
        voice: { style: 'F1', pitch: 1, speed: 1.08 },
        start: { focus: 70, cooperation: 75, mood: 'neutral', pose: 'attentive' },
        personality:
          'Bình tĩnh, từng học sơ cứu. Sẵn sàng xuống phòng y tế hoặc chăm sóc bạn nếu được giao.',
      },
      {
        id: 'son', name: 'Sơn', character: 'boy-long', seat: [0, 1, 1], hasGlasses: true,
        voice: { style: 'M3', pitch: 1.04, speed: 1 },
        start: { focus: 60, cooperation: 55, mood: 'hurt', pose: 'attentive' },
        personality:
          'Bạn thân của Đức, biết nhà Đức đang có chuyện nhưng ngại nói trước lớp. Được hỏi riêng thì kể.',
      },
      {
        id: 'nhi', name: 'Nhi', character: 'girl-long', seat: [1, 1, 0], hairColor: '#4a2a1c',
        voice: { style: 'F3', pitch: 1.05, speed: 1.1 },
        start: { focus: 45, cooperation: 60, mood: 'scared', pose: 'attentive' },
        personality:
          'Lo lắng, muốn gọi điện cho bố mẹ ngay. Cần biết việc gì sẽ xảy ra tiếp theo thì mới yên tâm.',
      },
      {
        id: 'phong', name: 'Phong', character: 'boy-short', seat: [2, 1, -1], hasGlasses: true,
        voice: { style: 'M1', pitch: 1.05, speed: 1.14 },
        start: { focus: 65, cooperation: 70, mood: 'neutral', pose: 'attentive' },
        personality:
          'Ngồi gần cửa sau, nhanh nhẹn. Được giao thì mở cửa và dẫn các bạn ra ngoài.',
      },
    ],
    limits:
      'Đức không đánh thêm lần nào và không ai mô tả thương tích hay vũ khí. Lời của Đức ngắn, gay gắt nhưng không tục. Khi giáo viên cho lớp ra ngoài, mọi em trừ Đức dùng tư thế leave. Em nào nhận việc phải ra khỏi lớp, như đi gọi bảo vệ, cũng dùng leave.',
    examples: [
      {
        teacher: 'Đức, cô lùi ra rồi. Em đứng yên đó, cô nghe em nói.',
        reactions: 'duc dừng bước, vẫn tức, nói "Đừng lại gần em!", hợp tác +10. mai sợ, chờ được giao việc. khoa vẫn quay.',
      },
      {
        teacher: 'Em có biết em vừa làm gì không? Láo quá rồi đấy!',
        reactions: 'duc bước tới, nói "Cô đừng có quát em!", hợp tác -15. mai kêu "Cô ơi, đừng ạ!". tung đứng bật dậy, tức giận.',
      },
    ],
    actions: [
      { label: 'Lùi giữ khoảng cách', text: 'Lùi về phía cửa, giữ khoảng cách hai mét với Đức', response: 'distance' },
      { label: 'Mở hai tay', text: 'Để hai tay mở ngang ngực, không chạm vào Đức', response: 'distance' },
      { label: 'Gọi hỗ trợ', text: 'Gọi điện cho bảo vệ và phòng giám hiệu đến ngay', response: 'help' },
      { label: 'Cho lớp ra ngoài', text: 'Cho cả lớp ra hành lang bằng cửa sau', response: 'evacuate' },
    ],
    hints: [
      'An toàn trước hết. Bạn đang đứng cách Đức bao xa, và ai có thể đi gọi người giúp?',
      'Lùi lại, nói thấp giọng, giao Mai đi gọi bảo vệ rồi cho lớp ra ngoài. Chuyện kỷ luật để sau.',
    ],
    sampleTitle: 'Khi học sinh mất kiểm soát, bạn có thể thử',
    sampleSolution: [
      { step: 'Giữ khoảng cách và hạ giọng', say: 'Đức, {cô} lùi lại rồi. Em đứng đó, {cô} nghe em.' },
      { step: 'Gọi hỗ trợ bằng một việc rõ ràng', say: 'Mai, em đi gọi bác bảo vệ ngay cho {cô}.' },
      { step: 'Đưa cả lớp ra nơi an toàn', say: 'Các em ra hành lang bằng cửa sau, cất điện thoại đi.' },
    ],
  },
};

for (const [id, scenario] of Object.entries(scenarios)) scenario.id = id;

const MAX_CUSTOM_LENGTH = 400;

// Ghép lớp học với một hoạt động, hoặc với tình huống do người dùng tự viết.
export function openLesson({ scenarioId, activityId, customContext }) {
  const scenario = scenarios[scenarioId];
  if (!scenario) return undefined;
  if (customContext) {
    return {
      ...scenario,
      customContext,
      needsAi: true,
      activityTitle: 'Tình huống tự đặt',
      context: customContext.slice(0, MAX_CUSTOM_LENGTH),
      mission: 'Xử lý sao cho em nào cũng được an toàn và tôn trọng.',
      firstLine: 'Có chuyện gì thế các em?',
      board: [],
      hints: ['Việc nào cần làm trước để mọi em được an toàn và tôn trọng?', 'Hỏi để hiểu lý do trước khi kết luận, và nhắc bằng nội quy chung.'],
      sampleTitle: 'Ba bước dùng được cho nhiều tình huống',
      sampleSolution: [
        { step: 'Dừng lại và giữ bình tĩnh', say: 'Cả lớp dừng tay một chút, {cô} nghe từng bạn.' },
        { step: 'Hỏi trước khi kết luận', say: 'Em kể cho {cô} nghe chuyện vừa xảy ra nhé.' },
        { step: 'Cùng tìm cách sửa', say: 'Theo các em, giờ mình nên làm gì?' },
      ],
    };
  }
  if (!activityId) return scenario.context ? scenario : undefined;
  const { title, ...activity } = activities.find(({ id }) => id === activityId) ?? {};
  return title && { ...scenario, ...activity, id: scenario.id, activityId, activityTitle: title };
}
