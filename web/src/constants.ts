// Architecture-silent values pinned for the Gameplay context.
// Pellet point values (PELLET_POINTS etc.) arrive with GAMEPLAY-STORY-002;
// here only the layout counts are pinned (GAP-001 covers point values).

/** Standard pellets in the fixed maze layout. */
export const PELLET_COUNT = 240;

/** Power pellets in the fixed maze layout. */
export const POWER_PELLET_COUNT = 4;

/**
 * Milliseconds between two PacMan movement steps (GAMEPLAY-FE-001.1-S4):
 * 125ms = 8 tiles per second.
 */
export const STEP_INTERVAL_MS = 125;

/** Points for one standard pellet (GAP-001, decided 2026-12-01). */
export const PELLET_POINTS = 10;

/** Points for one power pellet (GAP-001, decided 2026-12-01). */
export const POWER_PELLET_POINTS = 50;

/** Points for eating one ghost (GAP-001, decided 2026-12-01; used by STORY-004). */
export const GHOST_EAT_POINTS = 200;

/** Lives at the start of a game (GAP-002, rule 1). */
export const STARTING_LIVES = 3;
