// Fixed classic-style maze layout (GAMEPLAY-FE-001.2).
// Legend: '#' wall, 'x' void (not walkable), '.' standard pellet,
// 'o' power pellet, ' ' open corridor, '-' ghost-house door,
// 'P' PacMan start tile, 'G' ghost start tile.
// Pellet eating is GAMEPLAY-STORY-002; here the layout only holds the pellets.
//
// The layout is pinned by tests: 31 rows of 28 columns, exactly
// PELLET_COUNT standard pellets, POWER_PELLET_COUNT power pellets,
// four ghost start tiles and one PacMan start tile.
export const MAZE_LAYOUT: readonly string[] = [
  "############################",
  "#............##............#",
  "#.####.#####.##.#####.####.#",
  "#o####.#####.##.#####.####o#",
  "#.####.#####.##.#####.####.#",
  "#..........................#",
  "#.####.##.########.##.####.#",
  "#.####.##.########.##.####.#",
  "#......##....##....##......#",
  "######.##### ## #####.######",
  "xxxxx#.##### ## #####.#xxxxx",
  "xxxxx#.##          ##.#xxxxx",
  "xxxxx#.## ###--### ##.#xxxxx",
  "######.## #      # ##.######",
  "      .   # GGGG #          ",
  "######.## #      # ##.######",
  "xxxxx#.## ######## ##.#xxxxx",
  "xxxxx#.##          ##.#xxxxx",
  "xxxxx#.##### ## #####.#xxxxx",
  "######.##### ## #####.######",
  "#............##............#",
  "#.####.#####.##.#####.####.#",
  "#.####.#####.##.#####.####.#",
  "#o..##........P.......##..o#",
  "###.##.##.########.##.##.###",
  "###.##.##.########.##.##.###",
  "#......##....##....##......#",
  "#.##########.##.##########.#",
  "#.##########.##.##########.#",
  "#..........................#",
  "############################",
];
