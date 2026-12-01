import { canvasFont, recordScore, theme, type CarnivalGame } from '../../carnival';

const { width: WIDTH, height: HEIGHT } = theme.canvas;

export const RINGS_PER_ROUND = 10;
/** Seconds a ring spends in the air before it lands. */
export const FLIGHT_TIME = 0.6;
/** How far, in pixels, the player's hand sways either side of the aim. */
export const SWAY = 24;
/** Seconds for one full sway, left and back. */
export const SWAY_PERIOD = 1.6;
export const THROWER = { x: WIDTH / 2, y: HEIGHT - 30 } as const;
const BOTTLES_PER_ROW = 5;

/** Back row first: further back is higher up, smaller and worth more. */
const ROWS = [
  { y: 130, neck: 8, points: 30 },
  { y: 210, neck: 10, points: 20 },
  { y: 290, neck: 12, points: 10 },
];

export interface Bottle {
  x: number;
  /** Where the top of the neck is. */
  y: number;
  /** A ring that lands within this many pixels of the neck scores. */
  neck: number;
  points: number;
  /** A bottle that already wears a ring can't score again this round. */
  ringed: boolean;
}

export interface Ring {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  age: number;
}

export interface Landing {
  x: number;
  y: number;
  hit: boolean;
  age: number;
}

export interface RingTossState {
  bottles: Bottle[];
  rings: Ring[];
  landings: Landing[];
  ringsLeft: number;
  score: number;
  /** Seconds since the round began; drives the sway. */
  time: number;
  phase: 'playing' | 'over';
}

export function createState(): RingTossState {
  const bottles = ROWS.flatMap((row, r) => {
    // Back rows sit closer together, as if further away.
    const spread = 420 + r * 80;
    const gap = spread / (BOTTLES_PER_ROW - 1);
    return Array.from({ length: BOTTLES_PER_ROW }, (_, i) => ({
      x: WIDTH / 2 - spread / 2 + gap * i,
      y: row.y,
      neck: row.neck,
      points: row.points,
      ringed: false,
    }));
  });
  return {
    bottles,
    rings: [],
    landings: [],
    ringsLeft: RINGS_PER_ROUND,
    score: 0,
    time: 0,
    phase: 'playing',
  };
}

/** How far the hand has swayed sideways at `time` seconds. */
export function swayAt(time: number): number {
  return SWAY * Math.sin((time / SWAY_PERIOD) * Math.PI * 2);
}

/** The bottle a ring landing at (x, y) goes over, if any. */
export function bottleAt(state: RingTossState, x: number, y: number): Bottle | undefined {
  return state.bottles.find((b) => !b.ringed && Math.hypot(x - b.x, y - b.y) <= b.neck);
}

/** Throws one ring towards the aim, pushed sideways by the sway. Returns false if nothing was thrown. */
export function throwRing(state: RingTossState, aimX: number, aimY: number): boolean {
  if (state.phase !== 'playing' || state.ringsLeft === 0) return false;
  state.rings.push({
    fromX: THROWER.x,
    fromY: THROWER.y,
    toX: aimX + swayAt(state.time),
    toY: Math.min(aimY, THROWER.y - 1),
    age: 0,
  });
  state.ringsLeft -= 1;
  return true;
}

/** Advances the game by `dt` seconds. */
export function step(state: RingTossState, dt: number): void {
  state.time += dt;

  const flying: Ring[] = [];
  for (const ring of state.rings) {
    ring.age += dt;
    if (ring.age < FLIGHT_TIME) {
      flying.push(ring);
      continue;
    }
    const bottle = bottleAt(state, ring.toX, ring.toY);
    if (bottle) {
      bottle.ringed = true;
      state.score += bottle.points;
    }
    state.landings.push({ x: ring.toX, y: ring.toY, hit: Boolean(bottle), age: 0 });
  }
  state.rings = flying;

  for (const landing of state.landings) landing.age += dt;
  // Misses fade away; rings on bottles stay for the round.
  state.landings = state.landings.filter((l) => l.hit || l.age < 0.8);

  if (state.ringsLeft === 0 && state.rings.length === 0) state.phase = 'over';
}

function drawRing(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  ctx.beginPath();
  ctx.ellipse(x, y, size, size * 0.4, 0, 0, Math.PI * 2);
  ctx.stroke();
}

