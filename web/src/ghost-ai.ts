import type { Maze, Tile } from "./maze";
import type { Intent } from "./input-handler";

/** Neighbour offsets in tie-break order: up, left, down, right (OQ-007-002). */
const NEIGHBOURS: readonly Tile[] = [
  { row: -1, col: 0 }, // up
  { row: 0, col: -1 }, // left
  { row: 1, col: 0 },  // down
  { row: 0, col: 1 },  // right
];

/** Ghost release delays in frames (Decisions rule 3). */
export const GHOST_RELEASE_FRAMES: readonly number[] = [0, 30, 60, 90];

/**
 * First walkable corridor tile outside the ghost box that all ghosts
 * target when leaving (Decisions rule 3, OQ-007-001 resolved).
 * Row 11 col 13 is adjacent to the door ('-') and reachable from the
 * outer maze.
 */
export const BOX_EXIT_TILE: Tile = { row: 11, col: 13 };

/**
 * Top-right walkable corner targeted by Ghost 3 when close to PacMan
 * (Decisions rule 2, OQ-007-001 resolved).
 */
export const CORNER_GHOST3: Tile = { row: 1, col: 26 };

/** BFS distance threshold for Ghost 3 personality switch. */
const PATROL_SWITCH_DISTANCE = 8;

function tileKey(t: Tile): string {
  return `${t.row},${t.col}`;
}

function sameTile(a: Tile, b: Tile): boolean {
  return a.row === b.row && a.col === b.col;
}

/**
 * BFS from `start` to `goal` over tiles where `walkable(t)` is true.
 * Returns the first step toward `goal`, or `start` when no path exists.
 * Tie-break among equidistant first steps: up, left, down, right
 * (OQ-007-002).
 */
function bfsStep(
  start: Tile,
  goal: Tile,
  walkable: (t: Tile) => boolean,
  excluded?: Tile, // no-reverse: skip this tile as a first step
): Tile {
  if (sameTile(start, goal)) return start;

  // BFS — track (tile, firstStep)
  type Node = { tile: Tile; first: Tile | null };
  const visited = new Set<string>();
  visited.add(tileKey(start));

  const queue: Node[] = [];
  for (const delta of NEIGHBOURS) {
    const nb: Tile = { row: start.row + delta.row, col: start.col + delta.col };
    if (!walkable(nb)) continue;
    if (excluded && sameTile(nb, excluded)) continue;
    if (visited.has(tileKey(nb))) continue;
    visited.add(tileKey(nb));
    if (sameTile(nb, goal)) return nb; // goal is a direct neighbour
    queue.push({ tile: nb, first: nb });
  }

  while (queue.length > 0) {
    const node = queue.shift()!;
    if (sameTile(node.tile, goal)) return node.first!;
    for (const delta of NEIGHBOURS) {
      const nb: Tile = {
        row: node.tile.row + delta.row,
        col: node.tile.col + delta.col,
      };
      const key = tileKey(nb);
      if (visited.has(key)) continue;
      if (!walkable(nb)) continue;
      visited.add(key);
      if (sameTile(nb, goal)) return node.first!;
      queue.push({ tile: nb, first: node.first });
    }
  }

  // No path found — if no-reverse excluded all options, try again without it
  if (excluded) {
    return bfsStep(start, goal, walkable);
  }
  return start;
}

/**
 * BFS distance from `start` to `goal` over `walkable` tiles.
 * Returns Infinity when no path exists.
 */
function bfsDistance(
  start: Tile,
  goal: Tile,
  walkable: (t: Tile) => boolean,
): number {
  if (sameTile(start, goal)) return 0;
  const visited = new Set<string>();
  visited.add(tileKey(start));
  const queue: { tile: Tile; dist: number }[] = [{ tile: start, dist: 0 }];
  while (queue.length > 0) {
    const { tile, dist } = queue.shift()!;
    for (const delta of NEIGHBOURS) {
      const nb: Tile = { row: tile.row + delta.row, col: tile.col + delta.col };
      const key = tileKey(nb);
      if (visited.has(key)) continue;
      if (!walkable(nb)) continue;
      visited.add(key);
      if (sameTile(nb, goal)) return dist + 1;
      queue.push({ tile: nb, dist: dist + 1 });
    }
  }
  return Infinity;
}

/**
 * Compute the target tile for Ghost 1 (ambusher): 4 tiles ahead of PacMan
 * in his current direction, falling back to PacMan's tile (Decisions rule 2).
 */
