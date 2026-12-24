import { once } from 'node:events';
import { Worker } from 'node:worker_threads';
import { downloadFiles, hasAllFiles, totalBytes } from './voice-files.js';

export function createVoiceService(folder) {
  let state = 'missing';
  let percent = 0;
  let worker;
  let lastJob = Promise.resolve();

  async function open() {
    state = 'opening';
    worker = new Worker(new URL('./voice-worker.js', import.meta.url), { workerData: folder });
    await once(worker, 'message');
    state = 'ready';
  }

  function reportFailure(error) {
    console.error(error);
    state = 'failed';
  }

  async function askWorker(request) {
    worker.postMessage(request);
    const [{ wav, problem }] = await once(worker, 'message');
    if (problem) throw new Error(`Chưa tạo được giọng: ${problem}`);
    return wav;
  }

  return {
    status: () => ({ state, percent }),
    async openIfDownloaded() {
      if (await hasAllFiles(folder)) await open().catch(reportFailure);
    },
    startDownload() {
      if (!['missing', 'failed'].includes(state)) return;
      state = 'downloading';
      const showProgress = (bytes) => { percent = Math.floor((bytes / totalBytes) * 100); };
      downloadFiles(folder, showProgress).then(open).catch(reportFailure);
    },
    // Làm từng câu một, vì luồng tạo giọng trả kết quả theo đúng thứ tự nhận.
    say(text, voice) {
      const job = lastJob.then(() => askWorker({ text, voice }));
      lastJob = job.catch(() => {});
      return job;
    },
  };
}
