// Đọc dần một luồng dữ liệu và trả ra từng dòng ngay khi dòng đó viết xong.
export async function* readLines(stream) {
  yield* splitLines(readText(stream));
}

export async function* splitLines(pieces) {
  let unfinished = '';
  for await (const piece of pieces) {
    const lines = (unfinished + piece).split('\n');
    unfinished = lines.pop();
    yield* lines;
  }
  if (unfinished) yield unfinished;
}

async function* readText(stream) {
  const reader = stream.pipeThrough(new TextDecoderStream()).getReader();
  while (true) {
    const { done, value } = await reader.read();
    if (done) return;
    yield value;
  }
}
