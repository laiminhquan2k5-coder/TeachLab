// Mặt bằng lớp nhìn từ trên xuống, đơn vị mét. x sang phải, z về phía giáo viên.
export const layout = { deskColumns: [-1.5, 0, 1.5], rowDepths: [0, -1.45, -2.9], seatOffset: 0.28 };
export const HALF_WIDTH = 4;
export const DOOR = { center: -2.3, width: 1.15 };
// Tính từ tâm mặt bàn. Khe giữa bàn và ghế là chỗ học sinh đứng lên và đi men ra lối đi.
export const DESK = { halfWidth: 0.56, front: 0.22, back: -0.22, gap: -0.29, seat: -0.46, benchFront: -0.36, benchBack: -0.64 };

const WALK_SPEED = 2;
const RISE_SECONDS = 0.4;
const BODY_RADIUS = 0.16;
const PERSONAL_SPACE = 0.6;
const LONGEST_WAIT = 12;
const ROUNDING = 1e-6;
const APPROACH_Z = 0.79;
const STEP_BACK_Z = 0.46;
const BOARD = { z: 0.72, halfWidth: 1.39, facing: 1.2 };

const { deskColumns, rowDepths, seatOffset } = layout;
const outside = { x: HALF_WIDTH + 0.7, z: DOOR.center + 0.4 };
const boardSpots = Array.from({ length: 9 }, (_, index) => ({ x: (index - 4) / 4 * BOARD.halfWidth, z: BOARD.z }));

const obstacles = [
  ...deskColumns.flatMap((x) => rowDepths.map((z) => (
    { fromX: x - DESK.halfWidth, toX: x + DESK.halfWidth, fromZ: z + DESK.benchBack, toZ: z + DESK.front }))),
  { fromX: HALF_WIDTH, toX: HALF_WIDTH + 0.12, fromZ: -5, toZ: DOOR.center - DOOR.width / 2 },
  { fromX: HALF_WIDTH, toX: HALF_WIDTH + 0.12, fromZ: DOOR.center + DOOR.width / 2, toZ: 5 },
];

const middles = (values) => values.slice(1).map((value, index) => (value + values[index]) / 2);
const aisles = [deskColumns[0] - 0.95, ...middles(deskColumns), deskColumns.at(-1) + 0.95];
const crossings = [rowDepths[0] + 0.5, ...middles(rowDepths).map((z) => z + (DESK.front + DESK.benchBack) / 2)];
const corners = [...aisles.flatMap((x) => crossings.map((z) => ({ x, z }))), { x: HALF_WIDTH, z: DOOR.center }];

const distance = (from, to) => Math.hypot(to.x - from.x, to.z - from.z);
const lengthOf = (points) => points.slice(1).reduce((sum, point, index) => sum + distance(points[index], point), 0);

// Đoạn thẳng có chạm một ô chữ nhật (đã nới thêm bề ngang của người) hay không.
function touches(from, to, { fromX, toX, fromZ, toZ }) {
  let enter = 0;
  let leave = 1;
  for (const [start, move, low, high] of [[from.x, to.x - from.x, fromX, toX], [from.z, to.z - from.z, fromZ, toZ]]) {
    const near = low - BODY_RADIUS;
    const far = high + BODY_RADIUS;
    if (move === 0) {
      if (start <= near + ROUNDING || start >= far - ROUNDING) return false;
      continue;
    }
    const [first, last] = [(near - start) / move, (far - start) / move].sort((a, b) => a - b);
    enter = Math.max(enter, first);
    leave = Math.min(leave, last);
  }
  return leave - enter > ROUNDING;
}

const isClear = (from, to) => !obstacles.some((obstacle) => touches(from, to, obstacle));
export const isAtDesk = (point) => !isClear(point, point);

// Đường ngắn nhất qua các góc lối đi, theo thuật toán Dijkstra.
function findRoute(from, to) {
  const routes = [[from]];
  const waiting = new Set([...corners, to]);
  while (waiting.size > 0) {
    const steps = routes.flatMap((route) => [...waiting].filter((point) => isClear(route.at(-1), point)).map((point) => [...route, point]));
    const nearest = steps.reduce((best, route) => (lengthOf(route) < lengthOf(best) ? route : best));
    if (nearest.at(-1) === to) return nearest;
    routes.push(nearest);
    waiting.delete(nearest.at(-1));
  }
}

function planPoints(from, to, home) {
  const inGap = ({ x }) => ({ x, z: home.stand.z });
  if (isAtDesk(from) && isAtDesk(to)) return [from, inGap(from), inGap(to), to];
  if (!isAtDesk(from) && !isAtDesk(to)) return findRoute(from, to);
  const options = home.exits.map((exit) =>
    (isAtDesk(from) ? [from, inGap(from), ...findRoute(exit, to)] : [...findRoute(from, exit), inGap(to), to]));
  return options.reduce((best, option) => (lengthOf(option) < lengthOf(best) ? option : best));
}

