import { MAZE_LAYOUT } from "./maze-layout";

/** A tile position in the maze grid. row 0 is the top, col 0 the left. */
export interface Tile {
  readonly row: number;
  readonly col: number;
}

const WALL_CHARS = new Set(["#", "x"]);

export class Maze {
  /** True when PacMan or a ghost may stand on the tile. */
  isWalkable(tile: Tile): boolean {
    const row = MAZE_LAYOUT[tile.row];
    if (row === undefined) {
      return false;
    }
    const char = row[tile.col];
    return char !== undefined && !WALL_CHARS.has(char);
  }
}
