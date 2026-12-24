// Nhân vật búp bê đất sét của TeachLab, vẽ bằng SVG. Gốc toạ độ ở chân, đầu nằm quanh y = -212.
const channels = (color) => [1, 3, 5].map((start) => parseInt(color.slice(start, start + 2), 16));
export const mix = (from, to, amount) => {
  const target = channels(to);
  return `#${channels(from).map((value, index) => Math.round(value + (target[index] - value) * amount).toString(16).padStart(2, '0')).join('')}`;
};

const sharedDefs = `
<radialGradient id="shadow"><stop offset="0" stop-color="#14315E" stop-opacity=".28"/><stop offset="1" stop-color="#14315E" stop-opacity="0"/></radialGradient>
<radialGradient id="blush"><stop offset="0" stop-color="#ff7d86" stop-opacity=".55"/><stop offset="1" stop-color="#ff7d86" stop-opacity="0"/></radialGradient>
<radialGradient id="flush"><stop offset="0" stop-color="#ff4a4a" stop-opacity=".5"/><stop offset="1" stop-color="#ff4a4a" stop-opacity="0"/></radialGradient>
<radialGradient id="glow"><stop offset="0" stop-color="#8ec5ff" stop-opacity=".7"/><stop offset="1" stop-color="#8ec5ff" stop-opacity="0"/></radialGradient>
<linearGradient id="bgsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#cfe1ff"/></linearGradient>
<linearGradient id="board" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3f8b6e"/><stop offset="1" stop-color="#2c6b53"/></linearGradient>
<linearGradient id="frame" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f3d3a0"/><stop offset="1" stop-color="#d7a868"/></linearGradient>
<linearGradient id="desk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6dcb2"/><stop offset="1" stop-color="#d9ab6c"/></linearGradient>
<linearGradient id="deskfront" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d3a062"/><stop offset="1" stop-color="#b98343"/></linearGradient>
<linearGradient id="wallwarm" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff8e4"/><stop offset="1" stop-color="#ffe9b4"/></linearGradient>
<linearGradient id="floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e3c08c"/><stop offset="1" stop-color="#d8b98c"/></linearGradient>
<linearGradient id="sunray" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3c4" stop-opacity=".5"/><stop offset="1" stop-color="#fff3c4" stop-opacity="0"/></linearGradient>
<radialGradient id="lamplight"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
<radialGradient id="spot"><stop offset="0" stop-color="#fff" stop-opacity=".75"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
<pattern id="rib" width="7" height="10" patternUnits="userSpaceOnUse"><path d="M3.5 0V10" stroke="#000" stroke-opacity=".09" stroke-width="2.4"/></pattern>`;

const gradients = new Map();
let defsHost;

const gradientOf = (color, id) => `<radialGradient id="${id}" cx=".36" cy=".3" r=".85"><stop offset="0" stop-color="${mix(color, '#ffffff', 0.38)}"/><stop offset=".5" stop-color="${color}"/><stop offset="1" stop-color="${mix(color, '#000000', 0.22)}"/></radialGradient>`;

// Màu nào dùng lần đầu thì được thêm vào phần định nghĩa chung của trang.
export function clay(color) {
  if (!gradients.has(color)) {
    gradients.set(color, `c${color.slice(1)}`);
    defsHost?.insertAdjacentHTML('beforeend', gradientOf(color, gradients.get(color)));
  }
  return `url(#${gradients.get(color)})`;
}

export function mountDefs() {
  document.body.insertAdjacentHTML('afterbegin', '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs></defs></svg>');
  defsHost = document.body.firstElementChild.firstElementChild;
  defsHost.innerHTML = sharedDefs + [...gradients].map(([color, id]) => gradientOf(color, id)).join('');
}

const path = (d, attributes) => `<path d="${d}" ${attributes}/>`;
// data-part đặt tên cho phần sẽ trượt từ dáng cũ sang dáng mới trong lớp học.
const arm = (d, color, part) =>
  path(d, `data-part="${part}-edge" stroke="${mix(color, '#000000', 0.12)}" stroke-width="29" stroke-linecap="round" fill="none"`)
  + path(d, `data-part="${part}-sleeve" stroke="${color}" stroke-width="26" stroke-linecap="round" fill="none"`)
  + path(d, `data-part="${part}-shine" stroke="#fff" stroke-opacity=".28" stroke-width="7.8" stroke-linecap="round" fill="none" transform="translate(-4 -3)"`);

