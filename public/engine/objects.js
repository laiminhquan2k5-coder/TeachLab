// Mỗi đồ vật có đúng một chỗ. Bảng này là sự thật duy nhất, chỉ bộ máy được đổi (mục 5.3).
const phoneMoves = {
  in_bag: ['in_hand', 'under_desk'],
  in_pocket: ['in_hand', 'under_desk'],
  under_desk: ['in_hand', 'in_pocket', 'in_bag'],
  in_hand: ['in_bag', 'in_pocket', 'under_desk', 'on_desk_face_down'],
  on_desk_face_down: ['in_hand', 'in_bag'],
  at_teacher_desk: [],
};

const transitions = {
  phone: phoneMoves,
  class: { on: ['off'], off: [] },
  notebook: { open: ['closed'], closed: ['open'] },
};

export const locationNames = {
  in_bag: 'trong cặp', in_pocket: 'trong túi quần', under_desk: 'giấu dưới gầm bàn', in_hand: 'cầm trên tay',
  on_desk_face_down: 'úp trên bàn', at_teacher_desk: 'để ở bàn giáo viên', on: 'đang diễn ra', off: 'đã dừng', open: 'đang mở', closed: 'đã gấp',
};

const HANDED_OVER = 'at_teacher_desk';
export const hiddenPhone = ['in_bag', 'in_pocket'];

export function canMove({ kind, location }, to, isRequested = false) {
  if (kind === 'phone' && to === HANDED_OVER) return isRequested && location !== HANDED_OVER;
  return transitions[kind][location].includes(to);
}

export const actionId = (objectId, from, to) => `${objectId}:${from}→${to}`;

export function parseAction(id) {
  const [, objectId, from, to] = id.match(/^(\w+):(\w+)→(\w+)$/) ?? [];
  return objectId && { objectId, from, to };
}
