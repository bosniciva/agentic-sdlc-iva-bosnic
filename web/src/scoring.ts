import { GHOST_EAT_POINTS, PELLET_POINTS, POWER_PELLET_POINTS } from "./constants";
import type { PelletEvents } from "./game-engine";

/**
 * Tracks pickups and collisions and computes the final score
 * (GAMEPLAY-FE-002.1). Implements the engine's PelletEvents seam.
 * Lives entirely in the browser; no network calls.
 */
export class Scoring implements PelletEvents {
  #score = 0;

  /** Points collected so far in the current game. */
  currentScore(): number {
    return this.#score;
  }

  /** A standard pellet was collected (engine seam). */
  onPelletCollected(): void {
    this.#score += PELLET_POINTS;
  }

  /** A power pellet was collected (engine seam). */
  onPowerPelletCollected(): void {
    this.#score += POWER_PELLET_POINTS;
  }

  /** A ghost was eaten during a power-pellet window (STORY-004). */
  onGhostEaten(): void {
    this.#score += GHOST_EAT_POINTS;
  }
}