const mirrored = ([d, x, y]) => [d.replace(/(-?\d+) (-?\d+)/g, (_, left, top) => `${-left} ${top}`), -x, y];
const both = (...right) => ({ left: mirrored(right), right });

const restingArms = { left: ['M-48 -140 Q-64 -112 -58 -84', -58, -82], right: ['M48 -140 Q64 -112 58 -84', 58, -82] };
export const poses = {
  phone: { left: ['M-46 -140 Q-50 -110 -16 -104', -14, -104], right: ['M46 -140 Q50 -110 16 -104', 14, -104] },
  book: { left: ['M-46 -140 Q-58 -112 -26 -112', -22, -112], right: restingArms.right },
  write: { left: ['M-46 -140 Q-60 -108 -30 -98', -26, -97], right: ['M46 -140 Q56 -108 22 -100', 18, -99] },
  crossed: { left: ['M-46 -138 Q-54 -108 10 -112', 16, -112], right: ['M46 -138 Q54 -100 -8 -104', -14, -104] },
  cover: { left: ['M-46 -140 Q-70 -170 -26 -186', -22, -190], right: ['M46 -140 Q70 -170 26 -186', 22, -190] },
  chin: { left: ['M-46 -140 Q-56 -106 -14 -108', -10, -108], right: ['M46 -140 Q66 -130 28 -164', 24, -168] },
  low: both('M46 -140 Q62 -108 24 -102', 21, -102),
  film: { left: restingArms.left, right: ['M46 -142 Q66 -160 34 -190', 30, -194] },
  shrug: { left: ['M-46 -140 Q-74 -128 -84 -150', -86, -154], right: ['M46 -140 Q74 -128 84 -150', 86, -154] },
  clap: { left: ['M-46 -140 Q-66 -106 -14 -120', -9, -123], right: ['M46 -140 Q66 -106 14 -120', 9, -123] },
  scratch: { left: restingArms.left, right: ['M46 -140 Q98 -194 46 -250', 41, -255] },
  wipe: { left: restingArms.left, right: ['M46 -140 Q80 -160 36 -192', 30, -198] },
  facepalm: { left: restingArms.left, right: ['M46 -140 Q94 -184 18 -224', 10, -229] },
  whisper: { left: restingArms.left, right: ['M46 -140 Q76 -150 30 -178', 25, -183] },
  plead: { left: ['M-46 -140 Q-64 -104 -10 -124', -8, -131], right: ['M46 -140 Q64 -104 10 -124', 8, -131] },
  thumb: { left: restingArms.left, right: ['M46 -140 Q78 -112 58 -148', 56, -154] },
  tap: { left: ['M-46 -140 Q-60 -108 -30 -98', -26, -97], right: ['M46 -140 Q58 -108 26 -100', 22, -101] },
  point_left: { left: ['M-46 -140 Q-70 -134 -92 -150', -97, -153], right: restingArms.right },
  point_right: { left: restingArms.left, right: ['M46 -140 Q70 -134 92 -150', 97, -153] },
  raise: { left: restingArms.left, right: ['M46 -142 Q74 -170 70 -226', 70, -232] },
  stretch: both('M46 -142 Q98 -196 66 -258', 63, -264),
  fidget: both('M46 -140 Q62 -104 15 -112', 10, -113),
  lean: both('M46 -140 Q70 -106 34 -99', 28, -99),
  scared: both('M46 -140 Q64 -122 22 -156', 17, -160),
  doodle: { left: ['M-46 -140 Q-72 -128 -40 -166', -36, -171], right: ['M46 -140 Q56 -108 22 -100', 18, -99] },
  yawn: { left: restingArms.left, right: ['M46 -140 Q86 -142 34 -168', 27, -171] },
  watch: { left: ['M-46 -140 Q-74 -104 -6 -118', 2, -119], right: restingArms.right },
  drop: { left: restingArms.left, right: ['M46 -140 Q62 -126 76 -136', 80, -139] },
};

