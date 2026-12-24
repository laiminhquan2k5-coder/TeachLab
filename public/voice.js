const Recognition = window.SpeechRecognition ?? window.webkitSpeechRecognition;
const harmlessErrors = ['no-speech', 'aborted'];
const SHORTEST_SPEECH_MS = 300;
// Người nói hay thả phím trước khi dứt chữ cuối, nên nghe thêm một nhịp.
const TAIL_MS = 400;
const MOST_GUESSES = 5;
const WINDOW_SECONDS = 0.1;
let playing;

/* Nghe giáo viên */

export const canListen = Boolean(Recognition);

export async function connectMicrophone() {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  for (const track of stream.getTracks()) track.stop();
}

const keepTail = () => new Promise((resolve) => { setTimeout(resolve, TAIL_MS); });

const guessesFrom = (results) => [...new Set(Array.from({ length: MOST_GUESSES }, (_, rank) =>
  results.map((alternatives) => (alternatives[rank] ?? alternatives[0]).transcript.trim()).join(' ')))];

// heard cho ra các cách nghe của cùng một câu, chắc nhất đứng đầu. onWords nhận từng đoạn chữ ngay khi đang nói.
export function listen({ language, onReady, onWords }) {
  const recognition = new Recognition();
  recognition.lang = language === 'en' ? 'en-US' : 'vi-VN';
  recognition.continuous = true;
  recognition.interimResults = true;
  recognition.maxAlternatives = MOST_GUESSES;
  const heard = new Promise((resolve, reject) => {
    let guesses = [];
    recognition.addEventListener('audiostart', onReady);
    recognition.addEventListener('result', ({ results }) => {
      guesses = guessesFrom([...results]);
      onWords(guesses[0]);
    });
    recognition.addEventListener('error', ({ error }) => {
      if (!harmlessErrors.includes(error)) reject(new Error(error));
    });
    recognition.addEventListener('end', () => resolve(guesses));
  });
  recognition.start();
  return { stop: () => keepTail().then(() => recognition.stop()), heard };
}

// heard cho ra đoạn ghi âm để máy chủ chép, hoặc undefined nếu vừa bấm đã thả.
export function record({ onReady }) {
  const opened = openRecorder(onReady);
  return {
    stop: async () => {
      const { recorder } = await opened;
      await keepTail();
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
      const isTooShort = performance.now() - startedAt < SHORTEST_SPEECH_MS + TAIL_MS;
      resolve(isTooShort ? undefined : new Blob(chunks, { type: recorder.mimeType }));
    });
  });
  recorder.start();
  onReady();
  return { recorder, recorded };
}

// Độ to của từng một phần mười giây, tính bằng decibel. Dùng để biết giáo viên có quát không.
export async function readLoudness(blob) {
  const context = new AudioContext();
  try {
    const sound = await context.decodeAudioData(await blob.arrayBuffer());
    const samples = sound.getChannelData(0);
    const size = Math.floor(sound.sampleRate * WINDOW_SECONDS);
    return Array.from({ length: Math.floor(samples.length / size) }, (_, index) => {
      const part = samples.subarray(index * size, (index + 1) * size);
      return 10 * Math.log10(part.reduce((sum, value) => sum + value * value, 0) / size + 1e-9);
    });
  } finally {
    await context.close();
  }
}

/* Học sinh nói */

const vietnameseVoices = () => speechSynthesis.getVoices().filter(({ lang }) => lang.startsWith('vi'));
export const canSpeak = () => vietnameseVoices().length > 0;

const volumes = { mutter: 0.7, whisper: 0.45, loud: 1, shaky: 0.75, sulky: 0.8 };

export const speak = (person, text, { url, voiceStyle }) => (url ? playSound(url, volumes[voiceStyle] ?? 0.9) : readAloud(person, text));

function playSound(url, volume) {
  const audio = new Audio(url);
  audio.volume = volume;
  return playUntilDone((done) => {
    audio.addEventListener('ended', () => { URL.revokeObjectURL(url); done(); });
    audio.addEventListener('error', done);
    audio.play().catch(done);
    return () => audio.pause();
  });
}

function readAloud({ voice, isBoy }, text) {
  const voices = vietnameseVoices();
  if (voices.length === 0) return waitWhileReading(text);
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.voice = voices.find(({ name }) => name.includes('NamMinh') === isBoy) ?? voices[0];
  utterance.lang = 'vi-VN';
  utterance.pitch = voice.pitch;
  return playUntilDone((done) => {
    utterance.addEventListener('end', done);
    utterance.addEventListener('error', done);
    speechSynthesis.speak(utterance);
    return () => speechSynthesis.cancel();
  });
}

// Không có giọng thì chờ đủ để đọc xong câu, rồi em tiếp theo mới nói.
const waitWhileReading = (text) => playUntilDone((done) => {
  const timer = setTimeout(done, 900 + text.length * 50);
  return () => clearTimeout(timer);
});

function playUntilDone(start) {
  return new Promise((resolve) => {
    const current = {};
    const done = () => {
      if (playing === current) playing = undefined;
      resolve();
    };
    playing = current;
    const interrupt = start(done);
    current.stop = () => { interrupt(); done(); };
  });
}

export const isSpeaking = () => playing !== undefined;
export function stopSpeaking() {
  playing?.stop();
}
