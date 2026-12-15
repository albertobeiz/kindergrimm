// The simulation only knows about square tiles and seconds. A file occupies
// its destination as soon as it starts travelling, so two lines can merge.
export const equipment = {
  counter: {
    name: 'Ventanilla',
    price: 60,
    delay: 3.8,
    help: 'Recibe solicitudes y prepara las carpetas rojas.',
  },
  belt: {
    name: 'Cinta',
    price: 5,
    delay: 0,
    help: 'Arrastra para unir puestos. El sentido se calcula solo.',
  },
  press: { name: 'Sello', price: 80, delay: 4.4, help: 'Sella cada solicitud antes de enviarla al archivo.' },
  archive: {
    name: 'Archivo',
    price: 50,
    delay: 1.7,
    help: 'Guarda cada licencia sellada y cobra 5 monedas.',
  },
};
export const key = (x, z) => x + ',' + z;
export const directions = [
  [1, 0],
  [0, -1],
  [0, 1],
  [-1, 0],
];
export const bounds = { left: -5, right: 5, back: -3, front: 4 };
export const fixtures = new Set(['-5,-3', '-4,-3', '-3,-3', '-2,-3', '5,-3', '4,3', '5,3', '5,4', '-5,4']);
export function allowed(x, z) {
  return (
    Number.isInteger(x) &&
    Number.isInteger(z) &&
    x >= bounds.left &&
    x <= bounds.right &&
    z >= bounds.back &&
    z <= bounds.front &&
    !fixtures.has(key(x, z))
  );
}
export const orders = [
  { title: 'Licencias de piedra', goal: 12, unit: 'archivadas', reward: 60 },
  { title: 'Conecta dos ventanillas', goal: 2, unit: 'en servicio', reward: 80 },
  { title: 'Permisos de paraguas', goal: 18, unit: 'archivados', reward: 90 },
  { title: 'Conecta dos sellos', goal: 2, unit: 'en servicio', reward: 100 },
  { title: 'Gran censo de pelusas', goal: 40, unit: 'archivadas', reward: 150 },
];
const initial = [
  [-3, 1, 'counter'],
  [-2, 1],
  [-1, 1],
  [-1, 0],
  [-1, -1],
  [0, -1, 'press'],
  [1, -1],
  [2, -1],
  [2, 0],
  [2, 1],
  [3, 1],
  [4, 1, 'archive'],
];
const travel = 0.68;
export const deadline = 14;
export const workTime = (tile) => equipment[tile.kind].delay / tile.level;
export const stampPoint = 0.72;
export const upgradeCost = (tile) => Math.ceil(equipment[tile.kind].price * tile.level * 0.65);
export const value = (tile) =>
  equipment[tile.kind].price + (tile.level > 1 ? upgradeCost({ ...tile, level: 1 }) : 0);

function station(x, z, kind = 'belt') {
  return { x, z, kind, level: 1, job: null, laps: 0, served: 0 };
}

// Find a shortest path to each reachable destination. A desk is never a
// shortcut. Trunks may split or merge, but never feed back into themselves.
function wire(tiles, start, destinations, reserved = new Set()) {
  const routes = [],
    used = new Set();
  for (const cell of tiles) cell[start] = [];
  for (const source of tiles) {
    if (source.kind !== start) continue;
    const queue = [source],
      parent = new Map([[source, null]]);
    for (const cell of queue) {
      for (const next of cell.neighbours) {
        if (parent.has(next) || reserved.has(next)) continue;
        parent.set(next, cell);
        if (next.kind === 'belt') queue.push(next);
        if (!destinations.has(next)) continue;
        const path = [next];
        for (let a = cell; a; a = parent.get(a)) path.push(a);
        routes.push(path.reverse());
      }
    }
  }
  function loops(path) {
    // Removing the new edges from a cycle must leave an existing path
    // from a later vertex back to an earlier one.
    const earlier = new Set();
    for (const cell of path) {
      const downstream = new Set(cell[start]);
      for (const next of downstream) {
        if (earlier.has(next)) return true;
        for (const n of next[start]) downstream.add(n);
      }
      earlier.add(cell);
    }
    return false;
  }
  routes.sort((a, b) => a.length - b.length);
  for (const path of routes) {
    if (used.has(path[0]) && used.has(path.at(-1))) continue;
    if (loops(path)) continue;
    for (const [i, cell] of path.entries()) {
      used.add(cell);
      const next = path[i + 1];
      if (next && !cell[start].includes(next)) cell[start].push(next);
    }
  }
  return used;
}

