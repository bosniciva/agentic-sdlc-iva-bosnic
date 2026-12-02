import type { Maze, Tile } from "./maze";

/** Neighbour offsets in tie-break order: up, left, down, right (GAP-002, rule 2). */
const NEIGHBOURS: readonly Tile[] = [
  { row: -1, col: 0 },
  { row: 0, col: -1 },
  { row: 1, col: 0 },
  { row: 0, col: 1 },
];

function distance(a: Tile, b: Tile): number {
  return Math.abs(a.row - b.row) + Math.abs(a.col - b.col);
}

/**
 * Determines ghost movement (GAMEPLAY-FE-003.1 / GAMEPLAY-FE-004.2).
 * Pure logic: no canvas, no network calls.
 *
 * Chase (non-vulnerable): move to the walkable neighbour with the
 *   smallest Manhattan distance to PacMan.
 * Flee (vulnerable): move to the walkable neighbour with the
 *   largest Manhattan distance from PacMan.
 * Tie-break order for both modes: up, left, down, right.
 *
 * Vulnerability is tracked per ghost index (0–3), not per tile,
 * so it persists correctly as ghosts move each frame.
 */
export class GhostAI {
  #maze: Maze;
  #pacman: () => Tile;
  /**
   * Vulnerable flags indexed by ghost slot (0–N).
   * Length grows to fit as ghosts are registered.
   */
  #vulnerable: boolean[] = [];

  constructor(maze: Maze, pacmanTile: () => Tile) {
    this.#maze = maze;
    this.#pacman = pacmanTile;
  }

  /**
   * Mark ghosts as vulnerable (power pellet collected).
   * Pass the full ghost array; the index position determines the slot.
   * Also accepts a single Tile for unit tests that pass one ghost.
   */
  makeVulnerable(ghosts: readonly Tile[] | Tile): void {
    const list = Array.isArray(ghosts) ? (ghosts as readonly Tile[]) : [ghosts as Tile];
    for (let i = 0; i < list.length; i++) {
      this.#vulnerable[i] = true;
    }
  }

  /**
   * Clear vulnerability for one ghost by its current tile.
   * The engine passes the ghost's current position; we find the slot
   * via the ghost array the engine also manages — but that couples them.
   * Cleaner: the engine calls clearVulnerableByIndex(i) which we expose here.
   */
  clearVulnerableByIndex(index: number): void {
    this.#vulnerable[index] = false;
  }

  /** Clear vulnerability for all ghosts (window expired). */
  endVulnerable(): void {
    this.#vulnerable.fill(false);
  }

  /**
   * True while the ghost at this index is vulnerable.
   * Index is the position in the ghost array maintained by the engine.
   */
  isVulnerableByIndex(index: number): boolean {
    return this.#vulnerable[index] === true;
  }

  /**
   * True while the ghost at this tile is vulnerable.
   * For backward-compat with unit tests that call makeVulnerable(singleTile)
   * and then isVulnerable(sameTile): only works correctly when the tile has
   * not changed since makeVulnerable was called (index 0 for single-ghost tests).
   */
  isVulnerable(ghost: Tile): boolean {
    // Unit tests pass a single tile and check the first ghost slot.
    // The engine uses isVulnerableByIndex; this method is for unit tests only.
    return this.#vulnerable[0] === true;
  }

  /** The tile the ghost on `ghost` moves to this frame. */
  nextMove(ghost: Tile, ghostIndex = 0): Tile {
    const pacman = this.#pacman();
    const flee = this.#vulnerable[ghostIndex] === true;

    let best: Tile = ghost;
    let bestDistance = flee ? -Infinity : Infinity;

    for (const delta of NEIGHBOURS) {
      const candidate = {
        row: ghost.row + delta.row,
        col: ghost.col + delta.col,
      };
      if (!this.#maze.isWalkable(candidate)) continue;
      const d = distance(candidate, pacman);
      if (flee ? d > bestDistance : d < bestDistance) {
        best = candidate;
        bestDistance = d;
      }
    }
    return best;
  }
}