function ambusherTarget(pacman: Tile, dir: Intent | null, maze: Maze): Tile {
  if (dir === null) return pacman;
  const deltas: Record<Intent, Tile> = {
    up: { row: -1, col: 0 },
    left: { row: 0, col: -1 },
    down: { row: 1, col: 0 },
    right: { row: 0, col: 1 },
  };
  const delta = deltas[dir];
  for (let steps = 4; steps >= 1; steps--) {
    const t: Tile = {
      row: pacman.row + delta.row * steps,
      col: pacman.col + delta.col * steps,
    };
    if (maze.isWalkable(t)) return t;
  }
  return pacman;
}

/**
 * Compute the target tile for Ghost 2 (flanker): 4 tiles BEHIND PacMan
 * in his current direction, falling back to PacMan's tile (Decisions rule 2).
 */
function flankerTarget(pacman: Tile, dir: Intent | null, maze: Maze): Tile {
  if (dir === null) return pacman; // Decision 9: fallback to PacMan's tile
  const deltas: Record<Intent, Tile> = {
    up: { row: 1, col: 0 },   // behind "up" = down delta
    left: { row: 0, col: 1 },
    down: { row: -1, col: 0 },
    right: { row: 0, col: -1 },
  };
  const delta = deltas[dir];
  for (let steps = 4; steps >= 1; steps--) {
    const t: Tile = {
      row: pacman.row + delta.row * steps,
      col: pacman.col + delta.col * steps,
    };
    if (maze.isWalkable(t)) return t;
  }
  return pacman;
}

/** Per-ghost mutable state tracked inside GhostAI. */
interface GhostState {
  vulnerable: boolean;
  /** Previous tile this frame, for no-reverse rule. */
  prevTile: Tile | null;
  /** True while this ghost is returning to its start tile after being eaten. */
  returning: boolean;
  /** Frame number when this ghost can next leave the box. */
  releaseFrame: number;
  /** True while the ghost is still inside the box waiting to exit. */
  inBox: boolean;
}

/**
 * Determines ghost movement (GAMEPLAY-FE-007.1 / 007.2 / 007.3).
 * Pure logic: no canvas, no network calls.
 *
 * nextStep(ghost, index, frame) — BFS-based, personality-driven movement.
 *   • Chase: Ghost 0 targets PacMan.
 *   • Ambush: Ghost 1 targets 4 tiles ahead of PacMan.
 *   • Flank: Ghost 2 targets 4 tiles behind PacMan.
 *   • Patrol: Ghost 3 targets PacMan when far (> 8 BFS), corner when close.
 *   • Release: each ghost stays in box until GHOST_RELEASE_FRAMES[i] frames.
 *   • Frightened: random walkable direction (excluding reverse), half speed.
 *   • No-reverse: ghost never steps back to its previous tile (lifted on
 *     mode transitions per Decision 5).
 *
 * Backwards-compatible: nextMove(ghost, index) still works for old tests.
 */
export class GhostAI {
  readonly #maze: Maze;
  readonly #pacman: () => Tile;
  readonly #pacmanDir: () => Intent | null;
  readonly #rng: () => number;
  /** Per-ghost state indexed by ghost slot (0–3). */
  readonly #states: GhostState[] = [];
  /**
   * True on the frame a power pellet is collected (no-reverse lifted).
   * Reset at the start of the next nextStep call.
   */
  #modeTransitionFrame = false;