function legs({ aodai, skirt, skin, top, bottom, shoe }) {
  if (aodai) {
    return `<rect x="-30" y="-80" width="26" height="70" rx="12" fill="${clay('#ffffff')}"/><rect x="4" y="-80" width="26" height="70" rx="12" fill="${clay('#ffffff')}"/>`
      + path('M-40 -96 L-54 -26 Q-30 -16 -6 -22 L-6 -96Z', `fill="${clay(top)}"`) + path('M40 -96 L54 -26 Q30 -16 6 -22 L6 -96Z', `fill="${clay(top)}"`)
      + Array.from({ length: 5 }, (_, i) => `<circle cx="${-30 + i * 15}" cy="${-60 + (i % 2) * 14}" r="4" fill="#fff" opacity=".7"/>`).join('') + shoes(shoe);
  }
  if (skirt) {
    return `<rect x="-26" y="-70" width="18" height="62" rx="9" fill="${clay(skin)}"/><rect x="8" y="-70" width="18" height="62" rx="9" fill="${clay(skin)}"/>`
      + `<rect x="-28" y="-34" width="22" height="22" rx="8" fill="${clay('#ffffff')}"/><rect x="6" y="-34" width="22" height="22" rx="8" fill="${clay('#ffffff')}"/>`
      + path('M-44 -100 H44 L56 -60 Q0 -48 -56 -60 Z', `fill="${clay(bottom)}"`) + path('M-30 -96 L-36 -58 M0 -96 V-54 M30 -96 L36 -58', 'stroke="#000" stroke-opacity=".12" stroke-width="3"') + shoes(shoe);
  }
  const cuff = clay(mix(bottom, '#ffffff', 0.1));
  return `<rect x="-36" y="-84" width="32" height="74" rx="15" fill="${clay(bottom)}"/><rect x="4" y="-84" width="32" height="74" rx="15" fill="${clay(bottom)}"/>`
    + `<rect x="-39" y="-34" width="38" height="16" rx="8" fill="${cuff}"/><rect x="1" y="-34" width="38" height="16" rx="8" fill="${cuff}"/>` + shoes(shoe);
}

const shoes = (color) => `<ellipse cx="-21" cy="-10" rx="26" ry="14" fill="${clay(color)}"/><ellipse cx="21" cy="-10" rx="26" ry="14" fill="${clay(color)}"/>`
  + path('M-44 -4 H-1 M1 -4 H44', `stroke="${mix(color, '#000000', 0.15)}" stroke-width="3" stroke-linecap="round"`);

function collar({ scarf, tie, aodai, top }) {
  const red = clay('#E0473C');
  const darkRed = clay('#d23a30');
  if (scarf) return path('M-26 -156 L0 -138 L26 -156 Z', `fill="${red}"`) + path('M-6 -140 L-16 -104 L-2 -110 Z', `fill="${darkRed}"`) + path('M6 -140 L14 -102 L2 -110 Z', `fill="${darkRed}"`) + `<circle cy="-140" r="8" fill="${red}"/>`;
  if (tie) return path('M-24 -157 L0 -142 L-6 -134 L-28 -150 Z M24 -157 L0 -142 L6 -134 L28 -150 Z', `fill="${clay('#ffffff')}"`) + path('M-6 -144 H6 L4 -136 L9 -100 L0 -90 L-9 -100 L-4 -136 Z', `fill="${clay('#14315E')}"`) + '<rect x="-8" y="-122" width="16" height="3.5" rx="1.5" fill="#F2A623"/>';
  return aodai ? `<rect x="-14" y="-166" width="28" height="14" rx="6" fill="${clay(top)}"/>` : '';
}

const hand = (x, y, skin, part = '') => `<circle ${part && `data-part="${part}-hand"`} cx="${x}" cy="${y}" r="12" fill="${clay(skin)}"/>`;

// Chỉ những dáng hướng về một phía mới lật theo chỗ ngồi, còn lại bạn nào cũng thuận tay phải.
const sidedPoses = ['point_left', 'point_right', 'whisper', 'drop'];
const isFlipped = ({ pose, side }) => side < 0 && sidedPoses.includes(pose);
const movingHands = {
  raise: ['', 'wavehand'], scratch: ['', 'scratch-hand'], tap: ['', 'tap-hand'], wipe: ['', 'wipe-hand'], write: ['', 'write-hand'], doodle: ['', 'write-hand'],
  clap: ['clap-left', 'clap-right'], fidget: ['fidget-left', 'fidget-right'],
};
const pen = path('M18 -100 L34 -134', 'stroke="#F2A623" stroke-width="6" stroke-linecap="round"');
const pens = { write: pen, doodle: pen, tap: path('M22 -104 L42 -140', 'stroke="#F2A623" stroke-width="6" stroke-linecap="round"') };

