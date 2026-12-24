// Chạy ở luồng riêng, vì tạo giọng bằng WebAssembly làm đứng cả luồng tới vài giây.
import { parentPort, workerData } from 'node:worker_threads';
import { loadVoiceMaker } from './voice.js';

const makeVoice = await loadVoiceMaker(workerData);
parentPort.on('message', async ({ text, voice }) => {
  try {
    parentPort.postMessage({ wav: await makeVoice(text, voice) });
  } catch (error) {
    parentPort.postMessage({ problem: error.message });
  }
});
parentPort.postMessage('ready');
