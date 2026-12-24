export const pause = (milliseconds) => new Promise((resolve) => { setTimeout(resolve, milliseconds); });

// Đo ngày 24/12/2026: khoảng một phần tư số lượt AI bị kẹt 13 đến 20 giây.
// Chờ quá lâu hoặc bị lỗi thì hỏi thêm một lượt, lượt nào trả lời trước thì dùng.
export async function fastestAnswer(ask, patienceMs) {
  const original = ask();
  const needsBackup = await Promise.race([original.then(() => false, () => true), pause(patienceMs).then(() => true)]);
  return needsBackup ? Promise.any([original, ask()]) : original;
}