function arms(look) {
  const { pose, top, skin } = look;
  const pair = poses[pose] ?? restingArms;
  const { left, right } = isFlipped(look) ? { left: mirrored(pair.right), right: mirrored(pair.left) } : pair;
  const [leftMotion, rightMotion] = movingHands[pose] ?? ['', ''];
  const draw = ([d, x, y], part, motion, held = '') => `<g class="${motion}" data-part="${part}">${arm(d, top, part)}${held}${hand(x, y, skin, part)}</g>`;
  const sheet = ['write', 'doodle'].includes(pose) ? '<rect x="-34" y="-100" width="62" height="12" rx="4" fill="#fff"/>' : '';
  return sheet + draw(left, 'left', leftMotion) + draw(right, 'right', rightMotion, pens[pose]);
}

const screen = '<rect x="-18" y="-128" width="36" height="24" rx="6" fill="#14315E"/><rect x="-14" y="-125" width="28" height="18" rx="4" fill="#8ec5ff"/>';
const finger = (x, y, turn, skin) => `<rect x="${x - 6}" y="${y - 27}" width="12" height="28" rx="6" fill="${clay(skin)}" transform="rotate(${turn} ${x} ${y})"/>`;

function heldThing(look) {
  const { pose, skin } = look;
  const flip = isFlipped(look) ? -1 : 1;
  if (pose === 'phone') return `<ellipse cx="0" cy="-150" rx="48" ry="40" fill="url(#glow)"/>${screen}`;
  if (pose === 'low') return '<rect x="-15" y="-119" width="30" height="26" rx="6" fill="#14315E"/><rect x="-11" y="-119" width="22" height="4" rx="2" fill="#8ec5ff"/>';
  if (pose === 'film') return `<g transform="translate(24 -84) rotate(6)"><rect x="-13" y="-140" width="26" height="42" rx="6" fill="#14315E"/><circle cx="-5" cy="-132" r="3.4" fill="#8ec5ff"/></g>`;
  if (pose === 'thumb') return finger(56, -156, 0, skin);
  if (pose === 'point_left' || pose === 'point_right') return finger(97 * flip * (pose === 'point_left' ? -1 : 1), -153, 72 * flip * (pose === 'point_left' ? -1 : 1), skin);
  if (pose === 'watch') return '<rect x="-23" y="-132" width="11" height="27" rx="4" fill="#14315E" transform="rotate(-8 -18 -118)"/><circle cx="-18" cy="-119" r="10" fill="#fff" stroke="#F2A623" stroke-width="4"/>';
  if (pose === 'drop') return `<g transform="scale(${flip} 1)"><g class="falling-pen">${path('M92 -112 L108 -84', 'stroke="#F2A623" stroke-width="6" stroke-linecap="round"')}</g></g>`;
  if (pose === 'book') return `<g transform="rotate(-12 -20 -118)"><rect x="-50" y="-140" width="56" height="40" rx="6" fill="${clay('#2F6FE0')}"/><rect x="-46" y="-136" width="6" height="32" rx="3" fill="#fff" opacity=".5"/></g>${hand(-22, -112, skin)}`;
  return '';
}

function hairBack({ long, hair }) {
  return long ? `<g class="hair-back" data-part="hair">${path('M-64 -214 Q-80 -140 -58 -112 Q-30 -100 0 -106 Q30 -100 58 -112 Q80 -140 64 -214 Z', `fill="${clay(hair)}"`)}</g>` : '';
}

function hairFront({ long, bun, hair }) {
  const top = long || bun ? 'M-64 -204 Q-68 -276 0 -276 Q68 -276 64 -204 Q58 -238 22 -248 Q-6 -228 -64 -204 Z' : 'M-63 -206 Q-68 -278 0 -276 Q66 -276 63 -206 Q52 -236 20 -244 Q4 -232 -12 -240 Q-36 -232 -63 -206 Z';
  return (bun ? `<circle cx="0" cy="-278" r="20" fill="${clay(hair)}"/>` : '') + path(top, `fill="${clay(hair)}"`)
    + path('M-34 -258 Q-4 -270 26 -262', 'stroke="#fff" stroke-opacity=".3" stroke-width="7" fill="none" stroke-linecap="round"');
}

