import assert from 'node:assert/strict';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { downloadFiles, hasAllFiles } from '../src/voice-files.js';
import { createVoiceService } from '../src/voice-service.js';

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
