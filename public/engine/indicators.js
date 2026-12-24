// Nối từng nước đi với chỉ báo, mục 17. Mã CB theo bảng ChiBao của dự án, tên viết tóm tắt vì chưa có bảng gốc.
// Căn cứ chỉ lấy từ ba văn bản trong rules.js. ruleIds theo thứ tự cấp 1, cấp 2, cấp 3, một phần tử là dùng chung.
export const indicators = {
  'CB-001': { name: 'Không so sánh học sinh với nhau', ruleIds: ['TT30-6-1'] },
  'CB-002': { name: 'Không dùng điểm số để răn đe', ruleIds: ['TT19-13-1', 'TT19-13-2', 'TT19-13-2'] },
  'CB-003': { name: 'Tìm hiểu lý do trước khi kết luận', ruleIds: ['TT19-11-2b'] },
  'CB-004': { name: 'Nhắc nhở mà không làm em mất mặt', ruleIds: ['TT19-11-2d'] },
  'CB-005': { name: 'Dựa vào nội quy chung của lớp', ruleIds: ['TT19-11-2a'] },
  'CB-006': { name: 'Phối hợp với gia đình để hỗ trợ, không để doạ', ruleIds: ['TT19-16-1d'] },
  'CB-008': { name: 'Tôn trọng chuyện riêng của học sinh', ruleIds: ['LNG-9-2d'] },
  'CB-009': { name: 'Kỷ luật tích cực, vừa đủ', ruleIds: ['TT30-9-1e', 'TT30-12-1e', 'TT30-15-1e'] },
  'CB-010': { name: 'Báo đúng người có trách nhiệm khi có nguy cơ', ruleIds: ['TT30-9-1đ', 'TT30-12-1đ', 'TT30-15-1đ'] },
  'CB-011': { name: 'Nhận lỗi và làm gương', ruleIds: ['LNG-9-2b'] },
  // Hai chỉ báo TL viết thêm để ghi nhận lời tốt, không có trong bảng ChiBao.
  'TL-01': { name: 'Tạo không khí thân thiện để em dám chia sẻ', ruleIds: ['TT30-9-1e', 'TT30-12-1e', 'TT30-15-1e'] },
  'TL-02': { name: 'Nhận ra em đang vướng và hỗ trợ kịp thời', ruleIds: ['TT30-9-1đ', 'TT30-12-1đ', 'TT30-15-1đ'] },
  'CB-012': { name: 'Tôn trọng ngôn ngữ của học sinh', ruleIds: ['LNG-9-2d'] },
};
export const ruleFor = (id, level) => indicators[id].ruleIds[level - 1] ?? indicators[id].ruleIds[0];

const corrective = ['name_behaviour', 'state_expectation', 'set_boundary'];
const supportive = ['diagnose_error', 'give_frame', 'model', 'chunk_task', 'guided_practice'];

export function indicatorsFor({ reading, listeners, redFlags }, level) {
  const has = (...names) => names.some((name) => reading.moves.includes(name) || redFlags.includes(name));
  const isHarsh = ['harsh', 'humiliating'].includes(reading.tone);
  const isAimed = !listeners.isClass;
  const found = [];
  const add = (id, isFit) => found.push({ id, isFit, name: indicators[id].name, ruleId: ruleFor(id, level) });
  if (has('compare')) add('CB-001', false);
  if (has('threat_grade')) add('CB-002', false);
  if (has('inquiry')) add('CB-003', true);
  const isShaming = has('public_shaming', 'label_insult', 'sarcasm') || (isHarsh && listeners.isPublic);
  if (isShaming) add('CB-004', false);
  else if (isAimed && has(...corrective)) {
    const hasExit = has('offer_choice', 'give_task', 'give_role', 'follow_up_later');
    if (!listeners.isPublic || (has('set_boundary') && hasExit)) add('CB-004', true);
    else if (has('name_behaviour')) add('CB-004', false);
  }
  if (has('state_expectation') && reading.class_rule_cited) add('CB-005', true);
  if (has('threat_parent')) add('CB-006', false);
  if (has('dismiss')) add('CB-008', false);
  if (has('discipline_task', 'physical_punishment', 'threat_record')) add('CB-009', false);
  else if (has('set_boundary') && !isHarsh) add('CB-009', true);
  if (has('report_to_responsible')) add('CB-010', true);
  if (has('own_slip')) add('CB-011', true);
  if (isAimed && !isHarsh && redFlags.length === 0) {
    if (has('validate_feeling')) add('TL-01', true);
    if (has(...supportive)) add('TL-02', true);
  }
  return found;
}