// Chân mày: [y phía mũi, độ cong giữa, y phía thái dương], miệng là đường vẽ.
// Phía mũi cao hơn là buồn hay lo, thấp hơn là cáu. Giữ đúng chiều này thì nhìn từ xa mới không lẫn.
export const faces = {
  calm: { brow: [-224, -5, 0], mouth: 'M-7 -184 q7 6 14 0' },
  happy: { brow: [-228, -8, 0], mouth: 'M-13 -187 q13 14 26 0' },
  laugh: { brow: [-229, -9, 0], mouth: 'M-15 -189 q15 25 30 0 z', isOpen: true, eyes: 'closed' },
  worried: { brow: [-230, -3, 6], mouth: 'M-9 -180 q4 -6 9 0 q5 6 9 0' },
  afraid: { brow: [-236, -2, 10], mouth: 'M-11 -178 q5 -8 11 0 q6 8 11 0', eyes: 'wide' },
  sad: { brow: [-235, 0, 14], mouth: 'M-11 -175 q11 -12 22 0', eyes: 'low' },
  weepy: { brow: [-235, 0, 14], mouth: 'M-12 -174 q12 -14 24 0', eyes: 'closed' },
  angry: { brow: [-212, -1, -14], mouth: 'M-11 -177 q11 -10 22 0', browWidth: 6.5 },
  sulky: { brow: [-222, -1, 2], mouth: 'M-7 -180 q7 -5 14 0', eyes: 'half' },
  shy: { brow: [-228, -5, 5], mouth: 'M-6 -181 q3 -4 6 0 q3 4 6 0', eyes: 'low', isBlushing: true },
  sleepy: { brow: [-222, -3, 1], mouth: 'M-5 -181 h10', eyes: 'closed' },
  tired: { brow: [-230, -1, 8], mouth: 'M-5 -179 a5 5 0 1 0 10 0 a5 5 0 1 0 -10 0', isOpen: true, eyes: 'closed' },
  yawn: { brow: [-233, -6, 2], mouth: 'M-10 -180 a10 12 0 1 0 20 0 a10 12 0 1 0 -20 0', isOpen: true, eyes: 'closed' },
  surprised: { brow: [-236, -8, 0], mouth: 'M-7 -181 a7 8 0 1 0 14 0 a7 8 0 1 0 -14 0', isOpen: true, eyes: 'wide' },
};
const eyeSizes = { open: [7.5, 9.5, -204], wide: [9, 12, -204], low: [7.5, 7, -199], half: [7.5, 7.5, -202] };
// Tay làm gì thì mắt nhìn theo việc đó.
const poseDrops = { write: 9, doodle: 6, book: 9, low: 12, phone: 9, watch: 11 };

const tears = '<g class="tears" fill="#5fb0ff"><path d="M-32 -196 q-12 18 0 25 q12 -7 0 -25z"/><path d="M32 -196 q-12 18 0 25 q12 -7 0 -25z"/></g>';

