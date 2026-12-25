// Tranh minh hoạ ngoài phòng luyện: ba lớp của ba cấp học, bối cảnh từng tình huống, trang nhận xét.
import { place } from '../dolls.js';
import { speakTo } from '../engine/templates.js';

const girl = { long: true, lash: true, skirt: true };
export const uniformOf = (grade) => (grade >= 10 ? { tie: true, shoe: '#2b3f6b' } : { scarf: grade >= 4 && grade <= 8 });

// Tên cấp học nằm đè lên góc trên bên trái, nên ở đó không vẽ gì: đầu các em thấp hơn y = 69, đồ trang trí bên trái cũng vậy.
const levelClasses = {
  1: {
    size: 0.66, uniform: {}, wall: '#ffe9b0', trim: '#ffd879', floor: '#e9c48d',
    looks: [{ skin: '#f5cfae', hair: '#3d2418', ...girl, bottom: '#E0473C', pose: 'raise', mood: 'happy' }, { skin: '#d9a47c', hair: '#1a120c', bottom: '#2F6FE0', mood: 'laugh' }, { skin: '#f4c9a4', hair: '#5a3220', bun: true, lash: true, skirt: true, bottom: '#E0473C', pose: 'book', mood: 'happy' }],
    decor: '<path d="M196 30 Q330 66 500 30" stroke="#fff" stroke-width="4" fill="none"/>' + Array.from({ length: 6 }, (_, i) => { const along = (i + 0.5) / 6; return `<path d="M${184 + along * 304} ${31 + 72 * along * (1 - along)} h34 l-17 29z" fill="${['#E0473C', '#2F6FE0', '#F2A623', '#22a06b'][i % 4]}"/>`; }).join(''),
  },
  2: {
    size: 0.72, uniform: { scarf: true }, wall: '#d6e6ff', trim: '#b4d0ff', floor: '#dcb884',
    looks: [{ skin: '#f0c098', hair: '#2a1b14', ...girl, pose: 'write', mood: 'calm' }, { skin: '#e9b48a', hair: '#24170f', pose: 'raise', mood: 'happy' }, { skin: '#f5cfae', hair: '#6b3a22', ...girl, glasses: true, mood: 'happy' }],
    decor: '<g transform="translate(172 26)"><rect width="312" height="132" rx="14" fill="url(#frame)"/><rect x="9" y="9" width="294" height="114" rx="9" fill="url(#board)"/><path d="M30 32 h120 M30 54 h190" stroke="#eafaf2" stroke-opacity=".75" stroke-width="7" stroke-linecap="round"/></g><rect x="-178" y="78" width="112" height="84" rx="12" fill="#fff" opacity=".7"/><rect x="-170" y="86" width="96" height="68" rx="7" fill="#8fb6fb"/>',
  },
  3: {
    size: 0.78, uniform: { tie: true, shoe: '#22355c' }, wall: '#2a4b8c', trim: '#1f3b73', floor: '#b98f5e',
    looks: [{ skin: '#f0c098', hair: '#2a1b14', ...girl, bottom: '#14315E', pose: 'crossed', mood: 'happy' }, { skin: '#d9a47c', hair: '#1a120c', bottom: '#14315E', pose: 'book', mood: 'calm' }, { skin: '#f5cfae', hair: '#6b3a22', ...girl, bottom: '#14315E', glasses: true, mood: 'happy' }],
    decor: '<g fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="4"><circle cx="-120" cy="120" r="42"/><path d="M-162 120 h84 M-120 78 v84 M-151 93 q31 20 62 0 M-151 147 q31 -20 62 0"/></g><path d="M236 62 l46 -20 l36 14 l62 -34 M356 20 l25 1 l-3 25" stroke="#F2A623" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" fill="none"/>',
  },
};

export function levelPicture(level) {
  const { size, uniform, wall, trim, floor, looks, decor } = levelClasses[level];
  const band = (y, height, fill) => `<rect x="-900" y="${y}" width="2280" height="${height}" fill="${fill}"/>`;
  return `<svg viewBox="0 0 480 300" preserveAspectRatio="xMaxYMax meet" overflow="visible" aria-hidden="true">${band(-500, 800, wall)}${band(168, 70, trim)}${band(238, 80, floor)}${band(236, 6, 'rgb(255 255 255 / .5)')}${decor}`
    + looks.map((look, i) => place({ ...uniform, ...look }, 166 + i * 92, 286, size, 'bob', -i * 0.9)).join('') + '</svg>';
}

// Dáng của học sinh và bạn cùng bàn lúc tình huống bắt đầu.
const openingLooks = {
  'DH-01': [{ mood: 'happy', pose: 'raise' }, { mood: 'happy' }], 'DH-04': [{ mood: 'shy', isFlushed: true }, { mood: 'laugh' }],
  'GD-01': [{ mood: 'angry', pose: 'crossed', isFlushed: true }, { mood: 'worried', look: -8 }], 'GD-07': [{ mood: 'angry', pose: 'phone' }, { mood: 'surprised', look: -8 }],
  'C1-DH': [{ mood: 'worried', pose: 'crossed', isFlushed: true }, { mood: 'worried', look: -8 }], 'C1-GD': [{ mood: 'sad', isFlushed: true }, { mood: 'sad', look: -8 }],
  'C3-DH': [{ mood: 'calm', pose: 'shrug' }, { mood: 'worried', look: -8 }], 'C3-GD': [{ mood: 'sleepy', pose: 'chin' }, { mood: 'worried', look: -8 }],
};
export const openingLook = ({ id, students: [student] }) => ({ ...student.doll, ...openingLooks[id][0] });

