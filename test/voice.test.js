import assert from 'node:assert/strict';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { downloadFiles, hasAllFiles } from '../src/voice-files.js';
import { splitByLanguage } from '../src/voice-language.js';
import { createVoiceService } from '../src/voice-service.js';

const split = (text) => splitByLanguage(text).map((part) => `${part.language}: ${part.text}`);

test('file giọng tải về bị hỏng thì báo lỗi và không giữ lại', async (context) => {
  const folder = await mkdtemp(join(tmpdir(), 'giong-noi-'));
  context.after(() => rm(folder, { recursive: true }));
  context.mock.method(globalThis, 'fetch', async () => new Response('hỏng'));
  await assert.rejects(downloadFiles(folder, () => {}), /bị hỏng/);
  assert.deepEqual(await readdir(join(folder, 'onnx')), []);
  assert.equal(await hasAllFiles(folder), false);
});

test('máy chưa tải bộ giọng thì báo là thiếu, không mở', async () => {
  const voice = createVoiceService(join(tmpdir(), 'khong-co-thu-muc-nay'));
  await voice.openIfDownloaded();
  assert.deepEqual(voice.status(), { state: 'missing', percent: 0 });
});

test('câu tiếng Việt giữ nguyên một đoạn, kể cả khi không có chữ nào mang dấu', () => {
  const sentences = [
    'Dạ, em nghĩ là thêm -ing ạ.', 'Em xong.', 'Cho em xem.', 'Minh', 'Minh ơi, sang nhanh lên!', 'Anh Khoa hay nghe Lan than.',
    'Do em quên vở, em xin cô.', 'Hi hi, em quên mất.', 'Đáp án B ạ.', 'Em ở lớp 8A3.', '...',
  ];
  for (const sentence of sentences) assert.deepEqual(split(sentence), [`vi: ${sentence}`]);
});

test('câu tiếng Anh giữ nguyên một đoạn, kể cả khi có tên học sinh ở giữa', () => {
  const sentences = [
    'I like playing football.', 'My friend Minh likes playing chess.', 'I sit next to Tuấn and Ngọc.', 'Hello, Lan!',
    'Can I go?', 'No.', 'I don’t know.', 'My mom sang a long song.', 'We visited Ha Long Bay.', 'I have 2 cats.',
  ];
  for (const sentence of sentences) assert.deepEqual(split(sentence), [`en: ${sentence}`]);
});

test('câu lẫn hai thứ tiếng được cắt đúng chỗ', () => {
  const cases = {
    'Dạ, I enjoy drawing ạ.': ['vi: Dạ,', 'en: I enjoy drawing', 'vi: ạ.'],
    "Phải là 'She likes cooking' mới đúng cô ơi!": ['vi: Phải là', "en: 'She likes cooking'", 'vi: mới đúng cô ơi!'],
    'Từ interesting nghĩa là gì ạ?': ['vi: Từ', 'en: interesting', 'vi: nghĩa là gì ạ?'],
    'Quá khứ của “go” là “went” ạ.': ['vi: Quá khứ của', 'en: “go”', 'vi: là', 'en: “went”', 'vi: ạ.'],
    'Em like football.': ['vi: Em', 'en: like football.'],
    'AI viết hay hơn em mà cô.': ['en: AI', 'vi: viết hay hơn em mà cô.'],
    'Em chỉ dùng AI để tra từ, ai cũng thế.': ['vi: Em chỉ dùng', 'en: AI', 'vi: để tra từ, ai cũng thế.'],
    'Yes, I can. Em làm được ạ.': ['en: Yes, I can.', 'vi: Em làm được ạ.'],
  };
  for (const [sentence, parts] of Object.entries(cases)) assert.deepEqual(split(sentence), parts);
});
