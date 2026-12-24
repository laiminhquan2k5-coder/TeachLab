// Tạo giọng tiếng Việt và tiếng Anh bằng mô hình Supertonic 3, viết gọn lại từ ví dụ Node của Supertone (MIT).
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { splitByLanguage } from './voice-language.js';

const STEPS = 6;
const LOUDEST = 0.85;
const SILENCE = 0.01;
const WORD_PAUSE_S = 0.05;
const PUNCTUATION_PAUSE_S = 0.2;
const requireEngine = createRequire(new URL('../voice-engine/', import.meta.url));

export async function loadVoiceMaker(folder) {
  const { runtime, openModel } = await openEngine(folder);
  const readJson = async (name) => JSON.parse(await readFile(join(folder, name), 'utf8'));
  const [config, characterIds] = await Promise.all([readJson('onnx/tts.json'), readJson('onnx/unicode_indexer.json')]);
  const [durationPredictor, textEncoder, vectorEstimator, vocoder] = await Promise.all(
    ['duration_predictor', 'text_encoder', 'vector_estimator', 'vocoder'].map((name) => openModel(`onnx/${name}.onnx`)));
  const sampleRate = config.ae.sample_rate;
  const samplesPerFrame = config.ae.base_chunk_size * config.ttl.chunk_compress_factor;
  const channels = config.ttl.latent_dim * config.ttl.chunk_compress_factor;
  const floats = (values, shape) => new runtime.Tensor('float32', values, shape);
  const styles = new Map();

  async function readStyle(name) {
    if (!styles.has(name)) {
      const { style_ttl: ttl, style_dp: dp } = await readJson(`voice_styles/${name}.json`);
      const toTensor = ({ data, dims }) => floats(Float32Array.from(data.flat(Infinity)), dims);
      styles.set(name, { ttl: toTensor(ttl), dp: toTensor(dp) });
    }
    return styles.get(name);
  }

  // Nâng cao độ bằng cách phát nhanh hơn, nên phải nói chậm lại tương ứng để giữ đúng tốc độ.
  // Đọc từng thứ tiếng rồi ghép lại, vì để nhiều thẻ trong một lần chạy thì mô hình bỏ sót chữ.
  return async function makeVoice(text, { style: styleName, pitch, speed }) {
    const style = await readStyle(styleName);
    const parts = splitByLanguage(text);
    const sounds = [];
    for (const [index, part] of parts.entries()) {
      const isLast = index === parts.length - 1;
      const speakable = toSpeakable(part, isLast);
      const sound = await speak(`<${part.language}>${spellOut(part, speakable)}</${part.language}>`, style, speed / pitch);
      sounds.push(isLast ? sound : cutTail(sound, /[.!?,]$/.test(speakable) ? PUNCTUATION_PAUSE_S : WORD_PAUSE_S));
    }
    return toWav(sounds.flatMap((sound) => [...sound]), Math.round(sampleRate * pitch));
  };

  async function speak(taggedText, style, speed) {
    const ids = toCharacterIds(taggedText, characterIds);
    const text_ids = new runtime.Tensor('int64', BigInt64Array.from(ids, BigInt), [1, ids.length]);
    const text_mask = floats(new Float32Array(ids.length).fill(1), [1, 1, ids.length]);
    const { duration } = await durationPredictor.run({ text_ids, text_mask, style_dp: style.dp });
    const { text_emb } = await textEncoder.run({ text_ids, text_mask, style_ttl: style.ttl });

    const sampleCount = Math.floor((duration.data[0] / speed) * sampleRate);
    const frames = Math.ceil(sampleCount / samplesPerFrame);
    const latent_mask = floats(new Float32Array(frames).fill(1), [1, 1, frames]);
    let latent = floats(randomNoise(channels * frames), [1, channels, frames]);
    for (let step = 0; step < STEPS; step += 1) {
      const { denoised_latent } = await vectorEstimator.run({
        noisy_latent: latent, text_emb, style_ttl: style.ttl, text_mask, latent_mask,
        total_step: floats(Float32Array.of(STEPS), [1]), current_step: floats(Float32Array.of(step), [1]),
      });
      latent = denoised_latent;
    }
    const { wav_tts } = await vocoder.run({ latent });
    return fromFirstSound(wav_tts.data.subarray(0, sampleCount));
  }

  function cutTail(sound, pauseSeconds) {
    const lastSound = sound.findLastIndex((sample) => Math.abs(sample) > SILENCE);
    return sound.subarray(0, lastSound + Math.round(pauseSeconds * sampleRate));
  }
}

// Bản nhanh cần bộ thư viện Visual C++. Máy nào thiếu thì dùng bản WebAssembly, chậm hơn khoảng 4 lần.
async function openEngine(folder) {
  try {
    const runtime = requireEngine('onnxruntime-node');
    return { runtime, openModel: (name) => runtime.InferenceSession.create(join(folder, name), { intraOpNumThreads: 4 }) };
  } catch (error) {
    console.warn(`Không mở được bộ tạo giọng nhanh, chuyển sang bản WebAssembly: ${error.message}`);
    const runtime = requireEngine('onnxruntime-web');
    runtime.env.wasm.numThreads = 4;
    return { runtime, openModel: async (name) => runtime.InferenceSession.create(new Uint8Array(await readFile(join(folder, name)))) };
  }
}

function toSpeakable({ language, text }, isLast) {
  const words = text
    .replaceAll('...', ', ')
    .replaceAll('’', "'")
    .replace(/[“”"_*|/\\#[\]]/g, ' ')
    .replace(/(?<!\p{L})['‘]|'(?!\p{L})/gu, ' ')
    .replace(/(^|\s)-ing\b/g, language === 'vi' ? '$1i en gi' : '$1ing')
    .replace(/\s+/g, ' ')
    .trim();
  return isLast && !/[.!?,]$/.test(words) ? `${words}.` : words;
}

// Để nguyên "AI" thì bộ giọng đọc thành một tiếng.
const spellOut = ({ language }, words) => (language === 'en' ? words.replace(/\bAI\b\.?/g, 'A.I.') : words);

function toCharacterIds(text, characterIds) {
  return Array.from(text.normalize('NFKD'), (character) => characterIds[character.charCodeAt(0)]).filter((id) => id >= 0);
}

function randomNoise(length) {
  return Float32Array.from({ length }, () =>
    Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random()));
}

function fromFirstSound(samples) {
  return samples.subarray(Math.max(0, samples.findIndex((sample) => Math.abs(sample) > SILENCE)));
}

function toWav(samples, sampleRate) {
  const peak = samples.reduce((loudest, sample) => Math.max(loudest, Math.abs(sample)), 0) || 1;
  const wav = Buffer.alloc(44 + samples.length * 2);
  wav.write('RIFF', 0);
  wav.writeUInt32LE(wav.length - 8, 4);
  wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(sampleRate, 24);
  wav.writeUInt32LE(sampleRate * 2, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(samples.length * 2, 40);
  samples.forEach((sample, index) => wav.writeInt16LE(Math.round((sample / peak) * LOUDEST * 32767), 44 + index * 2));
  return wav;
}