function planLegs(points, facesTeacher) {
  return points.slice(1).map((to, index) => ({ from: points[index], to })).filter(({ from, to }) => distance(from, to) > 0.001)
    .map(({ from, to }) => {
      const isRising = from.x === to.x && isAtDesk(from) && isAtDesk(to);
      const isInGap = from.z === to.z && (isAtDesk(from) || isAtDesk(to));
      return {
        from,
        to,
        isRising,
        seconds: isRising ? RISE_SECONDS * distance(from, to) / (DESK.gap - DESK.seat) : distance(from, to) / WALK_SPEED,
        heading: facesTeacher || isRising || isInGap ? 0 : Math.atan2(to.x - from.x, to.z - from.z),
      };
    });
}

function legAt(legs, seconds) {
  if (seconds < 0) return undefined;
  let left = seconds;
  for (const leg of legs) {
    if (left < leg.seconds) return { ...leg, share: left / leg.seconds };
    left -= leg.seconds;
  }
  return undefined;
}

const pointOn = ({ from, to, share }) => ({ x: from.x + (to.x - from.x) * share, z: from.z + (to.z - from.z) * share });

function staysApart(legs, wait, other) {
  const total = wait + legs.reduce((sum, { seconds }) => sum + seconds, 0);
  for (let time = wait; time < total; time += 0.1) {
    const mine = legAt(legs, time - wait);
    const theirs = legAt(other.legs, other.seconds + time);
    if (mine && theirs && distance(pointOn(mine), pointOn(theirs)) < PERSONAL_SPACE) return false;
  }
  return true;
}

function createWalker([column, row, side]) {
  const x = deskColumns[column] + side * seatOffset;
  const z = rowDepths[row];
  const seat = { x, z: z + DESK.seat };
  const exits = [-1, 1].filter((exitSide) => side !== -exitSide)
    .map((exitSide) => ({ x: aisles[column + (exitSide + 1) / 2], z: z + DESK.gap }));
  // `seconds` âm là đang chờ tới lượt đi.
  return { home: { seat, stand: { x, z: z + DESK.gap }, exits }, place: 'seat', position: seat, legs: [], seconds: 0, heading: 0, facing: 0 };
}

function motionOf({ legs, seconds, place }) {
  if (legs.length === 0) return 'arrived';
  if (seconds < 0) return 'waiting';
  if (!legAt(legs, seconds)?.isRising) return 'walking';
  return place === 'seat' ? 'sitting' : 'rising';
}

// Nơi đến: seat ngồi, desk đứng tại bàn, front bước lên phía giáo viên, back lùi lại, board cạnh bảng, outside ngoài hành lang.
export function createFloor(seats) {
  const walkers = new Map(Object.entries(seats).map(([id, seat]) => [id, createWalker(seat)]));

  function findBoardSpot(walker) {
    const taken = [...walkers.values()].filter(({ place }) => place === 'board').map(({ goal }) => goal);
    return boardSpots.filter((spot) => !taken.includes(spot)).sort((a, b) =>
      Math.abs(b.x) - Math.abs(a.x) || Math.abs(a.x - walker.position.x) - Math.abs(b.x - walker.position.x))[0];
  }

  function goalOf(walker, place) {
    const { seat, stand } = walker.home;
    if (place === 'board') return findBoardSpot(walker);
    return { seat, desk: stand, front: { x: seat.x, z: APPROACH_Z }, back: { x: seat.x, z: STEP_BACK_Z }, outside }[place];
  }

  // Đường hẹp nên ai đi sau đợi vài nhịp để không chen vào người đang đi.
  function findWait(walker, legs) {
    const others = [...walkers.values()].filter((other) => other !== walker && other.legs.length > 0);
    for (let wait = 0; wait < LONGEST_WAIT; wait += 0.1) {
      if (others.every((other) => staysApart(legs, wait, other))) return wait;
    }
    return 0;
  }

  return {
    send(id, wanted) {
      const walker = walkers.get(id);
      const isUpFront = ['front', 'back'].includes(walker.place);
      // Em đang bước tới mà đổi sang đứng thì dừng luôn ở đó, không quay về bàn.
      if (wanted === 'desk' && isUpFront) return;
      const place = wanted === 'back' && !isUpFront ? 'desk' : wanted;
      if (place === walker.place) return;
      const goal = goalOf(walker, place);
      const legs = planLegs(planPoints(walker.position, goal, walker.home), place === 'back');
      const facing = place === 'board' ? -Math.sign(goal.x || 1) * BOARD.facing : 0;
      Object.assign(walker, { place, goal, legs, facing, seconds: -findWait(walker, legs) });
    },

    advance(seconds) {
      for (const walker of walkers.values()) {
        if (walker.legs.length === 0) continue;
        walker.seconds += seconds;
        if (walker.seconds < 0) continue;
        const leg = legAt(walker.legs, walker.seconds);
        if (leg) Object.assign(walker, { position: pointOn(leg), heading: leg.heading });
        else Object.assign(walker, { position: walker.goal, heading: walker.facing, legs: [] });
      }
    },

    whereIs(id) {
      const { position, heading, home, place } = walkers.get(id);
      const deskAhead = isAtDesk(position) ? home.stand.z - DESK.gap + DESK.back - position.z : Infinity;
      return { ...position, heading, place, seat: home.seat, deskAhead, motion: motionOf(walkers.get(id)), isPresent: position !== outside };
    },
  };
}