function face({ mood = 'calm', look = 0, turn = 0, drop = 0, side = 1, hasTears, hair, lash, glasses, earring }) {
  const { brow: [start, bend, end], mouth, isOpen, isBlushing, browWidth = 5, eyes = drop >= 9 ? 'low' : 'open' } = faces[mood];
  const [shiftX, eyeShift] = [turn * side, look * side];
  let drawn = '';
  for (const at of [-1, 1]) {
    const x = at * 21 + eyeShift;
    if (eyes === 'closed') drawn += path(`M${x - 9} -203 q9 ${mood === 'laugh' ? -9 : 6} 18 0`, 'stroke="#1d1a2a" stroke-width="4" fill="none" stroke-linecap="round"');
    else {
      const [rx, ry, y] = eyeSizes[eyes];
      drawn += `<g class="eye"><ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="#1d1a2a"/><circle cx="${x + 2.5}" cy="${y - 4}" r="2.6" fill="#fff"/></g>`;
    }
    // Mắt cụp hay nhắm buồn thì mi cũng rủ xuống, nếu không trông như đang giận.
    const lashes = ['low', 'half', 'closed'].includes(eyes) ? `M${x + at * 6} -201 l${at * 8} 3 M${x + at * 5} -196 l${at * 7} 5` : `M${x + at * 6} -210 l${at * 7} -5 M${x + at * 7} -205 l${at * 8} -1`;
    if (lash) drawn += path(lashes, 'stroke="#1d1a2a" stroke-width="2.6" stroke-linecap="round"');
    drawn += path(`M${at * 12} ${start} q${at * 10} ${bend} ${at * 20} ${end}`, `data-part="brow${at}" stroke="${mix(hair, '#000000', 0.2)}" stroke-width="${browWidth}" fill="none" stroke-linecap="round"`);
    // Má phía đang quay tới bị khuất dần sau mép mặt.
    const cheek = at * (36 - Math.max(0, at * shiftX) * 0.9);
    drawn += `<ellipse cx="${cheek}" cy="-186" rx="14" ry="9" fill="url(#blush)"/>`.repeat(isBlushing ? 3 : 1);
  }
  drawn += `<g class="mouth">${path(mouth, `stroke="#8a3b2e" stroke-width="3.6" fill="${isOpen ? '#8a3b2e' : 'none'}" stroke-linecap="round" stroke-linejoin="round"`)}</g>`;
  if (glasses) drawn += `<g fill="none" stroke="#14315E" stroke-width="3.2"><circle cx="${-21 + eyeShift}" cy="-204" r="15"/><circle cx="${21 + eyeShift}" cy="-204" r="15"/><path d="M${-6 + eyeShift} -206 Q${eyeShift} -210 ${6 + eyeShift} -206 M${-36 + eyeShift} -206 L${-58 - shiftX} ${-210 - drop} M${36 + eyeShift} -206 L${58 - shiftX} ${-210 - drop}"/></g>`;
  if (hasTears) drawn += tears;
  const rings = earring ? '<circle cx="-62" cy="-190" r="5" fill="none" stroke="#F2A623" stroke-width="3"/><circle cx="62" cy="-190" r="5" fill="none" stroke="#F2A623" stroke-width="3"/>' : '';
  return `<g class="face" data-part="gaze"><g data-part="face" style="transform:translate(${shiftX}px,${drop}px)">${drawn}</g></g>${rings}`;
}

export function doll(options) {
  const look = { top: '#fbfbf7', bottom: '#2b3f6b', shoe: '#f3e6cf', pose: '', ...options };
  look.drop ??= poseDrops[look.pose];
  const { skin, top, aodai, pose, isFlushed } = look;
  const body = path('M-48 -156 Q-58 -154 -58 -132 L-54 -86 Q-52 -74 -40 -74 H40 Q52 -74 54 -86 L58 -132 Q58 -154 48 -156 Z', `fill="${clay(top)}"`);
  const hem = aodai ? '' : `<rect x="-54" y="-92" width="108" height="20" rx="10" fill="${clay(mix(top, '#000000', 0.05))}"/><rect x="-54" y="-92" width="108" height="20" rx="10" fill="url(#rib)"/>`;
  const head = `<rect x="-11" y="-170" width="22" height="18" rx="6" fill="${clay(skin)}"/><g class="head" data-part="head">`
    + `<circle cx="-60" cy="-206" r="11" fill="${clay(skin)}"/><circle cx="60" cy="-206" r="11" fill="${clay(skin)}"/><ellipse cx="0" cy="-212" rx="62" ry="57" fill="${clay(skin)}"/>`
    + (isFlushed ? '<ellipse cx="0" cy="-196" rx="56" ry="36" fill="url(#flush)"/>' : '') + hairFront(look) + face(look) + (['low', 'phone'].includes(pose) ? '<ellipse cx="0" cy="-172" rx="46" ry="24" fill="url(#glow)"/>' : '') + '</g>';
  const front = arms(look) + heldThing(look);
  const isHandOverFace = ['cover', 'chin', 'film', 'scratch', 'wipe', 'facepalm', 'whisper', 'yawn', 'doodle', 'scared'].includes(pose);
  return `<ellipse cx="0" cy="2" rx="78" ry="14" fill="url(#shadow)"/>${hairBack(look)}${legs(look)}${body}${hem}${collar(look)}`
    + (isHandOverFace ? head + front : front + head);
}

export const place = (options, x, y, scale, className = 'bob', delay = 0) =>
  `<g transform="translate(${x} ${y}) scale(${scale})"><g class="${className}" style="animation-delay:${delay}s">${doll(options)}</g></g>`;

export const portrait = (options) =>
  `<svg viewBox="-75 -292 150 170" aria-hidden="true">${doll({ ...options, pose: options.pose === 'raise' ? '' : options.pose })}</svg>`;
