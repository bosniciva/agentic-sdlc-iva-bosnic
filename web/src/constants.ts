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