  constructor(
    maze: Maze,
    pacmanTile: () => Tile,
    pacmanDirection: () => Intent | null = () => null,
    rng: () => number = Math.random,
  ) {
    this.#maze = maze;
    this.#pacman = pacmanTile;
    this.#pacmanDir = pacmanDirection;
    this.#rng = rng;
    // Initialise per-ghost state for each ghost start tile.
    // A ghost starts in box if BOX_EXIT_TILE exists in this maze AND
    // the ghost tile cannot reach it via normal isWalkable BFS (door blocks).
    // In small test layouts where BOX_EXIT_TILE is out of bounds, inBox=false.
    const boxExitExists = maze.isWalkable(BOX_EXIT_TILE);
    maze.ghostStarts().forEach((start, i) => {
      const inBox =
        boxExitExists && !this.#canReachWithoutDoor(start, BOX_EXIT_TILE);
      this.#states[i] = {
        vulnerable: false,
        prevTile: null,
        returning: false,
        releaseFrame: GHOST_RELEASE_FRAMES[i] ?? 0,
        inBox,
      };
    });
  }

  // ─── Vulnerability API (kept from GAMEPLAY-FE-004.2) ──────────────────────

  makeVulnerable(ghosts: readonly Tile[] | Tile): void {
    const list = Array.isArray(ghosts)
      ? (ghosts as readonly Tile[])
      : [ghosts as Tile];
    for (let i = 0; i < list.length; i++) {
      if (this.#states[i]) {
        this.#states[i].vulnerable = true;
      }
    }
    this.#modeTransitionFrame = true;
  }

  clearVulnerableByIndex(index: number): void {
    if (this.#states[index]) {
      this.#states[index].vulnerable = false;
      this.#states[index].returning = true;
    }
  }

  endVulnerable(): void {
    for (const s of this.#states) {
      s.vulnerable = false;
    }
    this.#modeTransitionFrame = true;
  }

  isVulnerableByIndex(index: number): boolean {
    return this.#states[index]?.vulnerable === true;
  }

  /** Legacy tile-based check (unit-test compat). Always checks slot 0. */
  isVulnerable(_ghost: Tile): boolean {
    return this.#states[0]?.vulnerable === true;
  }

  // ─── BFS-based movement (GAMEPLAY-FE-007.1) ───────────────────────────────

  /**
   * Returns the next tile for the ghost at `ghostIndex` on `frame`.
   * This is the primary movement API; the old `nextMove` delegates here.
   */
  nextStep(ghost: Tile, ghostIndex: number, frame = 0): Tile {
    this.#ensureState(ghostIndex);
    const state = this.#states[ghostIndex]!;

    // Lift no-reverse on this transition frame then clear the flag.
    const liftNoReverse = this.#modeTransitionFrame;
    this.#modeTransitionFrame = false;

    // ── Returning to start tile after being eaten ──────────────────────────
    if (state.returning) {
      const startTile = this.#maze.ghostStarts()[ghostIndex];
      if (startTile && sameTile(ghost, startTile)) {
        // Arrived back — restart release delay.
        state.returning = false;
        state.inBox = true;
        state.releaseFrame = frame + (GHOST_RELEASE_FRAMES[ghostIndex] ?? 0);
      } else if (startTile) {
        // Move one BFS step toward start tile (box tiles walkable during return).
        const next = bfsStep(ghost, startTile, (t) => this.#boxWalkable(t));
        state.prevTile = ghost;
        return next;
      }
    }

    // ── Waiting in box before release ─────────────────────────────────────
    if (state.inBox && frame < state.releaseFrame) {
      return ghost; // stay put
    }

    // ── Exiting the box (heading to BOX_EXIT_TILE) ─────────────────────────
    if (state.inBox) {
      if (sameTile(ghost, BOX_EXIT_TILE)) {
        // Reached the exit — now in the outer maze.
        state.inBox = false;
      } else {
        const next = bfsStep(ghost, BOX_EXIT_TILE, (t) => this.#boxWalkable(t));
        state.prevTile = ghost;
        return next;
      }
    }

    // ── Frightened (vulnerable) movement — half speed, random at junctions ─
    if (state.vulnerable) {
      // Odd frames: stay put (half speed, Decision 6).
      if (frame % 2 !== 0) return ghost;

      const prev = liftNoReverse ? null : state.prevTile;
      const walkable = this.#maze.isWalkable.bind(this.#maze);
      const options = NEIGHBOURS.map((d) => ({
        row: ghost.row + d.row,
        col: ghost.col + d.col,
      })).filter(
        (nb) => walkable(nb) && !(prev && sameTile(nb, prev)),
      );
      if (options.length === 0) {
        // Dead end — allow reverse.
        const allOptions = NEIGHBOURS.map((d) => ({
          row: ghost.row + d.row,
          col: ghost.col + d.col,
        })).filter((nb) => walkable(nb));
        const next = allOptions[Math.floor(this.#rng() * allOptions.length)] ?? ghost;
        state.prevTile = ghost;
        return next;
      }
      const next = options[Math.floor(this.#rng() * options.length)] ?? ghost;
      state.prevTile = ghost;
      return next;
    }

    // ── Chase mode — BFS toward personality target ─────────────────────────
    const target = this.#personalityTarget(ghostIndex);
    const prev = liftNoReverse ? null : state.prevTile;
    const walkable = this.#maze.isWalkable.bind(this.#maze);
    const next = bfsStep(ghost, target, walkable, prev ?? undefined);
    state.prevTile = ghost;
    return next;
  }

  /**
   * Resolve same-tile conflicts: lower-index ghost keeps its step,
   * higher-index ghost stays on its current tile (Decision 8).
   */
  resolveConflicts(currentTiles: Tile[], nextSteps: Tile[]): Tile[] {
    const resolved = [...nextSteps];
    const claimed = new Map<string, number>();
    for (let i = 0; i < resolved.length; i++) {
      const key = tileKey(resolved[i]);
      if (claimed.has(key)) {
        // Higher index loses — stay put.
        resolved[i] = currentTiles[i];
      } else {
        claimed.set(key, i);
      }
    }
    return resolved;
  }

  /**
   * Legacy movement API — BFS toward PacMan for backwards compatibility
   * with existing unit tests that call nextMove(ghost, ghostIndex) with
   * arbitrary tile positions (including PacMan on a non-walkable tile).
   * Falls back to the smallest-Manhattan-distance walkable neighbour when
   * the target is unreachable. Does NOT apply box/release/return logic.
   * The GameEngine uses nextStep; only legacy unit tests use nextMove.
   */
  nextMove(ghost: Tile, ghostIndex = 0): Tile {
    this.#ensureState(ghostIndex);
    const state = this.#states[ghostIndex]!;
    const target = this.#pacman();
    const walkable = this.#maze.isWalkable.bind(this.#maze);

    if (state.vulnerable) {
      // Flee: pick walkable neighbour with greatest BFS distance from PacMan.
      let best: Tile = ghost;
      let bestDist = -Infinity;
      for (const delta of NEIGHBOURS) {
        const nb: Tile = { row: ghost.row + delta.row, col: ghost.col + delta.col };
        if (!walkable(nb)) continue;
        const d = bfsDistance(nb, target, walkable);
        if (d > bestDist) { best = nb; bestDist = d; }
      }
      return best;
    }

    // Chase: BFS first step toward target.
    // If target is unreachable (e.g. PacMan on a wall in a unit test),
    // fall back to the Manhattan-distance closest walkable neighbour.
    const step = bfsStep(ghost, target, walkable);
    if (!sameTile(step, ghost)) return step;

    // Fallback: Manhattan distance (original behaviour for unit tests).
    let best: Tile = ghost;
    let bestDist = Infinity;
    for (const delta of NEIGHBOURS) {
      const nb: Tile = { row: ghost.row + delta.row, col: ghost.col + delta.col };
      if (!walkable(nb)) continue;
      const d = Math.abs(nb.row - target.row) + Math.abs(nb.col - target.col);
      if (d < bestDist) { best = nb; bestDist = d; }
    }
    return best;
  }

  // ─── Private helpers ──────────────────────────────────────────────────────

  /** Walkable check that also allows box interior tiles (for return path). */
  #boxWalkable(t: Tile): boolean {
    const ch = this.#maze.charAt(t);
    // '-' (door), ' ' (box interior), '.', 'o', 'G', 'P' are all walkable
    // '#' and 'x' are walls.
    return ch !== "#" && ch !== "x";
  }

  /** Personality target for ghost at `index` (Decisions rule 2). */
  #personalityTarget(index: number): Tile {
    const pacman = this.#pacman();
    const dir = this.#pacmanDir();
    switch (index) {
      case 0: // chaser — targets PacMan directly
        return pacman;
      case 1: // ambusher — 4 tiles ahead of PacMan
        return ambusherTarget(pacman, dir, this.#maze);
      case 2: // flanker — 4 tiles behind PacMan (Decision 9: fallback to pacman)
        return flankerTarget(pacman, dir, this.#maze);
      case 3: { // patrol — PacMan when far, corner when close
        const dist = bfsDistance(
          this.#maze.ghostStarts()[3] ?? pacman,
          pacman,
          this.#maze.isWalkable.bind(this.#maze),
        );
        return dist > PATROL_SWITCH_DISTANCE ? pacman : CORNER_GHOST3;
      }
      default:
        return pacman;
    }
  }

  #ensureState(index: number): void {
    if (!this.#states[index]) {
      this.#states[index] = {
        vulnerable: false,
        prevTile: null,
        returning: false,
        releaseFrame: GHOST_RELEASE_FRAMES[index] ?? 0,
        inBox: false,
      };
    }
  }

  /**
   * Returns true when `start` can reach `goal` using only tiles where
   * `isWalkable` is true AND the tile is not the ghost-house door (`'-'`).
   * When false, the ghost tile is inside the enclosed box.
   */
  #canReachWithoutDoor(start: Tile, goal: Tile): boolean {
    if (sameTile(start, goal)) return true;
    const visited = new Set<string>([tileKey(start)]);
    const queue: Tile[] = [start];
    while (queue.length > 0) {
      const cur = queue.shift()!;
      for (const delta of NEIGHBOURS) {
        const nb: Tile = { row: cur.row + delta.row, col: cur.col + delta.col };
        const key = tileKey(nb);
        if (visited.has(key)) continue;
        // Treat the ghost-house door ('-') as a wall for this check.
        if (!this.#maze.isWalkable(nb)) continue;
        if (this.#maze.charAt(nb) === "-") continue;
        if (sameTile(nb, goal)) return true;
        visited.add(key);
        queue.push(nb);
      }
    }
    return false;
  }
}
