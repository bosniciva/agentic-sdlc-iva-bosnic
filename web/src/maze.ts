import { MAZE_LAYOUT } from "./maze-layout";

/** A tile position in the maze grid. row 0 is the top, col 0 the left. */
export interface Tile {
  readonly row: number;
  readonly col: number;
}

const WALL_CHARS = new Set(["#", "x"]);

function key(tile: Tile): string {
  return `${tile.row},${tile.col}`;
}

export class Maze {
  /** The grid this maze is built from; the fixed layout unless a test passes one. */
  readonly #layout: readonly string[];

  /** Tiles still holding a standard pellet (GAMEPLAY-FE-002.2). */
  readonly #pellets: Set<string>;

  /** Tiles still holding a power pellet (GAMEPLAY-FE-004.1, engine needs it). */
  readonly #powerPellets: Set<string>;

  constructor(layout: readonly string[] = MAZE_LAYOUT) {
    this.#layout = layout;
    this.#pellets = new Set<string>();
    this.#powerPellets = new Set<string>();
    this.#layout.forEach((row, rowIndex) => {
      [...row].forEach((char, colIndex) => {
        if (char === ".") {
          this.#pellets.add(key({ row: rowIndex, col: colIndex }));
        } else if (char === "o") {
          this.#powerPellets.add(key({ row: rowIndex, col: colIndex }));
        }
      });
    });
  }

  /** True while the tile still holds a standard pellet. */
  hasPellet(tile: Tile): boolean {
    return this.#pellets.has(key(tile));
  }

  /** Removes the pellet from the tile; collecting twice is a no-op. */
  collectPellet(tile: Tile): void {
    this.#pellets.delete(key(tile));
  }

  /** Standard pellets still present in the maze. */
  pelletsRemaining(): number {
    return this.#pellets.size;
  }

  /** All tiles still holding a standard pellet, for rendering. */
  pelletTiles(): Tile[] {
    return [...this.#pellets].map((k) => {
      const [row, col] = k.split(",").map(Number);
      return { row, col };
    });
  }

  /** True while the tile still holds a power pellet. */
  hasPowerPellet(tile: Tile): boolean {
    return this.#powerPellets.has(key(tile));
  }

  /** Removes the power pellet from the tile; collecting twice is a no-op. */
  collectPowerPellet(tile: Tile): void {
    this.#powerPellets.delete(key(tile));
  }

  /** Power pellets still present in the maze. */
  powerPelletsRemaining(): number {
    return this.#powerPellets.size;
  }

  /** All tiles still holding a power pellet, for rendering. */
  powerPelletTiles(): Tile[] {
    return [...this.#powerPellets].map((k) => {
      const [row, col] = k.split(",").map(Number);
      return { row, col };
    });
  }
  /** Number of rows in the fixed layout. */
  height(): number {
    return this.#layout.length;
  }

  /** Number of columns in the fixed layout. */
  width(): number {
    return this.#layout[0].length;
  }

  /** The character of the fixed layout at a tile ('#' wall, '.' pellet...). */
  charAt(tile: Tile): string {
    const row = this.#layout[tile.row];
    if (row === undefined) {
      return "#";
    }
    return row[tile.col] ?? "#";
  }

  /** True when PacMan or a ghost may stand on the tile. */
  isWalkable(tile: Tile): boolean {
    const row = this.#layout[tile.row];
    if (row === undefined) {
      return false;
    }
    const char = row[tile.col];
    return char !== undefined && !WALL_CHARS.has(char);
  }

  /** The tile PacMan starts on. */
  pacmanStart(): Tile {
    return this.findUnique("P");
  }

  /** The four tiles the ghosts start on. */
  ghostStarts(): Tile[] {
    return this.findAll("G");
  }

  private findUnique(char: string): Tile {
    const tiles = this.findAll(char);
    if (tiles.length !== 1) {
      throw new Error(
        `layout must contain exactly one '${char}' tile, found ${tiles.length}`,
      );
    }
    return tiles[0];
  }

  private findAll(char: string): Tile[] {
    const tiles: Tile[] = [];
    this.#layout.forEach((row, rowIndex) => {
      [...row].forEach((c, colIndex) => {
        if (c === char) {
          tiles.push({ row: rowIndex, col: colIndex });
        }
      });
    });
    return tiles;
  }
}
