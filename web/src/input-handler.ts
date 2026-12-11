/** The four movement intents the Input Handler can produce. */
export type Intent = "up" | "left" | "down" | "right";

const KEY_TO_INTENT: Readonly<Record<string, Intent>> = {
  ArrowUp: "up",
  ArrowLeft: "left",
  ArrowDown: "down",
  ArrowRight: "right",
};

/** Minimal event target shape, so tests can inject a fake. */
export interface EventTargetLike {
  addEventListener(
    type: string,
    listener: (event: { key: string }) => void,
  ): void;
}

/**
 * Pause/resume target the Input Handler drives (GAMEPLAY-FE-010.2).
 * `isPaused` / `isGameOver` may be boolean fields or getter functions;
 * the real GameEngine exposes methods.
 */
export interface PauseToggleTarget {
  pause(): void;
  resume(): void;
  isPaused?: boolean | (() => boolean);
  isGameOver?: boolean | (() => boolean);
}

function readFlag(
  source: PauseToggleTarget,
  name: "isPaused" | "isGameOver",
): boolean {
  const value = source[name];
  if (typeof value === "function") return value.call(source);
  return value === true;
}

/**
 * Maps keyboard events to movement intents (GAMEPLAY-FE-001.3).
 * Unsupported keys are silently ignored; the intent never changes.
 * The P key toggles pause/resume when a pause target is wired
 * (GAMEPLAY-FE-010.2); it has no effect when `isGameOver`.
 */
export class InputHandler {
  #intent: Intent | null = null;
  #pauseTarget: PauseToggleTarget | null;

  constructor(target: EventTargetLike, pauseTarget?: PauseToggleTarget | null) {
    this.#pauseTarget = pauseTarget ?? null;
    target.addEventListener("keydown", (event) => {
      if (event.key === "p" || event.key === "P") {
        this.#togglePause();
        return;
      }
      const intent = KEY_TO_INTENT[event.key];
      if (intent !== undefined) {
        this.#intent = intent;
      }
    });
  }

  /** The most recent movement intent, or null before the first key. */
  currentIntent(): Intent | null {
    return this.#intent;
  }

  /** P key: dispatch `pause()` when running, `resume()` when paused. */
  #togglePause(): void {
    const engine = this.#pauseTarget;
    if (engine === null) return;
    if (readFlag(engine, "isGameOver")) return; // pause not available at game over
    if (readFlag(engine, "isPaused")) {
      engine.resume();
    } else {
      engine.pause();
    }
  }
}
