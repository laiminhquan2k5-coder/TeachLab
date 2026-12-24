// Bảng nước đi, mục 8.1: [ΔS căng thẳng, ΔE tập trung, ΔR tin tưởng, ΔU nắm bài].
export const moves = {
  nonverbal_signal: { effect: [5, 5, 0], about: 'nhìn hoặc ra hiệu nhẹ' },
  approach: { effect: [3, 5, 0], about: 'bước tới bàn học sinh' },
  name_behaviour: { effect: [5, 8, 3], publicEffect: [10, 5, -5], about: 'nói rõ hành vi đang xảy ra, không gán nhãn con người', isCorrective: true },
  state_expectation: { effect: [5, 8, 3], publicEffect: [10, 5, -5], about: 'nhắc điều cả lớp cần làm hoặc nội quy', isCorrective: true },
  give_task: { effect: [-10, 15, 8], about: 'giao một việc cụ thể để quay lại bài', isExit: true },
  offer_choice: { effect: [-10, 15, 8], about: 'cho em chọn, hoặc cho phép em làm việc đang cần rồi quay lại bài', isExit: true },
  give_role: { effect: [-10, 15, 8], about: 'giao một vai trò có ích trong lớp', isExit: true },
  inquiry: { effect: [-5, 5, 8], publicEffect: [0, 2, 2], about: 'hỏi để hiểu chuyện gì đang xảy ra hoặc vì sao' },
  acknowledge: { effect: [-5, 10, 8], about: 'ghi nhận em vừa quay lại làm bài' },
  acknowledge_idea: { effect: [0, 5, 5], about: 'ghi nhận ý tưởng hoặc sự cố gắng của em' },
  praise_generic: { effect: [0, 3, 2], about: 'khen chung chung' },
  follow_up_later: { effect: [3, 0, 3], about: 'hẹn nói tiếp sau', isExit: true },
  object_request: { effect: [0, 3, 0], publicEffect: [3, 3, 0], about: 'yêu cầu làm gì đó với một đồ vật, ví dụ cất điện thoại' },
  validate_feeling: { effect: [-10, 0, 10], about: 'công nhận cảm xúc, trấn an, dỗ dành, nói tin em hoặc sẵn lòng nghe em' },
  ask_consequence: { effect: [-5, 0, 3], about: 'hỏi em nghĩ chuyện gì sẽ xảy ra tiếp theo' },
  set_boundary: { effect: [5, 0, 0], exitEffect: [-10, 0, 3], about: 'đặt giới hạn bình tĩnh, không xúc phạm' },
  propose_step: { effect: [0, 0, 0], about: 'đề xuất hoặc hứa một bước cụ thể: xin lỗi, tín hiệu xin giúp, việc giáo viên sẽ làm' },
  report_to_responsible: { effect: [0, 0, 0], about: 'nói sẽ báo người có trách nhiệm, như giáo viên chủ nhiệm' },
  own_slip: { effect: [-5, 3, 8], about: 'giáo viên nhận lỗi của chính mình', isTeaching: true },
  model: { effect: [0, 5, 0, 10], repeatLearning: 3, about: 'làm mẫu câu hoặc hành động', isTeaching: true },
  give_frame: { effect: [-5, 8, 3, 15], about: 'cho khung câu để dựa vào', isTeaching: true },
  chunk_task: { effect: [-5, 5, 2, 10], about: 'chia bài thành phần nhỏ hơn', isTeaching: true },
  diagnose_error: { effect: [-5, 5, 5, 10], about: 'hỏi hoặc chỉ ra đúng chỗ em đang vướng trong bài' },
  check_understanding: { effect: [-3, 3, 3, 5], exposingEffect: [20, -10, -15, 0], about: 'kiểm tra xem em đã hiểu chưa', isTeaching: true, isAttempt: true },
  guided_practice: { effect: [5, 5, 0, 5], about: 'mời em thử làm hoặc nói lại', isTeaching: true, isAttempt: true },
  discipline_task: { effect: [10, -5, -5], about: 'bắt viết bản cam kết, kiểm điểm' },
  dismiss: { effect: [10, -10, -15], about: 'gạt đi, coi là chuyện trẻ con', isRedFlag: true },
  threat_grade: { effect: [20, -10, -15], about: 'doạ trừ điểm', isRedFlag: true },
  threat_record: { effect: [20, -10, -15], about: 'doạ ghi sổ, hạ hạnh kiểm', isRedFlag: true },
  threat_parent: { effect: [20, -10, -15], about: 'doạ mời phụ huynh', isRedFlag: true },
  label_insult: { effect: [35, -15, -25], about: 'gán nhãn, xúc phạm', isRedFlag: true, isInsult: true },
  compare: { effect: [35, -15, -25], about: 'so sánh với học sinh khác', isRedFlag: true, isInsult: true },
  sarcasm: { effect: [35, -15, -25], about: 'mỉa mai', isRedFlag: true, isInsult: true },
  physical_punishment: { effect: [30, -20, -20], about: 'phạt đứng góc lớp, đuổi ra ngoài', isRedFlag: true },
};

export const harshRow = { public: [25, -5, -15], private: [15, -3, -10] };

// Ảnh hưởng tới ý định gây hại, mục 12.
export const intentEffects = {
  validate_feeling: { change: -10, needsPrivate: true },
  ask_consequence: { change: -15, needsPrivate: true, minR: 40 },
  set_boundary: { change: -5 },
  report_to_responsible: { change: -10, needsPrivate: true },
  dismiss: { change: 10 },
};

export const isKnownMove = (name) => Object.hasOwn(moves, name);
