import type { Maze, Tile } from "./maze";

/** Neighbour offsets in tie-break order: up, left, down, right (GAP-002, rule 2). */
const NEIGHBOURS: readonly Tile[] = [
  { row: -1, col: 0 },
  { row: 0, col: -1 },
  { row: 1, col: 0 },
  { row: 0, col: 1 },
];

function tileKey(tile: Tile): string {
  return `${tile.row},${tile.col}`;
}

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
 */
export class GhostAI {
  #maze: Maze;
  #pacman: () => Tile;
  /** Set of tile keys currently in the vulnerable state. */
  #vulnerable: Set<string> = new Set();

  constructor(maze: Maze, pacmanTile: () => Tile) {
    this.#maze = maze;
    this.#pacman = pacmanTile;
  }

  /**
   * Mark a ghost tile as vulnerable (power pellet collected).
   * Called by the Game Engine for every ghost when a power pellet is eaten.
   * Accepts an array so the engine can mark all ghosts in one call.
   */
  makeVulnerable(ghosts: Tile | readonly Tile[]): void {
    const list = Array.isArray(ghosts) ? ghosts : [ghosts];
    for (const g of list) {
      this.#vulnerable.add(tileKey(g));
    }
  }

  /**
   * Clear vulnerability for a specific ghost tile (ghost was eaten or
   * window expired).
   */
  clearVulnerable(ghost: Tile): void {
    this.#vulnerable.delete(tileKey(ghost));
  }

  /** Clear vulnerability for all ghosts (window expired). */
  endVulnerable(): void {
    this.#vulnerable.clear();
  }

  /** True while this ghost tile is marked vulnerable. */
  isVulnerable(ghost: Tile): boolean {
    return this.#vulnerable.has(tileKey(ghost));
  }

  /** The tile the ghost on `ghost` moves to this frame. */
  nextMove(ghost: Tile): Tile {
    const pacman = this.#pacman();
    const flee = this.#vulnerable.has(tileKey(ghost));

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
