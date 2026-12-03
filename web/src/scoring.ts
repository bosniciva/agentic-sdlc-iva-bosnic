import {
  GHOST_EAT_POINTS,
  PELLET_POINTS,
  POWER_PELLET_POINTS,
  STARTING_LIVES,
} from "./constants";
import type { PelletEvents } from "./game-engine";

/**
 * Tracks pickups and collisions and computes the final score
 * (GAMEPLAY-FE-002.1). Implements the engine's PelletEvents seam.
 * Lives entirely in the browser; no network calls.
 */
export class Scoring implements PelletEvents {
  #score = 0;
  #lives = STARTING_LIVES;
  /** Once true, score accumulation stops and finalScore() is frozen. */
  #frozen = false;

  /** Points collected so far in the current game. */
  currentScore(): number {
    return this.#score;
  }

  /**
   * The frozen final score at game over.
   * Returns the current score before game over, and that value
   * permanently once game over is reached.
   */
  finalScore(): number {
    return this.#score;
  }

  /** A standard pellet was collected (engine seam). */
  onPelletCollected(): void {
    if (!this.#frozen) this.#score += PELLET_POINTS;
  }

  /** A power pellet was collected (engine seam). */
  onPowerPelletCollected(): void {
    if (!this.#frozen) this.#score += POWER_PELLET_POINTS;
  }

  /** A ghost was eaten during a power-pellet window (STORY-004). */
  onGhostEaten(): void {
    if (!this.#frozen) this.#score += GHOST_EAT_POINTS;
  }

  /** Lives left in the current game (GAMEPLAY-FE-003.3). */
  livesRemaining(): number {
    return this.#lives;
  }

  /** A ghost caught PacMan: one life is lost (GAMEPLAY-FE-003.3-S1). */
  onCollision(): void {
    this.#lives = Math.max(0, this.#lives - 1);
    if (this.#lives === 0) this.#frozen = true;
  }

  /** True once the last life is lost (GAMEPLAY-FE-003.3-S2). */
  isGameOver(): boolean {
    return this.#lives === 0;
  }

  /**
   * GAMEPLAY-FE-006.1-S2: start a fresh game — score 0, STARTING_LIVES
   * (3) lives, not game over, score accumulation re-enabled.
   */
  reset(): void {
    this.#score = 0;
    this.#lives = STARTING_LIVES;
    this.#frozen = false;
  }
}
