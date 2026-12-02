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
 * Maps keyboard events to movement intents (GAMEPLAY-FE-001.3).
 * Unsupported keys are silently ignored; the intent never changes.
 */
export class InputHandler {
  #intent: Intent | null = null;

  constructor(target: EventTargetLike) {
    target.addEventListener("keydown", (event) => {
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
}
