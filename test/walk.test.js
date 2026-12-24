import assert from 'node:assert/strict';
import { test } from 'node:test';
import { scenarios } from '../public/content/scenarios.js';
import { createFloor, DESK, DOOR, HALF_WIDTH, layout } from '../public/walk.js';

const FRAME_SECONDS = 1 / 30;
const LONGEST_FRAME = 2 * FRAME_SECONDS + 1e-9;
const seatsOf = (scenario) => Object.fromEntries(scenario.students.map(({ id, seat }) => [id, seat]));
const seats = seatsOf(scenarios['lop-8a3']);
const ids = Object.keys(seats);
const gapBetween = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

const furniture = layout.deskColumns.flatMap((x) => layout.rowDepths.flatMap((z) => [[DESK.back, DESK.front], [DESK.benchBack, DESK.benchFront]]
  .map(([fromZ, toZ]) => ({ fromX: x - DESK.halfWidth, toX: x + DESK.halfWidth, fromZ: z + fromZ, toZ: z + toZ }))));
const isInside = ({ x, z }, { fromX, toX, fromZ, toZ }) => x > fromX && x < toX && z > fromZ && z < toZ;

// Đi từng khung hình cho tới khi mọi em tới nơi, không em nào nhảy cóc, xuyên bàn hay xuyên tường.
function walkToEnd(floor, names, onFrame = () => {}) {
  for (let frame = 0; frame < 900; frame += 1) {
    if (names.every((id) => floor.whereIs(id).motion === 'arrived')) return;
    const before = names.map((id) => floor.whereIs(id));
    floor.advance(FRAME_SECONDS);
    names.forEach((id, index) => {
      const now = floor.whereIs(id);
      assert.ok(gapBetween(before[index], now) <= LONGEST_FRAME, `${id} nhảy cóc`);
      if (now.motion !== 'walking') return;
      assert.ok(!furniture.some((box) => isInside(now, box)), `${id} xuyên bàn ở ${now.x}, ${now.z}`);
      assert.ok(Math.abs(now.x) < HALF_WIDTH || Math.abs(now.z - DOOR.center) < DOOR.width / 2, `${id} xuyên tường ở ${now.x}, ${now.z}`);
    });
    onFrame(frame * FRAME_SECONDS);
  }
  assert.fail('30 giây chưa tới nơi');
}

function assertSeated(floor, id) {
  const [column, row, side] = seats[id];
  const { x, z, heading, isPresent } = floor.whereIs(id);
  assert.deepEqual({ x, z, heading, isPresent },
    { x: layout.deskColumns[column] + side * layout.seatOffset, z: layout.rowDepths[row] + DESK.seat, heading: 0, isPresent: true }, id);
}

test('em nào cũng tới được mọi nơi rồi về đúng chỗ, không xuyên bàn', () => {
  for (const id of ids) {
    for (const place of ['desk', 'front', 'board', 'outside']) {
      const floor = createFloor(seats);
      floor.send(id, place);
      walkToEnd(floor, [id]);
      assert.notEqual(floor.whereIs(id).z, layout.rowDepths[seats[id][1]] + DESK.seat, `${id} chưa rời ghế`);
      floor.send(id, 'seat');
      walkToEnd(floor, [id]);
      assertSeated(floor, id);
    }
  }
});

test('đổi ý ở bất cứ đâu giữa đường vẫn về được chỗ', () => {
  let interruptions = 0;
  for (const id of ids) {
    for (const place of ['front', 'board', 'outside']) {
      for (let seconds = 0.1; seconds < 5; seconds += 0.13) {
        const floor = createFloor(seats);
        floor.send(id, place);
        for (let passed = 0; passed < seconds; passed += FRAME_SECONDS) floor.advance(FRAME_SECONDS);
        if (floor.whereIs(id).motion === 'arrived') break;
        floor.send(id, 'seat');
        walkToEnd(floor, [id]);
        assertSeated(floor, id);
        interruptions += 1;
      }
    }
  }
  assert.ok(interruptions > 300, `mới thử ${interruptions} lần đổi ý`);
});

test('ra khỏi lớp xong thì không còn hiện diện, gọi vào thì có lại', () => {
  const floor = createFloor(seats);
  floor.send('lan', 'outside');
  floor.advance(1);
  assert.equal(floor.whereIs('lan').isPresent, true);
  walkToEnd(floor, ['lan']);
  assert.equal(floor.whereIs('lan').isPresent, false);
  floor.send('lan', 'seat');
  floor.advance(1);
  assert.equal(floor.whereIs('lan').isPresent, true);
});

test('các em lên bảng đứng những chỗ khác nhau, hai em đầu đứng hai bên', () => {
  const floor = createFloor(seats);
  for (const id of ids) floor.send(id, 'board');
  walkToEnd(floor, ids);
  const spots = ids.map((id) => floor.whereIs(id));
  assert.ok(gapBetween(spots[0], spots[1]) > 2);
  for (const [index, spot] of spots.entries()) {
    for (const other of spots.slice(index + 1)) assert.ok(gapBetween(spot, other) > 0.3);
  }
});

test('Đức bước tới, đứng lại thì ở nguyên phía trước, lùi lại thì xa giáo viên hơn mà vẫn trước bàn', () => {
  const floor = createFloor(seatsOf(scenarios['lop-12a5']));
  floor.send('duc', 'front');
  floor.advance(Infinity);
  const near = floor.whereIs('duc');
  floor.send('duc', 'desk');
  floor.advance(1);
  assert.deepEqual(floor.whereIs('duc'), near);
  floor.send('duc', 'back');
  walkToEnd(floor, ['duc']);
  const { x, z, heading } = floor.whereIs('duc');
  assert.equal(x, near.x);
  assert.equal(heading, 0);
  assert.ok(z < near.z - 0.3 && z > DESK.front);
});

test('cả lớp 12A5 ra cửa lần lượt, không dồn cục, Đức ở lại', () => {
  const classSeats = seatsOf(scenarios['lop-12a5']);
  const floor = createFloor(classSeats);
  const leavers = Object.keys(classSeats).filter((id) => id !== 'duc');
  floor.send('duc', 'front');
  floor.advance(Infinity);
  const duc = floor.whereIs('duc');
  for (const id of leavers) floor.send(id, 'outside');
  const goneAt = new Map();
  let closest = Infinity;
  walkToEnd(floor, leavers, (seconds) => {
    const walking = leavers.map((id) => ({ id, ...floor.whereIs(id) }));
    for (const { id } of walking.filter(({ isPresent }) => !isPresent)) if (!goneAt.has(id)) goneAt.set(id, seconds);
    const moving = walking.filter(({ motion }) => motion === 'walking');
    for (const [index, one] of moving.entries()) for (const other of moving.slice(index + 1)) closest = Math.min(closest, gapBetween(one, other));
  });
  const times = [...goneAt.values()].sort((a, b) => a - b);
  assert.equal(times.length, 8);
  assert.ok(times.at(-1) < 10, `mất ${times.at(-1)} giây`);
  times.slice(1).forEach((time, index) => assert.ok(time - times[index] > 0.2, 'hai em ra cửa cùng lúc'));
  assert.ok(closest > 0.45 && closest < Infinity, `hai em chỉ cách nhau ${closest} m`);
  assert.deepEqual(floor.whereIs('duc'), duc);
});
