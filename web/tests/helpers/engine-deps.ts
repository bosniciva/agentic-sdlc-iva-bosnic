import type { Intent } from "../../src/input-handler";
import type { GameState } from "../../src/renderer";

/** An IntentSource fake pinned to one intent (or null = no intent). */
export function fakeInput(intent: Intent | null) {
  return { currentIntent: (): Intent | null => intent };
}

/** A FrameDrawer fake that records every drawn game state. */
export function recordingRenderer() {
  const frames: GameState[] = [];
  return {
    drawFrame: (state: GameState): void => {
      frames.push(state);
    },
    frames,
  };
}