export function office(snapshot) {
  const cells = new Map();
  const state = { time: 0, serial: 0, money: 150, done: 0, order: 0, base: 0, ...snapshot?.state };
  const events = [];
  if (snapshot) {
    for (const record of snapshot.tiles) {
      cells.set(key(record.x, record.z), { ...station(record.x, record.z, record.kind), ...record });
    }
  } else {
    for (const args of initial) cells.set(key(args[0], args[1]), station(...args));
  }
  const at = (x, z) => cells.get(key(x, z));
  const all = () => [...cells.values()];
  function connect() {
    const tiles = all();
    for (const cell of tiles) {
      cell.neighbours = directions.map(([dx, dz]) => at(cell.x + dx, cell.z + dz)).filter(Boolean);
    }
    const outputs = wire(tiles, 'press', new Set(tiles.filter((c) => c.kind === 'archive')));
    const reserved = new Set([...outputs].filter((c) => c.kind === 'belt'));
    const inputs = wire(
      tiles,
      'counter',
      new Set(tiles.filter((c) => c.kind === 'press' && c.press.length)),
      reserved,
    );
    // Drop stranded files instead of blocking the remaining network forever.
    for (const c of tiles) {
      c.online =
        c.kind === 'archive'
          ? outputs.has(c)
          : c.kind === 'belt'
            ? inputs.has(c) || outputs.has(c)
            : inputs.has(c);
      if (c.job && c.kind === 'belt' && !exits(c).length) c.job = null;
    }
  }
  function exits(c) {
    return c.kind === 'press' || c.job?.stamped ? c.press : c.counter;
  }
  function connected(c) {
    return c.online;
  }
  function progress() {
    if (state.order === 1 || state.order === 3) {
      const kind = state.order === 1 ? 'counter' : 'press';
      return all().filter((c) => c.kind === kind && connected(c)).length;
    }
    return state.order >= orders.length ? state.done : state.done - state.base;
  }
  function order() {
    const current = orders[state.order];
    if (!current || progress() < current.goal) return;
    state.money += current.reward;
    events.push({ type: 'reward', amount: current.reward });
    state.order++;
    state.base = state.done;
  }
  function edit(x, z, kind) {
    if (state.trial || !allowed(x, z)) return false;
    const c = at(x, z);
    if (kind === 'remove') {
      if (!c) return false;
      state.money += value(c);
      cells.delete(key(x, z));
    } else {
      if (c || !equipment[kind] || state.money < equipment[kind].price) return false;
      state.money -= equipment[kind].price;
      cells.set(key(x, z), station(x, z, kind));
    }
    connect();
    order();
    return true;
  }
  function upgrade(c) {
    if (state.trial || !c || c.kind === 'belt' || c.level >= 2 || state.money < upgradeCost(c)) return false;
    state.money -= upgradeCost(c);
    c.level++;
    return true;
  }
  function create(c) {
    return { id: ++state.serial, age: 0, x: c.x, z: c.z, stamped: false };
  }
  function startTrial() {
    if (state.trial || state.won || state.order < orders.length) return false;
    const desk = all().find((c) => c.kind === 'counter' && connected(c));
    if (!desk) return false;
    // Close the public queue for the final appointment. Hold ordinary
    // applications in place so retries measure the layout, not a random jam.
    const pending = [];
    for (const c of cells.values()) {
      if (c.job) pending.push([c.x, c.z, c.job]);
      c.job = null;
    }
    desk.job = create(desk);
    state.trial = { x: desk.x, z: desk.z, id: desk.job.id, elapsed: 0, pending };
    return true;
  }
  function finishTrial(type) {
    if (type === 'won') state.won = state.trial.elapsed;
    if (type) events.push({ type });
    for (const c of cells.values()) c.job = null;
    for (const [x, z, job] of state.trial.pending) at(x, z).job = job;
    state.trial = null;
  }
  connect();
  if (!snapshot) {
    for (const i of [10, 8, 5, 3, 1, 0]) {
      const c = at(...initial[i]);
      c.job = { ...create(c), age: i === 5 ? 2 : 0.25, stamped: i > 5 };
    }
  }

  // Settle ready stations oldest first. A blocked file waits on its own
  // tile. No update may carry the same file across two edges in one tick.
  function tick(dt) {
    state.time += dt;
    const trial = state.trial;
    if (trial) {
      trial.elapsed += dt;
      if (trial.elapsed > deadline + 1e-8) return finishTrial('timeout');
    }
    const ready = [];
    for (const c of cells.values()) {
      if (!trial && !c.job && c.kind === 'counter') c.job = create(c);
      const job = c.job;
      if (!job) continue;
      job.age += dt;
      const duration = workTime(c);
      const arrival = c.kind === 'counter' ? 0 : travel;
      if (c.kind === 'press' && !job.stamped && job.age >= arrival + duration * stampPoint) {
        job.stamped = true;
        events.push({ type: 'stamp', c });
      }
      if (job.age >= arrival + duration) ready.push(c);
    }
    ready.sort((a, b) => a.job.id - b.job.id);
    for (const c of ready) {
      const job = c.job;
      if (c.kind === 'archive') {
        c.job = null;
        c.served++;
        state.money += 5;
        state.done++;
        events.push({ type: 'filed', id: job.id, c });
        if (trial) finishTrial('won');
        order();
        continue;
      }
      const options = exits(c);
      for (let i = 0; i < options.length; i++) {
        const next = options[trial ? i : (i + c.laps) % options.length];
        if (next.job) continue;
        next.job = { ...job, x: c.x, z: c.z, age: 0 };
        c.job = null;
        if (!trial) {
          c.served++;
          c.laps += i + 1;
        }
        break;
      }
    }
  }
  function save() {
    return JSON.stringify({
      state,
      tiles: all().map(({ x, z, kind, job, level, laps, served }) => ({
        x,
        z,
        kind,
        job,
        level,
        laps,
        served,
      })),
    });
  }
  return {
    state,
    cells,
    at,
    all,
    edit,
    upgrade,
    events,
    exits,
    connected,
    progress,
    tick,
    save,
    startTrial,
    cancelTrial() {
      if (state.trial) finishTrial();
    },
  };
}

export function jobPoint(c) {
  const { job } = c;
  const t = Math.min(1, job.age / travel);
  return { x: job.x + (c.x - job.x) * t, z: job.z + (c.z - job.z) * t };
}
export function completion(c) {
  return c.job
    ? Math.min(1, Math.max(0, c.job.age - (c.kind === 'counter' ? 0 : travel)) / (workTime(c) || travel))
    : 0;
}
