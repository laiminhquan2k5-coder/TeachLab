const Recognition = window.SpeechRecognition ?? window.webkitSpeechRecognition;
const harmlessErrors = ['no-speech', 'aborted'];
const SHORTEST_SPEECH_MS = 300;
let clips = {};
let audioContext;
let playing;

/* Nghe giáo viên */

export const canListen = Boolean(Recognition);

export async function connectMicrophone() {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  for (const track of stream.getTracks()) track.stop();
}

// heard cho ra toàn bộ lời đã nghe. onWords nhận từng đoạn chữ ngay khi đang nói.
export function listen({ onReady, onWords }) {
  const recognition = new Recognition();
  recognition.lang = 'vi-VN';
  recognition.continuous = true;
  recognition.interimResults = true;
  const heard = new Promise((resolve, reject) => {
    let words = '';
    recognition.addEventListener('audiostart', onReady);
    recognition.addEventListener('result', ({ results }) => {
      words = [...results].map(([best]) => best.transcript.trim()).join(' ');
      onWords(words);
    });
    recognition.addEventListener('error', ({ error }) => {
      if (!harmlessErrors.includes(error)) reject(new Error(error));
    });
    recognition.addEventListener('end', () => resolve(words));
  });
  recognition.start();
  return { stop: () => recognition.stop(), heard };
}

// heard cho ra đoạn ghi âm để máy chủ chép, hoặc undefined nếu vừa bấm đã thả.
export function record({ onReady }) {
  const opened = openRecorder(onReady);
  return {
    stop: async () => {
      const { recorder } = await opened;
      if (recorder.state === 'recording') recorder.stop();
    },
    heard: opened.then(({ recorded }) => recorded),
  };
}

async function openRecorder(onReady) {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const recorder = new MediaRecorder(stream);
  const chunks = [];
  const startedAt = performance.now();
  const recorded = new Promise((resolve) => {
    recorder.addEventListener('dataavailable', ({ data }) => chunks.push(data));
    recorder.addEventListener('stop', () => {
      for (const track of stream.getTracks()) track.stop();
      const isTooShort = performance.now() - startedAt < SHORTEST_SPEECH_MS;
      resolve(isTooShort ? undefined : new Blob(chunks, { type: recorder.mimeType }));
    });
  });
  recorder.start();
  onReady();
  return { recorder, recorded };
}

/* Học sinh nói */

export async function loadClips() {
  clips = await (await fetch('audio/lines.json')).json();
}

const vietnameseVoices = () => speechSynthesis.getVoices().filter(({ lang }) => lang.startsWith('vi'));

export const canSpeak = () => vietnameseVoices().length > 0;

export function findClip(studentId, text) {
  const file = clips[`${studentId}|${text}`];
  return file && `audio/${file}`;
}

export const speak = (student, text, url) => (url ? playClip(student.id, url) : readAloud(student, text));

function playClip(studentId, url) {
  audioContext ??= new AudioContext();
  const audio = new Audio(url);
  const analyser = audioContext.createAnalyser();
  analyser.fftSize = 512;
  audioContext.createMediaElementSource(audio).connect(analyser).connect(audioContext.destination);
  const samples = new Uint8Array(analyser.fftSize);
  return playUntilDone({ studentId, analyser, samples }, (done) => {
    audio.addEventListener('ended', done);
    audio.addEventListener('error', done);
    audio.play().catch(done);
    return () => audio.pause();
  });
}

function readAloud({ id: studentId, name, character }, text) {
  const voices = vietnameseVoices();
  if (voices.length === 0) return waitWhileReading(text);
  const isBoy = character.startsWith('boy');
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.voice = voices.find((voice) => voice.name.includes('NamMinh') === isBoy) ?? voices[0];
  utterance.lang = 'vi-VN';
  // Trình duyệt thường chỉ có một giọng nam và một giọng nữ, nên đổi cao độ theo tên cho mỗi em một chất giọng.
  utterance.pitch = 1.05 + (name.charCodeAt(0) % 5) * 0.09;
  return playUntilDone({ studentId }, (done) => {
    utterance.addEventListener('end', done);
    utterance.addEventListener('error', done);
    speechSynthesis.speak(utterance);
    return () => speechSynthesis.cancel();
  });
}

// Không có giọng thì chờ đủ để đọc xong câu, rồi em tiếp theo mới nói.
const waitWhileReading = (text) => playUntilDone({}, (done) => {
  const timer = setTimeout(done, 700 + text.length * 45);
  return () => clearTimeout(timer);
});

function playUntilDone(voice, start) {
  return new Promise((resolve) => {
    const done = () => {
      if (playing === voice) playing = undefined;
      resolve();
    };
    playing = voice;
    const interrupt = start(done);
    voice.stop = () => { interrupt(); done(); };
  });
}

export function stopSpeaking() {
  playing?.stop();
}

// Độ mở miệng từ 0 đến 1, lấy theo âm lượng thật của đoạn đang phát.
export function mouthLevel(studentId) {
  if (playing?.studentId !== studentId) return 0;
  if (!playing.analyser) return 0.3 + 0.3 * Math.sin(performance.now() / 70);
  playing.analyser.getByteTimeDomainData(playing.samples);
  const loudest = playing.samples.reduce((peak, sample) => Math.max(peak, Math.abs(sample - 128)), 0);
  return Math.min(1, loudest / 60);
}
