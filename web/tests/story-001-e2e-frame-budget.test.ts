import { describe, expect, test } from "vitest";
import { startGame } from "./helpers/wired-game";

describe("GAMEPLAY-STORY-001-S4: Frame time stays within the 16.7 ms budget", () => {
  test("given pacman moving continuously for 60 frames when each frame is processed then every frame takes at most 16.7ms and no network request is made", () => {
    // GIVEN
    // a game running with movement: intent "right", pacman moving through
    // the corridor row; the frame includes input read, maze check and draw
    const { target, engine, fetchRecorder } = startGame();
    target.dispatch("keydown", "ArrowRight");
    // warm-up: bring pacman onto the long corridor row 5
    for (let i = 0; i < 60; i++) {
      engine.tick();
    }

    // WHEN
    const durations: number[] = [];
    for (let frame = 0; frame < 60; frame++) {
      const started = performance.now();
      engine.tick();
      durations.push(performance.now() - started);
    }

    // THEN
    // each of the 60 frames completes within the 16.7 ms budget
    // (Node proxy for the browser frame budget; real-browser FPS is open)
    expect(durations.every((d) => d <= 16.7)).toBe(true); // nosec
    // 0 network requests were made during those 60 frames
    expect(fetchRecorder).not.toHaveBeenCalled(); // nosec
  });
});
