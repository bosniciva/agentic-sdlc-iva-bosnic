// Architecture-silent values pinned for the Gameplay context.
// Pellet point values (PELLET_POINTS etc.) arrive with GAMEPLAY-STORY-002;
// here only the layout counts are pinned (GAP-001 covers point values).

/**
 * Normal per-ghost colours indexed by ghost index (GAMEPLAY-STORY-011
 * Decision 1): red, pink, cyan, orange. Vulnerable ghosts use
 * `VULNERABLE_COLOR` in the Renderer instead.
 */
export const GHOST_COLORS: readonly string[] = [
  "#ff0000",
  "#ffb8ff",
  "#00ffff",
  "#ffb852",
];

/** Standard pellets in the fixed maze layout. */
export const PELLET_COUNT = 240;

/** Power pellets in the fixed maze layout. */
export const POWER_PELLET_COUNT = 4;

/**
 * Milliseconds between two PacMan movement steps (GAMEPLAY-FE-001.1-S4):
 * 125ms = 8 tiles per second.
 */
export const STEP_INTERVAL_MS = 125;

/**
 * Game-logic ticks per second (GAMEPLAY-STORY-007 "Decision / GAP"):
 * TICKS_PER_SECOND = 1000 / STEP_INTERVAL_MS = 8. Rendering stays at 60 FPS.
 */
export const TICKS_PER_SECOND = 1000 / STEP_INTERVAL_MS;

/** Seconds a power pellet keeps ghosts vulnerable (GAMEPLAY-STORY-004 rule 2). */
export const VULNERABLE_SECONDS = 6;

/**
 * Ticks a power pellet keeps ghosts vulnerable (GAMEPLAY-STORY-004 rule 2):
 * VULNERABLE_TICKS = VULNERABLE_SECONDS × TICKS_PER_SECOND = 6 × 8 = 48.
 */
export const VULNERABLE_TICKS = VULNERABLE_SECONDS * TICKS_PER_SECOND;

/**
 * Per-ghost release delays from the ghost box, in ticks
 * (GAMEPLAY-STORY-007 Decisions rule 3): [0, 4, 8, 12] ticks
 * = [0, 0.5, 1, 1.5] × TICKS_PER_SECOND.
 */
export const GHOST_RELEASE_TICKS: readonly number[] = [0, 4, 8, 12];

/** Points for one standard pellet (GAP-001, decided 2026-12-01). */
export const PELLET_POINTS = 10;

/** Points for one power pellet (GAP-001, decided 2026-12-01). */
export const POWER_PELLET_POINTS = 50;

/** Points for eating one ghost (GAP-001, decided 2026-12-01; used by STORY-004). */
export const GHOST_EAT_POINTS = 200;

/** Lives at the start of a game (GAP-002, rule 1). */
export const STARTING_LIVES = 3;

/** Personal best final score, persisted in injectable storage (GAMEPLAY-STORY-012 Decision 1). */
export const PERSONAL_BEST_KEY = "pacman.personalBest";
