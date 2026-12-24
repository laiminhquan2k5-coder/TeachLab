// Bộ sinh số ngẫu nhiên có hạt giống, để phát lại một buổi luyện đúng y như cũ.
export function nextRandom(state) {
  state.seed = (state.seed + 0x6d2b79f5) | 0;
  let mixed = Math.imul(state.seed ^ (state.seed >>> 15), 1 | state.seed);
  mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
  return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
}

export const randomBetween = (state, min, max) => min + nextRandom(state) * (max - min);
export const happens = (state, probability) => nextRandom(state) < probability;
export const pick = (state, list) => list[Math.floor(nextRandom(state) * list.length)];