// Chữ nằm trên đỉnh đầu các em. Thẻ nhỏ trên điện thoại chỉ hiện khoảng x từ 135 tới 325, nên chữ ở giữa khoảng đó.
// Tranh rộng có bong bóng lời thoại bên phải, nên chữ dồn về bên trái.
const CARD_CENTER = 230;
const chalkboard = (lines, isWide) => `<g transform="translate(${isWide ? 30 : CARD_CENTER - 188} 26)"><rect width="376" height="146" rx="16" fill="url(#frame)"/><rect x="10" y="10" width="356" height="126" rx="10" fill="url(#board)"/>${lines.map((line, i) => `<text ${isWide ? 'x="28"' : 'x="188" text-anchor="middle"'} y="${36 + i * 23}" font-family="Playwrite VN" font-size="${(isWide ? [17, 11.5] : [15, 10])[i]}" fill="#effbf4" opacity="${i === 0 ? 1 : 0.8}">${line}</text>`).join('')}</g>`;
const bigWindow = (isWide) => `<g transform="translate(${isWide ? 274 : 334} 18)"><rect width="190" height="164" rx="14" fill="url(#frame)"/><rect x="10" y="10" width="170" height="144" rx="8" fill="url(#bgsky)"/><circle cx="138" cy="48" r="17" fill="#ffe08a"/><path d="M10 132 q42 -42 84 -16 t86 -8 V146 a8 8 0 0 1 -8 8 H18 a8 8 0 0 1 -8 -8Z" fill="#a9d8a2"/><path d="M95 10 V154 M10 82 H180" stroke="#e6c48f" stroke-width="7"/><path d="M-8 4 q36 70 0 160 h30 q22 -84 0 -160Z M198 4 q-36 70 0 160 h-30 q-22 -84 0 -160Z" fill="#E0473C" opacity=".85"/></g>`;
const poster = (lines, isWide) => `<g transform="translate(${isWide ? 58 : CARD_CENTER - 86} 30)"><rect width="172" height="104" rx="12" fill="#fff"/><rect width="172" height="30" rx="12" fill="#E0473C"/><rect y="18" width="172" height="12" fill="#E0473C"/><text x="86" y="21" text-anchor="middle" font-family="Baloo 2" font-weight="700" font-size="14" fill="#fff">${lines[0]}</text><path d="M18 52 h120 M18 70 h96 M18 88 h108" stroke="#cfdcf3" stroke-width="7" stroke-linecap="round"/></g>`;

export function situationPicture(situation, { isWide = false } = {}) {
  const { group, grade, boardLines, students: [student] } = situation;
  const [look, partnerLook] = openingLooks[situation.id];
  const isTeaching = group === 'DH';
  const wall = isTeaching ? ['#dceaff', '#bfd6ff'] : ['#fff0cb', '#ffdc97'];
  const size = grade <= 5 ? 0.86 : grade >= 10 ? 1 : 0.94;
  const frame = isWide ? 'viewBox="0 10 560 320" preserveAspectRatio="xMidYMax meet" overflow="visible"' : 'viewBox="20 14 420 316" preserveAspectRatio="xMidYMax slice"';
  const band = (y, height, fill) => `<rect x="-900" y="${y}" width="2360" height="${height}" fill="${fill}"/>`;
  return `<svg ${frame} aria-hidden="true">${band(-200, 530, wall[0])}${band(196, 134, wall[1])}${band(192, 7, 'rgb(255 255 255 / .8)')}
    ${isTeaching ? chalkboard(boardLines.slice(0, 2), isWide) : bigWindow(isWide) + poster(boardLines, isWide)}
    ${place({ ...student.partner.doll, ...partnerLook }, 376, 372, size * 0.94, 'bob', -1.4)}${place({ ...student.doll, ...look }, 208, 376, size, 'bob')}
    <rect x="52" y="296" width="456" height="60" fill="#c99556"/><rect x="36" y="282" width="488" height="24" rx="11" fill="url(#desk)"/><rect x="286" y="274" width="74" height="10" rx="4" fill="#fff"/><rect x="396" y="270" width="80" height="14" rx="5" fill="#2F6FE0"/><rect x="402" y="260" width="68" height="11" rx="4" fill="#F2A623"/></svg>`;
}

export const openingLine = ({ opening: [{ line }] }, address) => speakTo(line, address);

export function verdictPicture({ students: [student] }, isResolved) {
  const [mood, partnerMood] = isResolved ? [{ mood: 'happy', pose: 'raise' }, { mood: 'laugh' }] : [{ mood: 'sad', pose: 'crossed' }, { mood: 'worried', look: -8 }];
  return `<svg viewBox="0 0 330 250" aria-hidden="true"><ellipse cx="170" cy="236" rx="150" ry="18" fill="#000" opacity=".12"/>${place({ ...student.partner.doll, ...partnerMood }, 236, 236, 0.78, 'bob', -1.2)}${place({ ...student.doll, ...mood }, 110, 238, 0.84, 'bob')}</svg>`;
}
