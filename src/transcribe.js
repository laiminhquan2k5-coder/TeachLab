import { peopleOf } from '../public/engine/classroom.js';
import { situations } from '../public/engine/situations.js';
import { fastestAnswer } from './patience.js';

const SPEECH_MODEL = '@cf/openai/whisper-large-v3-turbo';
const PATIENCE_MS = 3000;
// Lời quảng cáo Whisper hay bịa ra khi nghe không rõ.
const inventedAds = /[^.!?]*(subscribe cho kênh|bỏ lỡ những video|các bạn đã theo dõi|ghiền mì gõ|la la school)[^.!?]*[.!?]*/giu;

export async function transcribe(AI, audio, situationId) {
  const { text } = await fastestAnswer(() => AI.run(SPEECH_MODEL, {
    audio: Buffer.from(audio).toString('base64'),
    // Thiếu bộ lọc này thì lúc im lặng Whisper tự bịa ra lời.
    vad_filter: true,
    initial_prompt: bilingualExample(peopleOf(situations[situationId]).map(({ name }) => name)),
  }), PATIENCE_MS);
  return text.replace(inventedAds, '').trim();
}

// Whisper bắt chước cách viết của lời mồi, nên câu mẫu trộn hai thứ tiếng và có tên các em.
const bilingualExample = ([first, second, ...others]) =>
  `${first} ơi, what's your hobby? Các em ơi, open your books nhé. Very good, ${second}! ${others.join(', ')}, listen to me. Thế còn em thì sao?`;