function draw(ctx: CanvasRenderingContext2D, state: RingTossState, aim: { x: number; y: number }) {
  const { colors } = theme;

  ctx.fillStyle = colors.background;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Booth awning.
  const stripe = WIDTH / 16;
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = i % 2 === 0 ? colors.stripeA : colors.stripeB;
    ctx.fillRect(i * stripe, 0, stripe, 40);
  }

  // Shelves, then bottles standing on them.
  for (const row of ROWS) {
    ctx.fillStyle = colors.wood;
    ctx.fillRect(80, row.y + row.neck * 5, WIDTH - 160, 6);
  }
  ctx.font = canvasFont('small', 'bold');
  ctx.textAlign = 'center';
  for (const bottle of state.bottles) {
    const body = bottle.neck * 2;
    ctx.fillStyle = colors.water;
    ctx.fillRect(bottle.x - body / 2, bottle.y + bottle.neck * 2, body, bottle.neck * 3);
    ctx.fillRect(bottle.x - bottle.neck / 3, bottle.y, (bottle.neck * 2) / 3, bottle.neck * 2);
    ctx.fillStyle = colors.surface;
    ctx.fillText(String(bottle.points), bottle.x, bottle.y + bottle.neck * 4);
  }

  ctx.lineWidth = 4;
  for (const landing of state.landings) {
    ctx.strokeStyle = landing.hit ? colors.accent : colors.muted;
    ctx.globalAlpha = landing.hit ? 1 : 1 - landing.age / 0.8;
    drawRing(ctx, landing.x, landing.y + (landing.hit ? 6 : 0), 14);
  }
  ctx.globalAlpha = 1;

  // Rings in flight rise in an arc and shrink as they travel back.
  ctx.strokeStyle = colors.accent;
  for (const ring of state.rings) {
    const t = ring.age / FLIGHT_TIME;
    const x = ring.fromX + (ring.toX - ring.fromX) * t;
    const y = ring.fromY + (ring.toY - ring.fromY) * t - Math.sin(t * Math.PI) * 80;
    drawRing(ctx, x, y, 22 - t * 8);
  }

  // Aim marker, swaying with the hand.
  if (state.phase === 'playing') {
    ctx.strokeStyle = colors.danger;
    ctx.lineWidth = 2;
    const x = aim.x + swayAt(state.time);
    ctx.beginPath();
    ctx.moveTo(x - 8, aim.y);
    ctx.lineTo(x + 8, aim.y);
    ctx.moveTo(x, aim.y - 8);
    ctx.lineTo(x, aim.y + 8);
    ctx.stroke();
  }

  ctx.fillStyle = colors.text;
  ctx.font = canvasFont('body', 'bold');
  ctx.textAlign = 'left';
  ctx.fillText(`Score ${state.score}`, 16, HEIGHT - 20);
  ctx.textAlign = 'right';
  ctx.fillText(`Rings ${state.ringsLeft}/${RINGS_PER_ROUND}`, WIDTH - 16, HEIGHT - 20);

  if (state.phase === 'over') {
    ctx.fillStyle = colors.background;
    ctx.globalAlpha = 0.8;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.fillStyle = colors.accent;
    ctx.font = canvasFont('title', 'bold');
    ctx.fillText(`Out of rings! You scored ${state.score}`, WIDTH / 2, HEIGHT / 2);
    ctx.fillStyle = colors.text;
    ctx.font = canvasFont('body');
    ctx.fillText('Click to play again', WIDTH / 2, HEIGHT / 2 + 40);
  }
}

export const ringToss: CarnivalGame = {
  id: 'ring-toss',
  name: 'Ring Toss',
  description: 'Land rings on the bottle necks. Bottles further back score more.',

  start(canvas) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D is not available');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;

    let state = createState();
    let scoreRecorded = false;
    const aim = { x: WIDTH / 2, y: HEIGHT / 2 };

    const toCanvas = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((event.clientX - rect.left) / rect.width) * WIDTH,
        y: ((event.clientY - rect.top) / rect.height) * HEIGHT,
      };
    };
    const onMove = (event: PointerEvent) => Object.assign(aim, toCanvas(event));
    const onDown = (event: PointerEvent) => {
      Object.assign(aim, toCanvas(event));
      if (state.phase === 'over') {
        state = createState();
        scoreRecorded = false;
      } else {
        throwRing(state, aim.x, aim.y);
      }
    };
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerdown', onDown);

    let frame = 0;
    let last = performance.now();
    const loop = (time: number) => {
      // Cap the step so a background tab doesn't teleport everything.
      const dt = Math.min((time - last) / 1000, 0.05);
      last = time;
      step(state, dt);
      if (state.phase === 'over' && !scoreRecorded) {
        recordScore(ringToss.id, state.score);
        scoreRecorded = true;
      }
      draw(ctx, state, aim);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frame);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerdown', onDown);
    };
  },
};

export default ringToss;
